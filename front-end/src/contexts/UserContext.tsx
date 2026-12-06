"use client";

import React, {
  createContext,
  useEffect,
  useLayoutEffect,
  useState,
  useCallback,
  ReactNode,
} from "react";
import { getUser } from "@/server/user";
import { GetUserResponse } from "@/types/user.type";

const CACHED_USER_KEY = "cached_user_profile";

interface UserContextType {
  user: GetUserResponse["user"] | null;
  loading: boolean;
  refreshUser: (username?: string) => Promise<void>;
}

const UserContext = createContext<UserContextType | undefined>(undefined);

export const UserProvider: React.FC<{ children: ReactNode }> = ({
  children,
}) => {
  const [user, setUser] = useState<GetUserResponse["user"] | null>(null);
  const [loading, setLoading] = useState<boolean>(false);

  // Hydrate synchronously from cache before first paint to prevent sidebar/profile flicker
  useLayoutEffect(() => {
    try {
      const raw = localStorage.getItem(CACHED_USER_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.username) {
          setUser(parsed);
        }
      }
    } catch {
      // Ignore corrupt cache
    }
  }, []);

  const fetchUser = useCallback(async (username?: string) => {
    try {
      const finalUsername =
        username ||
        (typeof window !== "undefined"
          ? localStorage.getItem("username")
          : null);
      if (!finalUsername) {
        setLoading(false);
        return;
      }

      const hasCached =
        typeof window !== "undefined" &&
        Boolean(localStorage.getItem(CACHED_USER_KEY));
      if (!hasCached) {
        setLoading(true);
      }

      const response = await getUser(finalUsername);
      if (response?.user) {
        setUser(response.user);
        try {
          localStorage.setItem(
            CACHED_USER_KEY,
            JSON.stringify({
              _id: response.user._id,
              id: response.user.id || response.user._id,
              username: response.user.username,
              fullName: response.user.fullName,
              profilePicture: response.user.profilePicture,
              checkMark: response.user.checkMark,
            })
          );
        } catch {
          // Ignore storage quota errors
        }
      }
    } catch (error) {
      console.error("Lỗi khi lấy dữ liệu người dùng:", error);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchUser();
  }, [fetchUser]);

  return (
    <UserContext.Provider value={{ user, loading, refreshUser: fetchUser }}>
      {children}
    </UserContext.Provider>
  );
};

export { UserContext };
export type { UserContextType };
