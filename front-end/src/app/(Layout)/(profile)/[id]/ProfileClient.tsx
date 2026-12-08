"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { getUser } from "@/server/user";
import { GetUserResponse, User } from "@/types/user.type";
import Profile from "@/app/ui/Profile/index";
import { ProfileSkeleton } from "@/Skeleton";
import { useDelayedLoading } from "@/app/hooks/useDelayedLoading";
import { USER_UPDATED_EVENT } from "@/contexts/UserContext";

const profileCache = new Map<string, GetUserResponse["user"]>();

export default function ProfileClient() {
  const params = useParams();
  const router = useRouter();
  const rawId = params?.id ? decodeURIComponent(String(params.id)) : "";
  const cachedUser = rawId ? profileCache.get(rawId) || null : null;

  const [user, setUser] = useState<GetUserResponse["user"] | null>(cachedUser);
  const [loading, setLoading] = useState<boolean>(!cachedUser);
  const [error, setError] = useState<string | null>(null);
  const showSkeleton = useDelayedLoading(loading && !user, 220);

  // Keep module-level profileCache fresh whenever current user updates avatar/profile without reload
  useEffect(() => {
    const onUserUpdated = (evt: Event) => {
      const updated = (evt as CustomEvent<User>).detail;
      if (!updated) return;
      const keys = [updated.username, updated._id, updated.id].filter(Boolean);
      keys.forEach((k) => {
        const existing = profileCache.get(k);
        if (existing) {
          profileCache.set(k, { ...existing, ...updated });
        }
      });
      if (keys.includes(rawId)) {
        setUser((prev) => (prev ? { ...prev, ...updated } : prev));
      }
    };
    window.addEventListener(USER_UPDATED_EVENT, onUserUpdated);
    return () => window.removeEventListener(USER_UPDATED_EVENT, onUserUpdated);
  }, [rawId]);

  useEffect(() => {
    if (!rawId) return;
    let cancelled = false;

    const existing = profileCache.get(rawId) || null;
    if (existing) {
      setUser(existing);
      setLoading(false);
    } else {
      setUser(null);
      setLoading(true);
    }

    const fetchUser = async () => {
      try {
        const response = await getUser(rawId);
        if (cancelled) return;
        if (response?.user) {
          profileCache.set(rawId, response.user);
          if (response.user.username) {
            profileCache.set(response.user.username, response.user);
          }
          if (response.user._id) {
            profileCache.set(response.user._id, response.user);
          }
          setUser(response.user);
          setError(null);
        }
      } catch {
        if (cancelled) return;
        if (!profileCache.get(rawId)) {
          setError("Không thể tải thông tin người dùng");
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    fetchUser();
    return () => {
      cancelled = true;
    };
  }, [rawId]);

  return (
    <div className="min-h-[100dvh] w-full bg-[#0c1014]">
      {loading && !user ? (
        showSkeleton ? (
          <ProfileSkeleton />
        ) : null
      ) : error && !user ? (
        <div className="flex flex-col justify-center items-center min-h-[100dvh]">
          <h1 className="text-2xl font-bold text-[#ed4956]">Lỗi</h1>
          <p className="text-[#a8a8a8]">{error}</p>
          <button
            type="button"
            onClick={() => router.push("/explore")}
            className="mt-4 px-4 py-2 bg-[#4a5df9] text-white rounded-lg hover:bg-[#4150f7]"
          >
            Khám phá bài viết
          </button>
        </div>
      ) : !user ? (
        <div className="flex flex-col justify-center items-center min-h-[100dvh]">
          <h1 className="text-2xl font-bold text-[#f5f5f5]">Không tìm thấy người dùng</h1>
          <button
            type="button"
            onClick={() => router.push("/explore")}
            className="mt-4 px-4 py-2 bg-[#4a5df9] text-white rounded-lg hover:bg-[#4150f7]"
          >
            Khám phá bài viết
          </button>
        </div>
      ) : (
        <Profile user={user} />
      )}
    </div>
  );
}
