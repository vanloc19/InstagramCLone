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
  title: "Khám phá ảnh đẹp và video xu hướng",
  description:
    "Khám phá hàng nghìn bức ảnh nghệ thuật, video ngắn Reels xu hướng và kết nối cùng cộng đồng sáng tạo mỗi ngày trên Imagelyfe.",
  path: "/explore",
  keywords: [
    "khám phá Imagelyfe",
    "ảnh đẹp xu hướng",
    "video nổi bật",
    "cộng đồng sáng tạo",
    "explore",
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
