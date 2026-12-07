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
  updatedAt: string | null;
  createdAt: string | null;
  thumbnailUrl: string;
  images: string[];
}

function getBackendApiBaseUrl(): string {
  const raw = (
    process.env.BACKEND_INTERNAL_URL ||
    process.env.NEXT_PUBLIC_API_URL ||
    "http://localhost:5000"
  ).trim();
  const withProtocol = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
  return withProtocol.replace(/\/+$/, "");
}

export async function fetchPublicPostSeo(
  postId: string
): Promise<PublicPostSeoData | null> {
  if (!postId) return null;
  try {
    const apiBase = getBackendApiBaseUrl();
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

export async function fetchPublicSitemapPosts(
  limit = 200
): Promise<PublicSitemapPostItem[]> {
  try {
    const apiBase = getBackendApiBaseUrl();
    const res = await fetch(
      `${apiBase}/api/posts/public/sitemap?limit=${limit}`,
      {
        cache: "no-store",
        signal: AbortSignal.timeout(4000),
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
