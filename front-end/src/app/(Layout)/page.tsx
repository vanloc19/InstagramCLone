import type { Metadata } from "next";
import Link from "next/link";
import { cookies } from "next/headers";
import HomeGate from "./HomeGate";
import { SITE_NAME, createBaseMetadata } from "@/lib/seo";
import {
  fetchPublicExplorePreview,
  fetchPublicReelsPreview,
  fetchPublicSitemapUsers,
} from "@/lib/postSeo";

export const metadata: Metadata = createBaseMetadata();

export default async function HomePage() {
  const cookieStore = await cookies();
  const initialHasSession = Boolean(
    cookieStore.get("ig_rt")?.value ||
      cookieStore.get("token")?.value ||
      cookieStore.get("ig_session_hint")?.value
  );

  const [featuredUsers, featuredPosts, featuredReels] = initialHasSession
    ? [[], [], []]
    : await Promise.all([
        fetchPublicSitemapUsers(12, 300),
        fetchPublicExplorePreview(12),
        fetchPublicReelsPreview(12),
      ]);

  return (
    <>
      <HomeGate initialHasSession={initialHasSession} />
      {!initialHasSession && (
        <nav
          className="sr-only"
          aria-label="Khám phá nội dung nổi bật trên Imagelyfe"
        >
          <h1>{SITE_NAME} - Mạng xã hội chia sẻ ảnh, video ngắn Reels & Story</h1>
          <ul>
            <li>
              <Link href="/explore">Khám phá ảnh đẹp và video xu hướng trên Imagelyfe</Link>
            </li>
            <li>
              <Link href="/posts">Thư viện bài viết công khai mới nhất</Link>
            </li>
            <li>
              <Link href="/reels">Xem video ngắn Reels giải trí mỗi ngày</Link>
            </li>
            <li>
              <Link href="/accounts/register">Đăng ký tài khoản Imagelyfe miễn phí</Link>
            </li>
            {featuredUsers.map((user) => (
              <li key={user.username}>
                <Link href={`/${encodeURIComponent(user.username)}`}>
                  Trang cá nhân @{user.username}
                </Link>
              </li>
            ))}
            {featuredPosts.map((post) => (
              <li key={`post-${post._id}`}>
                <Link href={`/post/${encodeURIComponent(post._id)}`}>
                  {post.caption || `Bài viết của @${post.authorUsername}`}
                </Link>
              </li>
            ))}
            {featuredReels.map((reel) => (
              <li key={`reel-${reel._id}`}>
                <Link href={`/reels/${encodeURIComponent(reel._id)}`}>
                  {reel.caption || `Video Reels của @${reel.authorUsername}`}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      )}
    </>
  );
}
