import React from "react";
import { useRouter } from "next/navigation";
import { Swiper, SwiperSlide } from "swiper/react";
import {
  X,
  Volume2,
  VolumeX,
  Pause,
  Play,
  Music,
  Loader2,
} from "lucide-react";
import Image from "next/image";
import ViewStory from "./ViewStory";
import InputStory from "./StoryInput";
import IgSlideArrow from "@/components/IgSlideArrow";
import styles from "./StoryModal.module.scss";
import SwiperCore from "swiper";
import { useAdaptiveBackground } from "@/app/hooks/useAdaptiveBackground";
import { timeStory } from "@/app/hooks/useTimeStory";
import { useUser } from "@/app/hooks/useUser";
import {
  getSessionUserId,
  getSessionUsername,
  hasClientAuthSession,
} from "@/utils/authSession";
import IsProfile from "@/components/isProfile";
import { sendMessage as sendMessageApi } from "@/server/messenger";
import { socketService } from "@/server/socket";
import ViewStoryUi from "@/app/ui/ViewStoryUi/index";
import { USERNAME_ADMIN } from "@/admin/user";
import { getCompatibleVideoUrl, getVideoPosterUrl } from "@/utils/mediaUrl";
import {
  claimStoryVideo,
  releaseStoryVideo,
} from "@/utils/iosVideoPool";
import AmbientGlow from "@/components/AmbientGlow";
import type { StoryMusicInfo } from "@/types/story.type";

interface StoryPooledVideoHostProps {
  storyId: string;
  src: string;
  poster?: string;
  muted: boolean;
  fitClass: string;
  setVideoRef: React.Dispatch<React.SetStateAction<HTMLVideoElement | null>>;
  onLoadedMetadata: (video: HTMLVideoElement) => void;
  onEnded: () => void;
}

function StoryPooledVideoHost({
  storyId,
  src,
  poster,
  muted,
  fitClass,
  setVideoRef,
  onLoadedMetadata,
  onEnded,
}: StoryPooledVideoHostProps) {
  const hostRef = React.useRef<HTMLDivElement | null>(null);
  const onLoadedMetadataRef = React.useRef(onLoadedMetadata);
  onLoadedMetadataRef.current = onLoadedMetadata;
  const onEndedRef = React.useRef(onEnded);
  onEndedRef.current = onEnded;
  const setVideoRefRef = React.useRef(setVideoRef);
  setVideoRefRef.current = setVideoRef;
  const fitClassRef = React.useRef(fitClass);
  fitClassRef.current = fitClass;
  const mutedRef = React.useRef(muted);
  mutedRef.current = muted;
  const videoNodeRef = React.useRef<HTMLVideoElement | null>(null);

  React.useLayoutEffect(() => {
    const host = hostRef.current;
    if (!host || !src) return;

    const ownerId = `story:${storyId}`;
    let disposed = false;

    const handleReleased = () => {
      if (disposed) return;
      disposed = true;
      const active = videoNodeRef.current;
      if (active) {
        try {
          active.pause();
          active.muted = true;
        } catch {
          // Ignore pause errors
        }
      }
      videoNodeRef.current = null;
      setVideoRefRef.current((prev) => (prev === video ? null : prev));
    };

    const video = claimStoryVideo(ownerId, host, handleReleased, src);
    if (!video) return;
    videoNodeRef.current = video;

    video.className = `relative z-[1] w-full h-full ${fitClassRef.current} select-none pointer-events-none`;
    video.controls = false;
    video.setAttribute(
      "controlsList",
      "nodownload noplaybackrate noremoteplayback"
    );
    video.disablePictureInPicture = true;
    video.setAttribute("disableRemotePlayback", "true");
    video.draggable = false;
    video.playsInline = true;
    video.setAttribute("playsinline", "true");
    video.setAttribute("webkit-playsinline", "true");
    video.preload = "auto";
    video.loop = false;
    video.muted = mutedRef.current;
    if (poster) {
      video.poster = poster;
    } else {
      video.removeAttribute("poster");
    }
    if (src.startsWith("http")) {
      video.crossOrigin = "anonymous";
    } else {
      video.removeAttribute("crossorigin");
    }

    const handleMeta = () => {
      if (disposed) return;
      if (video.videoWidth > 0 && video.videoHeight > 0) {
        onLoadedMetadataRef.current(video);
      }
    };
    const handleEnded = () => {
      if (disposed) return;
      onEndedRef.current();
    };

    video.addEventListener("loadedmetadata", handleMeta);
    video.addEventListener("ended", handleEnded);

    const srcChanged = video.dataset.poolSrc !== src || Boolean(video.error);
    if (srcChanged) {
      video.pause();
      video.dataset.poolSrc = src;
      video.src = src;
      video.load();
    } else {
      // Pre-warmed standby slot hit! Reset to 0 if ended or previously played past start
      if (video.ended || video.currentTime > 0.25) {
        try {
          video.currentTime = 0;
        } catch {
          // Ignore seek before ready
        }
      }
      if (video.videoWidth > 0 && video.videoHeight > 0) {
        onLoadedMetadataRef.current(video);
      }
    }

    setVideoRefRef.current(video);

    return () => {
      disposed = true;
      video.removeEventListener("loadedmetadata", handleMeta);
      video.removeEventListener("ended", handleEnded);
      try {
        video.pause();
        video.muted = true;
      } catch {
        // Ignore pause errors
      }
      videoNodeRef.current = null;
      releaseStoryVideo(ownerId);
      setVideoRefRef.current((prev) => (prev === video ? null : prev));
    };
  }, [storyId, src, poster]);

  React.useEffect(() => {
    const video = videoNodeRef.current;
    if (video) {
      video.className = `relative z-[1] w-full h-full ${fitClass} select-none pointer-events-none`;
    }
  }, [fitClass]);

  return (
    <div
      ref={hostRef}
      className="relative z-[1] w-full h-full select-none pointer-events-none"
      onContextMenu={(e) => e.preventDefault()}
      onDragStart={(e) => e.preventDefault()}
    />
  );
}

interface Author {
  _id: string;
  username: string;
  profilePicture?: string;
  checkMark?: boolean;
}

