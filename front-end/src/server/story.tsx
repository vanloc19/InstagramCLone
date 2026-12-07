import { getAuthToken } from "./auth";
import type { StoryMusicTrack } from "@/types/story.type";

const BASE_URL = `${process.env.NEXT_PUBLIC_API_URL}/api/story`;

export const getStoryMusicList = async (): Promise<StoryMusicTrack[]> => {
  try {
    const response = await fetch(`${BASE_URL}/music`, {
      method: "GET",
      credentials: "include",
    });
    if (!response.ok) return [];
    const data = await response.json();
    return Array.isArray(data.music) ? data.music : [];
  } catch {
    return [];
  }
};

export const createStoryApi = async (formData: FormData) => {
  const token = getAuthToken();
  const headers: HeadersInit = {};
  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }
  const response = await fetch(`${BASE_URL}/createStory`, {
    method: "POST",
    headers,
    body: formData,
    credentials: "include",
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.message || "Không thể đăng tin, vui lòng thử lại");
  }
  return data;
};

export const getStoriesByUser = async (userIdOrUsername: string) => {
  try {
    const token = getAuthToken();
    const headers: HeadersInit = {
      "Content-Type": "application/json",
    };
    if (token) {
      headers["Authorization"] = `Bearer ${token}`;
    }
    const response = await fetch(`${BASE_URL}/getStoryId/${userIdOrUsername}`, {
      method: "GET",
      headers,
      credentials: "include",
    });
    if (!response.ok) {
      const errorData = await response.json();
      throw new Error(errorData.message || "Không thể lấy stories của user");
    }
    const data = await response.json();
    return data.stories;
  } catch (error) {
    throw error;
  }
};

export const markStoryViewedApi = async (storyId: string) => {
  try {
    const token = getAuthToken();
    const headers: HeadersInit = {
      "Content-Type": "application/json",
    };
    if (token) {
      headers["Authorization"] = `Bearer ${token}`;
    }
    const response = await fetch(`${BASE_URL}/view/${storyId}`, {
      method: "POST",
      headers,
      credentials: "include",
    });
    if (!response.ok) return null;
    return await response.json();
  } catch {
    return null;
  }
};
