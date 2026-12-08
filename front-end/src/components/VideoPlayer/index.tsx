"use client";

import React, {
  useEffect,
  useRef,
  useState,
  forwardRef,
  useImperativeHandle,
  useMemo,
  useCallback,
} from "react";
import { FaExpand } from "react-icons/fa";
import { BsPauseFill } from "react-icons/bs";
import { HiMiniPlay } from "react-icons/hi2";
import { Volume2, VolumeX } from "lucide-react";
import { getCompatibleVideoUrl, getVideoPosterUrl } from "@/utils/mediaUrl";
import styles from "./VideoPlayer.module.scss";

// Global mute & volume preference: default UNMUTED so videos play with sound whenever browser policy allows
let globalMuted = false;
let globalVolume = 1;
let audioSessionUnlocked = false;
let globalUnlockInstalled = false;
let sharedSilentAudio: HTMLAudioElement | null = null;
const muteListeners = new Set<(muted: boolean) => void>();
const volumeListeners = new Set<(vol: number) => void>();
const mediaUnlockListeners = new Set<() => void>();

// Tiny 44-byte silent PCM WAV to unlock HTMLMediaElement unmuted playback on iOS Safari inside user gestures
const SILENT_WAV_DATA_URI =
  "data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA";

// Prime both HTMLMediaElement (silent WAV) and WebAudio on first valid user gesture so iOS Safari unlocks audio reliably
function unlockIOSAudioSession(): void {
  if (typeof window === "undefined") return;

  if (!audioSessionUnlocked) {
    try {
      if (!sharedSilentAudio) {
        sharedSilentAudio = new Audio(SILENT_WAV_DATA_URI);
        sharedSilentAudio.preload = "auto";
        sharedSilentAudio.setAttribute("playsinline", "true");
        sharedSilentAudio.setAttribute("webkit-playsinline", "true");
      }
      sharedSilentAudio.muted = false;
      sharedSilentAudio.volume = 0.01;
      const audioPlay = sharedSilentAudio.play();
      if (audioPlay) {
        audioPlay
          .then(() => {
            audioSessionUnlocked = true;
            sharedSilentAudio?.pause();
            if (sharedSilentAudio) sharedSilentAudio.currentTime = 0;
          })
          .catch(() => {
            // Gesture did not qualify yet (e.g. scroll-only touch); stays armed for next tap
          });
      }
    } catch {
      // Ignore HTMLAudio unlock errors
    }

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
        window.setTimeout(() => {
          void ctx.close().catch(() => {});
        }, 500);
      }
    } catch {
      // Ignore if AudioContext is restricted
    }
  }
}

function ensureGlobalAudioUnlockListeners(): void {
  if (globalUnlockInstalled || typeof window === "undefined") return;
  globalUnlockInstalled = true;
  const onUserGesture = () => {
    unlockIOSAudioSession();
    mediaUnlockListeners.forEach((cb) => cb());
  };
  window.addEventListener("pointerdown", onUserGesture, { capture: true, passive: true });
  window.addEventListener("touchend", onUserGesture, { capture: true, passive: true });
  window.addEventListener("click", onUserGesture, { capture: true, passive: true });
  window.addEventListener("keydown", onUserGesture, { capture: true, passive: true });
}

if (typeof window !== "undefined") {
  ensureGlobalAudioUnlockListeners();
}

// Exclusive video playback & modal audio coordinator (guarantees only 1 video plays at a time)
let activePlayingVideo: HTMLVideoElement | null = null;
let modalLockCount = 0;
let activeModalPlayback: { src: string; currentTime: number } | null = null;
let lastModalVideoState: { src: string; currentTime: number } | null = null;
const modalLockListeners = new Set<(locked: boolean) => void>();

export function isVideoModalLocked(): boolean {
  return modalLockCount > 0;
}

export function acquireVideoModalLock(): void {
  modalLockCount += 1;
  if (activePlayingVideo && !activePlayingVideo.dataset.modalPlayer) {
    activePlayingVideo.pause();
  }
  modalLockListeners.forEach((cb) => cb(modalLockCount > 0));
}

