"use client";

import { useEffect, useState, useRef, useCallback, useMemo } from "react";
import { useDispatch, useSelector } from "react-redux";
import { RootState, AppDispatch } from "@/store";
import {
  fetchComments,
  setActiveItem,
  clearActiveItem,
  loadMoreComments,
  handleSocketCommentCreated,
  handleSocketCommentLiked,
  handleSocketCommentsUpdated,
  Comment as CommentType,
  CommentMetrics,
} from "@/store/comment";
import { socketService } from "@/server/socket";
import styles from "@/components/Modal/Post/PostModal.module.scss";
import { Post } from "@/types/home.type";
import { X } from "lucide-react";
import CommentInput from "../CommentInput";
import { CommentWithReplies } from "@/components/CommentWithReplies";
import { ReplyData } from "@/components/CommentItem";
import { flattenReplies } from "@/utils/commentUtils";
import { useSearchParams } from "next/navigation";
import { getSessionUserId } from "@/utils/authSession";
import { useDelayedLoading } from "@/app/hooks/useDelayedLoading";
import { useVirtualizer } from "@/app/hooks/useVirtualizer";

const CommentSkeleton = ({ withReply = false }: { withReply?: boolean }) => (
  <div
    style={{
      padding: "12px 0",
      borderBottom: "1px solid rgba(255,255,255,0.06)",
    }}
  >
    <div style={{ display: "flex", gap: "12px", alignItems: "flex-start" }}>
      <div className="w-8 h-8 rounded-full ig-skeleton flex-shrink-0" />
      <div className="flex-1 space-y-2">
        <div className="w-24 h-3.5 rounded ig-skeleton" />
        <div className="w-full h-3.5 rounded ig-skeleton" />
        <div className="w-3/4 h-3.5 rounded ig-skeleton" />
        <div className="flex gap-4 pt-1">
          <div className="w-10 h-3 rounded ig-skeleton" />
          <div className="w-14 h-3 rounded ig-skeleton" />
        </div>
      </div>
    </div>
    {withReply && (
      <div style={{ marginLeft: "44px", marginTop: "12px" }}>
        <div style={{ display: "flex", gap: "8px", alignItems: "flex-start" }}>
          <div className="w-6 h-6 rounded-full ig-skeleton flex-shrink-0" />
          <div className="flex-1 space-y-1.5">
            <div className="w-20 h-3 rounded ig-skeleton" />
            <div className="w-5/6 h-3 rounded ig-skeleton" />
          </div>
        </div>
      </div>
    )}
  </div>
);

const CommentsListSkeleton = () => (
  <div style={{ paddingRight: "6px" }}>
    {[0, 1, 2, 3, 4].map((index) => (
      <CommentSkeleton key={index} withReply={index % 2 === 1} />
    ))}
  </div>
);

