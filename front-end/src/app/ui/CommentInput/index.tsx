import {
  FormEvent,
  ChangeEvent,
  KeyboardEvent,
  useState,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
} from "react";
import Image from "next/image";
import { useDispatch, useSelector } from "react-redux";
import { AppDispatch, RootState } from "@/store";
import { addComment } from "@/store/comment";
import { useUser } from "@/app/hooks/useUser";
import styles from "@/components/Modal/Post/PostModal.module.scss";
import { ArrowUp, Smile, X } from "lucide-react";
import { Post } from "@/types/home.type";

const QUICK_EMOJIS = [
  "❤️", "🙌", "🔥", "👏", "😢", "😍", "😮", "😂",
  "😊", "🫶", "✨", "🥳", "😎", "🥺", "💯", "🫂",
];

const MOBILE_REACTION_EMOJIS = ["😆", "😊", "🥰", "😂", "😳", "😏", "😅"];

interface ReplyData {
  commentId: string;
  username: string;
  fullname?: string;
}

interface CommentInputProps {
  post: Post;
  comment?: string;
  handleCommentChange?: (
    e: ChangeEvent<HTMLTextAreaElement | HTMLInputElement>
  ) => void;
  handleSubmitComment?: (e: FormEvent) => void;
  isSubmitting?: boolean;
  replyTo?: ReplyData | null;
  onReplyCancel?: () => void;
  inputStyle?: React.CSSProperties;
  variant?: "default" | "reels";
  mobileSheet?: boolean;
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
  detail = false,
  variant = "default",
  mobileSheet = false,
}: CommentInputProps & { detail?: boolean }) {
  const dispatch = useDispatch<AppDispatch>();
  const { user } = useUser();
  const [commentText, setCommentText] = useState(externalComment || "");
  const [showEmoji, setShowEmoji] = useState(false);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const formRef = useRef<HTMLFormElement>(null);

  const loading = useSelector(
    (state: RootState) =>
      (state.comments as RootState["comments"]).loading[`add_${post._id}`] ||
      false
  );
  const error = useSelector(
    (state: RootState) =>
      (state.comments as RootState["comments"]).error[`add_${post._id}`]
  );

  const isCurrentlySubmitting = isSubmitting || loading;

  useEffect(() => {
    if (replyTo) {
      const mentionText = `@${replyTo.username} `;
      setCommentText(mentionText);
      inputRef.current?.focus();
    } else if (externalComment === undefined) {
      setCommentText("");
    }
  }, [replyTo, externalComment]);

  const handleInputChange = useCallback(
    (e: ChangeEvent<HTMLTextAreaElement>) => {
      const value = e.target.value;
      if (replyTo) {
        const mentionText = `@${replyTo.username} `;
        if (!value.startsWith(mentionText)) {
          setCommentText(mentionText);
          return;
        }
      }
      setCommentText(value);
      if (externalHandleChange) {
        externalHandleChange(e);
      }
    },
    [externalHandleChange, replyTo]
  );

  const handleReduxSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (commentText.trim().length === 0 || isCurrentlySubmitting) return;

    const actualCommentText = commentText.trim();
    if (replyTo) {
      const mentionText = `@${replyTo.username} `;
      if (actualCommentText.startsWith(mentionText)) {
        const contentAfterMention = actualCommentText
          .slice(mentionText.length)
          .trim();
        if (contentAfterMention.length === 0) return;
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

      setCommentText("");
      setShowEmoji(false);
      onReplyCancel?.();
    } catch {
      // handled silently
    }
  };

  const submitHandler = handleSubmitComment || handleReduxSubmit;
  const inputValue =
    externalComment !== undefined ? externalComment : commentText;
  const inputChangeHandler = externalHandleChange || handleInputChange;

  const canSubmit = replyTo
    ? inputValue.length > `@${replyTo.username} `.length
    : inputValue.trim().length > 0;

  useLayoutEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    const resize = () => {
      el.style.height = "0px";
      el.style.height = `${el.scrollHeight}px`;
    };
    resize();
    let width = el.clientWidth;
    const observer = new ResizeObserver(() => {
      if (el.clientWidth !== width) {
        width = el.clientWidth;
        resize();
      }
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [inputValue]);

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (
      e.key === "Enter" &&
      !e.shiftKey &&
      !e.nativeEvent.isComposing &&
      e.keyCode !== 229
    ) {
      e.preventDefault();
      if (canSubmit && !isCurrentlySubmitting) {
        formRef.current?.requestSubmit();
      }
    }
  };

  const insertEmoji = (emoji: string) => {
    if (externalHandleChange) return;
    setCommentText((prev) => `${prev}${emoji}`);
    setShowEmoji(false);
    inputRef.current?.focus();
  };

  if (mobileSheet) {
    return (
      <div className={styles.mobileSheetComposer}>
        {replyTo && (
          <div className={styles.replyBanner}>
            <span>
              Đang trả lời <strong>@{replyTo.username}</strong>
            </span>
            <button
              type="button"
              onClick={onReplyCancel}
              aria-label="Hủy trả lời"
            >
              <X size={15} />
            </button>
          </div>
        )}

        <div className={styles.mobileEmojiStrip} role="toolbar" aria-label="Emoji nhanh">
          {MOBILE_REACTION_EMOJIS.map((emoji) => (
            <button
              key={emoji}
              type="button"
              className={styles.mobileEmojiChip}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => insertEmoji(emoji)}
            >
              {emoji}
            </button>
          ))}
        </div>

        <form
          ref={formRef}
          onSubmit={submitHandler}
          className={styles.mobileComposerRow}
        >
          <div className={styles.mobileComposerAvatar}>
            {user?.profilePicture ? (
              <Image
                src={user.profilePicture}
                alt={user.username || "Bạn"}
                width={36}
                height={36}
                unoptimized
                className="w-full h-full object-cover rounded-full"
              />
            ) : (
              <span>{(user?.username || "U").charAt(0).toUpperCase()}</span>
            )}
          </div>

          <div className={styles.mobileComposerPill}>
            <textarea
              ref={inputRef}
              rows={1}
              placeholder={
                replyTo ? `Trả lời @${replyTo.username}...` : "Thêm bình luận..."
              }
              value={inputValue}
              onChange={inputChangeHandler}
              onKeyDown={handleKeyDown}
              className={styles.mobileComposerInput}
              disabled={isCurrentlySubmitting}
              autoFocus={Boolean(replyTo)}
              style={inputStyle}
            />
          </div>

          <button
            type="submit"
            className={`${styles.mobileSendBtn} ${canSubmit ? styles.mobileSendBtnActive : ""}`}
            disabled={!canSubmit || isCurrentlySubmitting}
            aria-label="Gửi bình luận"
          >
            <ArrowUp size={18} strokeWidth={2.5} />
          </button>
        </form>
        {error && <div className={styles.errorMessage}>{error}</div>}
      </div>
    );
  }

  return (
    <div className={styles.composerWrap}>
      {replyTo && variant !== "reels" && (
        <div className={styles.replyBanner}>
          <span>
            Đang trả lời <strong>@{replyTo.username}</strong>
          </span>
          <button
            type="button"
            onClick={onReplyCancel}
            aria-label="Hủy trả lời"
          >
            <X size={15} />
          </button>
        </div>
      )}

      {showEmoji && (
        <div
          className={styles.emojiPopover}
          role="listbox"
          aria-label="Biểu tượng cảm xúc"
        >
          {QUICK_EMOJIS.map((emoji) => (
            <button
              key={emoji}
              type="button"
              onClick={() => insertEmoji(emoji)}
            >
              {emoji}
            </button>
          ))}
        </div>
      )}

      <form
        ref={formRef}
        onSubmit={submitHandler}
        className={detail ? styles.commentFormDetail : styles.commentForm}
      >
        {variant !== "reels" && (
          <button
            type="button"
            className={styles.emojiBtn}
            aria-label="Chọn biểu tượng cảm xúc"
            onClick={() => setShowEmoji((prev) => !prev)}
          >
            <Smile size={22} strokeWidth={1.75} />
          </button>
        )}

        <div className={styles.commentInputPill}>
          <textarea
            ref={inputRef}
            rows={1}
            placeholder={
              replyTo ? `Trả lời @${replyTo.username}...` : "Bình luận..."
            }
            value={inputValue}
            onChange={inputChangeHandler}
            onKeyDown={handleKeyDown}
            className={styles.commentInput}
            disabled={isCurrentlySubmitting}
            autoFocus={Boolean(replyTo)}
            style={inputStyle}
          />
        </div>

        {(variant !== "reels" || canSubmit) && (
          <button
            type="submit"
            className={`${styles.postButton} ${canSubmit ? styles.active : ""}`}
            disabled={!canSubmit || isCurrentlySubmitting}
            aria-label="Đăng bình luận"
          >
            {isCurrentlySubmitting ? "Đang đăng..." : "Đăng"}
          </button>
        )}

        {variant === "reels" && (
          <button
            type="button"
            className={styles.emojiBtn}
            aria-label="Chọn biểu tượng cảm xúc"
            onClick={() => setShowEmoji((prev) => !prev)}
          >
            <Smile size={20} strokeWidth={1.75} />
          </button>
        )}
      </form>
      {error && <div className={styles.errorMessage}>{error}</div>}
    </div>
  );
}
