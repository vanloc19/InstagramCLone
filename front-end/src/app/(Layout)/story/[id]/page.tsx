"use client";

import { useEffect, useMemo } from "react";
import { useParams, useRouter } from "next/navigation";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { fetchStoryHome, getStoryById } from "@/store/story";
import StoryModal from "@/components/Modal/Story/StoryModal";
import Loading from "@/components/Loading/Loading";

export default function StoryPageDetail() {
  const params = useParams();
  const dispatch = useAppDispatch();
  const router = useRouter();
  const { stories, currentUserStories } = useAppSelector(
    (state) => state.story
  );
  const id = params?.id as string | undefined;

  // Fetch all grouped stories on mount
  useEffect(() => {
    dispatch(fetchStoryHome());
  }, [dispatch]);

  // Find the group and story index by id from URL
  const { group, storyIndex } = useMemo(() => {
    let group,
      storyIndex = 0;
    if (id && stories && stories.length > 0) {
      for (const g of stories) {
        const idx = g.stories.findIndex((s) => s._id === id);
        if (idx !== -1) {
          group = g;
          storyIndex = idx;
          break;
        }
      }
    }
    return { group, storyIndex };
  }, [id, stories]);

  // Fetch all stories of the author when group changes
  useEffect(() => {
    if (group?.author?.username) {
      dispatch(getStoryById(group.author.username));
    }
  }, [group, dispatch]);

  // Prepare stories for StoryModal (convert to StoryModal format)
  const modalStories = useMemo(() => {
    return (currentUserStories || []).map((story) => {
      if ("author" in story) {
        const type: "image" | "video" = story.mediaType?.includes("video")
          ? "video"
          : "image";
        return {
          _id: story._id,
          mediaUrl: story.media || "",
          mediaType: type,
          audioUrl: story.audio || undefined,
          audioStart: Number(story.audioStart) || 0,
          createdAt: story.createdAt || new Date().toISOString(),
          audioDuration: story.audioDuration || undefined,
          videoDuration: story.videoDuration || undefined,
          muteOriginalAudio:
            story.muteOriginalAudio === undefined
              ? Boolean(story.audio)
              : Boolean(story.muteOriginalAudio),
          musicInfo: story.musicInfo || null,
          showMusicCard: story.showMusicCard !== false,
          captionPos: story.captionPos || null,
          caption: story.caption || undefined,
        };
      }
      return story as unknown as {
        _id: string;
        mediaUrl: string;
        mediaType: "image" | "video";
        audioUrl?: string;
        audioStart?: number;
        createdAt: string;
        audioDuration?: number;
        videoDuration?: number;
        muteOriginalAudio?: boolean;
        musicInfo?: {
          _id?: string;
          nameMusic?: string | null;
          author?: string | null;
          image?: string | null;
        } | null;
        caption?: string;
      };
    });
  }, [currentUserStories]);

  const currentGroupIdx = useMemo(() => {
    if (!group || !stories.length) return -1;
    return stories.findIndex((g) => g.author._id === group.author._id);
  }, [group, stories]);

  const handleNextAuthor = () => {
    if (currentGroupIdx !== -1 && currentGroupIdx < stories.length - 1) {
      const nextFirst = stories[currentGroupIdx + 1]?.stories?.[0];
      if (nextFirst?._id) {
        router.push(`/story/${nextFirst._id}`);
        return;
      }
    }
    router.push("/");
  };

  const handlePrevAuthor = () => {
    if (currentGroupIdx > 0) {
      const prevGroup = stories[currentGroupIdx - 1];
      const prevLast = prevGroup?.stories?.[prevGroup.stories.length - 1];
      if (prevLast?._id) {
        router.push(`/story/${prevLast._id}`);
      }
    }
  };

  // Handle close logic for detail page
  const handleClose = () => {
    router.push("/");
  };

  if (!group || !modalStories.length) return <Loading />;

  return (
    <StoryModal
      open={true}
      onClose={handleClose}
      stories={modalStories}
      author={group.author}
      initialIndex={storyIndex}
      deltail={false}
      hasPrevAuthor={currentGroupIdx > 0}
      hasNextAuthor={
        currentGroupIdx !== -1 && currentGroupIdx < stories.length - 1
      }
      onPrevAuthor={handlePrevAuthor}
      onNextAuthor={handleNextAuthor}
    />
  );
}