export function releaseVideoModalLock(syncState?: {
  src: string;
  currentTime: number;
}): void {
  if (syncState) {
    lastModalVideoState = syncState;
  } else if (activeModalPlayback) {
    lastModalVideoState = activeModalPlayback;
  }
  activeModalPlayback = null;
  modalLockCount = Math.max(0, modalLockCount - 1);
  modalLockListeners.forEach((cb) => cb(modalLockCount > 0));
}

export function registerExclusiveVideoPlay(videoEl: HTMLVideoElement): void {
  if (
    activePlayingVideo &&
    activePlayingVideo !== videoEl &&
    !activePlayingVideo.paused
  ) {
    activePlayingVideo.pause();
  }
  activePlayingVideo = videoEl;
}

function setGlobalMutedState(nextMuted: boolean) {
  globalMuted = nextMuted;
  muteListeners.forEach((cb) => cb(nextMuted));
}

function setGlobalVolumeState(nextVol: number) {
  globalVolume = Math.max(0, Math.min(1, nextVol));
  volumeListeners.forEach((cb) => cb(globalVolume));
}

interface VideoPlayerProps {
  src: string;
  caption?: string;
  initialTime?: number;
  className?: string;
  objectFit?: "cover" | "contain";
  onClick?: (e: React.MouseEvent<HTMLDivElement, MouseEvent>) => void;
  onLoadedMetadata?: (e: React.SyntheticEvent<HTMLVideoElement, Event>) => void;
  onPlay?: () => void;
  onPause?: () => void;
  onMuteChange?: (muted: boolean) => void;
  onVideoElement?: (el: HTMLVideoElement | null) => void;
  autoPlay?: boolean;
  loop?: boolean;
  muted?: boolean;
  playsInline?: boolean;
  preload?: "auto" | "metadata" | "none";
  showFullscreen?: boolean;
  isModalPlayer?: boolean;
  compact?: boolean;
  showProgressBar?: boolean;
  showVolumeSlider?: boolean;
  onExpand?: (currentTime: number) => void;
  containerStyle?: React.CSSProperties;
  style?: React.CSSProperties;
}

