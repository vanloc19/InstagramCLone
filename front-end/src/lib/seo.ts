import type { Metadata, Viewport } from "next";

const DEFAULT_PROD_URL = "https://insstagramz.vercel.app";
const DEFAULT_DEV_URL = "http://localhost:3000";

export function getSiteUrl(): string {
  const fallback =
    process.env.NODE_ENV === "production" ? DEFAULT_PROD_URL : DEFAULT_DEV_URL;
  const raw = (process.env.NEXT_PUBLIC_SITE_URL || fallback).trim();
  const withProtocol = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
  return withProtocol.replace(/\/+$/, "");
}

export function serializeJsonLd(data: unknown): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}

export const SITE_NAME = (
  process.env.NEXT_PUBLIC_SITE_NAME || "Insstagramz"
).trim();
export const SITE_BRAND_LABEL = SITE_NAME;

export const DEFAULT_SEO_TITLE =
  "Insstagramz — Instagram Clone | Chia sẻ ảnh, video, Reels & tin nhắn";

export const DEFAULT_SEO_DESCRIPTION =
  "Insstagramz (Instagram Clone) — Mạng xã hội chia sẻ ảnh, video ngắn Reels, Story, trang cá nhân công khai và nhắn tin trực tuyến trên nền tảng web Next.js.";

export const SEO_KEYWORDS: string[] = [
  "Insstagramz",
  "insstagramz.vercel.app",
  "Instagram Clone",
  "Instagram-clone",
  "Instagram Web Clone",
  "Instagram Reels",
  "xem ảnh Instagram Clone",
  "xem video ngắn Reels",
  "chia sẻ ảnh",
  "chia sẻ video",
  "mạng xã hội ảnh",
  "mạng xã hội chia sẻ hình ảnh và video",
  "nhắn tin trực tuyến",
  "Next.js Instagram Clone",
  "photo sharing web app",
  "video reels social network",
];

export const sharedViewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  themeColor: [
    { media: "(prefers-color-scheme: dark)", color: "#0c1014" },
    { media: "(prefers-color-scheme: light)", color: "#0c1014" },
  ],
  colorScheme: "dark",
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
        { url: "/favicon.ico?v=2", sizes: "any" },
        { url: "/icon-32.png?v=2", sizes: "32x32", type: "image/png" },
        { url: "/icon-48.png?v=2", sizes: "48x48", type: "image/png" },
        { url: "/icon-96.png?v=2", sizes: "96x96", type: "image/png" },
        { url: "/icon-192.png?v=2", sizes: "192x192", type: "image/png" },
        { url: "/icon-512.png?v=2", sizes: "512x512", type: "image/png" },
      ],
      shortcut: ["/favicon.ico?v=2"],
      apple: [
        { url: "/apple-touch-icon.png?v=2", sizes: "180x180", type: "image/png" },
      ],
    },
    manifest: "/manifest.webmanifest",
    openGraph: {
      type: "website",
      locale: "vi_VN",
      alternateLocale: ["en_US"],
      url: siteUrl,
      siteName: SITE_BRAND_LABEL,
      title: DEFAULT_SEO_TITLE,
      description: DEFAULT_SEO_DESCRIPTION,
      images: [
        {
          url: "/og-image.png",
          width: 1200,
          height: 630,
          alt: DEFAULT_SEO_TITLE,
          type: "image/png",
        },
        {
          url: "/og-square.png",
          width: 1200,
          height: 1200,
          alt: SITE_BRAND_LABEL,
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
          url: "/og-image.png",
          alt: DEFAULT_SEO_TITLE,
        },
      ],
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
          url: "/og-image.png",
          width: 1200,
          height: 630,
          alt: fullTitle,
          type: "image/png",
        },
        {
          url: "/og-square.png",
          width: 1200,
          height: 1200,
          alt: SITE_BRAND_LABEL,
          type: "image/png",
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: fullTitle,
      description,
      images: ["/og-image.png"],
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
