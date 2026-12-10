import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import ProfileClient from "./ProfileClient";
import { fetchPublicProfileSeo } from "@/lib/postSeo";
import {
  SEO_KEYWORDS,
  SITE_BRAND_LABEL,
  SITE_NAME,
  getSiteUrl,
  serializeJsonLd,
} from "@/lib/seo";

interface ProfilePageProps {
  params: Promise<{ id: string }>;
}

function truncateText(text: string, maxLength: number): string {
  const cleaned = text.replace(/\s+/g, " ").trim();
  if (cleaned.length <= maxLength) return cleaned;
  return `${cleaned.slice(0, maxLength - 1).trim()}…`;
}

export async function generateMetadata({
  params,
}: ProfilePageProps): Promise<Metadata> {
  const { id } = await params;
  const decodedId = decodeURIComponent(id);
  const siteUrl = getSiteUrl();
  const profile = await fetchPublicProfileSeo(decodedId);

  if (!profile) {
    const canonicalPath = `/${encodeURIComponent(decodedId)}`;
    return {
      title: `Trang cá nhân @${decodedId}`,
      description: `Xem trang cá nhân, ảnh và video trên ${SITE_NAME}.`,
      alternates: { canonical: canonicalPath },
      robots: {
        index: false,
        follow: true,
      },
    };
  }

  const username = profile.username;
  const displayName = profile.fullName || username;
  const canonicalPath = `/${encodeURIComponent(username)}`;
  const fullUrl = `${siteUrl}${canonicalPath}`;
  const pageTitle = `${displayName} (@${username}) • Ảnh và video`;
  const bioSnippet = profile.bio ? ` — ${truncateText(profile.bio, 90)}` : "";
  const description = truncateText(
    `${profile.followersCount.toLocaleString("vi-VN")} người theo dõi, ${profile.followingCount.toLocaleString("vi-VN")} đang theo dõi, ${profile.postsCount.toLocaleString("vi-VN")} bài viết — Xem ảnh và video của ${displayName} (@${username}) trên ${SITE_NAME}${bioSnippet}`,
    160
  );

  const primaryImage = profile.profilePicture || `${siteUrl}/icon-app-dark.png`;

  return {
    title: pageTitle,
    description,
    keywords: [
      displayName,
      username,
      `@${username}`,
      `trang cá nhân ${username}`,
      `ảnh ${username}`,
      ...SEO_KEYWORDS.slice(0, 12),
    ],
    alternates: {
      canonical: canonicalPath,
    },
    openGraph: {
      type: "profile",
      locale: "vi_VN",
      alternateLocale: ["en_US"],
      url: fullUrl,
      siteName: SITE_BRAND_LABEL,
      title: `${pageTitle} • ${SITE_NAME}`,
      description,
      username,
      images: profile.profilePicture
        ? [{ url: profile.profilePicture, alt: `${displayName} (@${username})` }]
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

async function ProfileSeoMarkup({ decodedId }: { decodedId: string }) {
  const siteUrl = getSiteUrl();
  const profile = await fetchPublicProfileSeo(decodedId);
  if (!profile) return null;

  const profileUrl = `${siteUrl}/${encodeURIComponent(profile.username)}`;

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "ProfilePage",
    "@id": profileUrl,
    url: profileUrl,
    ...(profile.updatedAt ? { dateModified: profile.updatedAt } : {}),
    mainEntity: {
      "@type": "Person",
      name: profile.fullName || profile.username,
      alternateName: `@${profile.username}`,
      identifier: profile.username,
      url: profileUrl,
      ...(profile.bio ? { description: profile.bio } : {}),
      ...(profile.profilePicture ? { image: profile.profilePicture } : {}),
      interactionStatistic: [
        {
          "@type": "InteractionCounter",
          interactionType: "https://schema.org/FollowAction",
          userInteractionCount: profile.followersCount,
        },
      ],
    },
    publisher: {
      "@id": `${siteUrl}/#organization`,
    },
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }}
      />
      <section className="sr-only" aria-label={`Hồ sơ công khai ${profile.username}`}>
        <h1>
          {profile.fullName || profile.username} (@{profile.username}) trên {SITE_NAME}
        </h1>
        {profile.bio && <p>{profile.bio}</p>}
        <p>
          {profile.postsCount} bài viết • {profile.followersCount} người theo dõi •{" "}
          {profile.followingCount} đang theo dõi
        </p>
        {profile.recentPosts.length > 0 && (
          <nav aria-label={`Bài viết công khai của ${profile.username}`}>
            <ul>
              {profile.recentPosts.map((post) => (
                <li key={post._id}>
                  <Link
                    href={
                      post.type === "video"
                        ? `/reels/${encodeURIComponent(post._id)}`
                        : `/post/${encodeURIComponent(post._id)}`
                    }
                  >
                    {post.caption || `Bài viết của @${profile.username}`}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        )}
      </section>
    </>
  );
}

export default async function ProfilePage({ params }: ProfilePageProps) {
  const { id } = await params;
  const decodedId = decodeURIComponent(id);

  return (
    <>
      <Suspense fallback={null}>
        <ProfileSeoMarkup decodedId={decodedId} />
      </Suspense>
      <ProfileClient />
    </>
  );
}