const VideoPlayer = forwardRef<HTMLVideoElement, VideoPlayerProps>(
  (
    {
      src,
      caption,
      initialTime = 0,
      className,
      objectFit = "cover",
      onClick,
      onLoadedMetadata,
      onPlay,
      onPause,
      onMuteChange,
      onVideoElement,
      autoPlay = false,
      loop = true,
      muted: mutedProp,
      playsInline = true,
      preload: preloadProp,
      showFullscreen = false,
      isModalPlayer = false,
      compact = false,
      showProgressBar = true,
      showVolumeSlider: allowVolumeSlider = true,
      onExpand,
      containerStyle,
      style,
    },
    ref
  ) => {
    const localRef = useRef<HTMLVideoElement>(null);
    const hideBadgeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    // Track whether this video was temporarily muted solely by browser autoplay policy (not by user)
    const policyMutedRef = useRef(false);
    const lastPolicyUnlockAtRef = useRef(0);

    const [currentTime, setCurrentTime] = useState(0);
    const [duration, setDuration] = useState(0);
    const [isPlayingState, setIsPlayingState] = useState(false);
    const [isMutedState, setIsMutedState] = useState<boolean>(
      mutedProp !== undefined ? mutedProp : globalMuted
    );
    const [volumeState, setVolumeState] = useState<number>(globalVolume);
    const [showVolumeSlider, setShowVolumeSlider] = useState(false);
    const [isDraggingVolume, setIsDraggingVolume] = useState(false);
    const volumeTrackRef = useRef<HTMLDivElement>(null);
    const volumeCloseTimerRef = useRef<ReturnType<typeof setTimeout> | null>(
      null
    );
    const [isBuffering, setIsBuffering] = useState(false);
    const [showControls, setShowControls] = useState(false);
    const [showCenterBadge, setShowCenterBadge] = useState(false);
    const [hasError, setHasError] = useState(false);
    const [hasFirstFrame, setHasFirstFrame] = useState(false);
    const [posterFailed, setPosterFailed] = useState(false);
    const [fallbackStage, setFallbackStage] = useState<0 | 1 | 2>(0);
    const retryTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    const primarySrc = useMemo(() => getCompatibleVideoUrl(src), [src]);
    const compatibleSrc = useMemo(() => {
      if (fallbackStage === 2 && src && src !== primarySrc) return src;
      return primarySrc;
    }, [fallbackStage, primarySrc, src]);
    const posterSrc = useMemo(() => getVideoPosterUrl(src), [src]);

    useEffect(() => {
      setHasError(false);
      setHasFirstFrame(false);
      setPosterFailed(false);
      setFallbackStage(0);
      if (retryTimerRef.current) {
        clearTimeout(retryTimerRef.current);
        retryTimerRef.current = null;
      }
      return () => {
        if (retryTimerRef.current) {
          clearTimeout(retryTimerRef.current);
          retryTimerRef.current = null;
        }
      };
    }, [src]);

    useImperativeHandle(ref, () => localRef.current as HTMLVideoElement, []);

    useEffect(() => {
      onMuteChange?.(isMutedState);
    }, [isMutedState, onMuteChange]);

    useEffect(() => {
      onVideoElement?.(localRef.current);
      return () => {
        onVideoElement?.(null);
      };
    }, [onVideoElement, compatibleSrc]);

    // Sync with global mute preference when muted prop isn't forced
    useEffect(() => {
      if (mutedProp !== undefined) {
        setIsMutedState(mutedProp);
        return;
      }
      const listener = (m: boolean) => {
        policyMutedRef.current = false;
        setIsMutedState(m);
      };
      muteListeners.add(listener);
      return () => {
        muteListeners.delete(listener);
      };
    }, [mutedProp]);

    // Sync global volume & keep DOM video.muted / video.volume synced
    useEffect(() => {
      const listener = (v: number) => setVolumeState(v);
      volumeListeners.add(listener);
      return () => {
        volumeListeners.delete(listener);
      };
    }, []);

    useEffect(() => {
      if (localRef.current) {
        localRef.current.muted = isMutedState;
        localRef.current.volume = volumeState;
      }
    }, [isMutedState, volumeState]);

    // Set initial playback timestamp when provided (e.g. opening modal from feed)
    useEffect(() => {
      setHasError(false);
      if (localRef.current && initialTime > 0) {
        localRef.current.currentTime = initialTime;
        setCurrentTime(initialTime);
      }
    }, [initialTime, compatibleSrc]);

    // Attempt autoplay with sound first; only fall back to temporary mute on NotAllowedError
    const attemptPlay = useCallback(() => {
      const video = localRef.current;
      if (!video) return;
      if (!isModalPlayer && modalLockCount > 0) {
        if (!video.paused) video.pause();
        return;
      }
      if (!autoPlay || video.dataset.userPaused) return;

      const desiredMuted = mutedProp !== undefined ? mutedProp : globalMuted;
      video.muted = desiredMuted;
      setIsMutedState(desiredMuted);

      const playPromise = video.play();
      if (playPromise !== undefined) {
        playPromise
          .then(() => {
            policyMutedRef.current = false;
          })
          .catch((err: unknown) => {
            const errName = err instanceof DOMException ? err.name : "";
            if (errName === "AbortError") return;
            // Browser blocked unmuted autoplay before first user gesture: fall back to muted play without muting global preference
            if (!video.muted) {
              policyMutedRef.current = true;
              video.muted = true;
              setIsMutedState(true);
              video.play().catch(() => {
                // Will retry on onCanPlay / onLoadedData
              });
            }
          });
      }
    }, [autoPlay, isModalPlayer, mutedProp]);

    // Run autoplay / pause whenever visibility or source changes
    useEffect(() => {
      const video = localRef.current;
      if (!video) return;
      if (!isModalPlayer && modalLockCount > 0) {
        if (!video.paused) video.pause();
        return;
      }
      if (autoPlay && !video.dataset.userPaused) {
        attemptPlay();
      } else if (!autoPlay && !video.paused) {
        video.pause();
      }
    }, [autoPlay, compatibleSrc, isModalPlayer, attemptPlay]);

    // If browser/iOS autoplay policy forced temporary mute before a valid gesture,
    // unlock audio synchronously on pointerdown / touchend / click / keydown (preventing React re-renders from re-muting).
    useEffect(() => {
      ensureGlobalAudioUnlockListeners();
      if (mutedProp !== undefined) return;
      const unlockAudio = () => {
        const video = localRef.current;
        if (
          !video ||
          !autoPlay ||
          video.dataset.userPaused ||
          globalMuted ||
          (!policyMutedRef.current && !video.muted && !video.paused)
        ) {
          return;
        }
        if (!isModalPlayer && modalLockCount > 0) return;

        const wasPolicyMuted = policyMutedRef.current || video.muted;
        // Update DOM + React state synchronously so onTimeUpdate re-renders never flip <video muted={true}> back!
        video.muted = false;
        video.volume = globalVolume;
        policyMutedRef.current = false;
        setIsMutedState(false);
        if (wasPolicyMuted) {
          lastPolicyUnlockAtRef.current = Date.now();
        }

        const playPromise = video.play();
        if (playPromise !== undefined) {
          playPromise
            .then(() => {
              audioSessionUnlocked = true;
            })
            .catch((err: unknown) => {
              const errName = err instanceof DOMException ? err.name : "";
              if (errName === "AbortError") return;
              // Gesture did not qualify for iOS unmute (e.g., passive scroll): keep muted playback running & stay armed!
              policyMutedRef.current = true;
              video.muted = true;
              setIsMutedState(true);
              if (video.paused && autoPlay && !video.dataset.userPaused) {
                video.play().catch(() => {});
              }
            });
        }
      };

      mediaUnlockListeners.add(unlockAudio);
      return () => {
        mediaUnlockListeners.delete(unlockAudio);
      };
    }, [mutedProp, autoPlay, isModalPlayer]);

    // Subscribe feed videos to modal lock so background videos pause when modal/story opens & resume cleanly on close
    useEffect(() => {
      if (isModalPlayer) return;
      const listener = (locked: boolean) => {
        const video = localRef.current;
        if (!video) return;
        if (locked) {
          if (!video.paused) {
            video.pause();
          }
        } else {
          if (
            lastModalVideoState &&
            lastModalVideoState.src === compatibleSrc
          ) {
            video.currentTime = lastModalVideoState.currentTime;
            setCurrentTime(lastModalVideoState.currentTime);
            lastModalVideoState = null;
          }
          if (autoPlay && !video.dataset.userPaused) {
            attemptPlay();
          }
        }
      };
      modalLockListeners.add(listener);
      return () => {
        modalLockListeners.delete(listener);
      };
    }, [isModalPlayer, compatibleSrc, autoPlay, attemptPlay]);

    useEffect(() => {
      const video = localRef.current;
      return () => {
        if (video) {
          if (!video.paused) video.pause();
          if (activePlayingVideo === video) {
            activePlayingVideo = null;
          }
        }
        if (hideBadgeTimerRef.current) {
          clearTimeout(hideBadgeTimerRef.current);
        }
      };
    }, []);

    const flashCenterBadge = useCallback(() => {
      setShowCenterBadge(true);
      if (hideBadgeTimerRef.current) {
        clearTimeout(hideBadgeTimerRef.current);
      }
      hideBadgeTimerRef.current = setTimeout(() => {
        setShowCenterBadge(false);
      }, 650);
    }, []);

    useEffect(() => {
      const video = localRef.current;
      if (video && playsInline) {
        video.setAttribute("webkit-playsinline", "true");
      }
    }, [playsInline, compatibleSrc]);

    const togglePlayPause = useCallback(
      (e?: React.MouseEvent) => {
        e?.stopPropagation();
        unlockIOSAudioSession();
        const video = localRef.current;
        if (!video) return;

        // Avoid pausing a video on the exact same tap whose touchend/capture just unlocked its policy-muted audio
        if (Date.now() - lastPolicyUnlockAtRef.current < 450) {
          return;
        }

        // If iOS had silently policy-muted this playing video, tapping it unmutes instead of pausing!
        if (!video.paused && policyMutedRef.current && !globalMuted && mutedProp === undefined) {
          video.muted = false;
          video.volume = globalVolume;
          policyMutedRef.current = false;
          setIsMutedState(false);
          void video.play().catch(() => {});
          return;
        }

        if (video.paused) {
          delete video.dataset.userPaused;
          const desiredMuted = mutedProp !== undefined ? mutedProp : globalMuted;
          video.muted = desiredMuted;
          setIsMutedState(desiredMuted);
          policyMutedRef.current = false;
          video
            .play()
            .then(() => {
              flashCenterBadge();
            })
            .catch(() => {
              video.muted = true;
              setIsMutedState(true);
              video.play().catch(() => {});
            });
        } else {
          video.dataset.userPaused = "true";
          video.pause();
          setShowCenterBadge(true);
        }
      },
      [flashCenterBadge, mutedProp]
    );

    const toggleMute = useCallback(
      (e: React.MouseEvent) => {
        e.stopPropagation();
        unlockIOSAudioSession();
        const nextMuted = !isMutedState;
        policyMutedRef.current = false;
        if (!nextMuted && volumeState === 0) {
          setVolumeState(0.75);
          setGlobalVolumeState(0.75);
        }
        if (localRef.current) {
          localRef.current.muted = nextMuted;
        }
        setIsMutedState(nextMuted);
        setGlobalMutedState(nextMuted);
      },
      [isMutedState, volumeState]
    );

    const updateVolumeFromClientY = useCallback((clientY: number) => {
      const track = volumeTrackRef.current;
      if (!track) return;
      const rect = track.getBoundingClientRect();
      const raw = (rect.bottom - clientY) / Math.max(1, rect.height);
      const nextVol = Math.round(Math.max(0, Math.min(1, raw)) * 100) / 100;
      const nextMuted = nextVol <= 0.01;
      policyMutedRef.current = false;
      if (localRef.current) {
        localRef.current.volume = nextVol;
        localRef.current.muted = nextMuted;
      }
      setVolumeState(nextVol);
      setGlobalVolumeState(nextVol);
      setIsMutedState(nextMuted);
      setGlobalMutedState(nextMuted);
    }, []);

    const openVolumeSlider = () => {
      if (volumeCloseTimerRef.current) {
        clearTimeout(volumeCloseTimerRef.current);
        volumeCloseTimerRef.current = null;
      }
      setShowVolumeSlider(true);
    };

    const scheduleCloseVolumeSlider = () => {
      if (isDraggingVolume) return;
      if (volumeCloseTimerRef.current) clearTimeout(volumeCloseTimerRef.current);
      volumeCloseTimerRef.current = setTimeout(() => {
        setShowVolumeSlider(false);
      }, 160);
    };

    const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
      e.stopPropagation();
      const time = parseFloat(e.target.value);
      if (localRef.current) {
        localRef.current.currentTime = time;
        setCurrentTime(time);
      }
    };

    const handleFullscreen = (e: React.MouseEvent) => {
      e.stopPropagation();
      if (localRef.current?.requestFullscreen) {
        localRef.current.requestFullscreen();
      }
    };

    const formatTime = (time: number) => {
      if (isNaN(time) || time === 0) return "0:00";
      const minutes = Math.floor(time / 60);
      const seconds = Math.floor(time % 60);
      return `${minutes}:${seconds < 10 ? "0" : ""}${seconds}`;
    };

    const progressPercent =
      duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;

    return (
      <div
        className={
          compact
            ? `${styles.videoContainer} ${styles.videoContainerCompact}`
            : styles.videoContainer
        }
        style={containerStyle}
        onClick={onClick || togglePlayPause}
        onMouseEnter={() => setShowControls(true)}
        onMouseLeave={() => setShowControls(false)}
      >
        <video
          ref={localRef}
          src={compatibleSrc}
          crossOrigin={
            compatibleSrc.startsWith("http") ? "anonymous" : undefined
          }
          poster={compact ? posterSrc : undefined}
          data-modal-player={isModalPlayer ? "true" : undefined}
          className={[
            styles.video,
            compact ? styles.videoCompact : "",
            className || "",
          ]
            .filter(Boolean)
            .join(" ")}
          style={{ objectFit, ...style }}
          muted={isMutedState}
          loop={loop}
          playsInline={playsInline}
          preload={preloadProp ?? (autoPlay || isModalPlayer ? "auto" : "metadata")}
          controlsList="nodownload"
          draggable={false}
          onTimeUpdate={() => {
            if (localRef.current) {
              const t = localRef.current.currentTime;
              if (t > 0 && !hasFirstFrame) setHasFirstFrame(true);
              setCurrentTime(t);
              if (isModalPlayer) {
                activeModalPlayback = { src: compatibleSrc, currentTime: t };
              }
            }
          }}
          onLoadedMetadata={(e) => {
            if (localRef.current) {
              setDuration(localRef.current.duration);
              if (initialTime > 0 && localRef.current.currentTime < 0.1) {
                localRef.current.currentTime = initialTime;
              }
            }
            setIsBuffering(false);
            onLoadedMetadata?.(e);
          }}
          onLoadedData={() => {
            setHasError(false);
            setHasFirstFrame(true);
            if (autoPlay && localRef.current?.paused && !localRef.current.dataset.userPaused) {
              attemptPlay();
            }
          }}
          onCanPlay={() => {
            setHasError(false);
            setHasFirstFrame(true);
            setIsBuffering(false);
            if (autoPlay && localRef.current?.paused && !localRef.current.dataset.userPaused) {
              attemptPlay();
            }
          }}
          onWaiting={() => setIsBuffering(true)}
          onPlaying={() => {
            if (!isModalPlayer && modalLockCount > 0) {
              localRef.current?.pause();
              return;
            }
            if (localRef.current) {
              registerExclusiveVideoPlay(localRef.current);
            }
            setHasFirstFrame(true);
            setIsBuffering(false);
            setIsPlayingState(true);
          }}
          onPlay={() => {
            if (!isModalPlayer && modalLockCount > 0) {
              localRef.current?.pause();
              return;
            }
            if (localRef.current) {
              registerExclusiveVideoPlay(localRef.current);
              delete localRef.current.dataset.userPaused;
            }
            setIsPlayingState(true);
            onPlay?.();
          }}
          onPause={() => {
            setIsPlayingState(false);
            setIsBuffering(false);
            onPause?.();
          }}
          onError={() => {
            setIsBuffering(false);
            // Retry once on transient network/transcode glitch, then fallback to raw URL before showing error
            if (fallbackStage === 0) {
              setFallbackStage(1);
              if (retryTimerRef.current) clearTimeout(retryTimerRef.current);
              retryTimerRef.current = setTimeout(() => {
                const v = localRef.current;
                if (v) {
                  v.load();
                  if (autoPlay) attemptPlay();
                }
              }, 900);
              return;
            }
            if (fallbackStage === 1 && src && src !== primarySrc) {
              setFallbackStage(2);
              return;
            }
            setHasError(true);
          }}
        />

        {/* Custom poster <img> overlay so mobile Safari/Chrome ALWAYS honor object-fit: cover before first frame decodes */}
        {!compact && posterSrc && !hasFirstFrame && !posterFailed && !hasError && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={posterSrc}
            alt=""
            aria-hidden="true"
            draggable={false}
            onError={() => setPosterFailed(true)}
            className="absolute inset-0 w-full h-full pointer-events-none select-none z-[1]"
            style={{ objectFit }}
          />
        )}

        {/* Subtle loading spinner while buffering */}
        {isBuffering && !hasError && (
          <div className={styles.bufferingOverlay}>
            <div className={styles.spinner} />
          </div>
        )}

        {/* Fallback message if video fails to load */}
        {hasError && (
          <div className={styles.errorOverlay}>
            <span>Không thể phát video</span>
          </div>
        )}

        {/* Center play/pause badge: visible when paused or briefly after toggling */}
        {(!isPlayingState || showCenterBadge) && !hasError && (
          <div className={styles.centerIconOverlay}>
            <div
              className={
                compact
                  ? `${styles.centerBadge} ${styles.centerBadgeCompact}`
                  : styles.centerBadge
              }
            >
              {isPlayingState ? (
                <BsPauseFill
                  className={
                    compact
                      ? `${styles.centerIcon} ${styles.centerIconCompact}`
                      : styles.centerIcon
                  }
                />
              ) : (
                <HiMiniPlay
                  className={
                    compact
                      ? `${styles.centerIcon} ${styles.centerIconCompact}`
                      : styles.centerIcon
                  }
                  style={{ marginLeft: compact ? 2 : 3 }}
                />
              )}
            </div>
          </div>
        )}

        {caption && <div className={styles.caption}>{caption}</div>}

        {/* Bottom-right actions: optional Zoom button + Instagram-style mute/volume control */}
        <div
          className={onExpand ? styles.bottomRightActions : styles.volumeControl}
          onClick={(e) => e.stopPropagation()}
          onMouseEnter={allowVolumeSlider ? openVolumeSlider : undefined}
          onMouseLeave={allowVolumeSlider ? scheduleCloseVolumeSlider : undefined}
        >
          {onExpand && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                const video = localRef.current;
                const time = video ? video.currentTime : 0;
                if (video && !video.paused) {
                  video.pause();
                }
                onExpand(time);
              }}
              className={styles.muteButton}
              aria-label="Phóng to video"
              title="Phóng to video"
            >
              <FaExpand size={12} />
            </button>
          )}

          <div className={onExpand ? styles.volumeControlInline : undefined}>
            {allowVolumeSlider && showVolumeSlider && (
              <div
                className={styles.volumeSliderPill}
                role="slider"
                aria-label="Âm lượng"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={Math.round((isMutedState ? 0 : volumeState) * 100)}
                tabIndex={0}
                onPointerDown={(e) => {
                  e.stopPropagation();
                  e.currentTarget.setPointerCapture(e.pointerId);
                  setIsDraggingVolume(true);
                  updateVolumeFromClientY(e.clientY);
                }}
                onPointerMove={(e) => {
                  if (!isDraggingVolume) return;
                  e.stopPropagation();
                  updateVolumeFromClientY(e.clientY);
                }}
                onPointerUp={(e) => {
                  if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                    e.currentTarget.releasePointerCapture(e.pointerId);
                  }
                  setIsDraggingVolume(false);
                }}
                onPointerCancel={() => setIsDraggingVolume(false)}
              >
                <div ref={volumeTrackRef} className={styles.volumeTrack}>
                  <div
                    className={styles.volumeFill}
                    style={{
                      height: `${(isMutedState ? 0 : volumeState) * 100}%`,
                    }}
                  />
                  <div
                    className={styles.volumeThumb}
                    style={{
                      bottom: `${(isMutedState ? 0 : volumeState) * 100}%`,
                    }}
                  />
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={toggleMute}
              className={styles.muteButton}
              aria-label={isMutedState ? "Bật âm thanh" : "Tắt âm thanh"}
              title={isMutedState ? "Bật âm thanh" : "Tắt âm thanh"}
            >
              {isMutedState ? <VolumeX size={14} /> : <Volume2 size={14} />}
            </button>
          </div>
        </div>

        {/* Sleek bottom scrub bar shown on hover or while paused */}
        {showProgressBar && (showControls || !isPlayingState) && duration > 0 && (
          <div
            className={styles.controls}
            onClick={(e) => e.stopPropagation()}
          >
            <span className={styles.time}>
              {formatTime(currentTime)} / {formatTime(duration)}
            </span>
            <div className={styles.progressTrack}>
              <div
                className={styles.progressFill}
                style={{ width: `${progressPercent}%` }}
              />
              <input
                type="range"
                min={0}
                max={duration || 0}
                value={currentTime}
                step={0.1}
                onChange={handleSeek}
                className={styles.progressInput}
                aria-label="Tua video"
              />
            </div>
            {showFullscreen && (
              <button
                type="button"
                onClick={handleFullscreen}
                className={styles.fullscreenBtn}
                aria-label="Toàn màn hình"
              >
                <FaExpand size={13} />
              </button>
            )}
          </div>
        )}
      </div>
    );
  }
);

VideoPlayer.displayName = "VideoPlayer";

export default VideoPlayer;
