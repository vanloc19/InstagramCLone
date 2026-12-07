import Image from "next/image";
import { useState } from "react";
import styles from "./CaptionStep.module.scss";
import type { UploadPostProps } from "..";
import { useUser } from "@/app/hooks/useUser";
import {
  MapPin,
  UserPlus,
  ChevronLeft,
  ChevronRight,
  Smile,
  Accessibility,
} from "lucide-react";

export default function CaptionStep({
  mediaType,
  mediaPreview,
  mediaPreviews = [],
  currentIndex = 0,
  onSelectIndex,
  username,
  caption,
  setCaption,
  croppedMediaPreview,
  editedMediaPreview,
}: Pick<
  UploadPostProps,
  | "mediaType"
  | "mediaPreview"
  | "mediaPreviews"
  | "currentIndex"
  | "onSelectIndex"
  | "edit"
  | "username"
  | "caption"
  | "setCaption"
  | "handleSubmit"
  | "isUploading"
  | "croppedMediaPreview"
  | "editedMediaPreview"
>) {
  const [isFacebookShareEnabled, setIsFacebookShareEnabled] = useState(true);
  const { user } = useUser();

  const finalPreview = editedMediaPreview || croppedMediaPreview || mediaPreview || "";
  const displayUsername = username || user?.username || "Người dùng";

  return (
    <div className={styles.captionContent}>
      <div className={styles.captionImageContainer}>
        {mediaType === "image" && finalPreview && (
          <div className={styles.captionImageWrapper}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={finalPreview}
              alt="Xem trước bài viết"
              className={styles.captionImage}
            />
          </div>
        )}
        {mediaType === "video" && mediaPreview && (
          <div className={styles.captionImageWrapper}>
            <video
              src={mediaPreview}
              controls
              className={styles.captionImage}
              playsInline
            />
          </div>
        )}

        {mediaPreviews.length > 1 && currentIndex > 0 && (
          <button
            type="button"
            className={`${styles.slideNavBtn} ${styles.slideNavPrev}`}
            aria-label="Ảnh trước"
            onClick={() => onSelectIndex?.(currentIndex - 1)}
          >
            <ChevronLeft size={18} strokeWidth={2.4} />
          </button>
        )}
        {mediaPreviews.length > 1 && currentIndex < mediaPreviews.length - 1 && (
          <button
            type="button"
            className={`${styles.slideNavBtn} ${styles.slideNavNext}`}
            aria-label="Ảnh tiếp theo"
            onClick={() => onSelectIndex?.(currentIndex + 1)}
          >
            <ChevronRight size={18} strokeWidth={2.4} />
          </button>
        )}
        {mediaPreviews.length > 1 && (
          <div className={styles.slideDots}>
            {mediaPreviews.map((_, idx) => (
              <button
                key={idx}
                type="button"
                className={`${styles.slideDot} ${
                  idx === currentIndex ? styles.slideDotActive : ""
                }`}
                aria-label={`Ảnh ${idx + 1}`}
                onClick={() => onSelectIndex?.(idx)}
              />
            ))}
          </div>
        )}
      </div>
      <div className={styles.captionPanel}>
        <div className={styles.captionUserInfo}>
          <div className={styles.captionAvatar}>
            {user?.profilePicture ? (
              <Image
                src={user.profilePicture}
                alt="avatar"
                width={32}
                height={32}
                unoptimized={
                  user.profilePicture.startsWith("data:") ||
                  user.profilePicture.startsWith("blob:")
                }
                className={styles.captionAvatarImage}
              />
            ) : (
              <span className={styles.captionAvatarFallback}>
                {displayUsername.charAt(0).toUpperCase()}
              </span>
            )}
          </div>
          <span className={styles.captionUsername}>{displayUsername}</span>
        </div>
        <textarea
          value={caption}
          onChange={(e) => setCaption(e.target.value)}
          placeholder="Viết chú thích..."
          className={styles.captionTextarea}
          rows={5}
          maxLength={2200}
        />
        <div className={styles.textareaFooter}>
          <Smile size={20} color="#a3a3a3" className={styles.emojiIcon} />
          <span className={styles.captionCounter}>{caption.length}/2,200</span>
        </div>

        <div className={styles.captionOptions}>
          <div className={styles.captionOption}>
            <span>Thêm vị trí</span>
            <MapPin size={20} color="#a3a3a3" />
          </div>
          <div className={styles.captionOption}>
            <span>Thêm cộng tác viên</span>
            <UserPlus size={20} color="#a3a3a3" />
          </div>
        </div>
        <div className={styles.shareSection}>
          <span className={styles.shareSectionTitle}>Chia sẻ lên</span>
          <div className={styles.shareOption}>
            <div
              className={
                styles.shareOptionInfo + " flex items-center space-x-2"
              }
            >
              <div className={styles.shareAvatarWrap}>
                {user?.profilePicture ? (
                  <Image
                    src={user.profilePicture}
                    alt={user?.fullName || displayUsername}
                    width={36}
                    height={36}
                    unoptimized={
                      user.profilePicture.startsWith("data:") ||
                      user.profilePicture.startsWith("blob:")
                    }
                    className={styles.shareIcon}
                  />
                ) : (
                  <span className={styles.captionAvatarFallback}>
                    {displayUsername.charAt(0).toUpperCase()}
                  </span>
                )}
              </div>
              <div className="flex flex-col">
                <span className="font-medium">
                  {user?.fullName || displayUsername}
                </span>
                <span className="text-sm text-gray-500">
                  Facebook • Tùy chỉnh
                </span>
              </div>
            </div>
            <div
              className={`${styles.shareToggle} ${
                isFacebookShareEnabled ? styles.enabled : ""
              }`}
              onClick={() => setIsFacebookShareEnabled(!isFacebookShareEnabled)}
            >
              <div className={styles.shareToggleThumb}></div>
            </div>
          </div>
        </div>
        <div className={styles.captionOption}>
          <span>Trợ năng</span>
          <Accessibility size={20} color="#a3a3a3" />
        </div>
        <div className={styles.captionOption}>
          <span>Cài đặt nâng cao</span>
          <ChevronRight size={20} color="#a3a3a3" />
        </div>
      </div>
    </div>
  );
}
