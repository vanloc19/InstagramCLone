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
        alternateName: ["Insstagramz", "Instagram-clone", "Instagram Clone Web"],
        url: siteUrl,
        logo: {
          "@type": "ImageObject",
          url: `${siteUrl}/icon-512.png`,
          width: 512,
          height: 512,
        },
        image: {
          "@type": "ImageObject",
          url: `${siteUrl}/og-image.png`,
          width: 1200,
          height: 630,
        },
      },
      {
        "@type": "WebSite",
        "@id": `${siteUrl}/#website`,
        name: SITE_NAME,
        alternateName: [
          "Insstagramz",
          "Instagram-clone Web",
          "Instagram Clone",
        ],
        url: siteUrl,
        description: DEFAULT_SEO_DESCRIPTION,
        inLanguage: ["vi-VN", "en-US"],
        publisher: {
          "@id": `${siteUrl}/#organization`,
        },
        image: `${siteUrl}/og-image.png`,
        thumbnailUrl: `${siteUrl}/og-square.png`,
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
        alternateName: ["Insstagramz", "Instagram-clone", "Instagram Clone"],
        url: siteUrl,
        description: DEFAULT_SEO_DESCRIPTION,
        applicationCategory: "SocialNetworkingApplication",
        operatingSystem: "Web, iOS, Android",
        browserRequirements: "Requires JavaScript. Modern Web Browser.",
        inLanguage: "vi-VN",
        image: `${siteUrl}/og-square.png`,
        screenshot: `${siteUrl}/og-image.png`,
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
