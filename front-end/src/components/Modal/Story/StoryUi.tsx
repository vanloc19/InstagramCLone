import React from "react";
import { useRouter } from "next/navigation";
import { Swiper, SwiperSlide } from "swiper/react";
import {
  ChevronLeft,
  ChevronRight,
  X,
  Volume2,
  VolumeX,
  Pause,
  Play,
  Music,
} from "lucide-react";
import Image from "next/image";
import ViewStory from "./ViewStory";
import InputStory from "./StoryInput";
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
  primeStoryVideoOnGesture,
  releaseStoryVideo,
} from "@/utils/iosVideoPool";
import AmbientGlow from "@/components/AmbientGlow";
import type { StoryMusicInfo } from "@/types/story.type";
import type { StoryAuthorCarouselItem } from "./StoryModal";

const INSTAGRAM_WORDMARK = (
  <svg
    width="103"
    height="29"
    viewBox="0 0 103 29"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    aria-label="Instagram"
  >
    <path
      fillRule="evenodd"
      clipRule="evenodd"
      d="M5.57116 0.0997054C3.46866 0.978768 1.16678 3.45283 0.441784 6.56127C-0.482591 10.4944 3.35085 12.1528 3.66804 11.6091C4.03053 10.9747 2.97929 10.7572 2.76179 8.70908C2.48991 6.08095 3.71335 3.12658 5.25397 1.83971C5.54397 1.59502 5.52585 1.93033 5.52585 2.54658L5.47147 15.651C5.47147 18.4603 5.35366 19.3394 5.14522 20.2185C4.93678 21.1066 4.60147 21.7047 4.84616 21.9403C5.13616 22.1941 6.36866 21.5778 7.07553 20.581C7.8832 19.349 8.30304 17.9033 8.28085 16.4303C8.34429 14.5635 8.33522 11.6 8.34429 9.91439C8.34429 8.37377 8.37147 3.83346 8.31709 1.10564C8.29897 0.435018 6.44116 -0.262795 5.57116 0.108768V0.0997054ZM80.0015 13.2222C79.9725 14.3979 79.701 15.5549 79.204 16.6206C78.4337 18.1794 76.8205 18.6597 76.1318 16.4213C75.7693 15.2069 75.7421 13.1678 76.014 11.4641C76.2859 9.7422 77.0471 8.42814 78.3068 8.54596C79.5574 8.66377 80.1374 10.2678 80.0015 13.2222ZM59.0218 22.2666C59.0037 24.6863 58.623 26.8069 57.8074 27.4322C56.6383 28.3022 55.0887 27.6406 55.4058 25.8735C55.6868 24.3147 57.0371 22.7197 59.0308 20.7622L59.0218 22.2666ZM58.7046 13.2041C58.6516 14.3823 58.3812 15.5407 57.9071 16.6206C57.1368 18.1794 55.5146 18.6597 54.8349 16.4213C54.3818 14.8897 54.4905 12.9141 54.7171 11.6635C55.0162 10.0503 55.7321 8.54596 57.0099 8.54596C58.2605 8.54596 58.8768 9.90533 58.7046 13.2041ZM46.5518 13.186C46.5288 14.3759 46.2604 15.5483 45.7633 16.6297C44.9658 18.1703 43.3799 18.6597 42.6821 16.4213C42.1837 14.8172 42.3558 12.615 42.5643 11.4369C42.8724 9.66971 43.6518 8.42814 44.8571 8.53689C46.1077 8.66377 46.7058 10.2588 46.5518 13.186ZM102.241 14.8263C101.942 14.8263 101.797 15.1435 101.688 15.6691C101.289 17.4997 100.872 17.9166 100.329 17.9166C99.7305 17.9166 99.1868 17.0103 99.0418 15.1978C98.933 13.766 98.9512 11.1378 99.0962 8.51877C99.1234 7.98408 98.9693 7.45845 97.5283 6.93283C96.9121 6.70627 96.0058 6.37095 95.5618 7.45845C94.6644 9.52767 94.0311 11.7016 93.6768 13.9291C93.6768 13.9835 93.6043 13.9925 93.5862 13.8747C93.5227 13.0863 93.3505 11.6453 93.3324 8.62752C93.3324 8.03846 93.2055 7.54002 92.553 7.13221C92.1271 6.86033 90.8493 6.39814 90.378 6.95096C89.9883 7.40408 89.5262 8.64564 89.0458 10.1047L88.3752 12.0985L88.3843 7.67596C88.3843 7.22283 88.0762 7.06877 87.9765 7.04158C87.4448 6.87758 86.8985 6.76529 86.3452 6.70627C85.9102 6.70627 85.8015 6.95095 85.8015 7.31345C85.8015 7.35877 85.729 11.5275 85.729 14.4456V14.8625C85.4843 16.2038 84.6958 18.0253 83.8349 18.0253C82.974 18.0253 82.5662 17.2641 82.5662 13.7841C82.5662 11.7541 82.6296 10.875 82.6568 9.40689C82.6749 8.55502 82.7112 7.91158 82.7112 7.76658C82.7021 7.31345 81.9227 7.08689 81.5602 6.99627C81.1977 6.91471 80.8715 6.87845 80.6268 6.89658C80.2643 6.9147 80.0196 7.14127 80.0196 7.45845V7.95689C79.6285 7.33828 79.0462 6.86418 78.3612 6.60658C77.0562 6.21689 75.6968 6.56127 74.6727 7.99314C73.7888 9.25758 73.2685 10.7402 73.1684 12.2797C73.0234 13.6391 73.0777 15.0075 73.3224 16.1766C73.0233 17.4816 72.4524 18.0253 71.8362 18.0253C70.939 18.0253 70.2955 16.5572 70.368 14.0378C70.4224 12.3703 70.7487 11.2013 71.1112 9.51564C71.2652 8.79064 71.1474 8.42814 70.8302 8.06564C70.5402 7.73033 69.924 7.55814 69.0268 7.76658C68.3924 7.91158 67.4862 8.07471 66.6705 8.19252C66.6705 8.19252 66.7158 8.0022 66.7612 7.64877C66.9696 5.80908 64.9668 5.95408 64.3233 6.54314C63.9427 6.89658 63.689 7.30439 63.5802 8.05658C63.4262 9.2347 64.3959 9.78752 64.3959 9.78752C63.7731 12.1398 62.7291 14.3598 61.3146 16.3397V15.7053C61.3055 12.6603 61.3418 10.2678 61.3599 9.40689C61.378 8.55502 61.4143 7.92971 61.4143 7.77564C61.4143 7.44939 61.2149 7.32252 60.8162 7.16846C60.4537 7.02346 60.0368 6.93283 59.6018 6.89658C59.058 6.85127 58.7227 7.14127 58.7318 7.48564V7.95689C58.3389 7.3363 57.753 6.8619 57.0643 6.60658C55.7593 6.21689 54.3999 6.56127 53.3758 7.99314C52.5236 9.27024 52.0062 10.7412 51.8715 12.2706C51.7355 13.6935 51.7537 14.8988 51.953 15.9319C51.7446 16.956 51.1465 18.0163 50.4758 18.0163C49.6149 18.0163 49.1165 17.2641 49.1165 13.7841C49.1165 11.7541 49.1799 10.875 49.2071 9.40689C49.2252 8.55502 49.2615 7.91158 49.2615 7.76658C49.2615 7.31345 48.473 7.08689 48.1105 6.99627C47.7299 6.90564 47.3946 6.87846 47.1499 6.90564C46.8146 6.92377 46.579 7.22283 46.579 7.44939V7.95689C46.186 7.3363 45.6002 6.8619 44.9115 6.60658C43.6065 6.21689 42.2562 6.57033 41.223 7.99314C40.5434 8.92658 39.9996 9.95971 39.7187 12.2525C39.6426 12.8658 39.6062 13.4833 39.6099 14.1013C39.338 15.7416 38.1508 17.6356 37.1812 17.6356C36.6102 17.6356 36.0665 16.5391 36.0665 14.1919C36.0665 11.0653 36.2658 6.61564 36.293 6.1897L37.7612 6.16252C38.3774 6.16252 38.9302 6.17158 39.7458 6.12627C40.1537 6.10814 40.5433 4.64002 40.1265 4.45877C39.9362 4.37721 38.5858 4.30471 38.0421 4.29564C37.589 4.28658 36.3383 4.19596 36.3383 4.19596C36.3383 4.19596 36.4562 1.24158 36.4833 0.933455C36.5015 0.66158 36.1662 0.534705 35.9668 0.453143C35.5195 0.273102 35.0548 0.139485 34.5802 0.0543927C33.8915 -0.0815448 33.5834 0.0543926 33.5199 0.634393C33.4293 1.51346 33.384 4.09627 33.384 4.09627C32.8765 4.09627 31.1455 3.99658 30.6471 3.99658C30.1758 3.99658 29.6683 6.00845 30.3208 6.03564L33.2208 6.11721L33.1937 12.035V12.461C32.7133 14.935 31.0458 16.2672 31.0458 16.2672C31.4083 14.636 30.6652 13.4125 29.3512 12.3703C28.8618 11.9897 27.9012 11.2647 26.8227 10.4672C26.8227 10.4672 27.448 9.85096 28.0008 8.61845C28.3905 7.74846 28.4087 6.75158 27.448 6.53408C25.8621 6.16252 24.548 7.32252 24.1583 8.57314C24.0063 8.97798 23.9681 9.41677 24.048 9.84178C24.1279 10.2668 24.3228 10.6618 24.6115 10.9838L24.7474 11.156C24.3849 11.8447 23.8955 12.7691 23.4787 13.4941C22.3277 15.4878 21.4487 17.0738 20.7871 17.0738C20.2615 17.0738 20.2705 15.4697 20.2705 13.9653C20.2705 12.6694 20.3612 10.721 20.4427 8.70908C20.4699 8.03846 20.1346 7.65783 19.5727 7.31345C19.1259 7.00438 18.6198 6.79145 18.0865 6.68814C17.4521 6.68814 15.6396 6.77877 13.9177 11.736C13.7093 12.3613 13.2833 13.4941 13.2833 13.4941L13.3196 7.54002C13.3196 7.39502 13.2471 7.26814 13.0749 7.17752C12.5341 6.89001 11.9374 6.72306 11.3258 6.68814C10.9996 6.68814 10.8365 6.84221 10.8365 7.14127L10.773 16.4756C10.773 17.1825 10.7912 18.0072 10.8637 18.3697C10.9362 18.7322 11.0449 19.0222 11.1899 19.1944C11.3258 19.3756 11.489 19.5025 11.7518 19.5569C12.0055 19.6113 13.3649 19.7835 13.4374 19.2669C13.528 18.6416 13.528 17.971 14.244 15.4606C15.3496 11.5547 16.7996 9.64252 17.4883 8.97189C17.6062 8.84502 17.7421 8.84502 17.733 9.03533L17.5337 13.8566C17.3524 18.7231 18.2405 19.6203 19.5002 19.6203C20.4699 19.6203 21.8383 18.6597 23.3065 16.231L25.7533 12.1528L27.1852 13.476C28.3452 14.5635 28.7258 15.6147 28.4721 16.6025C28.2818 17.3547 27.5477 18.1431 26.2608 17.3819C25.8802 17.1553 25.7171 16.9831 25.3455 16.7385C25.1371 16.6025 24.829 16.5572 24.6387 16.7022C24.1583 17.0647 23.8774 17.536 23.7233 18.1069C23.5693 18.6597 24.1312 18.9588 24.7112 19.2125C25.2096 19.4391 26.288 19.6385 26.9768 19.6656C29.6412 19.7563 31.7799 18.3788 33.2662 14.8263C33.538 17.8894 34.6708 19.6294 36.6374 19.6294C37.9515 19.6294 39.2746 17.9256 39.8546 16.2581C40.0177 16.9378 40.2624 17.5269 40.5796 18.0344C42.1021 20.436 45.0474 19.9103 46.5246 17.8713C46.9777 17.246 47.0502 17.0194 47.0502 17.0194C47.0945 17.7055 47.3912 18.351 47.8832 18.8313C48.3752 19.3115 49.0276 19.5926 49.7146 19.6203C50.7115 19.6203 51.7355 19.1491 52.4605 17.5269C52.5421 17.7081 52.6418 17.8713 52.7324 18.0344C54.2549 20.436 57.2002 19.9103 58.6774 17.8713L58.8587 17.6175L58.904 18.8863L57.5446 20.1278C55.2608 22.2122 53.5208 23.7981 53.394 25.6469C53.2308 28.0031 55.143 28.8731 56.593 28.991C57.3183 29.027 58.04 28.8688 58.6837 28.5327C59.3273 28.1965 59.8695 27.6946 60.2543 27.0788C60.9612 26.0366 61.4324 23.7891 61.3962 21.5688L61.3418 18.3425C63.5126 15.8323 65.1802 12.9278 66.2537 9.78752C66.2537 9.78752 67.0965 9.79658 67.9937 9.7422C68.2837 9.72408 68.3652 9.77846 68.3109 9.98689C68.2474 10.2406 67.178 14.3731 68.1568 17.1281C68.8274 19.0131 70.3318 19.6203 71.238 19.6203C72.2802 19.6203 73.2862 18.8319 73.8208 17.6538L74.0293 18.0344C75.5518 20.436 78.488 19.9103 79.9743 17.8713C80.3096 17.4181 80.4999 17.0194 80.4999 17.0194C80.8262 19.0131 82.3758 19.6294 83.264 19.6294C84.1883 19.6294 85.0765 19.2488 85.7833 17.5631C85.8105 18.3063 85.8558 18.9135 85.9283 19.1038C85.9737 19.2216 86.2365 19.3756 86.4359 19.4391C87.2787 19.7472 88.1396 19.6022 88.4658 19.5388C88.6833 19.4935 88.8555 19.3122 88.8827 18.8591C88.9462 17.6538 88.9099 15.6328 89.2724 14.1375C89.8796 11.6091 90.4505 10.6303 90.7224 10.15C90.8765 9.87814 91.0487 9.83283 91.0577 10.1228C91.0668 10.7028 91.094 12.4066 91.3296 14.6994C91.5108 16.385 91.7465 17.3819 91.9187 17.69C92.4352 18.5963 93.0696 18.6416 93.5771 18.6416C93.9033 18.6416 94.5921 18.551 94.5287 17.98C94.5015 17.6991 94.5468 15.9681 95.163 13.485C95.5527 11.8628 96.2052 10.4038 96.4408 9.86002C96.5315 9.66971 96.5768 9.82377 96.5768 9.86002C96.5224 10.9656 96.4137 14.6178 96.8668 16.6206C97.483 19.3213 99.2683 19.6294 99.8937 19.6294C101.226 19.6294 102.313 18.6144 102.676 15.9591C102.766 15.3247 102.631 14.8263 102.241 14.8263Z"
      fill="currentColor"
    />
  </svg>
);

