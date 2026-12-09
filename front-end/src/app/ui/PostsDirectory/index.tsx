"use client";

import { useState, useCallback, useRef } from "react";
import Link from "next/link";
import { Film, Heart, MessageCircle } from "lucide-react";
import type { PublicFeedPreviewItem } from "@/lib/postSeo";
import type { Post } from "@/types/home.type";
import { getExplorePosts } from "@/server/posts";
import { getVideoPosterUrl } from "@/utils/mediaUrl";

interface PostsDirectoryProps {
  initialItems: PublicFeedPreviewItem[];
  initialHasMore: boolean;
  totalCount: number;
}

const PAGE_LIMIT = 48;

export default function PostsDirectory({
  initialItems,
  initialHasMore,
  totalCount,
}: PostsDirectoryProps) {
  const [items, setItems] = useState<PublicFeedPreviewItem[]>(initialItems);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(initialHasMore);
  const [loadingMore, setLoadingMore] = useState(false);
  const seedRef = useRef<number>(Math.floor(Date.now() / 1_800_000) >>> 0 || 1);

  const loadMore = useCallback(async () => {
    if (loadingMore || !hasMore) return;
    setLoadingMore(true);
    try {
      const nextPage = page + 1;
      const res = await getExplorePosts(nextPage, PAGE_LIMIT, seedRef.current);
      const rawPosts: Post[] = Array.isArray(res?.posts) ? res.posts : [];
      const mapped: PublicFeedPreviewItem[] = rawPosts
        .map((p: Post) => {
          const isVid = p.type === "video";
          const firstMediaImg = Array.isArray(p.media)
            ? p.media.find((m) => m.type !== "video" && m.url)?.url
            : undefined;
          const firstMediaVid = Array.isArray(p.media)
            ? p.media.find((m) => m.type === "video" && m.url)?.url
            : undefined;
          const thumb =
            firstMediaImg ||
            (isVid
              ? getVideoPosterUrl(firstMediaVid || p.fileUrl) || ""
              : p.fileUrl || "");
          return {
            _id: String(p._id),
            caption: String(p.caption || "").trim().slice(0, 140),
            type: isVid ? ("video" as const) : ("image" as const),
            thumbnailUrl: thumb,
            authorUsername: p.author?.username || "insstagramz",
            authorFullName:
              p.author?.fullName || p.author?.username || "Insstagramz",
            authorProfilePicture: p.author?.profilePicture || "",
            likesCount:
              typeof p.totalLikes === "number"
                ? p.totalLikes
                : typeof p.likes === "number"
                ? p.likes
                : 0,
            commentsCount:
              typeof p.totalComments === "number"
                ? p.totalComments
                : Array.isArray(p.comments)
                ? p.comments.length
                : 0,
            createdAt: typeof p.createdAt === "string" ? p.createdAt : null,
          };
        })
        .filter((x: PublicFeedPreviewItem) => Boolean(x._id));

      setItems((prev) => {
        const seen = new Set(prev.map((x) => x._id));
        const uniqueNew = mapped.filter((x) => !seen.has(x._id));
        return [...prev, ...uniqueNew];
      });
      setPage(nextPage);
      setHasMore(Boolean(res?.hasMore));
    } catch {
      setHasMore(false);
    } finally {
      setLoadingMore(false);
    }
  }, [hasMore, loadingMore, page]);

  return (
    <div className="w-full max-w-[975px] mx-auto px-3 sm:px-5 pt-5 pb-16 text-white">
      <header className="flex flex-wrap items-end justify-between gap-3 mb-5 border-b border-white/10 pb-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-white">
            Bài viết nổi bật
          </h1>
          <p className="text-sm text-neutral-400 mt-1">
            Tổng hợp {totalCount > 0 ? totalCount.toLocaleString("vi-VN") : items.length} bài viết ảnh và video công khai trên Insstagramz
          </p>
        </div>
        <div className="flex items-center gap-3 text-sm">
          <Link
            href="/explore"
            className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 text-neutral-200 transition"
          >
            Khám phá
          </Link>
          <Link
            href="/reels"
            className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 text-neutral-200 transition"
          >
            Reels
          </Link>
        </div>
      </header>

      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2 sm:gap-3">
        {items.map((item) => {
          const postHref = `/post/${encodeURIComponent(item._id)}`;
          const authorHref = `/${encodeURIComponent(item.authorUsername)}`;
          return (
            <article
              key={item._id}
              className="group relative flex flex-col rounded-lg overflow-hidden bg-neutral-900 border border-white/10"
            >
              <Link
                href={postHref}
                className="relative block aspect-square w-full bg-neutral-950 overflow-hidden"
              >
                {item.thumbnailUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={item.thumbnailUrl}
                    alt={item.caption || `Bài viết của @${item.authorUsername}`}
                    loading="lazy"
                    className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-neutral-500 text-xs">
                    Insstagramz
                  </div>
                )}

                {item.type === "video" && (
                  <span
                    className="absolute top-2 right-2 inline-flex items-center gap-1 rounded-full bg-black/65 px-2 py-0.5 text-[11px] font-medium text-white"
                    aria-label="Video"
                  >
                    <Film className="w-3 h-3" />
                    Video
                  </span>
                )}
              </Link>

              <div className="p-2.5 flex flex-col gap-1.5">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <Link
                    href={authorHref}
                    className="font-semibold text-neutral-100 hover:underline truncate"
                  >
                    @{item.authorUsername}
                  </Link>
                  <div className="flex items-center gap-2 text-neutral-400 shrink-0">
                    <span className="inline-flex items-center gap-0.5">
                      <Heart className="w-3 h-3" />
                      {(item.likesCount ?? 0).toLocaleString("vi-VN")}
                    </span>
                    <span className="inline-flex items-center gap-0.5">
                      <MessageCircle className="w-3 h-3" />
                      {(item.commentsCount ?? 0).toLocaleString("vi-VN")}
                    </span>
                  </div>
                </div>
                <Link
                  href={postHref}
                  className="text-xs text-neutral-300 line-clamp-2 hover:text-white leading-snug"
                >
                  {item.caption || `Xem bài viết của @${item.authorUsername}`}
                </Link>
              </div>
            </article>
          );
        })}
      </div>

      {hasMore && (
        <div className="mt-8 flex justify-center">
          <button
            type="button"
            onClick={loadMore}
            disabled={loadingMore}
            className="px-5 py-2.5 rounded-lg bg-[#0095f6] hover:bg-[#1877f2] disabled:opacity-60 text-white text-sm font-semibold transition cursor-pointer"
          >
            {loadingMore ? "Đang tải thêm..." : "Xem thêm bài viết"}
          </button>
        </div>
      )}
    </div>
  );
}
