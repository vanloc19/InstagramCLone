// server/services/messenger.ts (hoặc tên file service của bạn)
"use client";

import type { Message } from "@/types/user.type";

const BASE_URL = `${process.env.NEXT_PUBLIC_API_URL}/api`;

export type AvailableUser = {
  _id: string;
  username: string;
  profilePicture?: string;
};

export type RecentChat = {
  user: {
    _id: string;
    username: string;
    fullName?: string;
    nickname?: string;
    muted?: boolean;
    profilePicture?: string;
    checkMark: boolean;
    isOnline: boolean;
    lastActive: string;
    lastOnline: string;
  };
  lastMessage: {
    senderId: string | null;
    _id: string;
    message: string;
    isRecalled?: boolean;
    isOwnMessage: boolean;
    createdAt: string;
    isRead: boolean;
    call?: Message['call'];
    storyReply?: Message['storyReply'];
  };
};

export type ChatPreferences = {
  muted: boolean;
  nickname: string;
  isBlockedByMe: boolean;
  hasBlockedMe: boolean;
};

// Hàm tiện ích để lấy token từ localStorage
const getAuthToken = (): string | null => {
  if (typeof window !== "undefined") {
    return localStorage.getItem("authToken");
  }
  return null;
};

export type InboxPage = {
  items: ({ kind: 'direct'; chat: RecentChat } | { kind: 'group'; group: import('./groups').GroupConversation } | { kind: 'recipient'; user: RecentChat['user'] })[];
  hasMore: boolean;
  nextCursor: string | null;
};
export async function getInbox(before?: string): Promise<InboxPage> {
  const response = await fetch(`${BASE_URL}/messenger/inbox?limit=20${before ? `&before=${encodeURIComponent(before)}` : ''}`, {
    headers: { Authorization: `Bearer ${getAuthToken() || ''}` }, credentials: 'include',
  });
  if (!response.ok) throw new Error('Không thể tải hội thoại.');
  return response.json();
}

