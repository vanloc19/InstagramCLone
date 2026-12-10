import type { Metadata } from "next";
import Link from "next/link";
import ReelsView from "@/app/ui/Reels";
import { fetchPublicPostSeo } from "@/lib/postSeo";
import {
  SEO_KEYWORDS,
  SITE_BRAND_LABEL,
  SITE_NAME,
  getSiteUrl,
  serializeJsonLd,
} from "@/lib/seo";

interface ReelPageProps {
  params: Promise<{ id: string }>;
}

function truncateText(text: string, maxLength: number): string {
  const cleaned = text.replace(/\s+/g, " ").trim();
  if (cleaned.length <= maxLength) return cleaned;
  return `${cleaned.slice(0, maxLength - 1).trim()}…`;
}

export async function generateMetadata({
  params,
}: ReelPageProps): Promise<Metadata> {
  const { id } = await params;
  const siteUrl = getSiteUrl();
  const canonicalPath = `/reels/${encodeURIComponent(id)}`;
  const fullUrl = `${siteUrl}${canonicalPath}`;
  const reel = await fetchPublicPostSeo(id);

  if (!reel) {
    const fallbackTitle = `Reels — Video ngắn • ${SITE_NAME}`;
    const fallbackDesc = `Xem video ngắn Reels nổi bật trên ${SITE_NAME}.`;
    return {
      title: "Reels — Video ngắn",
      description: fallbackDesc,
      alternates: { canonical: canonicalPath },
      openGraph: {
        type: "video.other",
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

  const authorDisplay = reel.author.fullName || reel.author.username;
  const username = reel.author.username;
  const shortCaption = reel.caption ? truncateText(reel.caption, 80) : "";
  const pageTitle = shortCaption
    ? `Reel của ${authorDisplay} (@${username}): "${shortCaption}"`
    : `Video ngắn Reels của ${authorDisplay} (@${username})`;
  const description = reel.caption
    ? truncateText(
        `${reel.likesCount} lượt thích, ${reel.commentsCount} bình luận - Video Reels của ${authorDisplay} (@${username}) trên ${SITE_NAME}: "${reel.caption}"`,
        160
      )
    : `Xem video ngắn Reels của ${authorDisplay} (@${username}) trên ${SITE_NAME} — ${reel.likesCount} lượt thích, ${reel.commentsCount} bình luận.`;

  const primaryImage = reel.thumbnailUrl || `${siteUrl}/icon-app-dark.png`;

  return {
    title: pageTitle,
    description,
    keywords: [
      authorDisplay,
      username,
      `@${username}`,
      `reels ${username}`,
      "Imagelyfe Reels",
      "video ngắn Reels",
      ...SEO_KEYWORDS.slice(0, 12),
    ],
    alternates: {
      canonical: canonicalPath,
    },
    openGraph: {
      type: "video.other",
      locale: "vi_VN",
      alternateLocale: ["en_US"],
      url: fullUrl,
      siteName: SITE_BRAND_LABEL,
      title: `${pageTitle} • ${SITE_NAME}`,
      description,
      images: reel.thumbnailUrl
        ? [{ url: reel.thumbnailUrl, alt: pageTitle }]
        : [
            {
              url: `${siteUrl}/icon-app-dark.png`,
              secureUrl: `${siteUrl}/icon-app-dark.png`,
              width: 1024,
              height: 1024,
              alt: SITE_BRAND_LABEL,
              type: "image/png",
            },
          ],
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

export default async function ReelDetailPage({ params }: ReelPageProps) {
  const { id } = await params;
  const siteUrl = getSiteUrl();
  const reel = await fetchPublicPostSeo(id);
  const reelUrl = `${siteUrl}/reels/${encodeURIComponent(id)}`;

  const jsonLd = reel
    ? {
        "@context": "https://schema.org",
        "@type": "VideoObject",
        "@id": reelUrl,
        url: reelUrl,
        name: reel.caption
          ? truncateText(reel.caption, 110)
          : `Video Reels của ${reel.author.fullName || reel.author.username} trên ${SITE_NAME}`,
        description:
          reel.caption ||
          `Video ngắn Reels của @${reel.author.username} trên ${SITE_NAME}.`,
        thumbnailUrl: reel.thumbnailUrl
          ? [reel.thumbnailUrl]
          : [`${siteUrl}/og-image.png`],
        ...(reel.fileUrl ? { contentUrl: reel.fileUrl } : {}),
        ...(reel.createdAt ? { uploadDate: reel.createdAt } : {}),
        author: {
          "@type": "Person",
          name: reel.author.fullName || reel.author.username,
          alternateName: `@${reel.author.username}`,
          url: `${siteUrl}/${encodeURIComponent(reel.author.username)}`,
        },
        publisher: {
          "@id": `${siteUrl}/#organization`,
        },
        interactionStatistic: [
          {
            "@type": "InteractionCounter",
            interactionType: "https://schema.org/LikeAction",
            userInteractionCount: reel.likesCount,
          },
          {
            "@type": "InteractionCounter",
            interactionType: "https://schema.org/CommentAction",
            userInteractionCount: reel.commentsCount,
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
      {reel && (
        <article className="sr-only" aria-label={`Reel của ${reel.author.username}`}>
          <h1>
            {reel.caption ||
              `Video Reels của ${reel.author.fullName || reel.author.username}`}
          </h1>
          <p>
            Tác giả:{" "}
            <Link href={`/${encodeURIComponent(reel.author.username)}`}>
              {reel.author.fullName || reel.author.username} (@{reel.author.username})
            </Link>
          </p>
          <p>
            {reel.likesCount} lượt thích • {reel.commentsCount} bình luận
          </p>
          <p>
            <Link href={`/post/${encodeURIComponent(reel._id)}`}>
              Xem trang chi tiết bài viết
            </Link>
          </p>
        </article>
      )}
      <ReelsView initialReelId={id} />
    </>
  );
}
