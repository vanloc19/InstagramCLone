"use client";

import { useEffect, useLayoutEffect, useState, Suspense } from "react";
import { usePathname, useRouter } from "next/navigation";
import { checkAuth } from "@/server/auth";
import type { User } from "@/types/auth.type";
import LoadingSpinner from "@/components/Loading/Loading";

const PRIVATE_ROUTE_PREFIXES = [
  "/messages",
  "/setting",
  "/call-modal",
  "/accounts",
  "/api",
  "/_next",
];

function isPublicViewRoute(pathname: string | null): boolean {
  if (!pathname || pathname === "/") return false;

  const isPrivatePrefix = PRIVATE_ROUTE_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );
  if (isPrivatePrefix) return false;

  if (
    pathname === "/explore" ||
    pathname.startsWith("/explore/") ||
    pathname === "/reels" ||
    pathname.startsWith("/reels/") ||
    pathname.startsWith("/post/") ||
    pathname.startsWith("/story/")
  ) {
    return true;
  }

  // Single-segment public profile route (e.g. /vanloc19_6)
  return /^\/[^/]+$/.test(pathname);
}

function ProtectedContent({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isPublicRoute = isPublicViewRoute(pathname);
  const [isAuthenticated, setIsAuthenticated] = useState<boolean | null>(null);
  const [loading, setLoading] = useState<boolean>(!isPublicRoute);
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
          if (!isPublicRoute) {
            router.replace("/accounts/login");
          }
        }
      } catch {
        if (cancelled) return;
        setIsAuthenticated(false);
        localStorage.removeItem("authToken");
        localStorage.removeItem("cached_user_profile");
        if (!isPublicRoute) {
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
  }, [router, isPublicRoute]);

  if (isPublicRoute) {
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
