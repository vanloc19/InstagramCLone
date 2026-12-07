import type { MetadataRoute } from "next";
import { getSiteUrl } from "@/lib/seo";
import { fetchPublicSitemapPosts } from "@/lib/postSeo";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const siteUrl = getSiteUrl();
  const lastModified = new Date();
  const sharedImages = [`${siteUrl}/og-image.png`, `${siteUrl}/og-square.png`];

  const staticRoutes: MetadataRoute.Sitemap = [
    {
      url: `${siteUrl}/`,
      lastModified,
      changeFrequency: "daily",
      priority: 1.0,
      images: sharedImages,
    },
    {
      url: `${siteUrl}/accounts/login`,
      lastModified,
      changeFrequency: "weekly",
      priority: 0.9,
      images: sharedImages,
    },
    {
      url: `${siteUrl}/accounts/register`,
      lastModified,
      changeFrequency: "weekly",
      priority: 0.9,
      images: sharedImages,
    },
    {
      url: `${siteUrl}/explore`,
      lastModified,
      changeFrequency: "daily",
      priority: 0.85,
      images: sharedImages,
    },
    {
      url: `${siteUrl}/reels`,
      lastModified,
      changeFrequency: "daily",
      priority: 0.85,
      images: sharedImages,
    },
  ];

  const publicPosts = await fetchPublicSitemapPosts(200);
  const postRoutes: MetadataRoute.Sitemap = publicPosts.map((post) => ({
    url: `${siteUrl}/post/${encodeURIComponent(post._id)}`,
    lastModified: post.updatedAt
      ? new Date(post.updatedAt)
      : post.createdAt
      ? new Date(post.createdAt)
      : lastModified,
    changeFrequency: "weekly",
    priority: 0.8,
    images:
      post.images.length > 0
        ? post.images.slice(0, 5)
        : post.thumbnailUrl
        ? [post.thumbnailUrl]
        : sharedImages,
  }));

  return [...staticRoutes, ...postRoutes];
}
