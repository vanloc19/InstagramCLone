import type { Metadata } from "next";
import RegisterComponent from "@/components/Register";
import { createPageMetadata } from "@/lib/seo";

export const metadata: Metadata = createPageMetadata({
  title: "Đăng ký",
  description:
    "Tạo tài khoản Instagram (Instagram Clone) miễn phí để chia sẻ ảnh, video, Reels, Story 24h và kết nối cùng bạn bè mọi lúc mọi nơi.",
  path: "/accounts/register",
  keywords: ["đăng ký instagram", "instagram sign up", "tạo tài khoản instagram", "instagram clone register"],
});

export default function RegisterPage() {
  return (
    <>
      <RegisterComponent />
    </>
  );
}
