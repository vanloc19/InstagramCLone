import {
  FormEvent,
  ChangeEvent,
  useState,
  useCallback,
  useEffect,
} from "react";
import { VscSend } from "react-icons/vsc";
import { useDispatch, useSelector } from "react-redux";
import { AppDispatch, RootState } from "@/store";
import { addComment } from "@/store/comment";
import styles from "@/components/Modal/Post/PostModal.module.scss";
import { X } from "lucide-react";
import { Post } from "@/types/home.type";
import Image from "next/image";
import { useUser } from "@/app/hooks/useUser";

interface ReplyData {
  commentId: string;
  username: string;
  fullname?: string;
}

interface CommentInputProps {
  post: Post;
  comment?: string;
  handleCommentChange?: (e: ChangeEvent<HTMLInputElement>) => void;
  handleSubmitComment?: (e: FormEvent) => void;
  isSubmitting?: boolean;
  replyTo?: ReplyData | null;
  onReplyCancel?: () => void;
  inputStyle?: React.CSSProperties;
}

export default function CommentInput({
  post,
  comment: externalComment,
  handleCommentChange: externalHandleChange,
  handleSubmitComment,
  isSubmitting = false,
  replyTo,
  onReplyCancel,
  inputStyle,
  detail = false, // Thêm prop detail để xác định chế độ detail
}: CommentInputProps & { detail?: boolean }) {
  const dispatch = useDispatch<AppDispatch>();
  const { user } = useUser();

  // Local state for comment input
  const [commentText, setCommentText] = useState(externalComment || "");

  const loading = useSelector(
    (state: RootState) =>
      (state.comments as RootState["comments"]).loading[`add_${post._id}`] ||
      false
  );
  const error = useSelector(
    (state: RootState) =>
      (state.comments as RootState["comments"]).error[`add_${post._id}`]
  );

  // Determine if we're currently submitting
  const isCurrentlySubmitting = isSubmitting || loading;

  // Effect to handle reply mode
  useEffect(() => {
    if (replyTo) {
      const mentionText = `@${replyTo.username} `;
      setCommentText(mentionText);
    } else {
      // Only clear if we're not externally controlled
      if (externalComment === undefined) {
        setCommentText("");
      }
    }
  }, [replyTo, externalComment]);

  // Handle input change
  const handleInputChange = useCallback(
    (e: ChangeEvent<HTMLInputElement>) => {
      const value = e.target.value;

      // If we're in reply mode, ensure the mention stays
      if (replyTo) {
        const mentionText = `@${replyTo.username} `;
        if (!value.startsWith(mentionText)) {
          // If user tries to delete the mention, restore it
          setCommentText(mentionText);
          return;
        }
      }

      setCommentText(value);

      // Call external handler if provided
      if (externalHandleChange) {
        externalHandleChange(e);
      }
    },
    [externalHandleChange, replyTo]
  );

  // Handle submit with Redux - MODIFIED to include mention in the actual comment text
  const handleReduxSubmit = async (e: FormEvent) => {
    e.preventDefault();

    if (commentText.trim().length === 0 || isCurrentlySubmitting) {
      return;
    }

    // For replies, we keep the full text including the mention
    let actualCommentText = commentText.trim();

    if (replyTo) {
      const mentionText = `@${replyTo.username} `;
      // Check if there's actual content after the mention
      if (actualCommentText.startsWith(mentionText)) {
        const contentAfterMention = actualCommentText
          .slice(mentionText.length)
          .trim();
        if (contentAfterMention.length === 0) {
          return; // Don't submit if only mention text
        }
        // Keep the full text with mention for display purposes
        actualCommentText = actualCommentText;
      }
    }

    try {
      await dispatch(
        addComment({
          itemId: post._id,
          itemType: post.type,
          text: actualCommentText,
          parentId: replyTo?.commentId,
        })
      ).unwrap();

      // Clear input and reply state after successful submission
      setCommentText("");
      if (onReplyCancel) {
        onReplyCancel();
      }
    } catch (error) {
      console.error("Failed to add comment:", error);
    }
  };

  // Use custom handler if provided, otherwise use Redux handler
  const submitHandler = handleSubmitComment || handleReduxSubmit;

  // Use external comment value if controlled from parent
  const inputValue =
    externalComment !== undefined ? externalComment : commentText;
  const inputChangeHandler = externalHandleChange || handleInputChange;

  // Calculate if we can submit
  const canSubmit = replyTo
    ? inputValue.length > `@${replyTo.username} `.length
    : inputValue.trim().length > 0;

  return (
    <div className="flex-shrink-0">
      {/* Reply indicator */}
      {replyTo && (
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            padding: "8px 12px",
            backgroundColor: "rgba(255,255,255,0.08)",
            borderRadius: "8px",
            margin: "8px 14px 0",
            fontSize: "13px",
            color: "rgba(255,255,255,0.85)",
          }}
        >
          <span>
            Đang trả lời <strong>@{replyTo.username}</strong>
          </span>
          <button
            type="button"
            onClick={onReplyCancel}
            style={{
              background: "none",
              border: "none",
              color: "rgba(255,255,255,0.6)",
              cursor: "pointer",
              padding: "4px",
              borderRadius: "4px",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <X size={16} />
          </button>
        </div>
      )}

      <form
        onSubmit={submitHandler}
        className={detail ? styles.commentFormDetail : styles.commentForm}
      >
        <div className={styles.commentInputAvatar}>
          {user?.profilePicture ? (
            <Image
              src={user.profilePicture}
              alt="Avatar"
              width={32}
              height={32}
              className="w-8 h-8 rounded-full object-cover"
            />
          ) : (
            <div className="w-8 h-8 rounded-full bg-zinc-700" />
          )}
        </div>

        <div className={styles.commentInputPill}>
          <input
            type="text"
            placeholder={
              replyTo ? `Trả lời @${replyTo.username}...` : "Bình luận..."
            }
            value={inputValue}
            onChange={inputChangeHandler}
            className={styles.commentInput}
            disabled={isCurrentlySubmitting}
            autoFocus={!!replyTo}
            style={inputStyle}
          />
        </div>
        <button
          type="submit"
          className={`${styles.postButton} ${canSubmit ? styles.active : ""}`}
          disabled={!canSubmit || isCurrentlySubmitting}
          aria-label="Gửi bình luận"
        >
          {isCurrentlySubmitting ? (
            <div
              style={{
                width: "20px",
                height: "20px",
                border: "2px solid rgba(255,255,255,0.3)",
                borderTop: "2px solid currentColor",
                borderRadius: "50%",
                animation: "spin 1s linear infinite",
              }}
            ></div>
          ) : (
            <VscSend size={20} />
          )}
        </button>
        {error && <div className={styles.errorMessage}>{error}</div>}
      </form>
    </div>
  );
}
