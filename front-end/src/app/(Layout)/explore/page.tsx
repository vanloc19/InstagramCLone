import type { Metadata } from "next";
import { createPageMetadata } from "@/lib/seo";
import ExploreUi from "@/app/ui/Explore";

export const metadata: Metadata = createPageMetadata({
  title: "Khám phá ảnh và video",
  description:
    "Khám phá ảnh, video nổi bật, xu hướng mới nhất và kết nối với những nhà sáng tạo trên Instagram-clone.",
  path: "/explore",
  keywords: ["khám phá", "explore", "instagram-clone", "ảnh và video"],
});

export default function ExplorePage() {
  return <ExploreUi />;
}
