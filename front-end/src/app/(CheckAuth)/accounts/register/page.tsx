import type { Metadata } from "next";
import Link from "next/link";
import RegisterComponent from "@/components/Register";
import { SITE_NAME, createPageMetadata } from "@/lib/seo";

export const metadata: Metadata = createPageMetadata({
  title: "Đăng ký tài khoản Insstagramz (Instagram Clone)",
  description:
    "Tạo tài khoản trên Insstagramz (Instagram Clone) để chia sẻ ảnh, video ngắn Reels, Story và trò chuyện cùng bạn bè.",
  path: "/accounts/register",
  keywords: [
    "insstagramz",
    "instagram clone",
    "đăng ký insstagramz",
    "mạng xã hội ảnh video",
  ],
});

export default function RegisterPage() {
  return (
    <>
      <RegisterComponent />
      <nav className="sr-only" aria-label="Liên kết công khai">
        <h2>Khám phá {SITE_NAME}</h2>
        <ul>
          <li>
            <Link href="/explore">Khám phá ảnh và video công khai</Link>
          </li>
          <li>
            <Link href="/reels">Xem video ngắn Reels công khai</Link>
          </li>
          <li>
            <Link href="/accounts/login">Đăng nhập</Link>
          </li>
        </ul>
      </nav>
    </>
  );
}
