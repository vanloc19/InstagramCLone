import type { Metadata } from "next";
import { createPageMetadata } from "@/lib/seo";
import ExploreUi from "@/app/ui/Explore";

export const metadata: Metadata = createPageMetadata({
  title: "Khám phá ảnh và video",
  description:
    "Khám phá ảnh, video nổi bật, xu hướng mới nhất và kết nối với những nhà sáng tạo trên Instagram (Instagram Clone).",
  path: "/explore",
  keywords: ["khám phá instagram", "instagram explore", "ảnh đẹp instagram", "video instagram"],
});

export default function ExplorePage() {
  return <ExploreUi />;
}
