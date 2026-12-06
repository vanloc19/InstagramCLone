// server/auth.ts
import {
  LoginPayload,
  RegisterPayload,
  GoogleAuthPayload,
  User,
  AuthResponse,
} from "@/types/auth.type";

const BASE_URL = `${process.env.NEXT_PUBLIC_API_URL}/api/auth`;

// Hàm lưu token trong localStorage khi cookies bị chặn
const handleTokenStorage = (response: AuthResponse): void => {
  if (typeof window === "undefined") return;
  if (response.success && response.token && response.cookieSet) {
    localStorage.setItem("authToken", response.token);
  }
  if (response.success && response.user) {
    const u = response.user as User & { _id?: string; id?: string };
    const uid = u.id || u._id;
    if (uid) localStorage.setItem("id", uid);
    if (u.username) localStorage.setItem("username", u.username);
    try {
      localStorage.setItem(
        "cached_user_profile",
        JSON.stringify({
          _id: uid,
          id: uid,
          username: u.username,
          fullName: u.fullName,
          profilePicture: u.profilePicture,
          checkMark: Boolean((u as { checkMark?: boolean }).checkMark),
        })
      );
    } catch {
      // Ignore storage quota errors
    }
  }
};

// Hàm lấy token từ localStorage (dùng khi cookies bị chặn)
export const getAuthToken = (): string | null => {
  if (typeof window === "undefined") return null;
  return localStorage.getItem("authToken");
};

// Hàm tạo headers với token nếu cần
const createAuthHeaders = (): HeadersInit => {
  const headers: HeadersInit = {
    "Content-Type": "application/json",
  };

  const token = getAuthToken();
  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }

  return headers;
};

// Đăng nhập
export const login = async (data: LoginPayload): Promise<User> => {
  const response = await fetch(`${BASE_URL}/login`, {
    method: "POST",
    headers: createAuthHeaders(),
    body: JSON.stringify(data),
    credentials: "include",
  });

  if (!response.ok) {
    const errorData = await response.json();
    throw new Error(errorData.message || "Login failed");
  }

  const responseData = (await response.json()) as AuthResponse;
  handleTokenStorage(responseData);
  return responseData.user as User;
};

// Đăng ký
export const register = async (data: RegisterPayload): Promise<User> => {
  const response = await fetch(`${BASE_URL}/register`, {
    method: "POST",
    headers: createAuthHeaders(),
    body: JSON.stringify(data),
    credentials: "include",
  });

  if (!response.ok) {
    const errorData = await response.json();
    throw new Error(errorData.message || "Registration failed");
  }

  const responseData = (await response.json()) as AuthResponse;
  handleTokenStorage(responseData);

  return responseData.user as User;
};

// Đăng xuất
export const logout = async (): Promise<{ message: string }> => {
  if (typeof window !== "undefined") {
    localStorage.removeItem("authToken");
    localStorage.removeItem("cached_user_profile");
  }

  const response = await fetch(`${BASE_URL}/logout`, {
    method: "POST",
    headers: createAuthHeaders(),
    credentials: "include",
  });

  if (!response.ok) {
    const errorData = await response.json();
    throw new Error(errorData.message || "Logout failed");
  }

  return await response.json();
};

// Đăng nhập Google
export const googleLogin = async (data: GoogleAuthPayload): Promise<User> => {
  const response = await fetch(`${BASE_URL}/google`, {
    method: "POST",
    headers: createAuthHeaders(),
    body: JSON.stringify(data),
    credentials: "include",
  });

  if (!response.ok) {
    const errorData = await response.json();
    throw new Error(errorData.message || "Google login failed");
  }

  const responseData = (await response.json()) as AuthResponse;
  handleTokenStorage(responseData);

  return responseData.user as User;
};

// Kiểm tra xác thực
export const checkAuth = async (): Promise<User | null> => {
  const response = await fetch(`${BASE_URL}/check`, {
    method: "GET",
    headers: createAuthHeaders(),
    credentials: "include",
  });

  if (!response.ok) {
    const errorData = await response.json();
    throw new Error(errorData.message || "Authentication check failed");
  }

  const responseData = (await response.json()) as AuthResponse;
  handleTokenStorage(responseData);

  return responseData.user as User;
};
