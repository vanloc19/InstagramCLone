// contexts/StoryContext.tsx
"use client";

import React, {
  createContext,
  useContext,
  useState,
  useCallback,
  useEffect,
  useRef,
} from "react";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { getStoryById } from "@/store/story";
import { getStoriesByUser } from "@/server/story";
import StoryModal from "@/components/Modal/Story/StoryModal";
import type { Story, StoryMusicInfo } from "@/types/story.type";
import { clearLegacyStoryLocalStorage } from "@/utils/storyLocalStorage";

// Tiny 44-byte silent PCM WAV to unlock unmuted autoplay inside user click gestures before async story API resolves
const SILENT_WAV_DATA_URI =
  "data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA";

export interface StoryAuthorType {
  _id: string;
  username: string;
  profilePicture?: string;
  checkMark?: boolean;
}

export interface StoryModalItem {
  _id: string;
  mediaUrl: string;
  mediaType: "image" | "video";
  audioUrl?: string;
  audioStart?: number;
  audioDuration?: number;
  videoDuration?: number;
  muteOriginalAudio?: boolean;
  musicInfo?: StoryMusicInfo | null;
  showMusicCard?: boolean;
  captionPos?: { x: number; y: number } | null;
  caption?: string;
  createdAt: string;
  expiresAt?: string;
  hasViewed?: boolean;
}

interface StoryContextType {
  openStory: (
    author: StoryAuthorType,
    initialIndex?: number,
    authorQueue?: StoryAuthorType[]
  ) => Promise<void>;
  isLoading: boolean;
  isAuthorViewed: (authorId: string, fallbackViewed?: boolean) => boolean;
  viewedStatusVersion: number;
}

const StoryContext = createContext<StoryContextType | undefined>(undefined);

export const useStory = () => {
  const context = useContext(StoryContext);
  if (!context) {
    throw new Error("useStory must be used within a StoryProvider");
  }
  return context;
};

function transformRawStories(stories: Story[]): StoryModalItem[] {
  return (stories || [])
    .filter((s) => Boolean(s?.media && s?.mediaType))
    .map((s) => {
      const mediaType: "image" | "video" = s.mediaType?.includes("video")
        ? "video"
        : "image";
      return {
        _id: s._id,
        mediaUrl: s.media || "",
        mediaType,
        audioUrl: s.audio || undefined,
        audioStart: Number(s.audioStart) || 0,
        audioDuration: s.audioDuration || undefined,
        videoDuration: s.videoDuration || undefined,
        muteOriginalAudio: Boolean(s.muteOriginalAudio),
        musicInfo: s.musicInfo || null,
        showMusicCard: s.showMusicCard !== false,
        captionPos: s.captionPos || null,
        caption: s.caption || undefined,
        createdAt: s.createdAt || new Date().toISOString(),
        expiresAt: s.expiresAt || undefined,
        hasViewed: Boolean(s.hasViewed),
      };
    });
}

