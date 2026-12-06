"use client";

import { useState, useEffect, useRef } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import styles from "./PostModal.module.scss";
import { X } from "lucide-react";
import { useTime } from "@/app/hooks/useTime";
import PostSetting from "./PostSetting";
import { deletePostById } from "@/server/posts";
import { Post } from "@/types/home.type";
import Comment from "@/app/ui/Comment";
import CommentInput from "@/app/ui/CommentInput";
import InteractionButton from "@/app/ui/InteractionButton";
import { BiDotsHorizontalRounded } from "react-icons/bi";
import { useCount } from "@/app/hooks/useCount";
import { usePostContext } from "@/contexts/PostContext";
import ShortenCaption from "@/components/ShortenCaption";
import VideoPlayer, {
  acquireVideoModalLock,
  releaseVideoModalLock,
} from "@/components/VideoPlayer";
import { useHandleUserClick } from "@/utils/useHandleUserClick";

type PostModalProps = {
  post: Post;
  onClose?: () => void;
  initialVideoTime?: number;
  detail?: boolean;
};

interface ReplyData {
  commentId: string;
  username: string;
  fullname?: string;
}

export default function PostModal({
  post,
  onClose,
  initialVideoTime = 0,
  detail = false,
}: PostModalProps) {
  const router = useRouter();
  const { fromNow } = useTime();
  const handleUserClick = useHandleUserClick();
  const [showSettings, setShowSettings] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const previousUrl = useRef<string>("");
  const [replyTo, setReplyTo] = useState<ReplyData | null>(null);
  const [objectFit, setObjectFit] = useState<"contain" | "cover">("contain");
  const { format } = useCount();
  const { handleLikeRealtime, posts } = usePostContext();

  const currentPost = posts.find((p) => p._id === post._id) || post;

  const determineObjectFit = (
    width: number,
    height: number
  ): "contain" | "cover" => {
    if (!width || !height) return "contain";
    const aspectRatio = width / height;
    return aspectRatio >= 0.8 && aspectRatio <= 1.2 ? "cover" : "contain";
  };

  const handleVideoLoadedMetadata = (
    e: React.SyntheticEvent<HTMLVideoElement>
  ) => {
    const video = e.currentTarget;
    if (video) {
      setObjectFit(determineObjectFit(video.videoWidth, video.videoHeight));
    }
  };

  const handleImageLoad = (event: React.SyntheticEvent<HTMLImageElement>) => {
    const img = event.currentTarget;
    setObjectFit(determineObjectFit(img.naturalWidth, img.naturalHeight));
  };

  useEffect(() => {
    if (!detail) {
      acquireVideoModalLock();
      previousUrl.current = window.location.pathname + window.location.search;
      const newUrl = `/post/${post._id}`;
      window.history.pushState({ path: newUrl }, "", newUrl);

      return () => {
        releaseVideoModalLock();
        // Chỉ restore URL gốc nếu vẫn đang ở /post/:id (tránh đè URL khi user bấm vào profile/route khác)
        if (window.location.pathname === newUrl) {
          window.history.replaceState(
            { path: previousUrl.current },
            "",
            previousUrl.current || "/"
          );
        }
      };
    }
  }, [post._id, detail]);

  const navigateToUser = (username?: string) => {
    if (!username) return;
    if (onClose) onClose();
    handleUserClick(username);
  };

  useEffect(() => {
    if (!detail && onClose) {
      const handlePopState = () => {
        onClose();
      };
      window.addEventListener("popstate", handlePopState);
      return () => {
        window.removeEventListener("popstate", handlePopState);
      };
    }
  }, [onClose, detail]);

  const toggleSettings = () => {
    setShowSettings((prev) => !prev);
  };

  const handleSettingAction = async (action: string) => {
    if (action === "delete") {
      try {
        await deletePostById(post._id);
        setShowSettings(false);
        if (onClose) onClose();

        const username = localStorage.getItem("username");
        router.push(username ? `/${username}` : "/");
      } catch (error: unknown) {
        const message =
          error instanceof Error ? error.message : "Lỗi không xác định";
        console.error("Xóa bài viết thất bại:", message);
        setShowSettings(false);
        if (onClose) onClose();
      }
    } else {
      setShowSettings(false);
    }
  };

  const handleReplySelect = (replyData: ReplyData) => {
    setReplyTo(replyData);
  };

  const handleReplyCancel = () => {
    setReplyTo(null);
  };

  const renderContent = () => (
    <div
      className={
        detail
          ? `${styles.postContainer} ${styles.postContainerDetail}`
          : styles.postContainer
      }
    >
      {/* Phần hình ảnh / video */}
      <div className={styles.imageContainer}>
        {post.type === "image" ? (
          <Image
            src={post.fileUrl}
            alt={post.caption || "Post"}
            fill
            className={styles.postImage}
            style={{ objectFit }}
            onLoad={handleImageLoad}
          />
        ) : post.type === "video" ? (
          <VideoPlayer
            ref={videoRef}
            src={post.fileUrl}
            initialTime={initialVideoTime}
            autoPlay={true}
            loop={true}
            playsInline={true}
            objectFit={objectFit}
            showFullscreen={true}
            isModalPlayer={true}
            onLoadedMetadata={handleVideoLoadedMetadata}
          />
        ) : null}
      </div>

      {/* Phần thông tin và tương tác */}
      <div className={styles.infoContainer}>
        <div className={styles.postHeader}>
          <div className={styles.userInfo}>
            <div
              className={styles.avatarContainer}
              onClick={() => navigateToUser(post.author?.username)}
              style={{ cursor: "pointer" }}
            >
              {post.author?.profilePicture ? (
                <Image
                  src={post.author.profilePicture}
                  alt={post.author.username || "Avatar"}
                  width={32}
                  height={32}
                  className={styles.avatar}
                />
              ) : (
                <div className={styles.defaultAvatar} />
              )}
            </div>
            <div className={styles.userDetails}>
              <span
                className={`${styles.username} flex items-center gap-0.5 cursor-pointer hover:underline`}
                onClick={() => navigateToUser(post.author?.username)}
              >
                {post.author?.username}
                {post.author?.checkMark && (
                  <span
                    style={{
                      display: "inline-block",
                      verticalAlign: "middle",
                      marginLeft: 4,
                    }}
                  >
                    <svg
                      aria-label="Đã xác minh"
                      fill="#0095F6"
                      height="12"
                      role="img"
                      viewBox="0 0 40 40"
                      width="12"
                    >
                      <title>Đã xác minh</title>
                      <path
                        d="M19.998 3.094 14.638 0l-2.972 5.15H5.432v6.354L0 14.64 3.094 20 0 25.359l5.432 3.137v5.905h5.975L14.638 40l5.36-3.094L25.358 40l3.232-5.6h6.162v-6.01L40 25.359 36.905 20 40 14.641l-5.248-3.03v-6.46h-6.419L25.358 0l-5.36 3.094Zm7.415 11.225 2.254 2.287-11.43 11.5-6.835-6.93 2.244-2.258 4.587 4.581 9.18-9.18Z"
                        fillRule="evenodd"
                      />
                    </svg>
                  </span>
                )}
              </span>
              <ShortenCaption
                text={post.caption}
                maxLines={1}
                className={styles.caption}
              />
            </div>
          </div>
          <button
            type="button"
            className={styles.moreButton}
            onClick={toggleSettings}
          >
            <BiDotsHorizontalRounded size={24} />
          </button>
        </div>

        <Comment post={currentPost} onReplySelect={handleReplySelect} />

        <InteractionButton
          post={currentPost}
          isLiked={currentPost.isLike}
          TotalHeart={currentPost.totalLikes}
          TotalComment={currentPost.totalComments}
          onLikeRealtime={handleLikeRealtime}
        />

        <div className={styles.likesInfo}>
          {currentPost.totalLikes === 0 ? (
            <p>
              Hãy là người đầu tiên <strong>thích bài viết này</strong>
            </p>
          ) : (
            <span className={styles.alo}>
              {format(currentPost.totalLikes)} người thích
            </span>
          )}

          {currentPost.createdAt && (
            <p className={styles.timestamp}>{fromNow(currentPost.createdAt)}</p>
          )}
        </div>

        <CommentInput
          post={currentPost}
          replyTo={replyTo}
          onReplyCancel={handleReplyCancel}
          detail={detail}
        />
      </div>
    </div>
  );

  if (detail) {
    return (
      <>
        {renderContent()}
        {showSettings && (
          <PostSetting
            onClose={() => setShowSettings(false)}
            onAction={handleSettingAction}
            profileId={post.author?.username}
          />
        )}
      </>
    );
  }

  return (
    <div className={styles.modalOverlay}>
      <button type="button" className={styles.closeButton} onClick={onClose}>
        <X size={24} />
      </button>
      <div className={styles.modalContent}>{renderContent()}</div>

      {showSettings && (
        <PostSetting
          onClose={() => setShowSettings(false)}
          onAction={handleSettingAction}
          profileId={post.author?.username}
        />
      )}
    </div>
  );
}
