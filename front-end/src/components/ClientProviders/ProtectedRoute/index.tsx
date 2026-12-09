"use client";

import { useEffect, useLayoutEffect, useState, Suspense } from "react";
import { usePathname, useRouter } from "next/navigation";
import { checkAuth, exchangeGoogleOAuthCode } from "@/server/auth";
import type { User } from "@/types/auth.type";
import LoadingSpinner from "@/components/Loading/Loading";
import {
  clearAuthSession,
  getAccessToken,
  hasSessionHintCookie,
  purgeSensitiveLocalStorage,
} from "@/utils/authSession";

const PRIVATE_ROUTE_PREFIXES = [
  "/messages",
  "/setting",
  "/call-modal",
  "/accounts",
  "/api",
  "/_next",
];

function isPublicViewRoute(pathname: string | null): boolean {
  if (!pathname) return false;
  if (pathname === "/") return true;

  const isPrivatePrefix = PRIVATE_ROUTE_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );
  if (isPrivatePrefix) return false;

  if (
    pathname === "/explore" ||
    pathname.startsWith("/explore/") ||
    pathname === "/reels" ||
    pathname.startsWith("/reels/") ||
    pathname === "/posts" ||
    pathname.startsWith("/posts/") ||
    pathname.startsWith("/post/") ||
    pathname.startsWith("/story/")
  ) {
    return true;
  }

  // Single-segment public profile route (e.g. /vanloc19_6)
  return /^\/[^/]+$/.test(pathname);
}

// Deduplicate single-use OAuth exchange across React StrictMode double-effects in development
let inFlightOAuthExchange: Promise<User | null> | null = null;

function ProtectedContent({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isPublicRoute = isPublicViewRoute(pathname);
  const [isAuthenticated, setIsAuthenticated] = useState<boolean | null>(() =>
    getAccessToken() ? true : null
  );
  const [loading, setLoading] = useState<boolean>(
    !isPublicRoute && !getAccessToken()
  );
  const router = useRouter();

  // Synchronously wipe any legacy sensitive localStorage keys & prevent login flash on reload
  useLayoutEffect(() => {
    purgeSensitiveLocalStorage();
    if (getAccessToken()) {
      setIsAuthenticated(true);
      setLoading(false);
    } else if (hasSessionHintCookie()) {
      // User holds a session cookie: keep loading shell (NEVER flash login) until silent refresh finishes
      setLoading(true);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;

    const verifyUserAuth = async () => {
      try {
        // 1. Handle single-use Google OAuth redirect code (?oauthCode=...) without exposing JWT in URL
        if (typeof window !== "undefined") {
          const params = new URLSearchParams(window.location.search);
          const oauthCode = params.get("oauthCode");
          if (oauthCode && !inFlightOAuthExchange) {
            params.delete("oauthCode");
            const nextQuery = params.toString();
            const cleanUrl = nextQuery
              ? `${window.location.pathname}?${nextQuery}`
              : window.location.pathname;
            window.history.replaceState({}, "", cleanUrl);

            inFlightOAuthExchange = exchangeGoogleOAuthCode(oauthCode).finally(
              () => {
                inFlightOAuthExchange = null;
              }
            );
          }

          if (inFlightOAuthExchange) {
            const oauthUser = await inFlightOAuthExchange;
            if (cancelled) return;
            if (oauthUser) {
              setIsAuthenticated(true);
              setLoading(false);
              return;
            }
          }
        }

        // 2. Validate existing RAM token or silently rotate HttpOnly refresh cookie (`ig_rt`)
        const user: User | null = await checkAuth();
        if (cancelled) return;

        if (user) {
          setIsAuthenticated(true);
        } else {
          setIsAuthenticated(false);
          clearAuthSession();
          if (!isPublicRoute) {
            router.replace("/accounts/login?reauth=1");
          }
        }
      } catch {
        if (cancelled) return;
        setIsAuthenticated(false);
        clearAuthSession();
        if (!isPublicRoute) {
          router.replace("/accounts/login?reauth=1");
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

  // While silent refresh is in progress (especially right after F5), keep clean spinner — never flash login!
  if (loading && isAuthenticated !== true) {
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