// Lấy danh sách chat gần đây
export const getRecentChats = async (): Promise<RecentChat[]> => {
  const token = getAuthToken();
  if (!token) throw new Error("Không có token xác thực");

  const response = await fetch(`${BASE_URL}/messenger/recent-chats`, {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  if (!response.ok) {
    throw new Error("Không thể lấy danh sách chat gần đây");
  }

  return response.json();
};

// Lấy danh sách người dùng có thể nhắn tin
export const getAvailableUsers = async (): Promise<AvailableUser[]> => {
  // Sửa lại kiểu trả về nếu API trả về mảng
  const token = getAuthToken();
  if (!token) throw new Error("Không có token xác thực");

  const response = await fetch(`${BASE_URL}/messenger/users`, {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  if (!response.ok) {
    throw new Error("Không thể lấy danh sách người dùng");
  }

  return response.json();
};

// Lấy lịch sử tin nhắn với một người dùng cụ thể (API cũ, giữ lại nếu cần)
export const getMessages = async (
  userId: string,
  page = 1,
  limit = 20
): Promise<{
  messages: Message[];
  pagination: {
    currentPage: number;
    totalMessages: number;
    hasMore: boolean;
    messagesPerPage: number;
  };
  unreadCount: number;
}> => {
  const token = getAuthToken();
  const url = `${BASE_URL}/messenger/messages/${userId}?page=${page}&limit=${limit}`;

  const res = await fetch(url, {
    headers: {
      Authorization: token ? `Bearer ${token}` : "",
    },
    credentials: "include",
  });

  if (!res.ok) {
    await res.text().catch(() => "");
    throw new Error("Lỗi khi lấy tin nhắn");
  }
  return res.json();
};

// Lấy tin nhắn với phân trang kiểu infinite scroll (dùng before, limit)
export const getMessagesWithPagination = async (
  userId: string,
  before?: string, // Owned message-ID cursor
  limit = 50,
  signal?: AbortSignal
): Promise<{
  messages: Message[];
  hasMore: boolean;
  oldestTimestamp: string | null;
  nextCursor?: string | null;
}> => {
  const token = getAuthToken();
  let url = `${BASE_URL}/messenger/getMessagesWithPagination/${userId}?limit=${limit}`;
  if (before) {
    url += `&before=${encodeURIComponent(before)}`;
  }

  const res = await fetch(url, {
    headers: {
      Authorization: token ? `Bearer ${token}` : "",
    },
    credentials: "include",
    signal,
  });

  if (!res.ok) {
    await res.text().catch(() => "");
    throw new Error("Lỗi khi lấy tin nhắn (infinite scroll)");
  }
  const page = await res.json();
  const id = (value: string | { _id: string }) => typeof value === 'string' ? value : value._id;
  return { ...page, messages: page.messages.map((item: Message & { isRead?: boolean }) => ({
    ...item, id: item._id, senderId: id(item.senderId), receiverId: id(item.receiverId),
    read: item.isRead ?? item.read ?? false, content: item.message || '',
    replyTo: typeof item.replyTo === 'object' && item.replyTo ? id(item.replyTo) : item.replyTo,
  })) };
};

// Gửi tin nhắn qua REST API (hỗ trợ cả file upload và đính kèm mediaUrl/mediaType từ Story)
export const sendMessage = async (
  receiverId: string,
  message: string,
  file?: File,
  replyTo?: string,
  storyMedia?: {
    mediaUrl: string;
    mediaType: "image" | "video";
    storyId?: string;
    authorId?: string;
    authorUsername?: string;
    reaction?: boolean;
  }
): Promise<{ message: Message }> => {
  const token = getAuthToken();
  if (!token) throw new Error("Không có token xác thực");

  if (file) {
    // Gửi file qua FormData
    const formData = new FormData();
    formData.append("receiverId", receiverId);
    formData.append("message", message);
    if (replyTo) formData.append("replyTo", replyTo);
    formData.append("file", file);
    const response = await fetch(`${BASE_URL}/messenger/sendMessage`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        // KHÔNG set Content-Type ở đây!
      },
      credentials: "include",
      body: formData,
    });
    if (!response.ok) {
      await response.text().catch(() => "");
      throw new Error("Không thể gửi tin nhắn (file)");
    }
    return response.json();
  } else {
    // Gửi text (và mediaUrl/mediaType nếu thả tim / trả lời Story)
    const response = await fetch(`${BASE_URL}/messenger/sendMessage`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      credentials: "include",
      body: JSON.stringify({
        receiverId,
        message,
        ...(replyTo ? { replyTo } : {}),
        ...(storyMedia?.mediaUrl
          ? {
              mediaUrl: storyMedia.mediaUrl,
              mediaType: storyMedia.mediaType,
              storyReply: {
                storyId: storyMedia.storyId || "",
                authorId: storyMedia.authorId || "",
                authorUsername: storyMedia.authorUsername || "",
                reaction: Boolean(storyMedia.reaction),
              },
            }
          : {}),
      }),
    });
    if (!response.ok) {
      throw new Error("Không thể gửi tin nhắn");
    }
    return response.json();
  }
};

// Đánh dấu tin nhắn đã đọc (ĐÃ SỬA)
export const markMessagesAsRead = async (
  messageIds: string[],
  senderId: string
): Promise<void> => {
  // Hoặc Promise<{ success: boolean; message: string }> nếu bạn muốn dùng response
  const token = getAuthToken();
  if (!token) throw new Error("Không có token xác thực");

  const response = await fetch(`${BASE_URL}/messenger/mark-as-read`, {
    // URL đúng
    method: "POST", // Phương thức đúng
    headers: {
      "Content-Type": "application/json", // Thêm Content-Type
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ messageIds, senderId }), // Body đúng
  });

  if (!response.ok) {
    // Bạn có thể thêm log chi tiết lỗi từ server nếu muốn
    // const errorData = await response.json().catch(() => ({ message: "Lỗi không xác định" }));
    // throw new Error(errorData.message || "Không thể đánh dấu tin nhắn đã đọc");
    throw new Error("Không thể đánh dấu tin nhắn đã đọc");
  }

  // return response.json(); // Nếu bạn muốn trả về và sử dụng response từ server
  return; // Nếu chỉ cần biết thành công hay không
};

// Lấy số lượng tin nhắn chưa đọc
export const getUnreadCount = async (
  senderId: string, // id của đối phương (người gửi)
  receiverId: string // id của bạn (người nhận)
): Promise<{ unreadCount: number; message: string }> => {
  const token = getAuthToken();
  if (!token) throw new Error("Không có token xác thực");

  const response = await fetch(
    `${BASE_URL}/messenger/unread-count/${senderId}?receiverId=${receiverId}`,
    {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    }
  );

  if (!response.ok) {
    throw new Error("Không thể lấy số lượng tin nhắn chưa đọc");
  }

  return response.json();
};

