"use client";
import { useUser } from "@/app/hooks/useUser";

interface IsProfileProps {
  profileId: string; // ID hoặc username để kiểm tra
  children: React.ReactNode;
  fallback?: React.ReactNode; // Nội dung hiển thị nếu không phải là profile
}

export default function IsProfile({
  profileId,
  children,
  fallback = null,
}: IsProfileProps) {
  const { user, loading } = useUser();

  let currentUsername = user?.username;
  let currentId = user?.id || user?._id;

  if (!currentUsername && typeof window !== "undefined") {
    currentUsername = localStorage.getItem("username") || undefined;
  }
  if (!currentId && typeof window !== "undefined") {
    currentId = localStorage.getItem("id") || undefined;
  }

  if (loading && !currentUsername && !currentId) {
    return <>{fallback}</>;
  }

  const isProfile =
    Boolean(currentId && profileId === currentId) ||
    Boolean(currentUsername && profileId === currentUsername);

  return <>{isProfile ? children : fallback}</>;
}
