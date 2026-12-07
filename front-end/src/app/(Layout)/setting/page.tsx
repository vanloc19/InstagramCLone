import type { Metadata } from "next";
import Setting from "@/components/Setting";
import { createPageMetadata } from "@/lib/seo";

export const metadata: Metadata = createPageMetadata({
  title: "Cài đặt tài khoản",
  description:
    "Quản lý trang cá nhân, ảnh đại diện, bảo mật và tùy chọn tài khoản Instagram (Instagram Clone).",
  path: "/setting",
  noIndex: true,
});

export default function SettingPage() {
  return (
    <>
      <Setting />
    </>
  );
}
