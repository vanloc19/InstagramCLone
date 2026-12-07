import type { Metadata } from "next";
import LoginComponent from "@/components/Login";
import { createPageMetadata } from "@/lib/seo";

export const metadata: Metadata = createPageMetadata({
  title: "Đăng nhập",
  description:
    "Đăng nhập vào ứng dụng demo học tập Instagram-clone để xem ảnh, video, Reels, Story và nhắn tin cùng cộng đồng.",
  path: "/accounts/login",
  noIndex: true,
  keywords: ["instagram-clone", "đăng nhập demo"],
});

export default function LoginPage() {
  return (
    <>
      <LoginComponent />
    </>
  );
}
