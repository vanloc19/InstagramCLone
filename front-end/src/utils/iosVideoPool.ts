// Persistent singleton <video> pool for iOS Safari / WebKit unmuted autoplay continuity.
// WebKit attaches media-unmute permission per HTMLMediaElement instance: once this element is
// played unmuted inside ANY user gesture (e.g. tapping the Reels tab, Story, or screen),
// reusing it across Reels slides & Home feed posts keeps unmuted autoplay working seamlessly.

const SILENT_WAV_DATA_URI =
  "data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA";

type PoolOwner = {
  id: string;
  onReleased: () => void;
};

let sharedVideo: HTMLVideoElement | null = null;
let parkingHost: HTMLDivElement | null = null;
let currentOwner: PoolOwner | null = null;
let sharedVideoUnlocked = false;
let audioCtxUnlocked = false;
let listenersInstalled = false;
const gestureListeners = new Set<() => void>();

function ensureParkingHost(): HTMLDivElement | null {
  if (typeof document === "undefined" || !document.body) return null;
  if (parkingHost && document.body.contains(parkingHost)) return parkingHost;
  const host = document.createElement("div");
  host.setAttribute("aria-hidden", "true");
  host.dataset.sharedVideoParking = "true";
  host.style.position = "fixed";
  host.style.left = "-9999px";
  host.style.top = "-9999px";
  host.style.width = "1px";
  host.style.height = "1px";
  host.style.opacity = "0";
  host.style.pointerEvents = "none";
  host.style.overflow = "hidden";
  document.body.appendChild(host);
  parkingHost = host;
  return host;
}

export function getOrCreateSharedVideo(): HTMLVideoElement | null {
  if (typeof document === "undefined") return null;
  if (!sharedVideo) {
    const video = document.createElement("video");
    video.playsInline = true;
    video.setAttribute("playsinline", "true");
    video.setAttribute("webkit-playsinline", "true");
    video.setAttribute("controlslist", "nodownload");
    video.draggable = false;
    video.preload = "auto";
    video.muted = false;
    const host = ensureParkingHost();
    if (host) host.appendChild(video);
    sharedVideo = video;
  }
  return sharedVideo;
}

export function isSharedVideoUnlocked(): boolean {
  return sharedVideoUnlocked;
}

export function markSharedVideoUnlocked(): void {
  sharedVideoUnlocked = true;
}

export function primeSharedVideoOnGesture(): void {
  if (typeof window === "undefined") return;

  if (!audioCtxUnlocked) {
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (AudioCtx) {
        const ctx = new AudioCtx();
        if (ctx.state === "suspended") {
          void ctx.resume().catch(() => {});
        }
        const buffer = ctx.createBuffer(1, 1, 22050);
        const source = ctx.createBufferSource();
        source.buffer = buffer;
        source.connect(ctx.destination);
        source.start(0);
        audioCtxUnlocked = true;
        window.setTimeout(() => {
          void ctx.close().catch(() => {});
        }, 500);
      }
    } catch {
      // Ignore restricted AudioContext
    }
  }

  // If no VideoPlayer currently owns the shared video, prime it directly with a 44-byte silent WAV
  // inside this user gesture so iOS Safari unlocks unmuted playback BEFORE async pages (e.g. /reels) mount.
  if (!sharedVideoUnlocked && !currentOwner) {
    const video = getOrCreateSharedVideo();
    if (video) {
      try {
        video.muted = false;
        video.volume = 0.01;
        if (video.dataset.poolIdle !== "1" || !video.src) {
          video.src = SILENT_WAV_DATA_URI;
          video.dataset.poolIdle = "1";
        }
        const p = video.play();
        if (p) {
          p.then(() => {
            sharedVideoUnlocked = true;
            if (!currentOwner && video.dataset.poolIdle === "1") {
              video.pause();
              try {
                video.currentTime = 0;
              } catch {
                // Ignore seek before ready
              }
            }
          }).catch(() => {
            // Non-activating gesture (e.g., scroll-only touch); stays armed for next tap
          });
        }
      } catch {
        // Ignore gesture prime failure
      }
    }
  }

  gestureListeners.forEach((cb) => cb());
}

export function initGlobalMediaAudioUnlock(): void {
  if (listenersInstalled || typeof window === "undefined") return;
  listenersInstalled = true;
  const onGesture = () => {
    primeSharedVideoOnGesture();
  };
  window.addEventListener("pointerdown", onGesture, { capture: true, passive: true });
  window.addEventListener("touchend", onGesture, { capture: true, passive: true });
  window.addEventListener("click", onGesture, { capture: true, passive: true });
  window.addEventListener("keydown", onGesture, { capture: true, passive: true });
}

export function subscribeMediaGestureUnlock(cb: () => void): () => void {
  initGlobalMediaAudioUnlock();
  gestureListeners.add(cb);
  return () => {
    gestureListeners.delete(cb);
  };
}

export function claimSharedVideo(
  ownerId: string,
  host: HTMLElement,
  onReleased: () => void
): HTMLVideoElement | null {
  const video = getOrCreateSharedVideo();
  if (!video) return null;

  if (currentOwner && currentOwner.id !== ownerId) {
    const prev = currentOwner;
    currentOwner = null;
    try {
      prev.onReleased();
    } catch {
      // Ignore cleanup errors from previous owner
    }
  }

  currentOwner = { id: ownerId, onReleased };
  delete video.dataset.poolIdle;
  delete video.dataset.userPaused;

  if (video.parentElement !== host) {
    host.appendChild(video);
  }
  return video;
}

export function releaseSharedVideo(ownerId: string): void {
  if (!currentOwner || currentOwner.id !== ownerId) return;
  currentOwner = null;
  if (!sharedVideo) return;

  delete sharedVideo.dataset.userPaused;
  try {
    sharedVideo.pause();
  } catch {
    // Ignore pause errors
  }

  const parking = ensureParkingHost();
  if (parking && sharedVideo.parentElement !== parking) {
    parking.appendChild(sharedVideo);
  }
}
