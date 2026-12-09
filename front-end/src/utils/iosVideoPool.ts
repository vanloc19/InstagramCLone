// Persistent 2-slot ping-pong <video> pools for iOS Safari / WebKit unmuted autoplay continuity
// and 0ms next-slide handoff across Reels, Home feed, and Stories.
// WebKit attaches media-unmute permission per HTMLMediaElement instance: once both slots are
// primed inside a user gesture, the active slot plays slide N while the standby slot pre-buffers
// slide N+1 in CoreMedia (inside an offscreen 1x1 opacity:0 host — never display:none).
// Swapping to the pre-warmed slot on slide N+1 starts instantly with full audio on iOS.

const SILENT_WAV_DATA_URI =
  "data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA";

type PoolOwner = {
  id: string;
  onReleased: () => void;
};

interface TwoSlotPoolState {
  slots: [HTMLVideoElement | null, HTMLVideoElement | null];
  unlocked: [boolean, boolean];
  activeIdx: 0 | 1;
  owner: PoolOwner | null;
  parkingAttr: string;
  parkingHost: HTMLDivElement | null;
}

const feedPool: TwoSlotPoolState = {
  slots: [null, null],
  unlocked: [false, false],
  activeIdx: 0,
  owner: null,
  parkingAttr: "sharedVideoParking",
  parkingHost: null,
};

const storyPool: TwoSlotPoolState = {
  slots: [null, null],
  unlocked: [false, false],
  activeIdx: 0,
  owner: null,
  parkingAttr: "storyVideoParking",
  parkingHost: null,
};

let audioCtxUnlocked = false;
let listenersInstalled = false;
const gestureListeners = new Set<() => void>();

function isIOSWebKit(): boolean {
  if (typeof navigator === "undefined") return false;
  const ua = navigator.userAgent || "";
  return (
    /iPad|iPhone|iPod/i.test(ua) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)
  );
}

function ensureParkingHost(pool: TwoSlotPoolState): HTMLDivElement | null {
  if (typeof document === "undefined" || !document.body) return null;
  if (pool.parkingHost && document.body.contains(pool.parkingHost)) {
    return pool.parkingHost;
  }
  const host = document.createElement("div");
  host.setAttribute("aria-hidden", "true");
  host.dataset[pool.parkingAttr] = "true";
  host.style.position = "fixed";
  host.style.left = "-200vw";
  host.style.top = "0";
  host.style.width = "100vw";
  host.style.height = "100vh";
  host.style.opacity = "0";
  host.style.visibility = "hidden";
  host.style.pointerEvents = "none";
  host.style.overflow = "hidden";
  document.body.appendChild(host);
  pool.parkingHost = host;
  return host;
}

function createPooledVideo(pool: TwoSlotPoolState): HTMLVideoElement {
  const video = document.createElement("video");
  video.style.position = "absolute";
  video.style.inset = "0";
  video.style.width = "100%";
  video.style.height = "100%";
  video.style.objectFit = "cover";
  video.playsInline = true;
  video.setAttribute("playsinline", "true");
  video.setAttribute("webkit-playsinline", "true");
  video.setAttribute("controlslist", "nodownload");
  video.disablePictureInPicture = true;
  video.draggable = false;
  video.preload = "auto";
  video.muted = false;
  const host = ensureParkingHost(pool);
  if (host) host.appendChild(video);
  return video;
}

function ensurePoolSlot(pool: TwoSlotPoolState, idx: 0 | 1): HTMLVideoElement | null {
  if (typeof document === "undefined") return null;
  if (!pool.slots[idx]) {
    pool.slots[idx] = createPooledVideo(pool);
  }
  return pool.slots[idx];
}

function getStandbyIdx(activeIdx: 0 | 1): 0 | 1 {
  return activeIdx === 0 ? 1 : 0;
}

