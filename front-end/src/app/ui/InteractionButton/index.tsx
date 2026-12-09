"use client";

import styles from "@/components/Modal/Post/PostModal.module.scss";
import { Post } from "@/types/home.type";
import { CSSProperties, useEffect, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import { useCount } from "@/app/hooks/useCount";
import { GoHeart, GoHeartFill } from "react-icons/go";
import { IoBookmarkOutline } from "react-icons/io5";
import Image from "next/image";
import { socketService } from "@/server/socket";
import { useUser } from "@/app/hooks/useUser";
import { hasClientAuthSession } from "@/utils/authSession";

interface InteractionButtonProps {
  post: Post;
  style?: CSSProperties;
  onClick?: (e: React.MouseEvent<HTMLButtonElement | HTMLDivElement>) => void;
  TotalHeart?: number;
  TotalComment?: number;
  isLiked?: boolean;
  onLikeRealtime?: (postId: string, isLike: boolean) => void;
}

export default function InteractionButton({
  post,
  style,
  onClick,
  TotalHeart,
  TotalComment,
  isLiked,
  onLikeRealtime,
}: InteractionButtonProps) {
  const { format } = useCount();
  const { user } = useUser();
  const router = useRouter();
  const [liked, setLiked] = useState(Boolean(isLiked));
  const [totalLikes, setTotalLikes] = useState(TotalHeart || 0);

  useEffect(() => {
    const handlePostLiked = (data: {
      postId: string;
      userId: string;
      isLike: boolean;
      totalLikes: number;
    }) => {
      if (data.postId === post._id) {
        setTotalLikes(data.totalLikes);
        if (data.userId === user?._id) setLiked(data.isLike);
      }
    };
    socketService.onPostLiked(handlePostLiked);
    return () => socketService.offPostLiked(handlePostLiked);
  }, [post._id, user?._id]);

  useEffect(() => {
    setLiked(Boolean(isLiked));
    setTotalLikes(TotalHeart || 0);
  }, [isLiked, TotalHeart]);

  const handleLike = useCallback(() => {
    if (!user?._id && !hasClientAuthSession()) {
      router.push("/accounts/login");
      return;
    }
    if (!user?._id) return;
    if (liked) {
      setLiked(false);
      setTotalLikes((prev) => Math.max(prev - 1, 0));
      onLikeRealtime?.(post._id, false);
    } else {
      setLiked(true);
      setTotalLikes((prev) => prev + 1);
      onLikeRealtime?.(post._id, true);
    }
    socketService.emitPostLike({ postId: post._id, userId: user._id });
  }, [post._id, user?._id, liked, onLikeRealtime, router]);

  return (
    <div className={styles.interactionBar} style={{ width: "100%", ...style }}>
      <div className={styles.leftButtons}>
        <button
          type="button"
          className={styles.actionButton}
          onClick={handleLike}
          aria-label={liked ? "Bỏ thích" : "Thích"}
        >
          {liked ? (
            <GoHeartFill size={26} style={{ color: "#ff3040" }} />
          ) : (
            <GoHeart size={26} />
          )}
          <span className={styles.count}>{format(totalLikes)}</span>
        </button>
        <button
          type="button"
          className={styles.actionButton}
          onClick={onClick}
          aria-label="Bình luận"
        >
          <Image
            src="/icons/combo/comment.svg"
            alt="comment"
            width={22}
            height={22}
            style={{ color: "white" }}
          />
          {typeof TotalComment === "number" && TotalComment > 0 && (
            <span className={styles.count}>{format(TotalComment)}</span>
          )}
        </button>
      </div>
      <button
        type="button"
        className={styles.actionButton}
        aria-label="Lưu"
        onClick={() => {
          if (!user?._id && !hasClientAuthSession()) {
            router.push("/accounts/login");
          }
        }}
      >
        <IoBookmarkOutline size={24} />
      </button>
    </div>
  );
}
