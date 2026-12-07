"use client";

import { memo, useCallback, useEffect, useMemo, useState } from "react";
import { Comment as CommentType } from "@/store/comment";
import { CommentItem, ReplyData } from "@/components/CommentItem";
import { flattenReplies } from "@/utils/commentUtils";
import styles from "@/components/Modal/Post/PostModal.module.scss";

// Compact Instagram dash button when collapsed (>= 1 reply), preserving the signature tree-line UI with a crisp right-angle bottom arm when expanded
export const CommentWithReplies = memo(
  ({
    comment,
    itemId,
    onReply,
    variant = "default",
    highlightCommentId = null,
    activeHighlightId = null,
  }: {
    comment: CommentType;
    itemId?: string;
    onReply: (replyData: ReplyData) => void;
    variant?: "default" | "reels";
    highlightCommentId?: string | null;
    activeHighlightId?: string | null;
  }) => {
    const flattenedReplies = useMemo(() => flattenReplies(comment), [comment]);
    const hasReplies = flattenedReplies.length > 0;
    const containsTargetReply = useMemo(
      () =>
        Boolean(
          highlightCommentId &&
            flattenedReplies.some(
              (r) => String(r._id) === String(highlightCommentId)
            )
        ),
      [highlightCommentId, flattenedReplies]
    );
    const [showReplies, setShowReplies] = useState(containsTargetReply);
    const isReels = variant === "reels";

    useEffect(() => {
      if (containsTargetReply) {
        setShowReplies(true);
      }
    }, [containsTargetReply]);

    const toggleReplies = useCallback(() => {
      setShowReplies((prev) => !prev);
    }, []);

    return (
      <div style={{ position: "relative", paddingBottom: isReels ? "14px" : "16px" }}>
        {/* Tree connector lines shown when replies are expanded: crisp straight vertical + 90-degree square bottom arm */}
        {hasReplies && showReplies && (
          <>
            <div
              style={{
                position: "absolute",
                left: isReels ? 16 : 20,
                top: isReels ? 38 : 46,
                bottom: isReels ? 18 : 26,
                width: 0,
                borderLeft: "2px solid rgba(255,255,255,0.18)",
                zIndex: 0,
              }}
            />
            <div
              style={{
                position: "absolute",
                left: isReels ? 16 : 20,
                bottom: isReels ? 18 : 26,
                width: isReels ? 22 : 26,
                height: 0,
                borderBottom: "2px solid rgba(255,255,255,0.18)",
                borderRadius: 0,
                zIndex: 1,
              }}
            />
          </>
        )}

        {/* Parent comment */}
        <CommentItem
          comment={comment}
          itemId={itemId}
          isReply={false}
          onReply={onReply}
          variant={variant}
          isHighlighted={Boolean(
            activeHighlightId && String(comment._id) === String(activeHighlightId)
          )}
        />

        {/* Collapsed state (>= 1 reply): clean Instagram dash button */}
        {hasReplies && !showReplies && (
          <div
            style={
              isReels
                ? { marginLeft: "42px", marginTop: "6px" }
                : { marginLeft: "52px", marginTop: "-6px", marginBottom: "6px" }
            }
          >
            <button
              type="button"
              onClick={toggleReplies}
              className={styles.repliesToggleBtn}
            >
              <span className={styles.repliesDash} aria-hidden="true" />
              <span>
                {isReels
                  ? `Xem tất cả ${flattenedReplies.length} phản hồi`
                  : `Xem câu trả lời (${flattenedReplies.length})`}
              </span>
            </button>
          </div>
        )}

        {/* Expanded state: preserve original flattened tree replies */}
        {hasReplies && showReplies && (
          <div
            className={styles.repliesExpand}
            style={isReels ? { marginTop: "10px" } : undefined}
          >
            {flattenedReplies.map((reply) => (
              <CommentItem
                key={reply._id}
                comment={reply}
                itemId={itemId}
                isReply={true}
                onReply={onReply}
                variant={variant}
                isHighlighted={Boolean(
                  activeHighlightId &&
                    String(reply._id) === String(activeHighlightId)
                )}
              />
            ))}
          </div>
        )}

        {/* Collapse button meeting the straight 90-degree bottom tree arm directly */}
        {hasReplies && showReplies && (
          <div style={{ marginLeft: isReels ? "42px" : "52px", marginTop: "2px" }}>
            <button
              type="button"
              onClick={toggleReplies}
              className={styles.repliesToggleBtn}
            >
              <span>{isReels ? "Ẩn phản hồi" : "Ẩn câu trả lời"}</span>
            </button>
          </div>
        )}
      </div>
    );
  }
);

CommentWithReplies.displayName = "CommentWithReplies";