function getSlotClass(offset: number): string {
  if (offset === 0) return styles.storyCardCenter;
  if (offset === -1) return styles.storyCardLeft1;
  if (offset === 1) return styles.storyCardRight1;
  if (offset === -2) return styles.storyCardLeft2;
  if (offset === 2) return styles.storyCardRight2;
  return offset < 0 ? styles.storyCardOffLeft : styles.storyCardOffRight;
}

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
  hasPrevSentinel?: boolean;
  hasNextSentinel?: boolean;
  prevAuthorPreview?: AuthorPreview | null;
  nextAuthorPreview?: AuthorPreview | null;
  carouselAuthors?: StoryAuthorCarouselItem[];
  useDesktopCarousel?: boolean;
  onSelectAuthor?: (authorId: string) => void;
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
  hasPrev,
  hasNext,
  onClose,
  prevStory,
  nextStory,
  setIsMuted,
  setIsPlaying,
  initialIndex,
  leadOffset = 0,
  hasPrevSentinel = false,
  hasNextSentinel = false,
  prevAuthorPreview = null,
  nextAuthorPreview = null,
  carouselAuthors = [],
  useDesktopCarousel = false,
  onSelectAuthor,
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
  const [isMounted, setIsMounted] = React.useState(false);
  const [viewportWidth, setViewportWidth] = React.useState(1440);
  const [viewportHeight, setViewportHeight] = React.useState(900);

  React.useEffect(() => {
    const raf = window.requestAnimationFrame(() => setIsMounted(true));
    return () => window.cancelAnimationFrame(raf);
  }, []);
  const [viewersByStory, setViewersByStory] = React.useState<
    Record<string, Viewer[]>
  >({});
  const [mediaDims, setMediaDims] = React.useState<
    Record<string, { w: number; h: number }>
  >({});
  const [sideCoverFits, setSideCoverFits] = React.useState<
    Record<string, "cover" | "contain">
  >({});
  const recordSideCoverFit = React.useCallback(
    (authorId: string, width: number, height: number) => {
      if (!width || !height) return;
      const fit: "cover" | "contain" = width / height > 0.85 ? "contain" : "cover";
      setSideCoverFits((prev) =>
        prev[authorId] === fit ? prev : { ...prev, [authorId]: fit }
      );
    },
    []
  );
  const mediaDimsRef = React.useRef<Record<string, { w: number; h: number }>>({});
  const authorIdRef = React.useRef<string>(author._id);
  authorIdRef.current = author._id;
  const swipeHandledAtRef = React.useRef<number>(0);
  const pointerDownRef = React.useRef<{
    x: number;
    y: number;
    time: number;
    slideAtStart: number;
    authorIdAtStart: string;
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
      authorIdAtStart: author._id,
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

    // Horizontal swipe/drag fallback when Swiper bounced back on a short swipe (<50% card width):
    // delegates directly to nextStory()/prevStory() so it matches the < / > arrow buttons 1:1.
    if (absDx >= 42 && absDx > absDy * 1.15) {
      window.setTimeout(() => {
        if (Date.now() - swipeHandledAtRef.current < 300) return;
        if (authorIdRef.current !== start.authorIdAtStart) return;
        const swiperIdx = swiperRef.current?.activeIndex;
        if (swiperIdx === undefined || swiperIdx === start.slideAtStart) {
          swipeHandledAtRef.current = Date.now();
          primeStoryVideoOnGesture();
          if (signedDx < -42) {
            nextStory();
          } else if (signedDx > 42 && hasPrev) {
            prevStory();
          }
        }
      }, 40);
    }
  };

  // Handle Swiper edge-swipe so swiping past last/first slide matches < / > arrow navigation cleanly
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
      !hasNextSentinel &&
      startIdx === lastRealSwiperIdx &&
      swiper.activeIndex === lastRealSwiperIdx &&
      diff < -swipeThreshold
    ) {
      swipeHandledAtRef.current = Date.now();
      primeStoryVideoOnGesture();
      nextStory();
      return;
    }

    if (
      !hasPrevSentinel &&
      startIdx === leadOffset &&
      swiper.activeIndex === leadOffset &&
      diff > swipeThreshold
    ) {
      if (hasPrev) {
        swipeHandledAtRef.current = Date.now();
        primeStoryVideoOnGesture();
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
    const viewportCap =
      viewportWidth >= 2400
        ? canShowViewers
          ? Math.min(860, Math.max(520, viewportWidth - 780))
          : Math.min(
              980,
              Math.round(viewportWidth * 0.56),
              Math.max(520, viewportWidth - 260)
            )
        : viewportWidth >= 1920
        ? canShowViewers
          ? Math.min(720, Math.max(460, viewportWidth - 660))
          : Math.min(
              780,
              Math.round(viewportWidth * 0.56),
              Math.max(460, viewportWidth - 200)
            )
        : canShowViewers
        ? Math.min(620, Math.max(420, viewportWidth - 560))
        : Math.min(
            680,
            Math.round(viewportWidth * 0.56),
            Math.max(420, viewportWidth - 160)
          );
    const nativeSafeWidth = activeDims?.w
      ? Math.max(
          viewportWidth >= 2400 ? 640 : viewportWidth >= 1920 ? 520 : 440,
          Math.round(activeDims.w)
        )
      : viewportCap;
    const maxCardWidth = Math.min(viewportCap, nativeSafeWidth);
    const cardHeight =
      viewportWidth >= 2400
        ? Math.min(1380, Math.max(520, viewportHeight - 80))
        : viewportWidth >= 1920
        ? Math.min(1060, Math.max(460, viewportHeight - 56))
        : Math.min(860, Math.max(420, viewportHeight - 28));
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

  const effectiveCarousel = React.useMemo<StoryAuthorCarouselItem[]>(() => {
    const fallbackItem: StoryAuthorCarouselItem = {
      author,
      coverUrl:
        story?.mediaType === "video"
          ? getVideoPosterUrl(story.mediaUrl) || author.profilePicture || ""
          : story?.mediaUrl || author.profilePicture || "",
      mediaType: story?.mediaType || "image",
      createdAt: story?.createdAt,
      expiresAt: story?.expiresAt,
    };
    if (!carouselAuthors || carouselAuthors.length === 0) {
      return [fallbackItem];
    }
    const hasCurrent = carouselAuthors.some((c) => c.author._id === author._id);
    return hasCurrent ? carouselAuthors : [fallbackItem, ...carouselAuthors];
  }, [
    author,
    carouselAuthors,
    story?.createdAt,
    story?.expiresAt,
    story?.mediaType,
    story?.mediaUrl,
  ]);

  const activeAuthorIdx = Math.max(
    0,
    effectiveCarousel.findIndex((c) => c.author._id === author._id)
  );

  const stageCssVars = React.useMemo<React.CSSProperties | undefined>(() => {
    if (!landscapeStageStyle?.width) return undefined;
    return {
      "--active-w": String(landscapeStageStyle.width),
    } as React.CSSProperties;
  }, [landscapeStageStyle]);

  return (
    <div
      className={`fixed inset-0 z-[1150] flex items-center justify-center w-screen h-[100dvh] overflow-hidden ${
        styles.storyRoot
      } ${isMounted ? styles.storyRootVisible : ""} ${
        isOwner ? styles.container : styles.containerStory
      }`}
      onClick={handleBackdropClick}
      onContextMenu={blockMediaProtection}
      onCopy={blockMediaProtection}
      onDragStart={blockMediaProtection}
    >
      {/* Top-left authentic Instagram wordmark (desktop) */}
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onClose();
        }}
        aria-label="Instagram"
        className={styles.wordmarkBtn}
      >
        {INSTAGRAM_WORDMARK}
      </button>

      {/* Top-right Close button (desktop) */}
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onClose();
        }}
        aria-label="Đóng tin"
        className={styles.closeDesktopBtn}
      >
        <X size={28} strokeWidth={2} />
      </button>

      {/* Persistent Physical 5-Card Morphing Stage */}
      <div
        onClick={handleBackdropClick}
        style={stageCssVars}
        className={`${styles.carouselStage} ${
          isMounted ? styles.carouselStageVisible : ""
        } ${canShowViewers && useDesktopSidePanel ? styles.viewersOpen : ""}`}
      >
        {/* Ambient Glow fixed smoothly behind the active center card (video + photo) */}
        <div className={styles.ambientHost} aria-hidden="true">
          {isVideoStory ? (
            <AmbientGlow
              src={getCompatibleVideoUrl(story.mediaUrl)}
              type="video"
              videoElement={activeVideoEl}
              variant="story"
              active={isPlaying || Boolean(activeVideoEl)}
            />
          ) : story?.mediaUrl ? (
            <div className={styles.photoAmbientLayer}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                key={story.mediaUrl}
                src={story.mediaUrl}
                alt=""
                className={styles.photoAmbientImg}
                draggable={false}
              />
            </div>
          ) : null}
        </div>

        {/* External Left & Right Navigation Arrows beside active center card */}
        <div className={styles.navArrowHost}>
          {hasPrev && (
            <button
              type="button"
              className={`${styles.navArrow} ${styles.navPrev}`}
              onClick={(e) => {
                e.stopPropagation();
                prevStory();
              }}
              aria-label="Tin trước"
            >
              <ChevronLeft size={18} strokeWidth={2.5} />
            </button>
          )}
          {hasNext && (
            <button
              type="button"
              className={`${styles.navArrow} ${styles.navNext}`}
              onClick={(e) => {
                e.stopPropagation();
                nextStory();
              }}
              aria-label="Tin tiếp theo"
            >
              <ChevronRight size={18} strokeWidth={2.5} />
            </button>
          )}
        </div>

        {/* Render authors persistently inside ±3 window so CSS morphs scale & position seamlessly */}
        {effectiveCarousel.map((item, idx) => {
          const offset = idx - activeAuthorIdx;
          if (isMobile ? offset !== 0 : Math.abs(offset) > 3) return null;

          const isActive = offset === 0;
          const slotClass = getSlotClass(offset);
          const itemCover = item.coverUrl || item.author.profilePicture || "";
          const itemAge =
            item.author.username === USERNAME_ADMIN ||
            (item.expiresAt && new Date(item.expiresAt).getFullYear() >= 2090)
              ? "vĩnh viễn"
              : item.createdAt
              ? timeStory(item.createdAt)
              : "";

          return (
            <div
              key={item.author._id}
              data-story-card-offset={offset}
              className={`${styles.storyCardSlot} ${slotClass}`}
            >
              {/* Side Preview Overlay (fades out smoothly as card expands to center) */}
              {!isMobile && (
                <button
                  type="button"
                  className={`${styles.sidePreviewOverlay} ${
                    isActive ? styles.sidePreviewHidden : ""
                  }`}
                  tabIndex={isActive ? -1 : 0}
                  aria-hidden={isActive}
                  aria-label={`Chuyển sang tin của ${item.author.username}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    if (!isActive && (useDesktopCarousel || effectiveCarousel.length > 1)) {
                      onSelectAuthor?.(item.author._id);
                    }
                  }}
                >
                  {itemCover &&
                    (sideCoverFits[item.author._id] === "contain" ? (
                      <>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={itemCover}
                          alt=""
                          aria-hidden="true"
                          className={styles.sideBgBlur}
                          draggable={false}
                        />
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          ref={(img) => {
                            if (
                              img &&
                              img.complete &&
                              img.naturalWidth > 0 &&
                              !sideCoverFits[item.author._id]
                            ) {
                              recordSideCoverFit(
                                item.author._id,
                                img.naturalWidth,
                                img.naturalHeight
                              );
                            }
                          }}
                          src={itemCover}
                          alt={item.author.username}
                          data-side-thumb-fit="contain"
                          className={styles.sideBgContain}
                          draggable={false}
                          onLoad={(e) => {
                            const img = e.currentTarget;
                            recordSideCoverFit(
                              item.author._id,
                              img.naturalWidth,
                              img.naturalHeight
                            );
                          }}
                        />
                      </>
                    ) : (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        ref={(img) => {
                          if (
                            img &&
                            img.complete &&
                            img.naturalWidth > 0 &&
                            !sideCoverFits[item.author._id]
                          ) {
                            recordSideCoverFit(
                              item.author._id,
                              img.naturalWidth,
                              img.naturalHeight
                            );
                          }
                        }}
                        src={itemCover}
                        alt={item.author.username}
                        data-side-thumb-fit="cover"
                        className={styles.sideBg}
                        draggable={false}
                        onLoad={(e) => {
                          const img = e.currentTarget;
                          recordSideCoverFit(
                            item.author._id,
                            img.naturalWidth,
                            img.naturalHeight
                          );
                        }}
                      />
                    ))}
                  <div className={styles.sideScrim} />
                  <div className={styles.sideContent}>
                    <div
                      className={`${styles.sideAvatarRing} ${
                        !item.allViewed ? styles.sideAvatarUnseen : ""
                      }`}
                    >
                      <div className={styles.sideAvatar}>
                        {item.author.profilePicture ? (
                          <Image
                            src={item.author.profilePicture}
                            alt={item.author.username}
                            fill
                            sizes="64px"
                            unoptimized={
                              item.author.profilePicture.startsWith("data:") ||
                              item.author.profilePicture.startsWith("blob:")
                            }
                            className="object-cover"
                          />
                        ) : (
                          <span className="text-base font-bold text-white grid place-items-center w-full h-full">
                            {(item.author.username || "U")
                              .charAt(0)
                              .toUpperCase()}
                          </span>
                        )}
                      </div>
                    </div>
                    <div className={styles.sideTitleRow}>
                      <span className={styles.sideTitle}>
                        {item.author.username}
                      </span>
                      {item.author.checkMark && (
                        <svg
                          aria-label="Đã xác minh"
                          fill="#0095F6"
                          height="13"
                          role="img"
                          viewBox="0 0 40 40"
                          width="13"
                          className="shrink-0"
                        >
                          <title>Đã xác minh</title>
                          <path
                            d="M19.998 3.094 14.638 0l-2.972 5.15H5.432v6.354L0 14.64 3.094 20 0 25.359l5.432 3.137v5.905h5.975L14.638 40l5.36-3.094L25.358 40l3.232-5.6h6.162v-6.01L40 25.359 36.905 20 40 14.641l-5.248-3.03v-6.46h-6.419L25.358 0l-5.36 3.094Zm7.415 11.225 2.254 2.287-11.43 11.5-6.835-6.93 2.244-2.258 4.587 4.581 9.18-9.18Z"
                            fillRule="evenodd"
                          />
                        </svg>
                      )}
                    </div>
                    {itemAge && (
                      <span className={styles.sideAge}>{itemAge}</span>
                    )}
                  </div>
                </button>
              )}

              {isActive && (
                <div
                  ref={stageRef}
                  className={`${styles.storyStage} ${
                    isLandscapeOnDesktop ? styles.storyStageLandscape : ""
                  } ${wideDesktop ? styles.wideStoryDesktop : ""}`}
                >
                  {/* Active Story Card Content */}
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
                key={`${author._id}-${hasPrevSentinel ? 1 : 0}-${hasNextSentinel ? 1 : 0}`}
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
                {hasPrevSentinel && leadOffset > 0 && prevAuthorPreview?.story && (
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

                {hasNextSentinel && nextAuthorPreview?.story && (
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
              )}
            </div>
          );
        })}

        {useDesktopSidePanel && viewerSheet && (
          <div className={styles.sidePanelDock}>{viewerSheet}</div>
        )}
      </div>
    </div>
  );
};

export default StoryUi;