export const StoryProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const dispatch = useAppDispatch();
  const viewedAuthorIds = useAppSelector(
    (state) => state.story.viewedAuthorIds
  );
  const homeStoryGroups = useAppSelector((state) => state.story.stories);

  const [showModal, setShowModal] = useState(false);
  const [modalAuthor, setModalAuthor] = useState<StoryAuthorType | null>(null);
  const [modalInitialIndex, setModalInitialIndex] = useState(0);
  const [modalStories, setModalStories] = useState<StoryModalItem[]>([]);
  const [modalDurations, setModalDurations] = useState<number[]>([]);
  const [authorQueue, setAuthorQueue] = useState<StoryAuthorType[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [prevAuthorPreview, setPrevAuthorPreview] = useState<{
    author: StoryAuthorType;
    story: StoryModalItem;
  } | null>(null);
  const [nextAuthorPreview, setNextAuthorPreview] = useState<{
    author: StoryAuthorType;
    story: StoryModalItem;
  } | null>(null);

  // Cache prefetched stories by authorId so user-to-user transitions are instantaneous (0ms)
  const prefetchedByAuthorRef = useRef<Record<string, StoryModalItem[]>>({});
  const activeAuthorIdRef = useRef<string | null>(null);
  // Always-mounted <audio> element at provider root so user-click autoplay unlocks BEFORE async API fetches finish
  const sharedAudioRef = useRef<HTMLAudioElement | null>(null);

  const primeSharedAudioOnGesture = useCallback(() => {
    const audio = sharedAudioRef.current;
    if (!audio) return;
    try {
      audio.muted = false;
      if (!audio.getAttribute("data-story-src")) {
        audio.src = SILENT_WAV_DATA_URI;
        const p = audio.play();
        if (p) {
          p.then(() => {
            if (!audio.getAttribute("data-story-src")) {
              audio.pause();
            }
          }).catch(() => {});
        }
      }
    } catch {
      // Ignore gesture priming errors
    }
  }, []);

  useEffect(() => {
    clearLegacyStoryLocalStorage();
  }, []);

  const isAuthorViewed = useCallback(
    (authorId: string, fallbackViewed?: boolean) => {
      if (authorId && authorId in viewedAuthorIds) {
        return Boolean(viewedAuthorIds[authorId]);
      }
      return Boolean(fallbackViewed);
    },
    [viewedAuthorIds]
  );

  const loadAuthorStories = useCallback(
    async (author: StoryAuthorType): Promise<StoryModalItem[]> => {
      const cached = prefetchedByAuthorRef.current[author._id];
      if (cached && cached.length > 0) {
        return cached;
      }
      const result = await dispatch(getStoryById(author._id));
      if (getStoryById.fulfilled.match(result)) {
        const transformed = transformRawStories(result.payload);
        if (transformed.length > 0) {
          prefetchedByAuthorRef.current[author._id] = transformed;
        }
        return transformed;
      }
      return [];
    },
    [dispatch]
  );

  const prefetchAdjacentAuthor = useCallback(
    (queue: StoryAuthorType[], currentAuthorId: string) => {
      activeAuthorIdRef.current = currentAuthorId;
      const idx = queue.findIndex((a) => a._id === currentAuthorId);
      if (idx === -1) {
        setPrevAuthorPreview(null);
        setNextAuthorPreview(null);
        return;
      }

      const nextAuthor = queue[idx + 1] || null;
      if (!nextAuthor) {
        setNextAuthorPreview(null);
      } else {
        const cachedNext = prefetchedByAuthorRef.current[nextAuthor._id];
        if (cachedNext && cachedNext.length > 0) {
          setNextAuthorPreview({ author: nextAuthor, story: cachedNext[0] });
        } else {
          setNextAuthorPreview(null);
          getStoriesByUser(nextAuthor._id)
            .then((raw) => {
              const list = transformRawStories(raw);
              if (list.length > 0) {
                prefetchedByAuthorRef.current[nextAuthor._id] = list;
                if (activeAuthorIdRef.current === currentAuthorId) {
                  setNextAuthorPreview({ author: nextAuthor, story: list[0] });
                }
              }
            })
            .catch(() => {});
        }
      }

      const prevAuthor = queue[idx - 1] || null;
      if (!prevAuthor) {
        setPrevAuthorPreview(null);
      } else {
        const cachedPrev = prefetchedByAuthorRef.current[prevAuthor._id];
        if (cachedPrev && cachedPrev.length > 0) {
          setPrevAuthorPreview({
            author: prevAuthor,
            story: cachedPrev[cachedPrev.length - 1],
          });
        } else {
          setPrevAuthorPreview(null);
          getStoriesByUser(prevAuthor._id)
            .then((raw) => {
              const list = transformRawStories(raw);
              if (list.length > 0) {
                prefetchedByAuthorRef.current[prevAuthor._id] = list;
                if (activeAuthorIdRef.current === currentAuthorId) {
                  setPrevAuthorPreview({
                    author: prevAuthor,
                    story: list[list.length - 1],
                  });
                }
              }
            })
            .catch(() => {});
        }
      }
    },
    []
  );

  const applyAuthorStories = useCallback(
    (
      author: StoryAuthorType,
      transformed: StoryModalItem[],
      startIndex: number,
      queue: StoryAuthorType[]
    ) => {
      setModalAuthor(author);
      setModalStories(transformed);
      setModalDurations(
        transformed.map((s) =>
          s.mediaType === "video" && !s.audioUrl
            ? s.videoDuration || 0
            : s.audioDuration || 7
        )
      );
      setModalInitialIndex(
        Math.max(0, Math.min(startIndex, transformed.length - 1))
      );
      setShowModal(true);
      prefetchAdjacentAuthor(queue, author._id);
    },
    [prefetchAdjacentAuthor]
  );

  const openStory = useCallback(
    async (
      author: StoryAuthorType,
      initialIndex: number = 0,
      explicitQueue?: StoryAuthorType[]
    ) => {
      if (isLoading) return;
      primeSharedAudioOnGesture();

      const resolvedQueue =
        explicitQueue && explicitQueue.length > 0
          ? explicitQueue
          : homeStoryGroups.length > 0
          ? homeStoryGroups.map((g) => g.author)
          : [author];
      const finalQueue = resolvedQueue.some((a) => a._id === author._id)
        ? resolvedQueue
        : [author, ...resolvedQueue];

      setAuthorQueue(finalQueue);
      setIsLoading(true);
      setModalAuthor(author);
      setModalInitialIndex(initialIndex);

      try {
        // Always fetch fresh on initial open (clears stale cache for this user)
        delete prefetchedByAuthorRef.current[author._id];
        const transformed = await loadAuthorStories(author);
        if (transformed.length > 0) {
          applyAuthorStories(author, transformed, initialIndex, finalQueue);
        } else {
          setModalAuthor(null);
        }
      } catch {
        setModalAuthor(null);
      } finally {
        setIsLoading(false);
      }
    },
    [isLoading, homeStoryGroups, loadAuthorStories, applyAuthorStories, primeSharedAudioOnGesture]
  );

  const handleCloseModal = useCallback(() => {
    const audio = sharedAudioRef.current;
    if (audio) {
      audio.pause();
      audio.removeAttribute("data-story-src");
    }
    activeAuthorIdRef.current = null;
    setShowModal(false);
    setModalAuthor(null);
    setModalStories([]);
    setModalDurations([]);
    setModalInitialIndex(0);
    setPrevAuthorPreview(null);
    setNextAuthorPreview(null);
    setIsLoading(false);
  }, []);

  const currentAuthorIndex = modalAuthor
    ? authorQueue.findIndex((a) => a._id === modalAuthor._id)
    : -1;
  const hasPrevAuthor = currentAuthorIndex > 0;
  const hasNextAuthor =
    currentAuthorIndex !== -1 && currentAuthorIndex < authorQueue.length - 1;

  const handleNextAuthor = useCallback(async () => {
    if (!modalAuthor || authorQueue.length === 0) {
      handleCloseModal();
      return;
    }
    const idx = authorQueue.findIndex((a) => a._id === modalAuthor._id);
    for (let nextIdx = idx + 1; nextIdx < authorQueue.length; nextIdx++) {
      const candidate = authorQueue[nextIdx];
      const transformed = await loadAuthorStories(candidate);
      if (transformed.length > 0) {
        applyAuthorStories(candidate, transformed, 0, authorQueue);
        return;
      }
    }
    handleCloseModal();
  }, [modalAuthor, authorQueue, loadAuthorStories, applyAuthorStories, handleCloseModal]);

  const handlePrevAuthor = useCallback(async () => {
    if (!modalAuthor || authorQueue.length === 0) return;
    const idx = authorQueue.findIndex((a) => a._id === modalAuthor._id);
    for (let prevIdx = idx - 1; prevIdx >= 0; prevIdx--) {
      const candidate = authorQueue[prevIdx];
      const transformed = await loadAuthorStories(candidate);
      if (transformed.length > 0) {
        applyAuthorStories(
          candidate,
          transformed,
          transformed.length - 1,
          authorQueue
        );
        return;
      }
    }
  }, [modalAuthor, authorQueue, loadAuthorStories, applyAuthorStories]);

  const viewedStatusVersion = Object.keys(viewedAuthorIds).length;

  return (
    <StoryContext.Provider
      value={{ openStory, isLoading, isAuthorViewed, viewedStatusVersion }}
    >
      {children}
      <audio
        ref={sharedAudioRef}
        preload="auto"
        playsInline
        className="hidden"
      />
      {showModal && modalStories.length > 0 && modalAuthor && (
        <StoryModal
          open={showModal}
          onClose={handleCloseModal}
          stories={modalStories}
          author={modalAuthor}
          initialIndex={modalInitialIndex}
          durations={modalDurations}
          hasPrevAuthor={hasPrevAuthor}
          hasNextAuthor={hasNextAuthor}
          prevAuthorPreview={prevAuthorPreview}
          nextAuthorPreview={nextAuthorPreview}
          onPrevAuthor={handlePrevAuthor}
          onNextAuthor={handleNextAuthor}
          externalAudioRef={sharedAudioRef}
        />
      )}
    </StoryContext.Provider>
  );
};