// Xóa một tin nhắn
export const deleteMessage = async (messageId: string): Promise<void> => {
  const token = getAuthToken();
  if (!token) throw new Error("Không có token xác thực");

  const response = await fetch(`${BASE_URL}/messenger/message/${messageId}`, {
    method: "DELETE",
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  if (!response.ok) {
    throw new Error("Không thể xóa tin nhắn");
  }

  return;
};

// Kiểm tra trạng thái online/offline của người dùng
export const getUserStatus = async (
  identifier: string // có thể là userId hoặc username
): Promise<{
  success: boolean;
  userId: string;
  username: string;
  status: "online" | "offline";
  lastActive: string;
  lastOnline: string;
}> => {
  const token = getAuthToken();
  if (!token) throw new Error("Không có token xác thực");

  const response = await fetch(`${BASE_URL}/messenger/status/${identifier}`, {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  if (!response.ok) {
    throw new Error("Không thể kiểm tra trạng thái người dùng");
  }

  const data = await response.json();
  if (!data || !data.success) {
    throw new Error("Phản hồi trả lời khi kiểm tra trạng thái người dùng");
  }

  return data;
};

const FALLBACK_ICE_SERVERS: RTCIceServer[] = [
  { urls: "stun:stun.l.google.com:19302" },
  { urls: "stun:stun1.l.google.com:19302" },
  { urls: "stun:stun2.l.google.com:19302" },
  { urls: "stun:stun.cloudflare.com:3478" },
];

export const createPeerConnection = async () => {
  try {
    const res = await fetch(`${BASE_URL}/ice-token`);
    if (res.ok) {
      const data = await res.json();
      const iceServers =
        Array.isArray(data?.iceServers) && data.iceServers.length > 0
          ? data.iceServers
          : FALLBACK_ICE_SERVERS;
      return {
        peer: new RTCPeerConnection({ iceServers }),
        iceData: { ...data, iceServers },
      };
    }
  } catch {
    // Fallback to public STUN servers when /api/ice-token is unavailable
  }

  return {
    peer: new RTCPeerConnection({ iceServers: FALLBACK_ICE_SERVERS }),
    iceData: { iceServers: FALLBACK_ICE_SERVERS, fallback: true },
  };
};

export type SearchMessengerUser = {
  _id: string;
  username: string;
  fullName?: string;
  profilePicture?: string;
  checkMark?: boolean;
  bio?: string;
  isSelf?: boolean;
  isOnline?: boolean;
  lastActive?: string;
  lastOnline?: string;
};

export async function searchMessenger(q: string): Promise<{
  users: SearchMessengerUser[];
  groups: import("./groups").GroupConversation[];
}> {
  const token = getAuthToken();
  const res = await fetch(
    `${BASE_URL}/messenger/search?q=${encodeURIComponent(q)}`,
    {
      method: "GET",
      headers: {
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      credentials: "include",
    }
  );
  if (!res.ok) throw new Error("Không thể tìm kiếm hội thoại");
  return res.json();
}

export async function getChatPreferences(targetUserId: string): Promise<ChatPreferences> {
  const token = getAuthToken();
  if (!token) throw new Error("Không có token xác thực");
  const res = await fetch(`${BASE_URL}/messenger/preferences/${encodeURIComponent(targetUserId)}`, {
    headers: { Authorization: `Bearer ${token}` },
    credentials: "include",
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.message || "Không thể tải tùy chọn trò chuyện");
  return data;
}

export async function updateChatPreferences(
  targetUserId: string,
  patch: { muted?: boolean; nickname?: string; blocked?: boolean }
): Promise<ChatPreferences> {
  const token = getAuthToken();
  if (!token) throw new Error("Không có token xác thực");
  const res = await fetch(`${BASE_URL}/messenger/preferences/${encodeURIComponent(targetUserId)}`, {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    credentials: "include",
    body: JSON.stringify(patch),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.message || "Không thể cập nhật tùy chọn");
  return data;
}

export async function reportChatUser(
  targetUserId: string,
  reason: string,
  details = ""
): Promise<{ ok: boolean; reportId: string; message: string }> {
  const token = getAuthToken();
  if (!token) throw new Error("Không có token xác thực");
  const res = await fetch(`${BASE_URL}/messenger/report/${encodeURIComponent(targetUserId)}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    credentials: "include",
    body: JSON.stringify({ reason, details }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.message || "Không thể gửi báo cáo");
  return data;
}

export async function clearDirectConversation(targetUserId: string): Promise<{ ok: boolean }> {
  const token = getAuthToken();
  if (!token) throw new Error("Không có token xác thực");
  const res = await fetch(`${BASE_URL}/messenger/conversations/${encodeURIComponent(targetUserId)}`, {
    method: "DELETE",
    headers: { Authorization: `Bearer ${token}` },
    credentials: "include",
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.message || "Không thể xóa đoạn chat");
  return data;
}

export async function recallDirectMessage(messageId: string): Promise<{ ok: boolean; messageId: string; recalledAt: string }> {
  const token = getAuthToken();
  if (!token) throw new Error("Không có token xác thực");
  const res = await fetch(`${BASE_URL}/messenger/messages/${encodeURIComponent(messageId)}/recall`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
    credentials: "include",
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.message || "Không thể thu hồi tin nhắn");
  return data;
}

export async function deleteDirectMessageForMe(messageId: string): Promise<{ ok: boolean; messageId: string }> {
  const token = getAuthToken();
  if (!token) throw new Error("Không có token xác thực");
  const res = await fetch(`${BASE_URL}/messenger/messages/${encodeURIComponent(messageId)}/me`, {
    method: "DELETE",
    headers: { Authorization: `Bearer ${token}` },
    credentials: "include",
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.message || "Không thể xóa tin nhắn");
  return data;
}
