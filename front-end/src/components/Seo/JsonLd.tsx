import {
  DEFAULT_SEO_DESCRIPTION,
  DEFAULT_SEO_TITLE,
  SITE_BRAND_LABEL,
  SITE_NAME,
  getSiteUrl,
  serializeJsonLd,
} from "@/lib/seo";

export default function JsonLd() {
  const siteUrl = getSiteUrl();

  const structuredData = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        "@id": `${siteUrl}/#organization`,
        name: SITE_BRAND_LABEL,
        alternateName: ["Imagelyfe", "Imagelyfe Mạng Xã Hội", "Imagelyfe Web"],
        url: siteUrl,
        logo: {
          "@type": "ImageObject",
          url: `${siteUrl}/icon-app-dark.png`,
          width: 1024,
          height: 1024,
        },
        image: {
          "@type": "ImageObject",
          url: `${siteUrl}/icon-app-dark.png`,
          width: 1024,
          height: 1024,
        },
      },
      {
        "@type": "WebSite",
        "@id": `${siteUrl}/#website`,
        name: SITE_NAME,
        alternateName: [
          "Imagelyfe",
          "Imagelyfe Mạng Xã Hội",
          "Imagelyfe Web",
        ],
        url: siteUrl,
        description: DEFAULT_SEO_DESCRIPTION,
        inLanguage: ["vi-VN", "en-US"],
        publisher: {
          "@id": `${siteUrl}/#organization`,
        },
        image: `${siteUrl}/icon-app-dark.png`,
        thumbnailUrl: `${siteUrl}/icon-app-dark.png`,
        potentialAction: {
          "@type": "SearchAction",
          target: {
            "@type": "EntryPoint",
            urlTemplate: `${siteUrl}/explore?q={search_term_string}`,
          },
          "query-input": "required name=search_term_string",
        },
      },
      {
        "@type": "WebApplication",
        "@id": `${siteUrl}/#webapp`,
        name: DEFAULT_SEO_TITLE,
        alternateName: ["Imagelyfe", "Imagelyfe Mạng Xã Hội", "Imagelyfe Web"],
        url: siteUrl,
        description: DEFAULT_SEO_DESCRIPTION,
        applicationCategory: "SocialNetworkingApplication",
        operatingSystem: "Web, iOS, Android",
        browserRequirements: "Requires JavaScript. Modern Web Browser.",
        inLanguage: "vi-VN",
        image: `${siteUrl}/icon-app-dark.png`,
        screenshot: `${siteUrl}/og-image.png`,
        featureList: [
          "Chia sẻ ảnh và album chất lượng cao",
          "Video ngắn Reels và Story 24 giờ",
          "Nhắn tin và gọi video trực tuyến miễn phí",
          "Giao diện Sáng và Tối tự động theo thiết bị",
        ],
        offers: {
          "@type": "Offer",
          price: "0",
          priceCurrency: "VND",
        },
        publisher: {
          "@id": `${siteUrl}/#organization`,
        },
      },
    ],
  };

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: serializeJsonLd(structuredData) }}
    />
  );
}
