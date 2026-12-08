// server/posts.tsx

import { invalidateSWR } from "@/utils/fastCache";
import { apiFetch, getApiBaseUrl } from "@/utils/authSession";

const getBaseUrl = () => `${getApiBaseUrl()}/posts`;

export const createPost = async (formData: FormData) => {
  const res = await apiFetch(`${getBaseUrl()}/create`, {
    method: "POST",
    body: formData,
  });

  if (!res.ok) {
    const error = await res.json();
    throw error; // Rethrow the error object from the server
  }

  const data = await res.json();
  invalidateSWR("home:");
  invalidateSWR("reels:");
  invalidateSWR("profilePosts:");
  invalidateSWR("profile:");
  return data;
};

export const getUserPosts = async ({
  userId,
  username,
  type,
}: {
  userId?: string;
  username?: string;
  type?: "image" | "video";
}) => {
  let url = "";

  if (userId) {
    url = type
      ? `${getBaseUrl()}/getPostUser/${userId}?type=${type}`
      : `${getBaseUrl()}/getPostUser/${userId}`;
  } else if (username) {
    url = type
      ? `${getBaseUrl()}/getPostUser?username=${username}&type=${type}`
      : `${getBaseUrl()}/getPostUser?username=${username}`;
  } else {
    throw new Error("Phải truyền vào userId hoặc username");
  }

  // Sửa: Thêm cache: "no-store" để luôn lấy dữ liệu mới nhất từ server
  const res = await apiFetch(url, {
    cache: "no-store",
  });

  if (!res.ok) {
    const error = await res.json();
    throw error; // Rethrow the error object from the server
  }

  const data = await res.json();
  return data.posts;
};

export const getPostById = async (postId: string) => {
  const res = await apiFetch(`${getBaseUrl()}/${postId}`);

  if (!res.ok) {
    const error = await res.json();
    throw error; // Rethrow the error object from the server
  }

  const data = await res.json();
  return data.post;
};

export const deletePostById = async (postId: string) => {
  const res = await apiFetch(`${getBaseUrl()}/delete/${postId}`, {
    method: "DELETE",
  });

  if (!res.ok) {
    const error = await res.json();
    throw error; // Rethrow the error object from the server
  }

  const data = await res.json();
  invalidateSWR("home:");
  invalidateSWR("reels:");
  invalidateSWR("profilePosts:");
  invalidateSWR("profile:");
  return data;
};

// === COMMENT SECTION: ONLY USE API FOR INITIAL LOAD ===
// After initial load, use socket for all comment actions (add, edit, delete, reply, like, etc.)
// Do NOT call getCommentsForItem or addCommentToPost except for SSR or first load.

/**
 * Adds a comment to a specific post.
 * Assumes the backend controller for the route /comments/:postId
 * will use req.params.postId as itemId and expects itemType in the body.
 * @param postId The ID of the post to comment on.
 * @param text The text content of the comment.
 * @param parentId Optional ID of the parent comment if this is a reply.
 * @returns The server's response, typically the created comment object.
 */
export const addCommentToPost = async (
  postId: string,
  text: string,
  itemType: string = "post",
  parentId?: string
) => {
  const body = {
    itemId: postId, // Map postId thành itemId
    itemType,
    text,
    parentId: parentId || undefined,
  };

  const res = await apiFetch(`${getBaseUrl()}/comments/${postId}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const errorData = await res.json();
    throw errorData;
  }
  const data = await res.json();
  invalidateSWR("home:");
  invalidateSWR("reels:");
  invalidateSWR("profilePosts:");
  invalidateSWR("profile:");
  return data;
};

/**
 * Type definition for commentable items.
 * 'image' will be mapped to 'post' by the backend's mapItemType function.
 */
export type CommentableItemType = "post" | "reel" | "video" | "image";

/**
 * Fetches comments for a specific item (post, reel, or video).
 * @param itemId The ID of the item.
 * @param itemType The type of the item ('post', 'reel', 'video', 'image').
 * @returns A promise that resolves to an array of top-level comments, with replies nested.
 */
export const getCommentsForItem = async (
  itemId: string,
  itemType: CommentableItemType,
  limit: number = 15,
  skip?: number,
  focusCommentId?: string
) => {
  const queryParams = new URLSearchParams({
    limit: limit.toString(),
    ...(skip !== undefined ? { skip: skip.toString() } : {}),
    ...(focusCommentId ? { focusCommentId } : {}),
  });

  const res = await apiFetch(
    `${getBaseUrl()}/comments/${itemType}/${itemId}?${queryParams}`,
    {
      method: "GET",
    }
  );

  if (!res.ok) {
    const errorData = await res.json();
    throw errorData;
  }

  const data = await res.json();
  return data;
};

export const likePost = async (postId: string) => {
  const res = await apiFetch(`${getBaseUrl()}/like/${postId}`, {
    method: "POST",
  });

  if (!res.ok) {
    const error = await res.json();
    throw error;
  }

  const data = await res.json();
  invalidateSWR("home:");
  invalidateSWR("reels:");
  invalidateSWR("profilePosts:");
  invalidateSWR("profile:");
  return data;
};

export const getReels = async (page = 1, limit = 14, seed?: number) => {
  const seedQuery = seed ? `&seed=${encodeURIComponent(String(seed))}` : "";
  const res = await apiFetch(
    `${getBaseUrl()}/reels?page=${page}&limit=${limit}${seedQuery}`,
    {
      method: "GET",
      cache: "no-store",
    }
  );

  if (!res.ok) {
    const error = await res.json().catch(() => ({ message: "Không thể tải Reels" }));
    throw error;
  }

  return res.json();
};

export const getExplorePosts = async (page = 1, limit = 24, seed?: number) => {
  const seedQuery = seed ? `&seed=${encodeURIComponent(String(seed))}` : "";
  const res = await apiFetch(
    `${getBaseUrl()}/explore?page=${page}&limit=${limit}${seedQuery}`,
    {
      method: "GET",
      cache: "no-store",
    }
  );

  if (!res.ok) {
    const error = await res
      .json()
      .catch(() => ({ message: "Không thể tải trang Khám phá" }));
    throw error;
  }

  const data = await res.json();
  invalidateSWR("home:");
  invalidateSWR("reels:");
  invalidateSWR("profilePosts:");
  invalidateSWR("profile:");
  return data;
};
