import type { Metadata } from "next";
import Link from "next/link";
import {
  SITE_NAME,
  createPageMetadata,
  getSiteUrl,
  serializeJsonLd,
} from "@/lib/seo";
import { fetchPublicPostsDirectory } from "@/lib/postSeo";
import ExploreUi from "@/app/ui/Explore";

export const metadata: Metadata = createPageMetadata({
  title: "Danh sách bài viết nổi bật",
  description:
    "Xem đầy đủ danh sách bài viết ảnh, carousel và video công khai mới nhất từ cộng đồng Insstagramz (Instagram Clone).",
  path: "/posts",
  keywords: [
    "bài viết",
    "posts",
    "insstagramz",
    "instagram clone",
    "ảnh và video công khai",
    "cộng đồng",
  ],
});

export default async function PostsDirectoryPage() {
  const siteUrl = getSiteUrl();
  const { items } = await fetchPublicPostsDirectory(48);

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    url: `${siteUrl}/posts`,
    name: `Danh sách bài viết nổi bật • ${SITE_NAME}`,
    mainEntity: {
      "@type": "ItemList",
      numberOfItems: items.length,
      itemListElement: items.map((item, idx) => ({
        "@type": "ListItem",
        position: idx + 1,
        url: `${siteUrl}/post/${encodeURIComponent(item._id)}`,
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
      <section className="sr-only" aria-label="Danh sách bài viết công khai nổi bật">
        <h1>Danh sách bài viết nổi bật trên {SITE_NAME}</h1>
        {items.length > 0 && (
          <ul>
            {items.map((item) => (
              <li key={item._id}>
                <Link href={`/post/${encodeURIComponent(item._id)}`}>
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
