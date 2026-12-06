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

// Global mute state across feed videos (Instagram-style: starts muted for universal autoplay)
let globalMuted = true;
const muteListeners = new Set<(muted: boolean) => void>();

// Exclusive video playback & modal audio coordinator (guarantees only 1 video plays audio/video at a time)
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
  autoPlay?: boolean;
  loop?: boolean;
  muted?: boolean;
  playsInline?: boolean;
  showFullscreen?: boolean;
  isModalPlayer?: boolean;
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
      autoPlay = false,
      loop = true,
      muted: mutedProp,
      playsInline = true,
      showFullscreen = false,
      isModalPlayer = false,
      style,
    },
    ref
  ) => {
    const localRef = useRef<HTMLVideoElement>(null);
    const hideBadgeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    const [currentTime, setCurrentTime] = useState(0);
    const [duration, setDuration] = useState(0);
    const [isPlayingState, setIsPlayingState] = useState(false);
    const [isMutedState, setIsMutedState] = useState<boolean>(
      mutedProp !== undefined ? mutedProp : globalMuted
    );
    const [isBuffering, setIsBuffering] = useState(false);
    const [showControls, setShowControls] = useState(false);
    const [showCenterBadge, setShowCenterBadge] = useState(false);
    const [hasError, setHasError] = useState(false);

    const compatibleSrc = useMemo(() => getCompatibleVideoUrl(src), [src]);
    const posterSrc = useMemo(() => getVideoPosterUrl(src), [src]);

    useImperativeHandle(ref, () => localRef.current as HTMLVideoElement, []);

    // Sync with global mute preference when muted prop isn't forced
    useEffect(() => {
      if (mutedProp !== undefined) {
        setIsMutedState(mutedProp);
        return;
      }
      const listener = (m: boolean) => setIsMutedState(m);
      muteListeners.add(listener);
      return () => {
        muteListeners.delete(listener);
      };
    }, [mutedProp]);

    // Keep DOM video.muted synced
    useEffect(() => {
      if (localRef.current) {
        localRef.current.muted = isMutedState;
      }
    }, [isMutedState]);

    // Set initial playback timestamp when provided (e.g. opening modal from feed)
    useEffect(() => {
      setHasError(false);
      if (localRef.current && initialTime > 0) {
        localRef.current.currentTime = initialTime;
        setCurrentTime(initialTime);
      }
    }, [initialTime, compatibleSrc]);

    // Handle universal autoplay cleanly with automatic muted fallback if browser blocks audio
    useEffect(() => {
      const video = localRef.current;
      if (!video) return;
      if (!isModalPlayer && modalLockCount > 0) {
        if (!video.paused) {
          video.pause();
        }
        return;
      }
      if (autoPlay && !video.dataset.userPaused) {
        const playPromise = video.play();
        if (playPromise !== undefined) {
          playPromise.catch(() => {
            video.muted = true;
            setIsMutedState(true);
            video.play().catch(() => {
              // Ignore if not yet ready or blocked
            });
          });
        }
      } else if (!autoPlay && !video.paused) {
        video.pause();
      }
    }, [autoPlay, compatibleSrc, isModalPlayer]);

    // Subscribe feed videos to modal lock so background videos pause when modal/story opens & sync back on close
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
            video.play().catch(() => {
              video.muted = true;
              setIsMutedState(true);
              video.play().catch(() => {});
            });
          }
        }
      };
      modalLockListeners.add(listener);
      return () => {
        modalLockListeners.delete(listener);
      };
    }, [isModalPlayer, compatibleSrc, autoPlay]);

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

    const togglePlayPause = useCallback(
      (e?: React.MouseEvent) => {
        e?.stopPropagation();
        const video = localRef.current;
        if (!video) return;

        if (video.paused) {
          delete video.dataset.userPaused;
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
      [flashCenterBadge]
    );

    const toggleMute = useCallback(
      (e: React.MouseEvent) => {
        e.stopPropagation();
        const nextMuted = !isMutedState;
        if (localRef.current) {
          localRef.current.muted = nextMuted;
        }
        setIsMutedState(nextMuted);
        setGlobalMutedState(nextMuted);
      },
      [isMutedState]
    );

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
        className={styles.videoContainer}
        onClick={onClick || togglePlayPause}
        onMouseEnter={() => setShowControls(true)}
        onMouseLeave={() => setShowControls(false)}
      >
        <video
          ref={localRef}
          src={compatibleSrc}
          poster={posterSrc}
          data-modal-player={isModalPlayer ? "true" : undefined}
          className={className ? `${styles.video} ${className}` : styles.video}
          style={{ objectFit, ...style }}
          muted={isMutedState}
          loop={loop}
          playsInline={playsInline}
          preload="metadata"
          onClick={togglePlayPause}
          onTimeUpdate={() => {
            if (localRef.current) {
              const t = localRef.current.currentTime;
              setCurrentTime(t);
              if (isModalPlayer) {
                activeModalPlayback = { src: compatibleSrc, currentTime: t };
              }
            }
          }}
          onLoadedMetadata={(e) => {
            if (localRef.current) {
              setDuration(localRef.current.duration);
            }
            setIsBuffering(false);
            onLoadedMetadata?.(e);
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
            setHasError(true);
          }}
        />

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
            <div className={styles.centerBadge}>
              {isPlayingState ? (
                <BsPauseFill className={styles.centerIcon} />
              ) : (
                <HiMiniPlay className={styles.centerIcon} style={{ marginLeft: 3 }} />
              )}
            </div>
          </div>
        )}

        {caption && <div className={styles.caption}>{caption}</div>}

        {/* Mute / Unmute circular button (Instagram-style bottom-right) */}
        <button
          type="button"
          onClick={toggleMute}
          className={styles.muteButton}
          aria-label={isMutedState ? "Bật âm thanh" : "Tắt âm thanh"}
        >
          {isMutedState ? <VolumeX size={16} /> : <Volume2 size={16} />}
        </button>

        {/* Sleek bottom scrub bar shown on hover or while paused */}
        {(showControls || !isPlayingState) && duration > 0 && (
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
