import type { Metadata } from "next";
import Link from "next/link";
import LoginComponent from "@/components/Login";
import { SITE_NAME, createPageMetadata } from "@/lib/seo";
import { fetchPublicSitemapUsers } from "@/lib/postSeo";

export const metadata: Metadata = createPageMetadata({
  title: "Đăng nhập Insstagramz (Instagram Clone)",
  description:
    "Đăng nhập vào ứng dụng web Insstagramz (Instagram Clone) để chia sẻ ảnh, video, Reels, Story và nhắn tin cùng cộng đồng, hoặc khám phá ngay nội dung công khai.",
  path: "/accounts/login",
  keywords: [
    "insstagramz",
    "instagram clone",
    "đăng nhập insstagramz",
    "xem reels",
    "khám phá ảnh video",
  ],
});

export default async function LoginPage() {
  const featuredUsers = await fetchPublicSitemapUsers(8, 300);

  return (
    <>
      <LoginComponent />
      <nav className="sr-only" aria-label="Khám phá nội dung công khai không cần đăng nhập">
        <h2>Khám phá công khai trên {SITE_NAME}</h2>
        <ul>
          <li>
            <Link href="/explore">Khám phá ảnh và video công khai</Link>
          </li>
          <li>
            <Link href="/posts">Danh sách bài viết công khai</Link>
          </li>
          <li>
            <Link href="/reels">Xem video ngắn Reels công khai</Link>
          </li>
          <li>
            <Link href="/accounts/register">Tạo tài khoản mới</Link>
          </li>
          {featuredUsers.map((user) => (
            <li key={user.username}>
              <Link href={`/${encodeURIComponent(user.username)}`}>
                Trang cá nhân @{user.username}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </>
  );
}
