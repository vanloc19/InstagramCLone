// server/auth.tsx
import {
  LoginPayload,
  RegisterPayload,
  GoogleAuthPayload,
  User,
  AuthResponse,
} from "@/types/auth.type";
import type { User as FullUser } from "@/types/user.type";
import {
  apiFetch,
  clearAuthSession,
  exchangeOAuthCodeSession,
  getAccessToken,
  getApiBaseUrl,
  refreshAccessToken,
  setAuthSession,
} from "@/utils/authSession";

const getAuthBaseUrl = () => `${getApiBaseUrl()}/auth`;

const hydrateFromAuthResponse = (
  response: AuthResponse & { accessToken?: string; expiresIn?: number }
): void => {
  if (!response?.success) return;
  const nextToken = response.accessToken || response.token || null;
  setAuthSession({
    accessToken: nextToken,
    expiresIn: typeof response.expiresIn === "number" ? response.expiresIn : 3600,
    user: (response.user as unknown as FullUser) || null,
  });
};

// Return in-memory Access Token (never stored in localStorage)
export const getAuthToken = (): string | null => {
  return getAccessToken();
};

// Đăng nhập
export const login = async (data: LoginPayload): Promise<User> => {
  const response = await fetch(`${getAuthBaseUrl()}/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
    credentials: "include",
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.message || "Đăng nhập thất bại");
  }

  const responseData = (await response.json()) as AuthResponse & {
    accessToken?: string;
    expiresIn?: number;
  };
  hydrateFromAuthResponse(responseData);
  return responseData.user as User;
};

// Đăng ký
export const register = async (data: RegisterPayload): Promise<User> => {
  const response = await fetch(`${getAuthBaseUrl()}/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
    credentials: "include",
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.message || "Đăng ký thất bại");
  }

  const responseData = (await response.json()) as AuthResponse & {
    accessToken?: string;
    expiresIn?: number;
  };
  hydrateFromAuthResponse(responseData);
  return responseData.user as User;
};

// Đăng xuất (thu hồi Refresh Token family trên server + xóa sạch RAM & cookies)
export const logout = async (): Promise<{ message: string }> => {
  const token = getAccessToken();
  clearAuthSession();

  const headers: HeadersInit = { "Content-Type": "application/json" };
  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }

  const response = await fetch(`${getAuthBaseUrl()}/logout`, {
    method: "POST",
    headers,
    credentials: "include",
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.message || "Đăng xuất thất bại");
  }

  return await response.json();
};

// Đăng nhập Google (ID token popup flow)
export const googleLogin = async (data: GoogleAuthPayload): Promise<User> => {
  const response = await fetch(`${getAuthBaseUrl()}/google`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
    credentials: "include",
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.message || "Đăng nhập Google thất bại");
  }

  const responseData = (await response.json()) as AuthResponse & {
    accessToken?: string;
    expiresIn?: number;
  };
  hydrateFromAuthResponse(responseData);
  return responseData.user as User;
};

// Exchange single-use Google OAuth redirect code for HttpOnly refresh cookie + RAM access token
export const exchangeGoogleOAuthCode = async (
  code: string
): Promise<User | null> => {
  const session = await exchangeOAuthCodeSession(code);
  return (session?.user as unknown as User) || null;
};

// Silent session bootstrap/check:
// If RAM already holds an active Access Token, validates via /check (with auto-refresh on 401);
// otherwise silently calls /refresh using HttpOnly cookie `ig_rt` without flashing login!
export const checkAuth = async (): Promise<User | null> => {
  const existingToken = getAccessToken();
  if (!existingToken) {
    const refreshed = await refreshAccessToken();
    return (refreshed?.user as unknown as User) || null;
  }

  const response = await apiFetch(`${getAuthBaseUrl()}/check`, {
    method: "GET",
    headers: { "Content-Type": "application/json" },
  });

  if (!response.ok) {
    clearAuthSession();
    return null;
  }

  const responseData = (await response.json()) as AuthResponse & {
    accessToken?: string;
    expiresIn?: number;
  };
  if (responseData?.user) {
    setAuthSession({
      user: responseData.user as unknown as FullUser,
    });
    return responseData.user as User;
  }
  return null;
};
