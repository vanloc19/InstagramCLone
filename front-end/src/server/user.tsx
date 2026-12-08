// server/user.tsx
import {
  GetUserResponse,
  UploadAvatarResponse,
  DeleteAvatarResponse,
  UpdateBioResponse,
  UpdateProfilePayload,
  UpdateProfileResponse,
  ChangePasswordPayload,
  ChangePasswordResponse,
} from "@/types/user.type";
import { invalidateSWR } from "@/utils/fastCache";
import {
  apiFetch,
  clearAuthSession,
  getApiBaseUrl,
  getSessionUserId,
} from "@/utils/authSession";

export interface DeleteUserResponse {
  success: boolean;
  message: string;
}

export interface ToggleFollowResponse {
  success: boolean;
  message: string;
  action: "followed" | "unfollowed";
}

interface FollowUserInfo {
  _id: string;
  username: string;
  fullName: string;
  profilePicture: string;
  checkMark: boolean;
  isPrivate: boolean;
}

export interface GetFollowingResponse {
  success: boolean;
  message: string;
  username?: string;
  fullName?: string;
  following: FollowUserInfo[];
}

export interface GetFollowersResponse {
  success: boolean;
  message: string;
  username?: string;
  fullName?: string;
  followers: FollowUserInfo[];
}

const getBaseUrl = () => `${getApiBaseUrl()}/user`;

export const getUser = async (identifier: string): Promise<GetUserResponse> => {
  const response = await apiFetch(
    `${getBaseUrl()}/getUser/${encodeURIComponent(identifier)}`,
    {
      method: "GET",
      headers: { "Content-Type": "application/json" },
    }
  );

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.message || "Không thể lấy thông tin người dùng");
  }

  return response.json();
};

export const deleteUser = async (
  userId: string
): Promise<DeleteUserResponse> => {
  const response = await apiFetch(`${getBaseUrl()}/deleteUser/${userId}`, {
    method: "DELETE",
    headers: { "Content-Type": "application/json" },
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.message || "Xóa người dùng thất bại");
  }

  if (getSessionUserId() === userId) {
    clearAuthSession();
  }

  return (await response.json()) as DeleteUserResponse;
};

export const uploadAvatar = async (
  file: File
): Promise<UploadAvatarResponse> => {
  const formData = new FormData();
  formData.append("file", file);

  const response = await apiFetch(`${getBaseUrl()}/uploadAvatar`, {
    method: "POST",
    body: formData,
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.message || "Tải ảnh đại diện thất bại");
  }

  const data = await response.json();
  invalidateSWR("profile:");
  invalidateSWR("home:");
  const resolvedPicture =
    data.profilePicture || data.user?.profilePicture || "";
  return {
    success: data.success,
    message: data.message,
    profilePicture: resolvedPicture,
    user: data.user,
  };
};

export const deleteAvatar = async (): Promise<DeleteAvatarResponse> => {
  const response = await apiFetch(`${getBaseUrl()}/deleteAvatar`, {
    method: "DELETE",
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.message || "Xóa ảnh đại diện thất bại");
  }

  invalidateSWR("profile:");
  invalidateSWR("home:");
  return (await response.json()) as DeleteAvatarResponse;
};

export const updateBio = async (bio: string): Promise<UpdateBioResponse> => {
  const response = await apiFetch(`${getBaseUrl()}/updateBio`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ bio }),
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.message || "Cập nhật bio thất bại");
  }

  const data = await response.json();
  invalidateSWR("profile:");
  return data as UpdateBioResponse;
};

export const updateProfile = async (
  payload: UpdateProfilePayload
): Promise<UpdateProfileResponse> => {
  const response = await apiFetch(`${getBaseUrl()}/updateProfile`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.message || "Cập nhật hồ sơ thất bại");
  }

  invalidateSWR("profile:");
  invalidateSWR("home:");
  return data as UpdateProfileResponse;
};

export const changePassword = async (
  payload: ChangePasswordPayload
): Promise<ChangePasswordResponse> => {
  const response = await apiFetch(`${getBaseUrl()}/changePassword`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.message || "Đổi mật khẩu thất bại");
  }

  return data as ChangePasswordResponse;
};

export const followUserApi = async (
  targetUserId: string
): Promise<ToggleFollowResponse> => {
  const response = await apiFetch(`${getBaseUrl()}/follow/${targetUserId}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(
      data.message || "Yêu cầu theo dõi/hủy theo dõi thất bại."
    );
  }

  invalidateSWR("profile:");
  return data as ToggleFollowResponse;
};

export const getFollowingApi = async (
  userId: string
): Promise<GetFollowingResponse> => {
  const response = await apiFetch(`${getBaseUrl()}/following/${userId}`, {
    method: "GET",
    headers: { "Content-Type": "application/json" },
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({
      message: "Phản hồi từ server không phải JSON hoặc có lỗi mạng.",
    }));
    throw new Error(
      errorData.message || "Không thể lấy danh sách đang theo dõi"
    );
  }

  return (await response.json()) as GetFollowingResponse;
};

export const getFollowersApi = async (
  userId: string
): Promise<GetFollowersResponse> => {
  const response = await apiFetch(`${getBaseUrl()}/followers/${userId}`, {
    method: "GET",
    headers: { "Content-Type": "application/json" },
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({
      message: "Phản hồi từ server không phải JSON hoặc có lỗi mạng.",
    }));
    throw new Error(
      errorData.message || "Không thể lấy danh sách người theo dõi"
    );
  }

  return (await response.json()) as GetFollowersResponse;
};