function primeSlotWithSilentWav(pool: TwoSlotPoolState, idx: 0 | 1): void {
  if (pool.unlocked[idx]) return;
  // Never disturb a slot that currently owns active playback
  if (pool.owner && pool.activeIdx === idx) return;

  const video = ensurePoolSlot(pool, idx);
  if (!video) return;

  // Do not overwrite a standby slot that is actively preloading a real video URL
  const hasRealPreload =
    Boolean(video.dataset.poolSrc) && video.dataset.poolIdle !== "1";
  if (hasRealPreload) return;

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
        pool.unlocked[idx] = true;
        if (!(pool.owner && pool.activeIdx === idx) && video.dataset.poolIdle === "1") {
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

function unlockWebAudioContext(): void {
  if (audioCtxUnlocked || typeof window === "undefined") return;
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

function warmPoolUrl(pool: TwoSlotPoolState, url?: string | null): void {
  if (typeof window === "undefined" || !url) return;
  const expectedSrc = url.trim();
  if (!expectedSrc) return;

  // Already active or already warmed in either slot
  const activeVideo = pool.slots[pool.activeIdx];
  if (activeVideo && activeVideo.dataset.poolSrc === expectedSrc) return;

  const standbyIdx = getStandbyIdx(pool.activeIdx);
  // On iOS Safari/WebKit, never load a real URL into standby before user gesture unlocks it,
  // otherwise silent-WAV unmute priming would skip standby and cause muted playback after swipe.
  if (isIOSWebKit() && !pool.unlocked[standbyIdx]) {
    return;
  }

  const standbyVideo = ensurePoolSlot(pool, standbyIdx);
  if (!standbyVideo) return;
  if (standbyVideo.dataset.poolSrc === expectedSrc) return;

  const parking = ensureParkingHost(pool);
  if (parking && standbyVideo.parentElement !== parking) {
    parking.appendChild(standbyVideo);
  }

  try {
    standbyVideo.pause();
    standbyVideo.muted = true;
    standbyVideo.playsInline = true;
    standbyVideo.setAttribute("playsinline", "true");
    standbyVideo.setAttribute("webkit-playsinline", "true");
    standbyVideo.preload = "auto";
    if (expectedSrc.startsWith("http")) {
      standbyVideo.crossOrigin = "anonymous";
    } else {
      standbyVideo.removeAttribute("crossorigin");
    }
    delete standbyVideo.dataset.poolIdle;
    delete standbyVideo.dataset.userPaused;
    standbyVideo.dataset.poolSrc = expectedSrc;
    standbyVideo.src = expectedSrc;
    standbyVideo.load();
  } catch {
    // Ignore preload errors
  }
}

function claimPoolVideo(
  pool: TwoSlotPoolState,
  ownerId: string,
  host: HTMLElement,
  onReleased: () => void,
  expectedSrc?: string
): HTMLVideoElement | null {
  const normalizedSrc = expectedSrc?.trim() || "";

  if (pool.owner && pool.owner.id !== ownerId) {
    const prev = pool.owner;
    pool.owner = null;
    try {
      prev.onReleased();
    } catch {
      // Ignore cleanup errors from previous owner
    }
  }

  const standbyIdx = getStandbyIdx(pool.activeIdx);
  const standbyVideo = pool.slots[standbyIdx];
  const prevActive = pool.slots[pool.activeIdx];

  // Ping-pong swap: if standby slot already pre-buffered this exact URL, promote it in 0ms
  // ONLY when we will not downgrade an unlocked active slot to an unprimed standby slot.
  const canKeepAudioUnlock =
    !pool.unlocked[pool.activeIdx] || pool.unlocked[standbyIdx];
  if (
    normalizedSrc &&
    canKeepAudioUnlock &&
    standbyVideo &&
    standbyVideo.dataset.poolSrc === normalizedSrc &&
    standbyVideo.dataset.poolIdle !== "1"
  ) {
    if (prevActive) {
      try {
        prevActive.pause();
        prevActive.muted = true;
      } catch {
        // Ignore pause error
      }
      delete prevActive.dataset.poolOwner;
      const parking = ensureParkingHost(pool);
      if (parking && prevActive.parentElement !== parking) {
        parking.appendChild(prevActive);
      }
    }
    pool.activeIdx = standbyIdx;
  }

  const video = ensurePoolSlot(pool, pool.activeIdx);
  if (!video) return null;

  pool.owner = { id: ownerId, onReleased };
  video.dataset.poolOwner = ownerId;
  delete video.dataset.poolIdle;
  delete video.dataset.userPaused;

  const otherSlot = pool.slots[getStandbyIdx(pool.activeIdx)];
  if (otherSlot) {
    delete otherSlot.dataset.poolOwner;
    if (!otherSlot.paused || !otherSlot.muted) {
      try {
        otherSlot.pause();
        otherSlot.muted = true;
      } catch {
        // Ignore standby pause errors
      }
    }
  }

  if (video.parentElement !== host) {
    host.appendChild(video);
  }
  return video;
}

function releasePoolVideo(pool: TwoSlotPoolState, ownerId: string): void {
  if (!pool.owner || pool.owner.id !== ownerId) return;
  pool.owner = null;
  const activeVideo = pool.slots[pool.activeIdx];
  if (activeVideo) {
    delete activeVideo.dataset.poolOwner;
    delete activeVideo.dataset.userPaused;
    try {
      activeVideo.pause();
      activeVideo.muted = true;
    } catch {
      // Ignore pause errors
    }

    const parking = ensureParkingHost(pool);
    if (parking && activeVideo.parentElement !== parking) {
      parking.appendChild(activeVideo);
    }
  }

  const standbyVideo = pool.slots[getStandbyIdx(pool.activeIdx)];
  if (standbyVideo && (!standbyVideo.paused || !standbyVideo.muted)) {
    delete standbyVideo.dataset.poolOwner;
    try {
      standbyVideo.pause();
      standbyVideo.muted = true;
    } catch {
      // Ignore pause errors
    }
  }
}

function pauseAllPoolVideos(pool: TwoSlotPoolState): void {
  const prevOwner = pool.owner;
  pool.owner = null;
  const parking = ensureParkingHost(pool);

  for (const slot of pool.slots) {
    if (!slot) continue;
    delete slot.dataset.poolOwner;
    delete slot.dataset.userPaused;
    try {
      slot.pause();
      slot.muted = true;
    } catch {
      // Ignore pause errors
    }
    if (parking && slot.parentElement !== parking) {
      parking.appendChild(slot);
    }
  }

  if (prevOwner) {
    try {
      prevOwner.onReleased();
    } catch {
      // Ignore cleanup errors from previous owner
    }
  }
}

// --- Public Feed & Reels Shared Pool API ---

export function getOrCreateSharedVideo(): HTMLVideoElement | null {
  return ensurePoolSlot(feedPool, feedPool.activeIdx);
}

export function isSharedVideoUnlocked(): boolean {
  return feedPool.unlocked[feedPool.activeIdx] || feedPool.unlocked[0] || feedPool.unlocked[1];
}

export function markSharedVideoUnlocked(): void {
  feedPool.unlocked[feedPool.activeIdx] = true;
}

export function warmSharedVideoUrl(url?: string | null): void {
  warmPoolUrl(feedPool, url);
}

export function claimSharedVideo(
  ownerId: string,
  host: HTMLElement,
  onReleased: () => void,
  expectedSrc?: string
): HTMLVideoElement | null {
  return claimPoolVideo(feedPool, ownerId, host, onReleased, expectedSrc);
}

export function releaseSharedVideo(ownerId: string): void {
  releasePoolVideo(feedPool, ownerId);
}

// --- Dedicated Persistent Story Video Pool API ---

export function primeStoryVideoOnGesture(): void {
  if (typeof window === "undefined") return;
  unlockWebAudioContext();
  primeSlotWithSilentWav(storyPool, 0);
  primeSlotWithSilentWav(storyPool, 1);
}

export function markStoryVideoUnlocked(): void {
  storyPool.unlocked[storyPool.activeIdx] = true;
}

export function warmStoryVideoUrl(url?: string | null): void {
  warmPoolUrl(storyPool, url);
}

export function claimStoryVideo(
  ownerId: string,
  host: HTMLElement,
  onReleased: () => void,
  expectedSrc?: string
): HTMLVideoElement | null {
  return claimPoolVideo(storyPool, ownerId, host, onReleased, expectedSrc);
}

export function releaseStoryVideo(ownerId: string): void {
  releasePoolVideo(storyPool, ownerId);
}

export function pauseAllStoryVideos(): void {
  pauseAllPoolVideos(storyPool);
}

// --- Global Gesture Unlock Bootstrap ---

export function primeSharedVideoOnGesture(): void {
  if (typeof window === "undefined") return;

  unlockWebAudioContext();
  primeSlotWithSilentWav(feedPool, 0);
  primeSlotWithSilentWav(feedPool, 1);
  primeSlotWithSilentWav(storyPool, 0);
  primeSlotWithSilentWav(storyPool, 1);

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
