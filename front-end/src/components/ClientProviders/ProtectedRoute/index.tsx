"use client";

import { useEffect, useLayoutEffect, useState, Suspense } from "react";
import { usePathname, useRouter } from "next/navigation";
import { checkAuth } from "@/server/auth";
import type { User } from "@/types/auth.type";
import LoadingSpinner from "@/components/Loading/Loading";

function ProtectedContent({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isPublicPostRoute = Boolean(pathname && pathname.startsWith("/post/"));
  const [isAuthenticated, setIsAuthenticated] = useState<boolean | null>(null);
  const [loading, setLoading] = useState<boolean>(!isPublicPostRoute);
  const router = useRouter();

  // Optimistic auth unlock before first paint when token already exists locally
  useLayoutEffect(() => {
    if (typeof window !== "undefined") {
      const token = localStorage.getItem("authToken");
      const urlParams = new URLSearchParams(window.location.search);
      const urlToken = urlParams.get("token");
      const cookieSet = urlParams.get("cookieSet");
      const urlId = urlParams.get("id");
      const urlUsername = urlParams.get("username");

      if (token || (urlToken && cookieSet === "true")) {
        if (urlToken && cookieSet === "true") {
          localStorage.setItem("authToken", urlToken);
          if (urlId) {
            localStorage.setItem("id", urlId);
          }
          if (urlUsername) {
            localStorage.setItem("username", urlUsername);
          }
          window.history.replaceState({}, "", window.location.pathname);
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
          if (!isPublicPostRoute) {
            router.replace("/accounts/login");
          }
        }
      } catch {
        if (cancelled) return;
        setIsAuthenticated(false);
        localStorage.removeItem("authToken");
        localStorage.removeItem("cached_user_profile");
        if (!isPublicPostRoute) {
          router.replace("/accounts/login");
        }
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
  }, [router, isPublicPostRoute]);

  if (isPublicPostRoute) {
    return <>{children}</>;
  }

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
