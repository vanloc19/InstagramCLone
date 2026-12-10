import type { Metadata } from "next";
import Link from "next/link";
import RegisterComponent from "@/components/Register";
import { SITE_NAME, createPageMetadata } from "@/lib/seo";

export const metadata: Metadata = createPageMetadata({
  title: "Đăng ký tài khoản Imagelyfe miễn phí",
  description:
    "Tham gia Imagelyfe ngay hôm nay để chia sẻ ảnh đẹp, quay video ngắn Reels, cập nhật Story và trò chuyện trực tuyến miễn phí với bạn bè.",
  path: "/accounts/register",
  keywords: [
    "đăng ký Imagelyfe",
    "tạo tài khoản Imagelyfe",
    "mạng xã hội ảnh video",
    "Imagelyfe Web",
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
