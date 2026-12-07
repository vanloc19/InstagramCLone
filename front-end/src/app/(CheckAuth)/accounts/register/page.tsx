import type { Metadata } from "next";
import RegisterComponent from "@/components/Register";
import { createPageMetadata } from "@/lib/seo";

export const metadata: Metadata = createPageMetadata({
  title: "Đăng ký",
  description:
    "Tạo tài khoản trải nghiệm trên ứng dụng demo học tập Instagram-clone để chia sẻ ảnh, video, Reels, Story và trò chuyện cùng bạn bè.",
  path: "/accounts/register",
  noIndex: true,
  keywords: ["instagram-clone", "đăng ký demo"],
});

export default function RegisterPage() {
  return (
    <>
      <RegisterComponent />
    </>
  );
}
