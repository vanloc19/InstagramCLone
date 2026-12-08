export interface PublicPostSeoData {
  _id: string;
  caption: string;
  type: "image" | "video";
  fileUrl: string;
  thumbnailUrl: string;
  images: string[];
  likesCount: number;
  commentsCount: number;
  createdAt: string | null;
  updatedAt: string | null;
  author: {
    username: string;
    fullName: string;
    profilePicture: string;
    checkMark: boolean;
  };
}

export interface PublicSitemapPostItem {
  _id: string;
  type?: "image" | "video";
  caption?: string;
  authorUsername?: string;
  updatedAt: string | null;
  createdAt: string | null;
  thumbnailUrl: string;
  images: string[];
}

export interface PublicProfileRecentPost {
  _id: string;
  caption: string;
  type: "image" | "video";
  thumbnailUrl: string;
  createdAt: string | null;
}

export interface PublicProfileSeoData {
  _id: string;
  username: string;
  fullName: string;
  bio: string;
  website: string;
  profilePicture: string;
  checkMark: boolean;
  isPrivate: boolean;
  postsCount: number;
  followersCount: number;
  followingCount: number;
  updatedAt: string | null;
  recentPosts: PublicProfileRecentPost[];
}

export interface PublicSitemapUserItem {
  username: string;
  profilePicture: string;
  updatedAt: string | null;
}

export interface PublicFeedPreviewItem {
  _id: string;
  caption: string;
  type: "image" | "video";
  thumbnailUrl: string;
  authorUsername: string;
  authorFullName: string;
}

function getBackendApiBaseUrl(): string {
  const raw = (
    process.env.NODE_ENV === "production"
      ? process.env.BACKEND_INTERNAL_URL ||
        process.env.NEXT_PUBLIC_API_URL ||
        ""
      : process.env.NEXT_PUBLIC_API_URL ||
        process.env.BACKEND_INTERNAL_URL ||
        ""
  ).trim();
  if (!raw) return "";
  const withProtocol = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
  return withProtocol.replace(/\/+$/, "");
}

export async function fetchPublicPostSeo(
  postId: string
): Promise<PublicPostSeoData | null> {
  if (!postId) return null;
  try {
    const apiBase = getBackendApiBaseUrl();
    if (!apiBase) return null;
    const res = await fetch(
      `${apiBase}/api/posts/public/seo/${encodeURIComponent(postId)}`,
      {
        next: { revalidate: 300 },
        signal: AbortSignal.timeout(4000),
      }
    );
    if (!res.ok) return null;
    const data = await res.json();
    if (!data?.success || !data?.post) return null;
    return data.post as PublicPostSeoData;
  } catch {
    return null;
  }
}

export async function fetchPublicProfileSeo(
  identifier: string
): Promise<PublicProfileSeoData | null> {
  if (!identifier) return null;
  try {
    const apiBase = getBackendApiBaseUrl();
    if (!apiBase) return null;
    const res = await fetch(
      `${apiBase}/api/user/public/seo/${encodeURIComponent(identifier)}`,
      {
        next: { revalidate: 300 },
        signal: AbortSignal.timeout(4000),
      }
    );
    if (!res.ok) return null;
    const data = await res.json();
    if (!data?.success || !data?.profile) return null;
    return data.profile as PublicProfileSeoData;
  } catch {
    return null;
  }
}

export async function fetchPublicSitemapPosts(
  limit = 200
): Promise<PublicSitemapPostItem[]> {
  try {
    const apiBase = getBackendApiBaseUrl();
    if (!apiBase) return [];
    const res = await fetch(
      `${apiBase}/api/posts/public/sitemap?limit=${limit}`,
      {
        cache: "no-store",
        signal: AbortSignal.timeout(4500),
      }
    );
    if (!res.ok) return [];
    const data = await res.json();
    if (!data?.success || !Array.isArray(data.posts)) return [];
    return data.posts as PublicSitemapPostItem[];
  } catch {
    return [];
  }
}

export async function fetchPublicSitemapUsers(
  limit = 200,
  revalidateSeconds?: number
): Promise<PublicSitemapUserItem[]> {
  try {
    const apiBase = getBackendApiBaseUrl();
    if (!apiBase) return [];
    const fetchInit: RequestInit & { next?: { revalidate: number } } =
      typeof revalidateSeconds === "number"
        ? {
            next: { revalidate: revalidateSeconds },
            signal: AbortSignal.timeout(5000),
          }
        : {
            cache: "no-store",
            signal: AbortSignal.timeout(5000),
          };
    const res = await fetch(
      `${apiBase}/api/user/public/sitemap?limit=${limit}`,
      fetchInit
    );
    if (!res.ok) return [];
    const data = await res.json();
    if (!data?.success || !Array.isArray(data.users)) return [];
    return data.users as PublicSitemapUserItem[];
  } catch {
    return [];
  }
}

function toPreviewItem(raw: Record<string, unknown>): PublicFeedPreviewItem | null {
  const id = String(raw?._id || "").trim();
  if (!id) return null;
  const author = (raw.author || {}) as Record<string, unknown>;
  const type = raw.type === "video" ? "video" : "image";
  const fileUrl = typeof raw.fileUrl === "string" ? raw.fileUrl : "";
  const media = Array.isArray(raw.media)
    ? (raw.media as Array<{ url?: string; type?: string }>)
    : [];
  const firstImage = media.find((m) => m?.type !== "video" && m?.url)?.url;
  const thumbnailUrl =
    firstImage || (type === "image" ? fileUrl : "") || "";

  return {
    _id: id,
    caption: String(raw.caption || "").trim().slice(0, 140),
    type,
    thumbnailUrl,
    authorUsername: String(author.username || "insstagramz"),
    authorFullName: String(author.fullName || author.username || "Insstagramz"),
  };
}

export async function fetchPublicExplorePreview(
  limit = 12
): Promise<PublicFeedPreviewItem[]> {
  try {
    const apiBase = getBackendApiBaseUrl();
    if (!apiBase) return [];
    const res = await fetch(
      `${apiBase}/api/posts/explore?page=1&limit=${limit}`,
      {
        next: { revalidate: 300 },
        signal: AbortSignal.timeout(4000),
      }
    );
    if (!res.ok) return [];
    const data = await res.json();
    const rawList = Array.isArray(data?.posts) ? data.posts : [];
    return rawList
      .map((item: Record<string, unknown>) => toPreviewItem(item))
      .filter((item: PublicFeedPreviewItem | null): item is PublicFeedPreviewItem => Boolean(item));
  } catch {
    return [];
  }
}

export async function fetchPublicReelsPreview(
  limit = 10
): Promise<PublicFeedPreviewItem[]> {
  try {
    const apiBase = getBackendApiBaseUrl();
    if (!apiBase) return [];
    const res = await fetch(
      `${apiBase}/api/posts/reels?page=1&limit=${limit}`,
      {
        next: { revalidate: 300 },
        signal: AbortSignal.timeout(4000),
      }
    );
    if (!res.ok) return [];
    const data = await res.json();
    const rawList = Array.isArray(data?.reels)
      ? data.reels
      : Array.isArray(data?.posts)
      ? data.posts
      : [];
    return rawList
      .map((item: Record<string, unknown>) => toPreviewItem(item))
      .filter((item: PublicFeedPreviewItem | null): item is PublicFeedPreviewItem => Boolean(item));
  } catch {
    return [];
  }
}
