"use client";

import { useEffect, useLayoutEffect, useState, Suspense } from "react";
import { useRouter } from "next/navigation";
import { checkAuth } from "@/server/auth";
import type { User } from "@/types/auth.type";
import LoadingSpinner from "@/components/Loading/Loading";

function ProtectedContent({ children }: { children: React.ReactNode }) {
  const [isAuthenticated, setIsAuthenticated] = useState<boolean | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const router = useRouter();

  // Optimistic auth unlock before first paint when token already exists locally
  useLayoutEffect(() => {
    if (typeof window !== "undefined") {
      const token = localStorage.getItem("authToken");
      const urlParams = new URLSearchParams(window.location.search);
      const urlToken = urlParams.get("token");
      const cookieSet = urlParams.get("cookieSet");

      if (token || (urlToken && cookieSet === "true")) {
        if (urlToken) {
          localStorage.setItem("authToken", urlToken);
        }
        setIsAuthenticated(true);
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    let cancelled = false;

    const verifyUserAuth = async () => {
      try {
        const user: User | null = await checkAuth();
        if (cancelled) return;
        if (user) {
          setIsAuthenticated(true);
        } else {
          setIsAuthenticated(false);
          localStorage.removeItem("authToken");
          localStorage.removeItem("cached_user_profile");
          router.replace("/accounts/login");
        }
      } catch (error) {
        if (cancelled) return;
        console.error("❌ Lỗi kiểm tra xác thực:", error);
        setIsAuthenticated(false);
        localStorage.removeItem("authToken");
        localStorage.removeItem("cached_user_profile");
        router.replace("/accounts/login");
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    verifyUserAuth();
    return () => {
      cancelled = true;
    };
  }, [router]);

  if (loading && isAuthenticated === null) {
    return <LoadingSpinner />;
  }

  if (!isAuthenticated) {
    return null;
  }

  return <>{children}</>;
}

export default function ProtectedRoute({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <Suspense fallback={<LoadingSpinner />}>
      <ProtectedContent>{children}</ProtectedContent>
    </Suspense>
  );
}
