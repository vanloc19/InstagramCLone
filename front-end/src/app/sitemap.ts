import type { MetadataRoute } from "next";
import { getSiteUrl } from "@/lib/seo";
import {
  fetchPublicSitemapPosts,
  fetchPublicSitemapUsers,
} from "@/lib/postSeo";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const siteUrl = getSiteUrl();
  const lastModified = new Date();
  const sharedImages = [
    `${siteUrl}/icon-app-dark.png`,
    `${siteUrl}/og-image.png`,
    `${siteUrl}/og-square.png`,
  ];

  const staticRoutes: MetadataRoute.Sitemap = [
    {
      url: `${siteUrl}/`,
      lastModified,
      changeFrequency: "daily",
      priority: 1.0,
      images: sharedImages,
    },
    {
      url: `${siteUrl}/explore`,
      lastModified,
      changeFrequency: "daily",
      priority: 0.9,
      images: sharedImages,
    },
    {
      url: `${siteUrl}/posts`,
      lastModified,
      changeFrequency: "daily",
      priority: 0.9,
      images: sharedImages,
    },
    {
      url: `${siteUrl}/reels`,
      lastModified,
      changeFrequency: "daily",
      priority: 0.9,
      images: sharedImages,
    },
    {
      url: `${siteUrl}/accounts/login`,
      lastModified,
      changeFrequency: "weekly",
      priority: 0.85,
      images: sharedImages,
    },
    {
      url: `${siteUrl}/accounts/register`,
      lastModified,
      changeFrequency: "weekly",
      priority: 0.8,
      images: sharedImages,
    },
  ];

  const [publicPosts, publicUsers] = await Promise.all([
    fetchPublicSitemapPosts(200),
    fetchPublicSitemapUsers(200),
  ]);

  const profileRoutes: MetadataRoute.Sitemap = publicUsers.map((user) => ({
    url: `${siteUrl}/${encodeURIComponent(user.username)}`,
    lastModified: user.updatedAt ? new Date(user.updatedAt) : lastModified,
    changeFrequency: "weekly",
    priority: 0.85,
    images: user.profilePicture ? [user.profilePicture] : sharedImages,
  }));

  const postAndReelRoutes: MetadataRoute.Sitemap = [];
  for (const post of publicPosts) {
    const postLastMod = post.updatedAt
      ? new Date(post.updatedAt)
      : post.createdAt
      ? new Date(post.createdAt)
      : lastModified;
    const postImages =
      post.images.length > 0
        ? post.images.slice(0, 5)
        : post.thumbnailUrl
        ? [post.thumbnailUrl]
        : sharedImages;

    postAndReelRoutes.push({
      url: `${siteUrl}/post/${encodeURIComponent(post._id)}`,
      lastModified: postLastMod,
      changeFrequency: "weekly",
      priority: 0.8,
      images: postImages,
    });

    if (post.type === "video") {
      postAndReelRoutes.push({
        url: `${siteUrl}/reels/${encodeURIComponent(post._id)}`,
        lastModified: postLastMod,
        changeFrequency: "weekly",
        priority: 0.8,
        images: postImages,
      });
    }
  }

  return [...staticRoutes, ...profileRoutes, ...postAndReelRoutes];
}
