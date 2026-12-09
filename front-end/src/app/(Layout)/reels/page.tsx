import type { Metadata } from "next";
import Link from "next/link";
import {
  SITE_NAME,
  createPageMetadata,
  getSiteUrl,
  serializeJsonLd,
} from "@/lib/seo";
import { fetchPublicReelsPreview } from "@/lib/postSeo";
import ReelsView from "@/app/ui/Reels";

export const metadata: Metadata = createPageMetadata({
  title: "Reels — Video ngắn",
  description:
    "Xem và chia sẻ video ngắn Reels sáng tạo, giải trí mỗi ngày trên Insstagramz (Instagram Clone).",
  path: "/reels",
  keywords: [
    "reels",
    "instagram reels",
    "video ngắn",
    "insstagramz",
    "instagram clone",
    "xem reels",
  ],
});

export default async function ReelsPage() {
  const siteUrl = getSiteUrl();
  const previewReels = await fetchPublicReelsPreview(36);

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    url: `${siteUrl}/reels`,
    name: `Reels — Video ngắn • ${SITE_NAME}`,
    mainEntity: {
      "@type": "ItemList",
      numberOfItems: previewReels.length,
      itemListElement: previewReels.map((item, idx) => ({
        "@type": "ListItem",
        position: idx + 1,
        url: `${siteUrl}/reels/${encodeURIComponent(item._id)}`,
        name: item.caption || `Video Reels của @${item.authorUsername}`,
      })),
    },
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }}
      />
      <section className="sr-only" aria-label="Video ngắn Reels công khai">
        <h1>Xem video ngắn Reels trên {SITE_NAME}</h1>
        {previewReels.length > 0 && (
          <ul>
            {previewReels.map((item) => (
              <li key={item._id}>
                <Link href={`/reels/${encodeURIComponent(item._id)}`}>
                  {item.caption || `Reel của @${item.authorUsername}`}
                </Link>{" "}
                —{" "}
                <Link href={`/${encodeURIComponent(item.authorUsername)}`}>
                  @{item.authorUsername}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
      <ReelsView />
    </>
  );
}
