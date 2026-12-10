"use client";

import React, { useEffect, useState } from "react";
import { Globe } from "lucide-react";
import styles from "./MessageLinkPreview.module.scss";

export interface LinkPreviewMetadata {
  ok: true;
  url: string;
  domain: string;
  title: string;
  description: string;
  image: string | null;
  favicon: string;
  siteName: string;
}

const previewCache = new Map<string, LinkPreviewMetadata | null>();
const inflightRequests = new Map<string, Promise<LinkPreviewMetadata | null>>();

async function fetchLinkPreview(url: string): Promise<LinkPreviewMetadata | null> {
  if (previewCache.has(url)) {
    return previewCache.get(url) ?? null;
  }
  const existing = inflightRequests.get(url);
  if (existing) {
    return existing;
  }

  const req = fetch(`/api/link-preview?url=${encodeURIComponent(url)}`, {
    method: "GET",
  })
    .then(async (res) => {
      if (!res.ok) return null;
      const json = (await res.json()) as Partial<LinkPreviewMetadata>;
      if (!json || !json.ok || !json.domain) return null;
      return json as LinkPreviewMetadata;
    })
    .catch(() => null)
    .then((data) => {
      previewCache.set(url, data);
      inflightRequests.delete(url);
      return data;
    });

  inflightRequests.set(url, req);
  return req;
}

interface MessageLinkPreviewProps {
  url: string;
  isOwn?: boolean;
  compact?: boolean;
}

export default function MessageLinkPreview({
  url,
  isOwn = false,
  compact = false,
}: MessageLinkPreviewProps) {
  const [data, setData] = useState<LinkPreviewMetadata | null | undefined>(() =>
    previewCache.has(url) ? previewCache.get(url) : undefined
  );
  const [imageMode, setImageMode] = useState<"pending" | "banner" | "logo">("pending");
  const [primaryImageError, setPrimaryImageError] = useState(false);
  const [faviconError, setFaviconError] = useState(false);

  useEffect(() => {
    setImageMode("pending");
    setPrimaryImageError(false);
    setFaviconError(false);

    if (previewCache.has(url)) {
      setData(previewCache.get(url) ?? null);
      return;
    }

    let cancelled = false;
    setData(undefined);
    void fetchLinkPreview(url).then((result) => {
      if (!cancelled) {
        setData(result);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [url]);

  const cardClassName = `${styles.previewCard} ${
    compact ? styles.previewCardCompact : ""
  } ${isOwn ? styles.previewCardOwn : ""}`;

  if (data === undefined) {
    return (
      <div
        aria-hidden="true"
        className={`${cardClassName} ${styles.skeletonCard} ig-skeleton`}
      />
    );
  }

  if (!data) {
    return null;
  }

  const hasValidPrimaryImage = Boolean(data.image) && !primaryImageError;
  const showBanner = hasValidPrimaryImage && imageMode === "banner";
  const logoSrc =
    hasValidPrimaryImage && data.image
      ? data.image
      : !faviconError && data.favicon
      ? data.favicon
      : null;

  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      data-link-preview="true"
      className={cardClassName}
      onClick={(e) => e.stopPropagation()}
    >
      {/* Hidden or adaptive image probe so wide landscape previews render as banner and square logos render cleanly in the logo box */}
      {hasValidPrimaryImage && data.image && imageMode === "pending" && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={data.image}
          alt=""
          aria-hidden="true"
          className="hidden"
          onLoad={(e) => {
            const img = e.currentTarget;
            if (img.naturalWidth > img.naturalHeight * 1.2 && img.naturalWidth >= 240) {
              setImageMode("banner");
            } else {
              setImageMode("logo");
            }
          }}
          onError={() => {
            setPrimaryImageError(true);
            setImageMode("logo");
          }}
        />
      )}

      {showBanner && data.image ? (
        <>
          <div className={styles.bannerWrap}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={data.image}
              alt={data.title || data.domain}
              className={styles.bannerImg}
              loading="lazy"
              onError={() => {
                setPrimaryImageError(true);
                setImageMode("logo");
              }}
            />
          </div>
          <div className={styles.metaBody}>
            <div className={styles.domainRow}>
              {!faviconError && data.favicon ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={data.favicon}
                  alt=""
                  aria-hidden="true"
                  className={styles.faviconSmall}
                  onError={() => setFaviconError(true)}
                />
              ) : (
                <Globe size={13} className={styles.logoFallbackIcon} />
              )}
              <span className={styles.domainText}>{data.domain}</span>
            </div>
            {data.title && <span className={styles.titleText}>{data.title}</span>}
            {data.description && (
              <span className={styles.descText}>{data.description}</span>
            )}
          </div>
        </>
      ) : (
        <div className={styles.logoRow}>
          <div className={styles.logoBox}>
            {logoSrc ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={logoSrc}
                alt={data.title || data.domain}
                className={styles.logoImg}
                loading="lazy"
                onError={() => {
                  if (hasValidPrimaryImage && logoSrc === data.image) {
                    setPrimaryImageError(true);
                  } else {
                    setFaviconError(true);
                  }
                }}
              />
            ) : (
              <Globe
                size={compact ? 20 : 22}
                className={styles.logoFallbackIcon}
              />
            )}
          </div>
          <div className={styles.logoMeta}>
            {data.title && <span className={styles.titleText}>{data.title}</span>}
            {data.description && (
              <span className={styles.descText}>{data.description}</span>
            )}
            <span className={styles.domainText}>{data.domain}</span>
          </div>
        </div>
      )}
    </a>
  );
}