interface Story {
  _id: string;
  mediaUrl: string;
  mediaType: "image" | "video";
  audioUrl?: string;
  audioStart?: number;
  createdAt: string;
  expiresAt?: string;
  audioDuration?: number;
  videoDuration?: number;
  muteOriginalAudio?: boolean;
  musicInfo?: StoryMusicInfo | null;
  showMusicCard?: boolean;
  captionPos?: { x: number; y: number } | null;
  caption?: string;
  hasAudio?: boolean;
}

interface Viewer {
  _id: string;
  username: string;
  fullName: string;
  profilePicture?: string;
  viewedAt: string;
}

function getStoryMediaFit(
  width: number,
  height: number,
  isMobileViewport: boolean
): "object-contain" | "object-cover" {
  if (!width || !height) return "object-cover";
  const ratio = width / height;
  // On mobile/responsive viewports, ANY vertical/portrait story (height > width) fills full height edge-to-edge
  if (isMobileViewport) {
    return ratio < 1 ? "object-cover" : "object-contain";
  }
  // On desktop, cover vertical stories (9:16, 2:3, 3:4, 4:5); contain square/landscape cleanly
  return ratio > 0.85 ? "object-contain" : "object-cover";
}

interface AuthorPreview {
  author: Author;
  story: Story;
}

interface StoryUiProps {
  author: Author;
  stories: Story[];
  current: number;
  progress: number;
  isMuted: boolean;
  isPlaying: boolean;
  onViewersOpenChange?: (open: boolean) => void;
  isBuffering: boolean;
  hasPrev: boolean;
  hasNext: boolean;
  onClose: () => void;
  prevStory: () => void;
  nextStory: () => void;
  setIsMuted: React.Dispatch<React.SetStateAction<boolean>>;
  setIsPlaying: React.Dispatch<React.SetStateAction<boolean>>;
  initialIndex: number;
  leadOffset?: number;
  prevAuthorPreview?: AuthorPreview | null;
  nextAuthorPreview?: AuthorPreview | null;
  swiperRef: React.MutableRefObject<SwiperCore | null>;
  handleSlideChange: (swiper: SwiperCore) => void;
  handleSlideChangeTransitionEnd?: (swiper: SwiperCore) => void;
  storyFitStyles: Record<string, "object-contain" | "object-cover">;
  setStoryFitStyles: React.Dispatch<
    React.SetStateAction<Record<string, "object-contain" | "object-cover">>
  >;
  activeVideoEl: HTMLVideoElement | null;
  setVideoRef: React.Dispatch<React.SetStateAction<HTMLVideoElement | null>>;
  uniqueViewerCount: number;
}

