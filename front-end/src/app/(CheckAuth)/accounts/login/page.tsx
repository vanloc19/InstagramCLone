import type { Metadata } from "next";
import LoginComponent from "@/components/Login";
import { createPageMetadata } from "@/lib/seo";

export const metadata: Metadata = createPageMetadata({
  title: "Đăng nhập",
  description:
    "Chào mừng bạn trở lại Instagram (Instagram Clone). Đăng nhập để xem ảnh, video, Reels, Story và nhắn tin với bạn bè ngay hôm nay.",
  path: "/accounts/login",
  keywords: ["đăng nhập instagram", "instagram login", "instagram clone login", "đăng nhập ig"],
});

export default function LoginPage() {
  return (
    <>
      <LoginComponent />
    </>
  );
}
