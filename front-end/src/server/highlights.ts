"use client";

import { invalidateSWR } from "@/utils/fastCache";

const BASE_URL = `${process.env.NEXT_PUBLIC_API_URL}/api/highlights`;

export type HighlightItem = {
  _id?: string;
  media: string;
  mediaType: "image" | "video";
  caption?: string;
  createdAt?: string;
};

export type Highlight = {
  _id: string;
  owner: string;
  title: string;
  coverUrl: string;
  items: HighlightItem[];
  isVirtual?: boolean;
  createdAt?: string;
};

function getAuthHeaders(isFormData = false): Record<string, string> {
  const token =
    typeof window !== "undefined" ? localStorage.getItem("authToken") : null;
  const headers: Record<string, string> = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (!isFormData) headers["Content-Type"] = "application/json";
  return headers;
}

export async function getUserHighlights(
  identifier: string
): Promise<Highlight[]> {
  if (!identifier) return [];
  const res = await fetch(
    `${BASE_URL}/user/${encodeURIComponent(identifier)}`,
    {
      headers: getAuthHeaders(),
      credentials: "include",
      cache: "no-store",
    }
  );
  if (!res.ok) return [];
  const data = await res.json();
  return Array.isArray(data?.highlights) ? data.highlights : [];
}

export async function createHighlight(payload: {
  title: string;
  items?: HighlightItem[];
  files?: File[];
  coverUrl?: string;
}): Promise<Highlight> {
  const hasFiles = Array.isArray(payload.files) && payload.files.length > 0;
  let body: BodyInit;

  if (hasFiles) {
    const fd = new FormData();
    fd.set("title", payload.title);
    if (payload.coverUrl) fd.set("coverUrl", payload.coverUrl);
    if (payload.items && payload.items.length > 0) {
      fd.set("items", JSON.stringify(payload.items));
    }
    for (const file of payload.files!) {
      fd.append("files", file);
    }
    body = fd;
  } else {
    body = JSON.stringify({
      title: payload.title,
      coverUrl: payload.coverUrl || "",
      items: payload.items || [],
    });
  }

  const res = await fetch(BASE_URL, {
    method: "POST",
    headers: getAuthHeaders(hasFiles),
    credentials: "include",
    body,
  });
  const data = await res.json();
  if (!res.ok || !data?.highlight) {
    throw new Error(data?.message || "Không thể tạo tin nổi bật");
  }
  invalidateSWR("profileHighlights:");
  return data.highlight;
}

export async function updateHighlight(
  id: string,
  payload: {
    title?: string;
    addItems?: HighlightItem[];
    files?: File[];
    removeItemIds?: string[];
    coverUrl?: string;
  }
): Promise<{ highlight?: Highlight; deleted?: boolean }> {
  const hasFiles = Array.isArray(payload.files) && payload.files.length > 0;
  let body: BodyInit;

  if (hasFiles) {
    const fd = new FormData();
    if (payload.title !== undefined) fd.set("title", payload.title);
    if (payload.coverUrl !== undefined) fd.set("coverUrl", payload.coverUrl);
    if (payload.addItems?.length) {
      fd.set("addItems", JSON.stringify(payload.addItems));
    }
    for (const file of payload.files!) {
      fd.append("files", file);
    }
    body = fd;
  } else {
    body = JSON.stringify(payload);
  }

  const res = await fetch(`${BASE_URL}/${encodeURIComponent(id)}`, {
    method: "PATCH",
    headers: getAuthHeaders(hasFiles),
    credentials: "include",
    body,
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data?.message || "Không thể cập nhật tin nổi bật");
  }
  invalidateSWR("profileHighlights:");
  return data;
}

export async function deleteHighlight(id: string): Promise<void> {
  const res = await fetch(`${BASE_URL}/${encodeURIComponent(id)}`, {
    method: "DELETE",
    headers: getAuthHeaders(),
    credentials: "include",
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data?.message || "Không thể xóa tin nổi bật");
  }
  invalidateSWR("profileHighlights:");
}
