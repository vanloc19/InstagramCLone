import React from "react";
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
import IsProfile from "@/components/isProfile";
import { sendMessage as sendMessageApi } from "@/server/messenger";
import { socketService } from "@/server/socket";
import ViewStoryUi from "@/app/ui/ViewStoryUi/index";
import { USERNAME_ADMIN } from "@/admin/user";
import { getCompatibleVideoUrl, getVideoPosterUrl } from "@/utils/mediaUrl";
import AmbientGlow from "@/components/AmbientGlow";
import type { StoryMusicInfo } from "@/types/story.type";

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
  setVideoRef: (el: HTMLVideoElement | null) => void;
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
  const story = stories[current];
  const { getSlideBackground } = useAdaptiveBackground(stories, current);
  const [message, setMessage] = React.useState("");
  const [sending, setSending] = React.useState(false);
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
  const [viewers, setViewers] = React.useState<Viewer[]>([]);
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

  React.useEffect(() => {
    onViewersOpenChange?.(showViewers);
    return () => {
      onViewersOpenChange?.(false);
    };
  }, [showViewers, onViewersOpenChange]);

  const userId =
    typeof window !== "undefined" ? localStorage.getItem("id") : null;
  const receiverId = author._id;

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

  const handleSendMessage = async () => {
    if (!message.trim() || !userId || !receiverId || sending) return;
    setSending(true);
    try {
      const storyMedia = story?.mediaUrl
        ? { mediaUrl: story.mediaUrl, mediaType: story.mediaType }
        : undefined;
      await sendMessageApi(
        receiverId,
        message.trim(),
        undefined,
        undefined,
        storyMedia
      );
      setMessage("");
      showFeedback("Đã gửi tin nhắn");
    } catch {
      // Handle error
    } finally {
      setSending(false);
    }
  };

  // Thả tim Story -> gửi tin nhắn chứa ❤️ kèm video/ảnh Story đó qua Messenger
  const handleHeartStory = async () => {
    if (!story?._id) return;
    const nextLiked = !likedStories[story._id];
    setLikedStories((prev) => ({ ...prev, [story._id]: nextLiked }));
    if (!nextLiked || !userId || !receiverId) return;

    showFeedback("Đã gửi ❤️ vào tin nhắn");
    try {
      const storyMedia = story.mediaUrl
        ? { mediaUrl: story.mediaUrl, mediaType: story.mediaType }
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
    }
  };

  const handleKeyPress = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") handleSendMessage();
  };

  const isOwner =
    typeof window !== "undefined" &&
    localStorage.getItem("username") === author.username;

  React.useEffect(() => {
    if (!showViewers || !story?._id) return;
    const handleViewed = (data: { storyId: string; viewers: Viewer[] }) => {
      if (data && data.storyId === story._id && Array.isArray(data.viewers)) {
        setViewers(data.viewers);
      }
    };
    socketService.onStoryViewed(handleViewed);
    if (userId && typeof userId === "string") {
      socketService.emitStoryView({ storyId: story._id, userId });
    }
    return () => {
      socketService.offStoryViewed(handleViewed);
    };
  }, [showViewers, story?._id, userId]);

  // Clicking backdrop outside the Story card immediately jumps to prev/next story or author
  const handleBackdropClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (e.target !== e.currentTarget) return;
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
  const landscapeStageStyle = React.useMemo<React.CSSProperties | undefined>(() => {
    if (!isLandscapeOnDesktop || !activeRatio) return undefined;
    // Moderate, balanced horizontal Story size on PC (wide enough to read clearly without dominating the viewport)
    const targetHeight = Math.min(540, Math.round(viewportHeight * 0.64));
    const idealWidth = Math.round(targetHeight * activeRatio);
    const clampedWidth = Math.max(
      540,
      Math.min(idealWidth, 720, Math.round(viewportWidth * 0.56))
    );
    return {
      width: `${clampedWidth}px`,
      maxWidth: "min(56vw, 720px)",
      height: `${targetHeight}px`,
    };
  }, [isLandscapeOnDesktop, activeRatio, viewportWidth, viewportHeight]);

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
        className={`flex items-center justify-center w-full flex-1 min-h-0 relative transition-all duration-300 ease-in-out px-4 max-[768px]:px-0 ${
          isMobile && showViewers
            ? "transform blur-[2px] scale-90 opacity-75"
            : "transform blur-0 scale-100 opacity-100"
        }`}
      >
        {/* Centered Full-Height Story Stage Wrapper — expands responsively for landscape stories on PC */}
        <div
          className={`${styles.storyStage} ${
            isLandscapeOnDesktop ? styles.storyStageLandscape : ""
          }`}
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
            {/* Progress bars */}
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

            {/* Media Swiper — continuous track with adjacent author sentinels for zero-flicker user transitions */}
            <div className="flex-1 w-full h-full flex items-center justify-center overflow-hidden">
              <Swiper
                onSwiper={(swiper) => (swiperRef.current = swiper)}
                initialSlide={initialIndex + leadOffset}
                slidesPerView={1}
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
                            <video
                              key={s._id}
                              ref={(el) => setVideoRef(el)}
                              src={getCompatibleVideoUrl(s.mediaUrl)}
                              poster={posterSrc}
                              crossOrigin="anonymous"
                              controls={false}
                              controlsList="nodownload noplaybackrate noremoteplayback"
                              disablePictureInPicture
                              disableRemotePlayback
                              draggable={false}
                              onContextMenu={(e) => e.preventDefault()}
                              onDragStart={(e) => e.preventDefault()}
                              muted={
                                s.audioUrl
                                  ? s.muteOriginalAudio !== false
                                  : isMuted
                              }
                              autoPlay
                              playsInline
                              preload="auto"
                              onLoadedMetadata={(e) => {
                                const video = e.currentTarget;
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
                              className={`relative z-[1] w-full h-full ${fitClassForThisSlide} select-none pointer-events-none`}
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
                          <video
                            src={getCompatibleVideoUrl(s.mediaUrl)}
                            preload="auto"
                            muted
                            playsInline
                            draggable={false}
                            className="hidden"
                          />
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
                      {nextAuthorPreview.story.mediaType === "video" && (
                        <video
                          src={getCompatibleVideoUrl(nextAuthorPreview.story.mediaUrl)}
                          preload="auto"
                          muted
                          playsInline
                          draggable={false}
                          className="hidden"
                        />
                      )}
                    </div>
                  </SwiperSlide>
                )}
              </Swiper>
            </div>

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
                  onClick={() => setShowViewers(true)}
                />
              </div>
            </IsProfile>

            {/* Viewers sheet docked inside .storyCard — matches exact card width and slides up smoothly from bottom */}
            {showViewers && (
              <ViewStoryUi
                onClose={() => setShowViewers(false)}
                viewers={viewers}
                stories={stories}
                currentIndex={current}
                onSelectStory={(idx) => {
                  if (swiperRef.current) {
                    swiperRef.current.slideTo(idx + leadOffset);
                  }
                }}
              />
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default StoryUi;
