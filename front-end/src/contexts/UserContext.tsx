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
import { GetUserResponse, User } from "@/types/user.type";

const CACHED_USER_KEY = "cached_user_profile";
export const USER_UPDATED_EVENT = "ig-user-updated";

interface UserContextType {
  user: GetUserResponse["user"] | null;
  loading: boolean;
  refreshUser: (username?: string) => Promise<void>;
  updateCurrentUser: (patch: Partial<User>) => void;
}

const UserContext = createContext<UserContextType | undefined>(undefined);

function persistUserSnapshot(u: User) {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(
      CACHED_USER_KEY,
      JSON.stringify({
        _id: u._id,
        id: u.id || u._id,
        username: u.username,
        fullName: u.fullName,
        profilePicture: u.profilePicture,
        bio: u.bio,
        website: u.website,
        gender: u.gender,
        email: u.email,
        phoneNumber: u.phoneNumber,
        isPrivate: u.isPrivate,
        showThreadsBadge: u.showThreadsBadge,
        showActivityStatus: u.showActivityStatus,
        notificationPreferences: u.notificationPreferences,
        language: u.language,
        checkMark: u.checkMark,
        authType: u.authType,
      })
    );
    if (u.username) {
      localStorage.setItem("username", u.username);
    }
    if (u.profilePicture) {
      localStorage.setItem("profilePicture", u.profilePicture);
    }
    const rawLegacyUser = localStorage.getItem("user");
    if (rawLegacyUser) {
      try {
        const parsed = JSON.parse(rawLegacyUser);
        localStorage.setItem(
          "user",
          JSON.stringify({
            ...parsed,
            username: u.username ?? parsed.username,
            fullName: u.fullName ?? parsed.fullName,
            bio: u.bio ?? parsed.bio,
            profilePicture: u.profilePicture ?? parsed.profilePicture,
            isPrivate: u.isPrivate ?? parsed.isPrivate,
          })
        );
      } catch {
        // Ignore malformed legacy storage entry
      }
    }
  } catch {
    // Ignore storage quota errors
  }
}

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

  const updateCurrentUser = useCallback((patch: Partial<User>) => {
    setUser((prev) => {
      const next = prev ? ({ ...prev, ...patch } as User) : (patch as User);
      if (next && (next.username || next._id)) {
        persistUserSnapshot(next);
        if (typeof window !== "undefined") {
          queueMicrotask(() => {
            window.dispatchEvent(
              new CustomEvent(USER_UPDATED_EVENT, { detail: next })
            );
          });
        }
      }
      return next;
    });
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
        persistUserSnapshot(response.user);
      }
    } catch {
      // handled silently
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchUser();
  }, [fetchUser]);

  return (
    <UserContext.Provider
      value={{ user, loading, refreshUser: fetchUser, updateCurrentUser }}
    >
      {children}
    </UserContext.Provider>
  );
};

export { UserContext };
export type { UserContextType };
