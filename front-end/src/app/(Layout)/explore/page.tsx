import type { Metadata } from "next";
import Link from "next/link";
import {
  SITE_NAME,
  createPageMetadata,
  getSiteUrl,
  serializeJsonLd,
} from "@/lib/seo";
import { fetchPublicExplorePreview } from "@/lib/postSeo";
import ExploreUi from "@/app/ui/Explore";

export const metadata: Metadata = createPageMetadata({
  title: "Khám phá ảnh và video",
  description:
    "Khám phá ảnh, video nổi bật, xu hướng mới nhất và kết nối với những nhà sáng tạo trên Insstagramz (Instagram Clone).",
  path: "/explore",
  keywords: [
    "khám phá",
    "explore",
    "insstagramz",
    "instagram clone",
    "ảnh và video nổi bật",
  ],
});

export default async function ExplorePage() {
  const siteUrl = getSiteUrl();
  const previewPosts = await fetchPublicExplorePreview(12);

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    url: `${siteUrl}/explore`,
    name: `Khám phá ảnh và video • ${SITE_NAME}`,
    mainEntity: {
      "@type": "ItemList",
      itemListElement: previewPosts.map((item, idx) => ({
        "@type": "ListItem",
        position: idx + 1,
        url:
          item.type === "video"
            ? `${siteUrl}/reels/${encodeURIComponent(item._id)}`
            : `${siteUrl}/post/${encodeURIComponent(item._id)}`,
        name: item.caption || `Bài viết của @${item.authorUsername}`,
      })),
    },
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }}
      />
      <section className="sr-only" aria-label="Bài viết công khai nổi bật">
        <h1>Khám phá ảnh và video trên {SITE_NAME}</h1>
        {previewPosts.length > 0 && (
          <ul>
            {previewPosts.map((item) => (
              <li key={item._id}>
                <Link
                  href={
                    item.type === "video"
                      ? `/reels/${encodeURIComponent(item._id)}`
                      : `/post/${encodeURIComponent(item._id)}`
                  }
                >
                  {item.caption || `Bài viết của @${item.authorUsername}`}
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
      <ExploreUi />
    </>
  );
}