const StoryUi: React.FC<StoryUiProps> = ({
  author,
  stories,
  current,
  progress,
  isMuted,
  isPlaying,
  onViewersOpenChange,
  isBuffering,
  hasPrev,
  hasNext,
  onClose,
  prevStory,
  nextStory,
  setIsMuted,
  setIsPlaying,
  initialIndex,
  leadOffset = 0,
  prevAuthorPreview = null,
  nextAuthorPreview = null,
  swiperRef,
  handleSlideChange,
  handleSlideChangeTransitionEnd,
  storyFitStyles,
  setStoryFitStyles,
  activeVideoEl,
  setVideoRef,
  uniqueViewerCount,
}) => {
  const router = useRouter();
  const story = stories[current];
  const { getSlideBackground } = useAdaptiveBackground(stories, current);
  const [message, setMessage] = React.useState("");
  const [sending, setSending] = React.useState(false);
  const sendingRef = React.useRef(false);
  const heartSendingRef = React.useRef<Record<string, boolean>>({});
  const [likedStories, setLikedStories] = React.useState<Record<string, boolean>>({});
  const [feedbackToast, setFeedbackToast] = React.useState<string | null>(null);
  const [tapPlayFeedback, setTapPlayFeedback] = React.useState<
    "play" | "pause" | null
  >(null);
  const toastTimerRef = React.useRef<number | null>(null);
  const tapFeedbackTimerRef = React.useRef<number | null>(null);
  const [showViewers, setShowViewers] = React.useState(false);
  const [isMobile, setIsMobile] = React.useState(false);
  const [viewportWidth, setViewportWidth] = React.useState(1440);
  const [viewportHeight, setViewportHeight] = React.useState(900);
  const [viewersByStory, setViewersByStory] = React.useState<
    Record<string, Viewer[]>
  >({});
  const [mediaDims, setMediaDims] = React.useState<
    Record<string, { w: number; h: number }>
  >({});
  const mediaDimsRef = React.useRef<Record<string, { w: number; h: number }>>({});
  const pointerDownRef = React.useRef<{
    x: number;
    y: number;
    time: number;
    slideAtStart: number;
  } | null>(null);
  // Track index at touch start so edge-swiping past first/last slide jumps cleanly to prev/next author
  const touchStartSlideRef = React.useRef<number>(current + leadOffset);
  const stageRef = React.useRef<HTMLDivElement | null>(null);
  const mediaWrapRef = React.useRef<HTMLDivElement | null>(null);

  React.useEffect(() => {
    const checkMobile = () => {
      const nextMobile = window.innerWidth <= 768;
      setIsMobile(nextMobile);
      setViewportWidth(window.innerWidth);
      setViewportHeight(window.innerHeight);
      // Re-evaluate portrait full-height fit whenever viewport crosses responsive breakpoint
      const entries = Object.entries(mediaDimsRef.current);
      if (entries.length > 0) {
        setStoryFitStyles((prev) => {
          const updated = { ...prev };
          for (const [id, dim] of entries) {
            updated[id] = getStoryMediaFit(dim.w, dim.h, nextMobile);
          }
          return updated;
        });
      }
    };
    checkMobile();
    window.addEventListener("resize", checkMobile);
    return () => window.removeEventListener("resize", checkMobile);
  }, [setStoryFitStyles]);

  const { user } = useUser();
  const userId =
    user?.id ||
    user?._id ||
    (typeof window !== "undefined" ? getSessionUserId() : null);
  const currentUsername =
    user?.username ||
    (typeof window !== "undefined" ? getSessionUsername() : null);
  const receiverId = author._id;
  const isOwner = Boolean(
    (userId && author._id && userId === author._id) ||
      (currentUsername && author.username && currentUsername === author.username)
  );
  const canShowViewers = isOwner && showViewers;
  const viewers = React.useMemo(
    () => (isOwner && story?._id ? viewersByStory[story._id] || [] : []),
    [isOwner, story?._id, viewersByStory]
  );

  // Immediately close viewers sheet/panel and clear viewer state whenever switching to another user's story
  React.useEffect(() => {
    if (!isOwner) {
      setShowViewers(false);
      setViewersByStory({});
    }
  }, [isOwner, author._id]);

  React.useEffect(() => {
    onViewersOpenChange?.(canShowViewers);
    return () => {
      onViewersOpenChange?.(false);
    };
  }, [canShowViewers, onViewersOpenChange]);

  const showFeedback = React.useCallback((text: string) => {
    setFeedbackToast(text);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => {
      setFeedbackToast(null);
    }, 1800);
  }, []);

  React.useEffect(() => {
    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
      if (tapFeedbackTimerRef.current) {
        window.clearTimeout(tapFeedbackTimerRef.current);
      }
    };
  }, []);

  const ensureStoryAuth = React.useCallback(() => {
    if (userId || hasClientAuthSession()) return true;
    onClose();
    router.push("/accounts/login");
    return false;
  }, [userId, onClose, router]);

  const handleSendMessage = async () => {
    if (!ensureStoryAuth()) return;
    const trimmed = message.trim();
    if (!trimmed || !userId || !receiverId || sendingRef.current) return;
    sendingRef.current = true;
    setSending(true);
    setMessage("");
    try {
      const storyMedia = story?.mediaUrl
        ? {
            mediaUrl: story.mediaUrl,
            mediaType: story.mediaType,
            storyId: story._id,
            authorId: author._id,
            authorUsername: author.username,
            reaction: false,
          }
        : undefined;
      await sendMessageApi(
        receiverId,
        trimmed,
        undefined,
        undefined,
        storyMedia
      );
      showFeedback("Đã gửi tin nhắn");
    } catch {
      setMessage((prev) => prev || trimmed);
      showFeedback("Không thể gửi tin nhắn lúc này");
    } finally {
      sendingRef.current = false;
      setSending(false);
    }
  };

  // Thả tim Story -> gửi tin nhắn chứa ❤️ kèm video/ảnh Story đó qua Messenger
  const handleHeartStory = async () => {
    if (!ensureStoryAuth()) return;
    if (!story?._id) return;
    const storyId = story._id;
    const nextLiked = !likedStories[storyId];
    setLikedStories((prev) => ({ ...prev, [storyId]: nextLiked }));
    if (!nextLiked || !userId || !receiverId || heartSendingRef.current[storyId]) {
      return;
    }

    heartSendingRef.current[storyId] = true;
    showFeedback("Đã gửi ❤️ vào tin nhắn");
    try {
      const storyMedia = story.mediaUrl
        ? {
            mediaUrl: story.mediaUrl,
            mediaType: story.mediaType,
            storyId,
            authorId: author._id,
            authorUsername: author.username,
            reaction: true,
          }
        : undefined;
      await sendMessageApi(
        receiverId,
        "❤️",
        undefined,
        undefined,
        storyMedia
      );
    } catch {
      // Keep optimistic heart UI even if offline
    } finally {
      heartSendingRef.current[storyId] = false;
    }
  };

  const handleKeyPress = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      if (e.nativeEvent.isComposing || e.keyCode === 229) return;
      e.preventDefault();
      void handleSendMessage();
    }
  };

  React.useEffect(() => {
    if (!isOwner || !showViewers || !story?._id) return;
    const activeStoryId = story._id;
    const handleViewed = (data: { storyId: string; viewers: Viewer[] }) => {
      if (data && data.storyId === activeStoryId && Array.isArray(data.viewers)) {
        setViewersByStory((prev) => ({
          ...prev,
          [activeStoryId]: data.viewers,
        }));
      }
    };
    socketService.onStoryViewed(handleViewed);
    if (userId && typeof userId === "string") {
      socketService.emitStoryView({ storyId: activeStoryId, userId });
    }
    return () => {
      socketService.offStoryViewed(handleViewed);
    };
  }, [isOwner, showViewers, story?._id, userId]);

  // Clicking backdrop outside the Story card closes desktop side viewers panel if open, otherwise jumps to prev/next story
  const handleBackdropClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (e.target !== e.currentTarget) return;
    if (canShowViewers) {
      setShowViewers(false);
      return;
    }
    const midX = window.innerWidth / 2;
    if (e.clientX < midX) {
      if (hasPrev) prevStory();
      else nextStory();
    } else {
      nextStory();
    }
  };

  // Prevent right-click / copy / drag everywhere except inside reply text input
  const blockMediaProtection = (e: React.SyntheticEvent) => {
    if (
      e.target instanceof HTMLInputElement ||
      e.target instanceof HTMLTextAreaElement
    ) {
      return;
    }
    e.preventDefault();
  };

  // Quick tap left/right OR horizontal swipe/drag on card (works identically on PC mouse & iOS/Android touch!)
  const handleCardPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest("button, input, textarea, a")) return;
    pointerDownRef.current = {
      x: e.clientX,
      y: e.clientY,
      time: Date.now(),
      slideAtStart: current + leadOffset,
    };
  };

  const handleCardPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const start = pointerDownRef.current;
    pointerDownRef.current = null;
    if (!start) return;
    if ((e.target as HTMLElement).closest("button, input, textarea, a")) return;

    const signedDx = e.clientX - start.x;
    const absDx = Math.abs(signedDx);
    const absDy = Math.abs(e.clientY - start.y);
    const pressMs = Date.now() - start.time;

    // Plain tap/click on Story media toggles Play / Pause cleanly
    if (absDx < 10 && absDy < 10 && pressMs < 350) {
      const nextPlaying = !isPlaying;
      setIsPlaying(nextPlaying);
      setTapPlayFeedback(nextPlaying ? "play" : "pause");
      if (tapFeedbackTimerRef.current) {
        window.clearTimeout(tapFeedbackTimerRef.current);
      }
      tapFeedbackTimerRef.current = window.setTimeout(() => {
        setTapPlayFeedback(null);
      }, 560);
      return;
    }

    // Horizontal swipe/drag inside the card switches slides or authors.
    if (absDx >= 42 && absDx > absDy * 1.15) {
      window.setTimeout(() => {
        const swiperIdx = swiperRef.current?.activeIndex;
        if (swiperIdx === undefined || swiperIdx === start.slideAtStart) {
          if (signedDx < -42) {
            nextStory();
          } else if (signedDx > 42 && hasPrev) {
            prevStory();
          }
        }
      }, 30);
    }
  };

  // Handle Swiper edge-swipe so swiping past last/first slide advances smoothly to NEXT/PREV author
  // instead of rubber-banding back to the old slide!
  const handleSwiperTouchStart = (swiper: SwiperCore) => {
    touchStartSlideRef.current = swiper.activeIndex;
  };

  const handleSwiperTouchEnd = (swiper: SwiperCore) => {
    const diff = swiper.touches?.diff ?? 0;
    const startIdx = touchStartSlideRef.current;
    const swipeThreshold = 42;
    const lastRealSwiperIdx = leadOffset + stories.length - 1;

    if (
      !nextAuthorPreview?.story &&
      startIdx === lastRealSwiperIdx &&
      swiper.activeIndex === lastRealSwiperIdx &&
      diff < -swipeThreshold
    ) {
      nextStory();
      return;
    }

    if (
      !prevAuthorPreview?.story &&
      startIdx === leadOffset &&
      swiper.activeIndex === leadOffset &&
      diff > swipeThreshold
    ) {
      if (hasPrev) {
        prevStory();
      }
    }
  };

  const isVideoStory = story?.mediaType === "video";
  const activeDims = story?._id ? mediaDims[story._id] : undefined;
  const activeRatio =
    activeDims && activeDims.h > 0 ? activeDims.w / activeDims.h : null;
  const isLandscapeOnDesktop = Boolean(
    !isMobile && activeRatio && activeRatio > 1.12
  );
  const wideDesktop = isLandscapeOnDesktop;
  const useDesktopSidePanel = !isMobile;

  const landscapeStageStyle = React.useMemo<React.CSSProperties | undefined>(() => {
    if (!wideDesktop || !activeRatio) return undefined;
    const clampedRatio = Math.max(1.2, Math.min(2.15, activeRatio));
    // Keep horizontal stories crisp inside a safe resolution-aware ceiling so low/mid-res videos never upscale & pixelate on large monitors
    const viewportCap = canShowViewers
      ? Math.min(620, Math.max(420, viewportWidth - 560))
      : Math.min(680, Math.round(viewportWidth * 0.56), Math.max(420, viewportWidth - 160));
    const nativeSafeWidth = activeDims?.w
      ? Math.max(440, Math.round(activeDims.w))
      : viewportCap;
    const maxCardWidth = Math.min(viewportCap, nativeSafeWidth);
    const cardHeight = Math.min(860, Math.max(420, viewportHeight - 28));
    const availableMediaHeight = Math.max(240, cardHeight - 160);
    const nativeSafeHeight = activeDims?.h
      ? Math.max(260, Math.round(activeDims.h * 1.05))
      : availableMediaHeight;
    const safeMediaHeight = Math.min(availableMediaHeight, nativeSafeHeight);
    const idealWidth = Math.round(safeMediaHeight * clampedRatio);
    const minCardWidth = Math.min(420, maxCardWidth);
    const cardWidth = Math.max(minCardWidth, Math.min(idealWidth, maxCardWidth));
    return {
      width: `${cardWidth}px`,
      maxWidth: `${maxCardWidth}px`,
    };
  }, [wideDesktop, activeRatio, activeDims?.w, activeDims?.h, canShowViewers, viewportWidth, viewportHeight]);

  // Keep Swiper slide widths & translate offset strictly synchronized whenever the Story card resizes
  // (e.g. portrait -> landscape expansion or opening/closing desktop viewers panel) so adjacent slides never peek in.
  const syncSwiperLayout = React.useCallback(() => {
    const sw = swiperRef.current;
    if (!sw || sw.destroyed) return;
    sw.updateSize();
    sw.updateSlides();
    sw.updateProgress();
    sw.updateSlidesClasses();
    sw.slideTo(sw.activeIndex, 0, false);
  }, [swiperRef]);

  React.useEffect(() => {
    const el = mediaWrapRef.current;
    const stageEl = stageRef.current;
    const onTransitionEnd = (e: TransitionEvent) => {
      if (e.propertyName === "width" || e.propertyName === "max-width") {
        syncSwiperLayout();
      }
    };
    stageEl?.addEventListener("transitionend", onTransitionEnd);

    let ro: ResizeObserver | null = null;
    if (el && typeof ResizeObserver !== "undefined") {
      ro = new ResizeObserver(() => {
        syncSwiperLayout();
      });
      ro.observe(el);
    }

    return () => {
      stageEl?.removeEventListener("transitionend", onTransitionEnd);
      ro?.disconnect();
    };
  }, [syncSwiperLayout, wideDesktop]);

  React.useLayoutEffect(() => {
    syncSwiperLayout();
    const raf = window.requestAnimationFrame(syncSwiperLayout);
    return () => window.cancelAnimationFrame(raf);
  }, [syncSwiperLayout, wideDesktop, canShowViewers, landscapeStageStyle]);

  const viewerSheet = canShowViewers && (
    <ViewStoryUi
      sidePanel={useDesktopSidePanel}
      onClose={() => setShowViewers(false)}
      viewers={viewers}
      stories={stories}
      currentIndex={current}
      onSelectStory={(idx) => swiperRef.current?.slideTo(idx + leadOffset)}
    />
  );

  return (
    <div
      className={`fixed inset-0 z-[1150] flex flex-col items-center justify-center w-screen h-[100dvh] overflow-hidden ${styles.storyRoot} ${
        isOwner ? styles.container : styles.containerStory
      }`}
      style={{
        backdropFilter: "blur(26px) saturate(1.15)",
        WebkitBackdropFilter: "blur(26px) saturate(1.15)",
      }}
      onClick={handleBackdropClick}
      onContextMenu={blockMediaProtection}
      onCopy={blockMediaProtection}
      onDragStart={blockMediaProtection}
    >
      {/* Top-right Close button (desktop) */}
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onClose();
        }}
        aria-label="Đóng tin"
        className="hidden min-[769px]:flex fixed top-5 right-6 z-40 w-10 h-10 items-center justify-center rounded-full bg-white/10 hover:bg-white/20 text-white transition-colors cursor-pointer"
      >
        <X className="w-5 h-5" />
      </button>

      {/* Main full-height stage */}
      <div
        onClick={handleBackdropClick}
        className="flex items-center justify-center w-full flex-1 min-h-0 relative px-4 max-[768px]:px-0"
      >
        {/* Centered Stage Row — places side viewers panel beside desktop story (both portrait & wide) cleanly past arrows */}
        <div
          onClick={handleBackdropClick}
          className={useDesktopSidePanel ? styles.desktopLayoutRow : styles.defaultStageRow}
        >
        <div
          ref={stageRef}
          className={`${styles.storyStage} ${
            isLandscapeOnDesktop ? styles.storyStageLandscape : ""
          } ${wideDesktop ? styles.wideStoryDesktop : ""}`}
          style={landscapeStageStyle}
        >
          {/* Dedicated wider Story AmbientGlow: lush 2-side + bottom + 4-corner cinema wash */}
          {isVideoStory && (
            <AmbientGlow
              src={story.mediaUrl}
              type="video"
              videoElement={activeVideoEl}
              variant="story"
              active={isPlaying || Boolean(activeVideoEl)}
            />
          )}

          {/* Unified Instagram 24x24 Left toggle */}
          <IgSlideArrow
            direction="prev"
            onClick={(e) => {
              e.stopPropagation();
              prevStory();
            }}
            disabled={!hasPrev}
            ariaLabel="Tin trước"
            className={`${styles.navToggle} ${styles.navPrev}`}
          />

          {/* Unified Instagram 24x24 Right toggle */}
          <IgSlideArrow
            direction="next"
            onClick={(e) => {
              e.stopPropagation();
              nextStory();
            }}
            disabled={!hasNext && current >= stories.length - 1 && false}
            ariaLabel="Tin tiếp theo"
            className={`${styles.navToggle} ${styles.navNext}`}
          />

          {/* Persistent 9:16 Full-Height Story Card — never remounts when switching authors */}
          <div
            onPointerDown={handleCardPointerDown}
            onPointerUp={handleCardPointerUp}
            onContextMenu={blockMediaProtection}
            onDragStart={blockMediaProtection}
            onCopy={blockMediaProtection}
            className={styles.storyCard}
          >
            {/* Progress bars & Header (separated above video on wide desktop, floating overlay on portrait & mobile) */}
            {wideDesktop ? (
              <div className={styles.wideTopBar}>
                <div className={styles.progressBar}>
                  {stories.map((s, idx) => (
                    <div
                      key={`${s._id}-${idx}`}
                      className="flex-1 h-[2.5px] bg-white/30 rounded-full relative overflow-hidden"
                    >
                      <div
                        className="h-full bg-white rounded-full absolute left-0 top-0"
                        style={{
                          width:
                            idx < current
                              ? "100%"
                              : idx === current
                              ? `${progress}%`
                              : "0%",
                          transition: "none",
                        }}
                      />
                    </div>
                  ))}
                </div>

                <div className={styles.header}>
                  <div className={styles.authorInfo}>
                    <Image
                      src={author.profilePicture || "/api/placeholder/40/40"}
                      alt={author.username}
                      width={34}
                      height={34}
                      draggable={false}
                      className="w-[34px] h-[34px] rounded-full object-cover border border-white/20 shrink-0 pointer-events-none"
                    />
                    <div className="flex flex-col min-w-0">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="text-white font-semibold text-sm truncate flex items-center gap-1">
                          {author.username}
                          {author.checkMark && (
                            <svg
                              aria-label="Đã xác minh"
                              fill="#0095F6"
                              height="12"
                              role="img"
                              viewBox="0 0 40 40"
                              width="12"
                              className="shrink-0"
                            >
                              <title>Đã xác minh</title>
                              <path
                                d="M19.998 3.094 14.638 0l-2.972 5.15H5.432v6.354L0 14.64 3.094 20 0 25.359l5.432 3.137v5.905h5.975L14.638 40l5.36-3.094L25.358 40l3.232-5.6h6.162v-6.01L40 25.359 36.905 20 40 14.641l-5.248-3.03v-6.46h-6.419L25.358 0l-5.36 3.094Zm7.415 11.225 2.254 2.287-11.43 11.5-6.835-6.93 2.244-2.258 4.587 4.581 9.18-9.18Z"
                                fillRule="evenodd"
                              />
                            </svg>
                          )}
                        </span>
                        <span className="text-xs text-white/70 shrink-0">
                          {author.username === USERNAME_ADMIN ||
                          (story?.expiresAt &&
                            new Date(story.expiresAt).getFullYear() >= 2090)
                            ? "vĩnh viễn"
                            : story?.createdAt
                            ? timeStory(story.createdAt)
                            : ""}
                        </span>
                      </div>

                      {story?.musicInfo?.nameMusic &&
                        story.showMusicCard !== false && (
                        <span className="text-[11px] text-white/85 flex items-center gap-1 truncate mt-0.5">
                          <Music className="w-3 h-3 shrink-0" />
                          <span className="truncate">
                            {story.musicInfo.nameMusic}
                            {story.musicInfo.author
                              ? ` · ${story.musicInfo.author}`
                              : ""}
                          </span>
                        </span>
                      )}
                    </div>
                  </div>

                  <div className={styles.controls}>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setIsMuted((m) => !m);
                      }}
                      aria-label={isMuted ? "Bật âm thanh" : "Tắt âm thanh"}
                      className={styles.controlBtn}
                    >
                      {isMuted ? (
                        <VolumeX className="w-[18px] h-[18px] text-white" />
                      ) : (
                        <Volume2 className="w-[18px] h-[18px] text-white" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setIsPlaying((p) => !p);
                      }}
                      aria-label={isPlaying ? "Tạm dừng" : "Phát tiếp"}
                      className={styles.controlBtn}
                    >
                      {isPlaying ? (
                        <Pause className="w-[18px] h-[18px] text-white" />
                      ) : (
                        <Play className="w-[18px] h-[18px] text-white ml-0.5" />
                      )}
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <>
                <div className={styles.progressBar}>
                  {stories.map((s, idx) => (
                    <div
                      key={`${s._id}-${idx}`}
                      className="flex-1 h-[2.5px] bg-white/30 rounded-full relative overflow-hidden"
                    >
                      <div
                        className="h-full bg-white rounded-full absolute left-0 top-0"
                        style={{
                          width:
                            idx < current
                              ? "100%"
                              : idx === current
                              ? `${progress}%`
                              : "0%",
                          transition: "none",
                        }}
                      />
                    </div>
                  ))}
                </div>

                {/* Top gradient scrim */}
                <div className="absolute top-0 left-0 w-full h-32 bg-gradient-to-b from-black/72 via-black/35 to-transparent z-10 pointer-events-none" />

                {/* Header */}
                <div className={styles.header}>
                  <div className={styles.authorInfo}>
                    <Image
                      src={author.profilePicture || "/api/placeholder/40/40"}
                      alt={author.username}
                      width={34}
                      height={34}
                      draggable={false}
                      className="w-[34px] h-[34px] rounded-full object-cover border border-white/20 shrink-0 pointer-events-none"
                    />
                    <div className="flex flex-col min-w-0">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="text-white font-semibold text-sm truncate flex items-center gap-1">
                          {author.username}
                          {author.checkMark && (
                            <svg
                              aria-label="Đã xác minh"
                              fill="#0095F6"
                              height="12"
                              role="img"
                              viewBox="0 0 40 40"
                              width="12"
                              className="shrink-0"
                            >
                              <title>Đã xác minh</title>
                              <path
                                d="M19.998 3.094 14.638 0l-2.972 5.15H5.432v6.354L0 14.64 3.094 20 0 25.359l5.432 3.137v5.905h5.975L14.638 40l5.36-3.094L25.358 40l3.232-5.6h6.162v-6.01L40 25.359 36.905 20 40 14.641l-5.248-3.03v-6.46h-6.419L25.358 0l-5.36 3.094Zm7.415 11.225 2.254 2.287-11.43 11.5-6.835-6.93 2.244-2.258 4.587 4.581 9.18-9.18Z"
                                fillRule="evenodd"
                              />
                            </svg>
                          )}
                        </span>
                        <span className="text-xs text-white/70 shrink-0">
                          {author.username === USERNAME_ADMIN ||
                          (story?.expiresAt &&
                            new Date(story.expiresAt).getFullYear() >= 2090)
                            ? "vĩnh viễn"
                            : story?.createdAt
                            ? timeStory(story.createdAt)
                            : ""}
                        </span>
                      </div>

                      {story?.musicInfo?.nameMusic &&
                        story.showMusicCard !== false && (
                        <span className="text-[11px] text-white/85 flex items-center gap-1 truncate mt-0.5">
                          <Music className="w-3 h-3 shrink-0" />
                          <span className="truncate">
                            {story.musicInfo.nameMusic}
                            {story.musicInfo.author
                              ? ` · ${story.musicInfo.author}`
                              : ""}
                          </span>
                        </span>
                      )}
                    </div>
                  </div>

                  <div className={styles.controls}>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setIsMuted((m) => !m);
                      }}
                      aria-label={isMuted ? "Bật âm thanh" : "Tắt âm thanh"}
                      className={styles.controlBtn}
                    >
                      {isMuted ? (
                        <VolumeX className="w-[18px] h-[18px] text-white" />
                      ) : (
                        <Volume2 className="w-[18px] h-[18px] text-white" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setIsPlaying((p) => !p);
                      }}
                      aria-label={isPlaying ? "Tạm dừng" : "Phát tiếp"}
                      className={styles.controlBtn}
                    >
                      {isPlaying ? (
                        <Pause className="w-[18px] h-[18px] text-white" />
                      ) : (
                        <Play className="w-[18px] h-[18px] text-white ml-0.5" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onClose();
                      }}
                      aria-label="Đóng tin"
                      className={`${styles.controlBtn} ${styles.mobileCloseBtn}`}
                    >
                      <X className="w-5 h-5 text-white" />
                    </button>
                  </div>
                </div>
              </>
            )}

            {/* Media Swiper — middle tier (100% unobstructed on wide desktop; full-card on portrait & mobile) */}
            <div
              ref={mediaWrapRef}
              className={
                wideDesktop
                  ? `${styles.wideMediaWrap} ${styles.mediaSwiperHost}`
                  : `flex-1 w-full h-full flex items-center justify-center overflow-hidden relative ${styles.mediaSwiperHost}`
              }
            >
              {/* Subtle buffering spinner */}
              {isBuffering && (
                <div className="absolute inset-0 z-20 flex items-center justify-center pointer-events-none">
                  <div className="w-10 h-10 rounded-full bg-black/45 backdrop-blur-sm flex items-center justify-center">
                    <Loader2 className="w-5 h-5 text-white animate-spin" />
                  </div>
                </div>
              )}

              {/* Tap-to-pause/play center indicator */}
              {tapPlayFeedback && (
                <div className={styles.tapPlayPulse} aria-hidden="true">
                  {tapPlayFeedback === "pause" ? (
                    <Pause className="w-7 h-7 text-white fill-white" />
                  ) : (
                    <Play className="w-7 h-7 text-white fill-white ml-0.5" />
                  )}
                </div>
              )}

              {/* Custom dragged caption stays at its exact coordinate inside the media */}
              {wideDesktop && story?.caption && story.captionPos && (
                <div
                  className="absolute z-20 pointer-events-none max-w-[84%] text-center"
                  style={{
                    left: `${Math.min(90, Math.max(10, story.captionPos.x * 100))}%`,
                    top: `${Math.min(86, Math.max(14, story.captionPos.y * 100))}%`,
                    transform: "translate(-50%, -50%)",
                  }}
                >
                  <span className="inline-block px-3.5 py-1.5 rounded-xl bg-black/55 backdrop-blur-sm text-white text-xs sm:text-sm font-medium leading-snug shadow-md">
                    {story.caption}
                  </span>
                </div>
              )}

              {wideDesktop && feedbackToast && (
                <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-30 pointer-events-none px-3.5 py-1.5 rounded-full bg-black/75 backdrop-blur-md border border-white/15 text-white text-xs font-medium shadow-lg whitespace-nowrap">
                  {feedbackToast}
                </div>
              )}
              <Swiper
                onSwiper={(swiper) => {
                  swiperRef.current = swiper;
                  window.requestAnimationFrame(syncSwiperLayout);
                }}
                initialSlide={initialIndex + leadOffset}
                slidesPerView={1}
                spaceBetween={16}
                observer={true}
                observeParents={true}
                speed={340}
                allowTouchMove={true}
                resistanceRatio={0.45}
                onSlideChange={handleSlideChange}
                onSlideChangeTransitionEnd={handleSlideChangeTransitionEnd}
                onTouchStart={handleSwiperTouchStart}
                onTouchEnd={handleSwiperTouchEnd}
                className="w-full h-full"
              >
                {leadOffset > 0 && prevAuthorPreview?.story && (
                  <SwiperSlide
                    key={`sentinel-prev-${prevAuthorPreview.author._id}-${prevAuthorPreview.story._id}`}
                    className={`flex items-center justify-center relative ${styles.slide}`}
                    style={{ backgroundColor: "#000000" }}
                  >
                    <div className="w-full h-full flex items-center justify-center bg-black relative select-none">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={
                          prevAuthorPreview.story.mediaType === "video"
                            ? getVideoPosterUrl(prevAuthorPreview.story.mediaUrl) ||
                              prevAuthorPreview.author.profilePicture ||
                              ""
                            : prevAuthorPreview.story.mediaUrl
                        }
                        alt=""
                        draggable={false}
                        className="w-full h-full object-cover pointer-events-none"
                      />
                    </div>
                  </SwiperSlide>
                )}

                {stories.map((s, idx) => {
                  const fitClassForThisSlide =
                    storyFitStyles[s._id] || "object-cover";
                  const slideBackgroundColor = getSlideBackground(
                    s._id,
                    s.mediaType
                  );
                  const isNeighborSlide = Math.abs(idx - current) === 1;
                  const posterSrc =
                    s.mediaType.startsWith("video")
                      ? getVideoPosterUrl(s.mediaUrl)
                      : "";

                  return (
                    <SwiperSlide
                      key={`${author._id}-${s._id}-slide-${idx}`}
                      className={`flex items-center justify-center relative ${styles.slide}`}
                      style={{ backgroundColor: slideBackgroundColor }}
                    >
                      {idx === current ? (
                        s.mediaType.startsWith("video") ? (
                          <div className="w-full h-full flex items-center justify-center bg-black relative select-none">
                            {/* Poster sits directly beneath <video> so frame 0 paints immediately with zero black flicker */}
                            {posterSrc && (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img
                                src={posterSrc}
                                alt=""
                                draggable={false}
                                className={`absolute inset-0 w-full h-full ${fitClassForThisSlide} pointer-events-none`}
                              />
                            )}
                            <StoryPooledVideoHost
                              key={s._id}
                              storyId={s._id}
                              src={getCompatibleVideoUrl(s.mediaUrl)}
                              poster={posterSrc}
                              muted={
                                s.audioUrl
                                  ? s.muteOriginalAudio !== false
                                  : isMuted
                              }
                              fitClass={fitClassForThisSlide}
                              setVideoRef={setVideoRef}
                              onLoadedMetadata={(video) => {
                                const dim = {
                                  w: video.videoWidth,
                                  h: video.videoHeight,
                                };
                                mediaDimsRef.current[s._id] = dim;
                                setMediaDims((prev) =>
                                  prev[s._id]?.w === dim.w &&
                                  prev[s._id]?.h === dim.h
                                    ? prev
                                    : { ...prev, [s._id]: dim }
                                );
                                const determinedFit = getStoryMediaFit(
                                  video.videoWidth,
                                  video.videoHeight,
                                  window.innerWidth <= 768
                                );
                                setStoryFitStyles((prevStyles) => ({
                                  ...prevStyles,
                                  [s._id]: determinedFit,
                                }));
                              }}
                              onEnded={() => {
                                nextStory();
                              }}
                            />
                          </div>
                        ) : (
                          <div className="w-full h-full flex items-center justify-center relative select-none overflow-hidden">
                            <Image
                              src={s.mediaUrl}
                              alt={s.caption || "story"}
                              fill
                              priority
                              draggable={false}
                              unoptimized={
                                s.mediaUrl.startsWith("data:") ||
                                s.mediaUrl.startsWith("blob:")
                              }
                              onContextMenu={(e) => e.preventDefault()}
                              onDragStart={(e) => e.preventDefault()}
                              onLoad={(e) => {
                                const img = e.currentTarget;
                                if (
                                  img.naturalWidth > 0 &&
                                  img.naturalHeight > 0
                                ) {
                                  const dim = {
                                    w: img.naturalWidth,
                                    h: img.naturalHeight,
                                  };
                                  mediaDimsRef.current[s._id] = dim;
                                  setMediaDims((prev) =>
                                    prev[s._id]?.w === dim.w &&
                                    prev[s._id]?.h === dim.h
                                      ? prev
                                      : { ...prev, [s._id]: dim }
                                  );
                                  const determinedFit = getStoryMediaFit(
                                    img.naturalWidth,
                                    img.naturalHeight,
                                    window.innerWidth <= 768
                                  );
                                  setStoryFitStyles((prevStyles) => ({
                                    ...prevStyles,
                                    [s._id]: determinedFit,
                                  }));
                                }
                              }}
                              className={`relative z-[1] ${fitClassForThisSlide} select-none pointer-events-none`}
                            />
                          </div>
                        )
                      ) : isNeighborSlide && s.mediaType.startsWith("video") ? (
                        <div className="w-full h-full flex items-center justify-center bg-black relative select-none">
                          {posterSrc && (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={posterSrc}
                              alt=""
                              draggable={false}
                              className={`w-full h-full ${fitClassForThisSlide} pointer-events-none`}
                            />
                          )}
                        </div>
                      ) : isNeighborSlide ? (
                        <div className="w-full h-full flex items-center justify-center relative select-none">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={s.mediaUrl}
                            alt=""
                            draggable={false}
                            className={`w-full h-full ${fitClassForThisSlide} pointer-events-none`}
                          />
                        </div>
                      ) : (
                        <div className="w-full h-full" />
                      )}
                    </SwiperSlide>
                  );
                })}

                {nextAuthorPreview?.story && (
                  <SwiperSlide
                    key={`sentinel-next-${nextAuthorPreview.author._id}-${nextAuthorPreview.story._id}`}
                    className={`flex items-center justify-center relative ${styles.slide}`}
                    style={{ backgroundColor: "#000000" }}
                  >
                    <div className="w-full h-full flex items-center justify-center bg-black relative select-none">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={
                          nextAuthorPreview.story.mediaType === "video"
                            ? getVideoPosterUrl(nextAuthorPreview.story.mediaUrl) ||
                              nextAuthorPreview.author.profilePicture ||
                              ""
                            : nextAuthorPreview.story.mediaUrl
                        }
                        alt=""
                        draggable={false}
                        className="w-full h-full object-cover pointer-events-none"
                      />
                    </div>
                  </SwiperSlide>
                )}
              </Swiper>
            </div>

            {/* Caption & Bottom Interaction Bar:
                - Wide desktop: clean bottom tier below the video (never obscures media)
                - Portrait desktop & mobile: unchanged floating overlay inside the card */}
            {wideDesktop ? (
              <>
                {feedbackToast && (
                  <div className="absolute bottom-[82px] left-1/2 -translate-x-1/2 z-30 pointer-events-none px-3.5 py-1.5 rounded-full bg-black/75 backdrop-blur-md border border-white/15 text-white text-xs font-medium shadow-lg whitespace-nowrap">
                    {feedbackToast}
                  </div>
                )}
                <div
                  onClick={(e) => e.stopPropagation()}
                  className={styles.wideBottomBar}
                >
                {story?.caption && !story.captionPos && (
                  <div className={styles.wideCaptionText}>{story.caption}</div>
                )}

                <IsProfile
                  profileId={author.username}
                  fallback={
                    <div className={styles.bottomReplyOverlay}>
                      <InputStory
                        message={message}
                        setMessage={setMessage}
                        handleSendMessage={handleSendMessage}
                        handleKeyPress={handleKeyPress}
                        isLiked={Boolean(story?._id && likedStories[story._id])}
                        onHeartClick={handleHeartStory}
                        onInputFocus={() => {
                          ensureStoryAuth();
                        }}
                        placeholder={`Trả lời ${author.username}...`}
                        sending={sending}
                      />
                    </div>
                  }
                >
                  <div className={styles.wideOwnerRow}>
                    <ViewStory
                      inline
                      uniqueViewerCount={uniqueViewerCount}
                      previewAvatars={viewers
                        .slice(0, 3)
                        .map((v) => v.profilePicture)
                        .filter((u): u is string => Boolean(u))}
                      onClick={() => {
                        if (isOwner) setShowViewers((v) => !v);
                      }}
                    />
                  </div>
                </IsProfile>
              </div>
              </>
            ) : (
              <>
                {/* Caption overlay — positioned at exact user-dragged coordinates when set */}
                {story?.caption && (
                  <div
                    className={
                      story.captionPos
                        ? "absolute z-20 pointer-events-none max-w-[84%] text-center"
                        : `absolute left-4 right-4 z-20 pointer-events-none text-center ${
                            isOwner ? "bottom-16" : "bottom-[76px]"
                          }`
                    }
                    style={
                      story.captionPos
                        ? {
                            left: `${Math.min(90, Math.max(10, story.captionPos.x * 100))}%`,
                            top: `${Math.min(86, Math.max(14, story.captionPos.y * 100))}%`,
                            transform: "translate(-50%, -50%)",
                          }
                        : undefined
                    }
                  >
                    <span className="inline-block px-3.5 py-1.5 rounded-xl bg-black/55 backdrop-blur-sm text-white text-xs sm:text-sm font-medium leading-snug shadow-md">
                      {story.caption}
                    </span>
                  </div>
                )}

                {/* Feedback pill when heart or message sent */}
                {feedbackToast && (
                  <div className="absolute bottom-[112px] left-1/2 -translate-x-1/2 z-30 pointer-events-none px-3.5 py-1.5 rounded-full bg-black/75 backdrop-blur-md border border-white/15 text-white text-xs font-medium shadow-lg whitespace-nowrap">
                    {feedbackToast}
                  </div>
                )}

                {/* Owner viewer count OR floating translucent Reply Bar inside the full-height Story card */}
                <IsProfile
                  profileId={author.username}
                  fallback={
                    <div
                      onClick={(e) => e.stopPropagation()}
                      className={styles.bottomReplyOverlay}
                    >
                      <InputStory
                        message={message}
                        setMessage={setMessage}
                        handleSendMessage={handleSendMessage}
                        handleKeyPress={handleKeyPress}
                        isLiked={Boolean(story?._id && likedStories[story._id])}
                        onHeartClick={handleHeartStory}
                        onInputFocus={() => {
                          ensureStoryAuth();
                        }}
                        placeholder={`Trả lời ${author.username}...`}
                        sending={sending}
                      />
                    </div>
                  }
                >
                  <div className="absolute bottom-0 left-0 w-full h-24 bg-gradient-to-t from-black/55 via-black/20 to-transparent z-10 pointer-events-none">
                    <ViewStory
                      uniqueViewerCount={uniqueViewerCount}
                      previewAvatars={viewers
                        .slice(0, 3)
                        .map((v) => v.profilePicture)
                        .filter((u): u is string => Boolean(u))}
                      onClick={() => {
                        if (isOwner) setShowViewers((v) => !v);
                      }}
                    />
                  </div>
                </IsProfile>

                {!useDesktopSidePanel && viewerSheet}
              </>
            )}
          </div>
        </div>
        {useDesktopSidePanel && viewerSheet}
        </div>
      </div>
    </div>
  );
};

export default StoryUi;
