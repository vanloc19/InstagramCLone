import type { Metadata, Viewport } from "next";

const DEFAULT_PROD_URL = "https://imagelyfe.vercel.app";

export function getSiteUrl(): string {
  const raw = (
    process.env.NEXT_PUBLIC_SITE_URL ||
    process.env.VERCEL_PROJECT_PRODUCTION_URL ||
    process.env.VERCEL_URL ||
    DEFAULT_PROD_URL
  ).trim();
  const withProtocol = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
  return withProtocol.replace(/\/+$/, "");
}

export function serializeJsonLd(data: unknown): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}

export const SITE_NAME = (
  process.env.NEXT_PUBLIC_SITE_NAME || "Imagelyfe"
).trim();
export const SITE_BRAND_LABEL = SITE_NAME;

export const DEFAULT_SEO_TITLE =
  "Imagelyfe - Mạng xã hội chia sẻ ảnh, video ngắn Reels & Story";

export const OG_HOME_TITLE = "Imagelyfe - Mạng xã hội";

export const DEFAULT_SEO_DESCRIPTION =
  "Imagelyfe là mạng xã hội chia sẻ ảnh đẹp, video ngắn Reels, Story 24h và nhắn tin trực tuyến miễn phí. Kết nối bạn bè, lưu giữ khoảnh khắc và khám phá xu hướng mới mỗi ngày ngay trên web.";

export const SEO_KEYWORDS: string[] = [
  "Imagelyfe",
  "Imagelyfe mạng xã hội",
  "imagelyfe.vercel.app",
  "mạng xã hội chia sẻ ảnh",
  "mạng xã hội chia sẻ video",
  "video ngắn Reels",
  "xem Reels online",
  "chia sẻ khoảnh khắc",
  "Story 24h",
  "đăng ảnh đẹp",
  "nhắn tin trực tuyến miễn phí",
  "gọi video trực tuyến",
  "khám phá xu hướng",
  "cộng đồng sáng tạo",
  "Imagelyfe Web",
  "Imagelyfe Reels",
  "photo sharing social network",
  "short video reels platform",
];

export const sharedViewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  themeColor: [
    { media: "(prefers-color-scheme: dark)", color: "#0c1014" },
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
  ],
  colorScheme: "dark light",
};

function buildVerification(): Metadata["verification"] | undefined {
  const google = process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION?.trim();
  const bing = process.env.NEXT_PUBLIC_BING_SITE_VERIFICATION?.trim();
  const yandex = process.env.NEXT_PUBLIC_YANDEX_VERIFICATION?.trim();

  if (!google && !bing && !yandex) return undefined;

  return {
    ...(google ? { google } : {}),
    ...(yandex ? { yandex } : {}),
    ...(bing ? { other: { "msvalidate.01": bing } } : {}),
  };
}

export function createBaseMetadata(): Metadata {
  const siteUrl = getSiteUrl();
  const verification = buildVerification();

  return {
    metadataBase: new URL(siteUrl),
    title: {
      default: DEFAULT_SEO_TITLE,
      template: `%s • ${SITE_NAME}`,
    },
    description: DEFAULT_SEO_DESCRIPTION,
    applicationName: SITE_NAME,
    keywords: SEO_KEYWORDS,
    authors: [{ name: SITE_BRAND_LABEL, url: siteUrl }],
    creator: SITE_BRAND_LABEL,
    publisher: SITE_BRAND_LABEL,
    category: "social networking",
    referrer: "origin-when-cross-origin",
    formatDetection: {
      email: false,
      address: false,
      telephone: false,
    },
    alternates: {
      canonical: "/",
      languages: {
        "vi-VN": "/",
        "en-US": "/",
        "x-default": "/",
      },
    },
    icons: {
      icon: [
        { url: "/favicon.ico?v=3", sizes: "any" },
        { url: "/icon-32.png?v=3", sizes: "32x32", type: "image/png" },
        { url: "/icon-48.png?v=3", sizes: "48x48", type: "image/png" },
        { url: "/icon-96.png?v=3", sizes: "96x96", type: "image/png" },
        { url: "/icon-192.png?v=3", sizes: "192x192", type: "image/png" },
        { url: "/icon-512.png?v=3", sizes: "512x512", type: "image/png" },
      ],
      shortcut: ["/favicon.ico?v=3"],
      apple: [
        { url: "/apple-touch-icon.png?v=3", sizes: "180x180", type: "image/png" },
      ],
    },
    manifest: "/manifest.webmanifest",
    openGraph: {
      type: "website",
      locale: "vi_VN",
      alternateLocale: ["en_US"],
      url: `${siteUrl}/`,
      siteName: SITE_BRAND_LABEL,
      title: OG_HOME_TITLE,
      description: DEFAULT_SEO_DESCRIPTION,
      images: [
        {
          url: `${siteUrl}/icon-app-dark.png`,
          secureUrl: `${siteUrl}/icon-app-dark.png`,
          width: 1024,
          height: 1024,
          alt: "Imagelyfe - Mạng xã hội chia sẻ ảnh, video ngắn Reels và Story",
          type: "image/png",
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: DEFAULT_SEO_TITLE,
      description: DEFAULT_SEO_DESCRIPTION,
      images: [
        {
          url: `${siteUrl}/og-image.png`,
          alt: DEFAULT_SEO_TITLE,
        },
      ],
    },
    other: {
      "og:logo": `${siteUrl}/icon-app-dark.png`,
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
    ...(verification ? { verification } : {}),
  };
}

interface PageMetadataOptions {
  title: string;
  description: string;
  path: string;
  noIndex?: boolean;
  keywords?: string[];
}

export function createPageMetadata({
  title,
  description,
  path,
  noIndex = false,
  keywords,
}: PageMetadataOptions): Metadata {
  const siteUrl = getSiteUrl();
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  const fullUrl = `${siteUrl}${normalizedPath}`;
  const fullTitle = `${title} • ${SITE_NAME}`;

  return {
    title,
    description,
    ...(keywords ? { keywords: [...keywords, ...SEO_KEYWORDS.slice(0, 14)] } : {}),
    alternates: {
      canonical: normalizedPath,
    },
    openGraph: {
      type: "website",
      locale: "vi_VN",
      alternateLocale: ["en_US"],
      url: fullUrl,
      siteName: SITE_BRAND_LABEL,
      title: fullTitle,
      description,
      images: [
        {
          url: `${siteUrl}/icon-app-dark.png`,
          secureUrl: `${siteUrl}/icon-app-dark.png`,
          width: 1024,
          height: 1024,
          alt: fullTitle,
          type: "image/png",
        },
        {
          url: `${siteUrl}/og-image.png`,
          width: 1200,
          height: 630,
          alt: fullTitle,
          type: "image/png",
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: fullTitle,
      description,
      images: [`${siteUrl}/og-image.png`],
    },
    ...(noIndex
      ? {
          robots: {
            index: false,
            follow: false,
            nocache: true,
            googleBot: {
              index: false,
              follow: false,
            },
          },
        }
      : {}),
  };
}
