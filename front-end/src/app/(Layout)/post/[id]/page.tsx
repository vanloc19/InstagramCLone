import type { Metadata } from "next";
import Link from "next/link";
import PostDetailClient from "./PostDetailClient";
import { fetchPublicPostSeo } from "@/lib/postSeo";
import {
  SEO_KEYWORDS,
  SITE_BRAND_LABEL,
  SITE_NAME,
  getSiteUrl,
  serializeJsonLd,
} from "@/lib/seo";

interface PostPageProps {
  params: Promise<{ id: string }>;
}

function truncateText(text: string, maxLength: number): string {
  const cleaned = text.replace(/\s+/g, " ").trim();
  if (cleaned.length <= maxLength) return cleaned;
  return `${cleaned.slice(0, maxLength - 1).trim()}…`;
}

export async function generateMetadata({
  params,
}: PostPageProps): Promise<Metadata> {
  const { id } = await params;
  const siteUrl = getSiteUrl();
  const canonicalPath = `/post/${encodeURIComponent(id)}`;
  const fullUrl = `${siteUrl}${canonicalPath}`;
  const post = await fetchPublicPostSeo(id);

  if (!post) {
    const fallbackTitle = `Bài viết • ${SITE_NAME}`;
    const fallbackDesc =
      "Xem ảnh, video và bình luận bài viết trên Imagelyfe.";
    return {
      title: "Bài viết",
      description: fallbackDesc,
      alternates: { canonical: canonicalPath },
      openGraph: {
        type: "article",
        locale: "vi_VN",
        url: fullUrl,
        siteName: SITE_BRAND_LABEL,
        title: fallbackTitle,
        description: fallbackDesc,
        images: [
          {
            url: `${siteUrl}/icon-app-dark.png`,
            secureUrl: `${siteUrl}/icon-app-dark.png`,
            width: 1024,
            height: 1024,
            alt: fallbackTitle,
            type: "image/png",
          },
        ],
      },
      twitter: {
        card: "summary_large_image",
        title: fallbackTitle,
        description: fallbackDesc,
        images: [`${siteUrl}/og-image.png`],
      },
    };
  }

  const authorDisplay = post.author.fullName || post.author.username;
  const username = post.author.username;
  const shortCaption = post.caption ? truncateText(post.caption, 80) : "";

  const pageTitle = shortCaption
    ? `${authorDisplay} trên ${SITE_NAME}: "${shortCaption}"`
    : `Bài viết của ${authorDisplay} (@${username})`;

  const description = post.caption
    ? truncateText(
        `${post.likesCount} lượt thích, ${post.commentsCount} bình luận - ${authorDisplay} (@${username}) trên ${SITE_NAME}: "${post.caption}"`,
        160
      )
    : `Xem ${post.type === "video" ? "video" : "ảnh"} của ${authorDisplay} (@${username}) trên ${SITE_NAME} — ${post.likesCount} lượt thích, ${post.commentsCount} bình luận.`;

  const ogImages =
    post.images.length > 0
      ? post.images.slice(0, 4).map((url) => ({
          url,
          alt: pageTitle,
        }))
      : [
          {
            url: `${siteUrl}/icon-app-dark.png`,
            secureUrl: `${siteUrl}/icon-app-dark.png`,
            width: 1024,
            height: 1024,
            alt: pageTitle,
            type: "image/png",
          },
        ];

  const primaryImage = post.thumbnailUrl || `${siteUrl}/icon-app-dark.png`;

  return {
    title: pageTitle,
    description,
    keywords: [
      authorDisplay,
      username,
      `@${username}`,
      `bài viết ${username}`,
      ...SEO_KEYWORDS.slice(0, 12),
    ],
    alternates: {
      canonical: canonicalPath,
    },
    openGraph: {
      type: "article",
      locale: "vi_VN",
      alternateLocale: ["en_US"],
      url: fullUrl,
      siteName: SITE_BRAND_LABEL,
      title: `${pageTitle} • ${SITE_NAME}`,
      description,
      ...(post.createdAt ? { publishedTime: post.createdAt } : {}),
      ...(post.updatedAt ? { modifiedTime: post.updatedAt } : {}),
      authors: [`${siteUrl}/${encodeURIComponent(username)}`],
      images: ogImages,
    },
    twitter: {
      card: "summary_large_image",
      title: `${pageTitle} • ${SITE_NAME}`,
      description,
      images: [primaryImage],
    },
    robots: {
      index: true,
      follow: true,
      googleBot: {
        index: true,
        follow: true,
        "max-video-preview": -1,
        "max-image-preview": "large",
        "max-snippet": -1,
      },
    },
  };
}

export default async function PostPageDetail({ params }: PostPageProps) {
  const { id } = await params;
  const siteUrl = getSiteUrl();
  const post = await fetchPublicPostSeo(id);

  const postUrl = `${siteUrl}/post/${encodeURIComponent(id)}`;
  const jsonLd = post
    ? {
        "@context": "https://schema.org",
        "@type": "SocialMediaPosting",
        "@id": postUrl,
        url: postUrl,
        mainEntityOfPage: {
          "@type": "WebPage",
          "@id": postUrl,
        },
        headline: post.caption
          ? truncateText(post.caption, 110)
          : `Bài viết của ${post.author.fullName || post.author.username} trên ${SITE_NAME}`,
        articleBody: post.caption || undefined,
        image:
          post.images.length > 0 ? post.images : [`${siteUrl}/og-image.png`],
        thumbnailUrl: post.thumbnailUrl || `${siteUrl}/og-square.png`,
        ...(post.createdAt ? { datePublished: post.createdAt } : {}),
        ...(post.updatedAt ? { dateModified: post.updatedAt } : {}),
        author: {
          "@type": "Person",
          name: post.author.fullName || post.author.username,
          alternateName: `@${post.author.username}`,
          url: `${siteUrl}/${encodeURIComponent(post.author.username)}`,
          ...(post.author.profilePicture
            ? { image: post.author.profilePicture }
            : {}),
        },
        publisher: {
          "@id": `${siteUrl}/#organization`,
        },
        interactionStatistic: [
          {
            "@type": "InteractionCounter",
            interactionType: "https://schema.org/LikeAction",
            userInteractionCount: post.likesCount,
          },
          {
            "@type": "InteractionCounter",
            interactionType: "https://schema.org/CommentAction",
            userInteractionCount: post.commentsCount,
          },
        ],
      }
    : null;

  return (
    <>
      {jsonLd && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }}
        />
      )}
      {post && (
        <article className="sr-only" aria-label={`Bài viết của ${post.author.username}`}>
          <h1>
            {post.caption ||
              `Bài viết của ${post.author.fullName || post.author.username} trên ${SITE_NAME}`}
          </h1>
          <p>
            Đăng bởi{" "}
            <Link href={`/${encodeURIComponent(post.author.username)}`}>
              {post.author.fullName || post.author.username} (@{post.author.username})
            </Link>
          </p>
          <p>
            {post.likesCount} lượt thích • {post.commentsCount} bình luận
          </p>
        </article>
      )}
      <PostDetailClient />
    </>
  );
}
