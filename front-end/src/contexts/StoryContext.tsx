// contexts/StoryContext.tsx
"use client";

import React, {
  createContext,
  useContext,
  useState,
  useCallback,
  useEffect,
} from "react";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { getStoryById } from "@/store/story";
import StoryModal from "@/components/Modal/Story/StoryModal";
import { Story } from "@/types/story.type";
import { clearLegacyStoryLocalStorage } from "@/utils/storyLocalStorage";

interface AuthorType {
  _id: string;
  username: string;
  profilePicture?: string;
  checkMark?: boolean;
}

interface StoryModalType {
  _id: string;
  mediaUrl: string;
  mediaType: "image" | "video";
  audioUrl?: string;
  createdAt: string;
  audioDuration?: number;
  muteOriginalAudio?: boolean;
  hasViewed?: boolean;
}

interface StoryContextType {
  openStory: (author: AuthorType, initialIndex?: number) => Promise<void>;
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

export const StoryProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const dispatch = useAppDispatch();
  const viewedAuthorIds = useAppSelector(
    (state) => state.story.viewedAuthorIds
  );

  const [showModal, setShowModal] = useState(false);
  const [modalAuthor, setModalAuthor] = useState<AuthorType | null>(null);
  const [modalInitialIndex, setModalInitialIndex] = useState(0);
  const [modalStories, setModalStories] = useState<StoryModalType[]>([]);
  const [modalDurations, setModalDurations] = useState<number[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  // Dọn key localStorage cũ một lần để trạng thái xem luôn đồng bộ từ DB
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

  const openStory = useCallback(
    async (author: AuthorType, initialIndex: number = 0) => {
      if (isLoading) return;

      setIsLoading(true);
      setModalAuthor(author);
      setModalInitialIndex(initialIndex);

      try {
        const result = await dispatch(getStoryById(author._id));

        if (getStoryById.fulfilled.match(result)) {
          const stories = result.payload;
          const transformedStories = stories
            .filter((s: Story) => {
              const story = s as unknown as {
                media: string;
                mediaType: string;
              };
              return story.media && story.mediaType;
            })
            .map((s: Story) => {
              const story = s as unknown as {
                _id: string;
                media: string;
                mediaType: string;
                audio?: string;
                audioDuration?: number;
                muteOriginalAudio?: boolean;
                createdAt: string;
                hasViewed?: boolean;
              };
              let type: "image" | "video" = "image";
              if (story.mediaType.includes("video")) type = "video";
              else if (story.mediaType.includes("image")) type = "image";
              return {
                _id: story._id,
                mediaUrl: story.media,
                mediaType: type,
                audioUrl: story.audio,
                audioDuration: story.audioDuration,
                muteOriginalAudio: story.muteOriginalAudio,
                createdAt: story.createdAt,
                hasViewed: story.hasViewed,
              };
            });

          if (transformedStories.length > 0) {
            setModalStories(transformedStories);
            setModalDurations(
              transformedStories.map(
                (s: StoryModalType) => s.audioDuration || 5
              )
            );
            setShowModal(true);
            setIsLoading(false);
          } else {
            setModalAuthor(null);
            setIsLoading(false);
          }
        } else {
          console.error("Failed to fetch stories:", result.error);
          setModalAuthor(null);
          setIsLoading(false);
        }
      } catch (error) {
        console.error("Lỗi khi mở story:", error);
        setModalAuthor(null);
        setIsLoading(false);
      }
    },
    [dispatch, isLoading]
  );

  const handleCloseModal = useCallback(() => {
    setShowModal(false);
    setModalAuthor(null);
    setModalStories([]);
    setModalDurations([]);
    setModalInitialIndex(0);
    setIsLoading(false);
  }, []);

  const viewedStatusVersion = Object.keys(viewedAuthorIds).length;

  return (
    <StoryContext.Provider
      value={{ openStory, isLoading, isAuthorViewed, viewedStatusVersion }}
    >
      {children}
      {showModal && modalStories.length > 0 && modalAuthor && (
        <StoryModal
          open={showModal}
          onClose={handleCloseModal}
          stories={modalStories}
          author={modalAuthor}
          initialIndex={modalInitialIndex}
          durations={modalDurations}
        />
      )}
    </StoryContext.Provider>
  );
};
