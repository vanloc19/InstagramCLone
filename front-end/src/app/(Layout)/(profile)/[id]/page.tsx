"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { getUser } from "@/server/user";
import { GetUserResponse } from "@/types/user.type";
import Profile from "@/app/ui/Profile/index";
import { ProfileSkeleton } from "@/Skeleton";
import { useDelayedLoading } from "@/app/hooks/useDelayedLoading";

const profileCache = new Map<string, GetUserResponse["user"]>();

export default function ProfileUserId() {
  const params = useParams();
  const router = useRouter();
  const rawId = params?.id ? decodeURIComponent(String(params.id)) : "";
  const cachedUser = rawId ? profileCache.get(rawId) || null : null;

  const [user, setUser] = useState<GetUserResponse["user"] | null>(cachedUser);
  const [loading, setLoading] = useState<boolean>(!cachedUser);
  const [error, setError] = useState<string | null>(null);
  const showSkeleton = useDelayedLoading(loading && !user, 220);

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
      } catch (err) {
        if (cancelled) return;
        console.error("Lỗi khi lấy thông tin người dùng:", err);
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
    <div className="min-h-[100dvh] w-full bg-black max-[768px]:bg-[#0d1015]">
      {loading && !user ? (
        showSkeleton ? (
          <ProfileSkeleton />
        ) : null
      ) : error && !user ? (
        <div className="flex flex-col justify-center items-center min-h-[100dvh]">
          <h1 className="text-2xl font-bold text-red-500">Lỗi</h1>
          <p>{error}</p>
          <button
            type="button"
            onClick={() => router.push("/")}
            className="mt-4 px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600"
          >
            Về trang chủ
          </button>
        </div>
      ) : !user ? (
        <div className="flex flex-col justify-center items-center min-h-[100dvh]">
          <h1 className="text-2xl font-bold">Không tìm thấy người dùng</h1>
          <button
            type="button"
            onClick={() => router.push("/")}
            className="mt-4 px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600"
          >
            Về trang chủ
          </button>
        </div>
      ) : (
        <Profile user={user} />
      )}
    </div>
  );
}
