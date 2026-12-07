"use client";

const BASE_URL = `${process.env.NEXT_PUBLIC_API_URL}/api/messenger/notes`;

export type NoteAudience = "mutual" | "close_friends" | "everyone";

export interface NoteAuthor {
  _id: string;
  username: string;
  fullName?: string;
  profilePicture?: string;
  checkMark?: boolean;
}

export interface NoteItem {
  _id: string;
  content: string;
  audience: NoteAudience;
  createdAt: string;
  updatedAt: string;
  expiresAt: string;
  author: NoteAuthor;
}

function authHeaders(): HeadersInit {
  const token =
    typeof window !== "undefined" ? localStorage.getItem("authToken") : null;
  return {
    "Content-Type": "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

export async function getNotes(): Promise<{
  ownNote: NoteItem | null;
  notes: NoteItem[];
}> {
  const res = await fetch(BASE_URL, {
    method: "GET",
    headers: authHeaders(),
    credentials: "include",
  });
  if (!res.ok) throw new Error("Không thể tải ghi chú");
  return res.json();
}

export async function upsertNote(
  content: string,
  audience: NoteAudience = "mutual"
): Promise<{ note: NoteItem }> {
  const res = await fetch(BASE_URL, {
    method: "POST",
    headers: authHeaders(),
    credentials: "include",
    body: JSON.stringify({ content, audience }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.message || "Không thể chia sẻ ghi chú");
  return data;
}

export async function deleteOwnNote(): Promise<{ ok: boolean }> {
  const res = await fetch(BASE_URL, {
    method: "DELETE",
    headers: authHeaders(),
    credentials: "include",
  });
  if (!res.ok) throw new Error("Không thể xóa ghi chú");
  return res.json();
}