export default function Comment({
  post,
  onReplySelect,
  onClose,
  animationClass = "",
  variant = "default",
}: {
  post: Post;
  onReplySelect?: (replyData: ReplyData) => void;
  onClose?: () => void;
  animationClass?: string;
  variant?: "default" | "reels";
}) {
  const dispatch = useDispatch<AppDispatch>();

  const [replyTo, setReplyTo] = useState<ReplyData | null>(null);
  const commentsListRef = useRef<HTMLDivElement>(null);
  const searchParams = useSearchParams();
  const commentId = searchParams?.get("commentId");
  const [activeHighlightId, setActiveHighlightId] = useState<string | null>(null);
  const [mobileKeyboardState, setMobileKeyboardState] = useState<{
    open: boolean;
    vvOffsetTop: number;
    vvBottomY: number;
    restingTop: number;
    restingHeight: number;
  } | null>(null);
  const restingViewportHeightRef = useRef<number>(0);
  const scrolledTargetKeyRef = useRef<string | null>(null);
  const autoLoadPagesRef = useRef(0);

  // TikTok-style mobile keyboard docking: keep the comment sheet visually locked below the video
  // even when iOS Safari scrolls visualViewport, and float ONLY the footer composer dock flush above the keyboard.
  useEffect(() => {
    if (!onClose || typeof window === "undefined") return;
    const vv = window.visualViewport;
    if (!vv) return;

    restingViewportHeightRef.current = Math.max(
      window.innerHeight,
      Math.round(vv.height)
    );

    const syncViewport = () => {
      const restingH = Math.max(restingViewportHeightRef.current, window.innerHeight);
      const keyboardOpen = restingH - vv.height > 110;
      if (keyboardOpen) {
        const restingHeight = commentId
          ? Math.min(Math.round(restingH * 0.88), 760)
          : Math.min(Math.round(restingH * 0.72), 640);
        const restingTop = Math.max(72, restingH - restingHeight);
        setMobileKeyboardState({
          open: true,
          vvOffsetTop: Math.max(0, Math.round(vv.offsetTop)),
          vvBottomY: Math.round(vv.offsetTop + vv.height),
          restingTop,
          restingHeight,
        });
      } else {
        restingViewportHeightRef.current = Math.max(
          window.innerHeight,
          Math.round(vv.height)
        );
        setMobileKeyboardState(null);
      }
    };

    syncViewport();
    vv.addEventListener("resize", syncViewport);
    vv.addEventListener("scroll", syncViewport);
    return () => {
      vv.removeEventListener("resize", syncViewport);
      vv.removeEventListener("scroll", syncViewport);
    };
  }, [onClose, commentId]);

  const rawComments = useSelector(
    (state: RootState) => state.comments.commentsByItem[post._id] || []
  );
  const loading = useSelector(
    (state: RootState) => state.comments.loading[post._id] || false
  );
  const loadingMore = useSelector(
    (state: RootState) => state.comments.loadingMore[post._id] || false
  );
  const error = useSelector(
    (state: RootState) => state.comments.error[post._id]
  );
  const metrics = useSelector(
    (state: RootState) => state.comments.metrics[post._id]
  );

  const showInitialSkeleton = useDelayedLoading(
    loading && rawComments.length === 0,
    180
  );

  const comments = useMemo(() => {
    const seen = new Set();
    return rawComments.filter((comment) => {
      if (seen.has(comment._id)) return false;
      seen.add(comment._id);
      return true;
    });
  }, [rawComments]);

  const handleReply = useCallback(
    (replyData: ReplyData) => {
      if (onReplySelect) {
        onReplySelect(replyData);
      } else {
        setReplyTo(replyData);
      }
    },
    [onReplySelect]
  );

  const handleReplyCancel = useCallback(() => {
    setReplyTo(null);
  }, []);

  const handleCommentsClick = (e: React.MouseEvent) => {
    e.stopPropagation();
  };

  const handleLoadMore = useCallback(() => {
    if (!metrics?.hasMore || loadingMore) return;
    const itemType = post.type as "post" | "reel" | "image";
    dispatch(
      loadMoreComments({
        itemId: post._id,
        itemType,
        limit: 15,
      })
    );
  }, [dispatch, post._id, post.type, metrics?.hasMore, loadingMore]);

  const {
    containerRef: virtualListRef,
    measureRef,
    getItemOffset,
    startIndex,
    endIndex,
    offsetY,
    totalHeight,
  } = useVirtualizer({
    count: comments.length,
    estimatedItemHeight: variant === "reels" ? 70 : 96,
    overscan: 5,
    scrollMode: "container",
    scrollContainerRef: commentsListRef,
    resetKey: post._id,
    onNearEnd: handleLoadMore,
    nearEndThreshold: 260,
    hasMore: Boolean(metrics?.hasMore),
    loading: loadingMore,
    requireScrollAfterFetch: true,
  });

  const visibleComments = useMemo(
    () =>
      endIndex >= startIndex ? comments.slice(startIndex, endIndex + 1) : [],
    [comments, startIndex, endIndex]
  );

  useEffect(() => {
    const itemType = post.type as "post" | "reel" | "image";
    const currentUserId =
      typeof window !== "undefined"
        ? getSessionUserId() ?? undefined
        : undefined;

    dispatch(setActiveItem({ id: post._id, type: itemType }));

    dispatch(
      fetchComments({
        itemId: post._id,
        itemType,
        limit: 15,
        focusCommentId: commentId || undefined,
      })
    );

    const onCommentsUpdated = (data: {
      comments: unknown[];
      metrics: Record<string, unknown>;
      itemId: string;
      itemType: string;
    }) => {
      if (data.itemId === post._id) {
        const m = data.metrics as Partial<CommentMetrics>;
        dispatch(
          handleSocketCommentsUpdated({
            ...data,
            comments: data.comments as CommentType[],
            metrics: {
              totalComments: m.totalComments ?? 0,
              totalReplies: m.totalReplies ?? 0,
              totalLikes: m.totalLikes ?? 0,
              hasMore: m.hasMore ?? false,
            },
          })
        );
      }
    };

    const onCommentCreated = (data: {
      itemId: string;
      itemType: "post" | "reel";
      comment: Record<string, unknown>;
      totalComments?: number;
    }) => {
      if (data.itemId === post._id && data.comment) {
        dispatch(
          handleSocketCommentCreated({
            itemId: data.itemId,
            itemType: data.itemType,
            comment: data.comment as unknown as CommentType,
            currentUserId,
            totalComments: data.totalComments,
          })
        );
      }
    };

    const onCommentLiked = (data: {
      commentId: string;
      itemId: string;
      userId: string;
      isLiked: boolean;
      likeCount: number;
    }) => {
      if (data.itemId === post._id) {
        dispatch(
          handleSocketCommentLiked({
            ...data,
            currentUserId,
          })
        );
      }
    };

    socketService.onCommentsUpdated(onCommentsUpdated);
    socketService.onCommentCreated(
      onCommentCreated as unknown as Parameters<
        typeof socketService.onCommentCreated
      >[0]
    );
    socketService.onCommentLiked(onCommentLiked);

    return () => {
      socketService.offCommentsUpdated(onCommentsUpdated);
      socketService.offCommentCreated(
        onCommentCreated as unknown as Parameters<
          typeof socketService.offCommentCreated
        >[0]
      );
      socketService.offCommentLiked(onCommentLiked);
      dispatch(clearActiveItem());
    };
  }, [dispatch, post._id, post.type, commentId]);

  useEffect(() => {
    scrolledTargetKeyRef.current = null;
    autoLoadPagesRef.current = 0;
    setActiveHighlightId(commentId || null);
  }, [commentId, post._id]);

  useEffect(() => {
    if (!commentId || !commentsListRef.current) return;
    const targetKey = `${post._id}:${commentId}`;
    if (scrolledTargetKeyRef.current === targetKey) return;

    const findElement = () => {
      const container = commentsListRef.current;
      if (!container) return null;
      const escaped = commentId.replace(/["'\\]/g, "\\$&");
      return container.querySelector<HTMLElement>(
        `[data-comment-id="${escaped}"], [data-reply-id="${escaped}"]`
      );
    };

    const finishScroll = (el: HTMLElement) => {
      scrolledTargetKeyRef.current = targetKey;
      setActiveHighlightId(commentId);
      el.scrollIntoView({ behavior: "smooth", block: "center" });
    };

    const existingEl = findElement();
    if (existingEl) {
      finishScroll(existingEl);
      return;
    }

    const targetIndex = comments.findIndex(
      (c) =>
        String(c._id) === String(commentId) ||
        flattenReplies(c).some((r) => String(r._id) === String(commentId))
    );

    if (targetIndex >= 0) {
      // Jump virtualized list near the parent comment so it mounts & auto-expands replies
      commentsListRef.current.scrollTop = Math.max(
        0,
        getItemOffset(targetIndex) - 48
      );
      let attempts = 0;
      const pollTimer = setInterval(() => {
        attempts += 1;
        const mounted = findElement();
        if (mounted) {
          clearInterval(pollTimer);
          finishScroll(mounted);
        } else if (attempts >= 20) {
          clearInterval(pollTimer);
        }
      }, 80);
      return () => {
        clearInterval(pollTimer);
      };
    }

    // Fallback if backend didn't pin it and target is on a later page
    if (
      metrics?.focusedCommentFound !== false &&
      !loading &&
      !loadingMore &&
      metrics?.hasMore &&
      autoLoadPagesRef.current < 4
    ) {
      autoLoadPagesRef.current += 1;
      handleLoadMore();
    }
  }, [
    commentId,
    post._id,
    comments,
    getItemOffset,
    loading,
    loadingMore,
    metrics?.hasMore,
    metrics?.focusedCommentFound,
    handleLoadMore,
  ]);

  const targetMissing = Boolean(
    commentId &&
      !loading &&
      metrics?.focusedCommentFound === false &&
      !comments.some(
        (c) =>
          String(c._id) === String(commentId) ||
          flattenReplies(c).some((r) => String(r._id) === String(commentId))
      )
  );

  const focusedTargetIsReply = useMemo(() => {
    if (!commentId) return false;
    return comments.some((c) =>
      flattenReplies(c).some((r) => String(r._id) === String(commentId))
    );
  }, [commentId, comments]);

  const postAuthorLabel =
    post.author?.fullName?.trim() ||
    post.author?.username ||
    "tác giả";

  const focusContextBanner =
    commentId && !targetMissing ? (
      <div className={styles.focusContextBanner}>
        <p className={styles.focusContextText}>
          {focusedTargetIsReply
            ? "Phản hồi về bình luận trên bài viết của "
            : "Bình luận trên bài viết của "}
          <strong>{postAuthorLabel}</strong>
        </p>
        {onClose && (
          <button
            type="button"
            className={styles.focusViewPostBtn}
            onClick={onClose}
          >
            Xem bài viết
          </button>
        )}
      </div>
    ) : null;

  const commentsContent = (
    <>
      {focusContextBanner}
      {showInitialSkeleton ? (
        <CommentsListSkeleton />
      ) : loading && rawComments.length === 0 ? null : error ? (
        <div className={styles.errorComments}>
          <p>Lỗi khi tải bình luận: {error}</p>
        </div>
      ) : comments && comments.length > 0 ? (
        <div className={styles.commentsList} style={{ paddingRight: "4px" }}>
          {targetMissing && (
            <div
              style={{
                marginBottom: "12px",
                padding: "8px 12px",
                borderRadius: "10px",
                background: "rgba(255, 255, 255, 0.06)",
                border: "1px solid rgba(255, 255, 255, 0.1)",
                color: "#a8a8a8",
                fontSize: "12.5px",
                lineHeight: "17px",
              }}
            >
              Bình luận từ thông báo này có thể đã bị xóa hoặc không còn tồn tại.
            </div>
          )}
          <div
            ref={virtualListRef}
            style={{
              height: totalHeight,
              position: "relative",
              width: "100%",
              overflowAnchor: "none",
            }}
          >
            <div
              style={{
                transform: `translate3d(0, ${offsetY}px, 0)`,
                position: "absolute",
                top: 0,
                left: 0,
                right: 0,
                willChange: "transform",
              }}
            >
              {visibleComments.map((comment, i) => {
                const actualIndex = startIndex + i;
                return (
                  <div
                    key={comment._id || actualIndex}
                    data-v-index={actualIndex}
                    ref={measureRef}
                  >
                    <CommentWithReplies
                      comment={comment}
                      itemId={post._id}
                      onReply={handleReply}
                      variant={variant}
                      highlightCommentId={commentId}
                      activeHighlightId={activeHighlightId}
                    />
                  </div>
                );
              })}
            </div>
          </div>

          {loadingMore && (
            <div style={{ padding: "8px 0" }}>
              <CommentSkeleton />
              <CommentSkeleton />
            </div>
          )}
        </div>
      ) : (
        <div className={styles.noComments}>
          <h3>Chưa có bình luận nào.</h3>
          <p>Bắt đầu trò chuyện.</p>
        </div>
      )}
    </>
  );

  if (onClose) {
    const isKeyboardDocked = Boolean(mobileKeyboardState?.open);
    const mobileSheetStyle: React.CSSProperties | undefined = isKeyboardDocked &&
      mobileKeyboardState
      ? {
          top: `${mobileKeyboardState.vvOffsetTop + mobileKeyboardState.restingTop}px`,
          bottom: "auto",
          height: `${mobileKeyboardState.restingHeight}px`,
          maxHeight: `${mobileKeyboardState.restingHeight}px`,
          transform: "none",
          transition: "none",
        }
      : commentId
      ? {
          height: "min(90lvh, 760px)",
          maxHeight: "92lvh",
        }
      : undefined;

    const mobileDockStyle: React.CSSProperties | undefined =
      isKeyboardDocked && mobileKeyboardState
        ? {
            top: `${mobileKeyboardState.vvBottomY}px`,
            bottom: "auto",
            transform: "translateY(-100%)",
          }
        : undefined;

    const dismissMobileKeyboard = (e: React.MouseEvent) => {
      e.stopPropagation();
      const activeEl = document.activeElement as HTMLElement | null;
      if (activeEl && typeof activeEl.blur === "function") {
        activeEl.blur();
      }
    };

    return (
      <div
        className={`${styles.commentsSectionMobile} ${styles[animationClass]} ${
          isKeyboardDocked ? styles.commentsSectionMobileKeyboardOpen : ""
        }`}
        style={mobileSheetStyle}
        onClick={handleCommentsClick}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            padding: "14px 16px",
            borderBottom: "1px solid var(--ig-separator, #262626)",
            flexShrink: 0,
          }}
        >
          <h3
            style={{
              margin: 0,
              color: "var(--ig-primary-text, #f5f5f5)",
              fontSize: "16px",
              fontWeight: "600",
              textAlign: "center",
              flex: 1,
            }}
          >
            Bình luận
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng bình luận"
            style={{
              background: "none",
              border: "none",
              color: "var(--ig-primary-text, #f5f5f5)",
              cursor: "pointer",
              borderRadius: "50%",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              transition: "background-color 0.2s",
            }}
          >
            <X size={22} />
          </button>
        </div>
        <div
          className={styles.commentsSection}
          ref={commentsListRef}
        >
          {commentsContent}
        </div>
        {isKeyboardDocked && (
          <div
            className={styles.mobileComposerScrim}
            onClick={dismissMobileKeyboard}
            aria-hidden="true"
          />
        )}
        <div
          className={`${styles.mobileComposerDock} ${
            isKeyboardDocked ? styles.mobileComposerDockFloating : ""
          }`}
          style={mobileDockStyle}
        >
          <CommentInput
            post={post}
            replyTo={replyTo}
            onReplyCancel={handleReplyCancel}
            variant={variant}
            mobileSheet
          />
        </div>
      </div>
    );
  }

  return (
    <div
      className={styles.commentsSection}
      ref={commentsListRef}
    >
      {commentsContent}
    </div>
  );
}
