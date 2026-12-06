import { usePost } from "@/app/hooks/usePost";
import Image from "next/image";
import { Camera, Clapperboard } from "lucide-react";
import { useEffect, useState } from "react";
import { getUserPosts } from "@/server/posts";
import { User } from "@/types/user.type";
import PostModal from "@/components/Modal/Post/PostModal";
import { getVideoPosterUrl, getCompatibleVideoUrl } from "@/utils/mediaUrl";
import { useDelayedLoading } from "@/app/hooks/useDelayedLoading";

type GridPost = {
  _id: string;
  fileUrl: string;
  type?: "image" | "video";
  caption?: string;
};

const userPostsCache = new Map<string, GridPost[]>();

const PostSkeleton = () => (
  <div className="relative aspect-square ig-skeleton rounded-lg" />
);

export default function TabPosts({ user }: { user: User }) {
  const cacheKey = user?._id || user?.username || "";
  const cachedPosts = cacheKey ? userPostsCache.get(cacheKey) : undefined;

  const {
    selectedPost,
    isModalOpen,
    handlePostClick,
    setIsModalOpen,
    setSelectedPost,
  } = usePost();
  const [posts, setPosts] = useState<GridPost[]>(cachedPosts || []);
  const [isLoading, setIsLoading] = useState(!cachedPosts);
  const [loadingPostId, setLoadingPostId] = useState<string | null>(null);
  const showSkeleton = useDelayedLoading(
    isLoading && posts.length === 0,
    180
  );

  const expectedCount = user?.posts?.length ?? 0;

  useEffect(() => {
    let cancelled = false;
    const existing = cacheKey ? userPostsCache.get(cacheKey) : undefined;
    if (existing) {
      setPosts(existing);
      setIsLoading(false);
    } else {
      setIsLoading(true);
    }

    const fetchPosts = async () => {
      try {
        const data = await getUserPosts({
          userId: user._id,
          username: user.username,
        });
        if (!cancelled) {
          const list = Array.isArray(data) ? data : [];
          if (cacheKey) {
            userPostsCache.set(cacheKey, list);
          }
          setPosts(list);
        }
      } catch (error) {
        console.error("Lỗi khi lấy bài đăng:", error);
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    };

    if (user?._id || user?.username) {
      fetchPosts();
    } else {
      setIsLoading(false);
    }

    return () => {
      cancelled = true;
    };
  }, [cacheKey, user?._id, user?.username]);

  const handleClick = async (postId: string) => {
    setLoadingPostId(postId);
    await handlePostClick(postId);
    setLoadingPostId(null);
  };

  const handleCloseModal = () => {
    setIsModalOpen(false);
    setSelectedPost(null);
  };

  return (
    <div className="mt-5 min-h-[300px]">
      {isLoading ? (
        showSkeleton && expectedCount > 0 ? (
          <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
            {Array.from({ length: Math.min(expectedCount, 9) }).map(
              (_, index) => (
                <PostSkeleton key={index} />
              )
            )}
          </div>
        ) : expectedCount === 0 ? (
          <div className="flex flex-col justify-center items-center text-center p-10">
            <div className="text-gray-400 mb-4">
              <Camera size={50} />
            </div>
            <h2 className="text-xl font-semibold text-white">Chưa có bài viết</h2>
            <p className="text-gray-400">
              Khi người dùng chia sẻ ảnh hoặc video, bài viết sẽ hiển thị tại đây
            </p>
          </div>
        ) : null
      ) : posts.length === 0 ? (
        <div className="flex flex-col justify-center items-center text-center p-10">
          <div className="text-gray-400 mb-4">
            <Camera size={50} />
          </div>
          <h2 className="text-xl font-semibold text-white">Chưa có bài viết</h2>
          <p className="text-gray-400">
            Khi người dùng chia sẻ ảnh hoặc video, bài viết sẽ hiển thị tại đây
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
          {posts.map((post) => {
            const isVideo = post.type === "video";
            const thumbUrl = isVideo
              ? getVideoPosterUrl(post.fileUrl)
              : post.fileUrl;

            return (
              <div
                key={post._id}
                className="relative aspect-square cursor-pointer hover:opacity-85 transition-opacity bg-[#111] rounded-lg overflow-hidden"
                onClick={() => handleClick(post._id)}
              >
                {isVideo && !thumbUrl ? (
                  <video
                    src={getCompatibleVideoUrl(post.fileUrl)}
                    className="w-full h-full object-cover"
                    muted
                    playsInline
                    preload="metadata"
                  />
                ) : (
                  <Image
                    src={thumbUrl || post.fileUrl}
                    alt={post.caption || "Post"}
                    className="w-full h-full rounded-lg object-cover"
                    width={320}
                    height={320}
                  />
                )}
                {isVideo && (
                  <div className="absolute top-2.5 right-2.5 text-white drop-shadow">
                    <Clapperboard size={18} />
                  </div>
                )}
                {loadingPostId === post._id && (
                  <div className="absolute inset-0 bg-black/60 flex items-center justify-center rounded-lg">
                    <div className="w-7 h-7 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {isModalOpen && selectedPost && (
        <PostModal post={selectedPost} onClose={handleCloseModal} />
      )}
    </div>
  );
}
