"use client";

const ORIGINAL_FAVICON = "/favicon.ico?v=3";

let baseTitle = "";
let blinkTimer: number | null = null;
let blinkPhase = false;
let callAlertLabel: string | null = null;
let callAlertAlt: string | null = null;
let activityCount = 0;
let activityLabel = "";
let audioCtx: AudioContext | null = null;
let unlockBound = false;
let visibilityBound = false;
let badgedFaviconUrl: string | null = null;

function ensureAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (!audioCtx) {
    const Ctor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!Ctor) return null;
    try {
      audioCtx = new Ctor();
    } catch {
      return null;
    }
  }
  if (audioCtx.state === "suspended") {
    void audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

export function initTabAlertAudioUnlock(): void {
  if (typeof window === "undefined" || unlockBound) return;
  unlockBound = true;
  const unlock = () => {
    ensureAudioContext();
  };
  window.addEventListener("pointerdown", unlock, { passive: true });
  window.addEventListener("keydown", unlock, { passive: true });
}

export function playSoftNotificationChime(): void {
  const ctx = ensureAudioContext();
  if (!ctx || ctx.state !== "running") return;
  try {
    const now = ctx.currentTime;
    const playTone = (freq: number, startOffset: number, duration: number) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, now + startOffset);
      gain.gain.setValueAtTime(0.0001, now + startOffset);
      gain.gain.exponentialRampToValueAtTime(0.08, now + startOffset + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + startOffset + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + startOffset);
      osc.stop(now + startOffset + duration + 0.02);
    };
    playTone(880, 0, 0.14);
    playTone(1174.66, 0.11, 0.18);
  } catch {
    // non-fatal audio chime error
  }
}

function getFaviconLink(): HTMLLinkElement | null {
  if (typeof document === "undefined") return null;
  let link = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
  if (!link) {
    link = document.createElement("link");
    link.rel = "icon";
    document.head.appendChild(link);
  }
  return link;
}

function buildBadgedFavicon(callback: (url: string) => void): void {
  if (badgedFaviconUrl) {
    callback(badgedFaviconUrl);
    return;
  }
  if (typeof document === "undefined") return;
  const canvas = document.createElement("canvas");
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const drawBadge = () => {
    ctx.beginPath();
    ctx.arc(48, 16, 14, 0, Math.PI * 2);
    ctx.fillStyle = "#ffffff";
    ctx.fill();
    ctx.beginPath();
    ctx.arc(48, 16, 11, 0, Math.PI * 2);
    ctx.fillStyle = "#ed4956";
    ctx.fill();
    badgedFaviconUrl = canvas.toDataURL("image/png");
    callback(badgedFaviconUrl);
  };

  const img = new window.Image();
  img.crossOrigin = "anonymous";
  img.onload = () => {
    ctx.drawImage(img, 0, 0, 64, 64);
    drawBadge();
  };
  img.onerror = () => {
    ctx.fillStyle = "#121212";
    ctx.fillRect(0, 0, 64, 64);
    drawBadge();
  };
  img.src = ORIGINAL_FAVICON;
}

function setFaviconBadged(active: boolean): void {
  const link = getFaviconLink();
  if (!link) return;
  if (!active) {
    link.href = ORIGINAL_FAVICON;
    return;
  }
  buildBadgedFavicon((url) => {
    if (callAlertLabel || activityCount > 0) {
      link.href = url;
    }
  });
}

function captureBaseTitleIfIdle(): void {
  if (typeof document === "undefined") return;
  if (!callAlertLabel && activityCount === 0) {
    baseTitle = document.title || "Imagelyfe";
  }
}

function stopBlinkTimer(): void {
  if (blinkTimer !== null) {
    window.clearInterval(blinkTimer);
    blinkTimer = null;
  }
}

function syncAlertLoop(): void {
  if (typeof document === "undefined" || typeof window === "undefined") return;
  stopBlinkTimer();

  if (!callAlertLabel && activityCount === 0) {
    if (baseTitle) document.title = baseTitle;
    setFaviconBadged(false);
    return;
  }

  setFaviconBadged(true);
  blinkPhase = false;

  const applyFrame = () => {
    if (callAlertLabel) {
      document.title = blinkPhase
        ? callAlertAlt || baseTitle || "Imagelyfe"
        : callAlertLabel;
    } else if (activityCount > 0) {
      document.title = blinkPhase
        ? baseTitle || "Imagelyfe"
        : `(${activityCount}) ${activityLabel}`;
    }
    blinkPhase = !blinkPhase;
  };

  applyFrame();
  blinkTimer = window.setInterval(applyFrame, callAlertLabel ? 900 : 1100);
}

function ensureVisibilityCleanup(): void {
  if (typeof document === "undefined" || typeof window === "undefined" || visibilityBound) return;
  visibilityBound = true;
  const clearActivityOnReturn = () => {
    if (!document.hidden && activityCount > 0) {
      activityCount = 0;
      activityLabel = "";
      syncAlertLoop();
    }
  };
  document.addEventListener("visibilitychange", clearActivityOnReturn);
  window.addEventListener("focus", clearActivityOnReturn);
}

export function startCallTabAlert(callerName: string, callType: "audio" | "video"): void {
  if (typeof document === "undefined") return;
  ensureVisibilityCleanup();
  captureBaseTitleIfIdle();
  callAlertLabel = `📞 ${callerName} đang gọi...`;
  callAlertAlt =
    callType === "video"
      ? "📹 Cuộc gọi video đến • Imagelyfe"
      : "🔔 Cuộc gọi thoại đến • Imagelyfe";
  syncAlertLoop();
}

export function stopCallTabAlert(): void {
  callAlertLabel = null;
  callAlertAlt = null;
  syncAlertLoop();
}

export function triggerTabActivityAlert(
  label: string,
  options?: { playSound?: boolean; evenWhenVisible?: boolean }
): void {
  if (typeof document === "undefined") return;
  ensureVisibilityCleanup();
  const shouldBadge = options?.evenWhenVisible || document.hidden;
  if (options?.playSound !== false && document.hidden) {
    playSoftNotificationChime();
  }
  if (!shouldBadge) return;
  captureBaseTitleIfIdle();
  activityCount += 1;
  activityLabel = label;
  syncAlertLoop();
}

export async function hasGrantedMediaPermission(
  kind: "microphone" | "camera"
): Promise<boolean> {
  if (typeof navigator === "undefined" || !navigator.permissions?.query) {
    return false;
  }
  try {
    const status = await navigator.permissions.query({
      name: kind as PermissionName,
    });
    return status.state === "granted";
  } catch {
    return false;
  }
}
