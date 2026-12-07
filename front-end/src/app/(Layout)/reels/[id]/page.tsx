import type { Metadata } from "next";
import { createPageMetadata } from "@/lib/seo";
import ReelsView from "@/app/ui/Reels";

export const metadata: Metadata = createPageMetadata({
  title: "Reels — Video ngắn",
  description:
    "Xem và chia sẻ video ngắn Reels sáng tạo, giải trí mỗi ngày trên Instagram (Instagram Clone).",
  path: "/reels",
  keywords: ["instagram reels", "video ngắn instagram", "reels clone", "xem reels"],
});

export default async function ReelDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <ReelsView initialReelId={id} />;
}
