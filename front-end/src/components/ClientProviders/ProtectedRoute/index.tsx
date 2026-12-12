"use client";

import { useEffect, useLayoutEffect, useState, Suspense } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { checkAuth, exchangeGoogleOAuthCode } from "@/server/auth";
import { syncClientContextApi } from "@/server/user";
import type { User } from "@/types/auth.type";
import LoadingSpinner from "@/components/Loading/Loading";
import {
  clearAuthSession,
  getAccessToken,
  getSessionUser,
  hasSessionHintCookie,
  isSignedOut,
  subscribeAuthSession,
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
  const searchParams = useSearchParams();
  const hasOAuthParam = searchParams.has("oauthCode");
  const [pendingOAuth, setPendingOAuth] = useState(
    () => hasOAuthParam || Boolean(inFlightOAuthExchange)
  );
  const isPublicRoute = isPublicViewRoute(pathname);
  const [isAuthenticated, setIsAuthenticated] = useState<boolean | null>(() =>
    getAccessToken() ? true : null
  );
  const [loading, setLoading] = useState<boolean>(
    () =>
      (!isPublicRoute || (pathname === "/" && hasSessionHintCookie())) &&
      !getAccessToken()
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
    const sync = () => {
      if (isSignedOut()) {
        setIsAuthenticated(false);
        setLoading(false);
      }
    };
    const onPageShow = (event: PageTransitionEvent) => {
      if (event.persisted && isSignedOut()) window.location.replace("/accounts/login");
    };
    const unsubscribe = subscribeAuthSession(sync);
    window.addEventListener("pageshow", onPageShow);
    return () => {
      unsubscribe();
      window.removeEventListener("pageshow", onPageShow);
    };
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
            setPendingOAuth(true);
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
            setPendingOAuth(true);
            const oauthUser = await inFlightOAuthExchange;
            if (cancelled) return;
            if (oauthUser) {
              setIsAuthenticated(true);
              setLoading(false);
              return;
            }
          }
        }

        // Skip redundant /check when oauthCode was just stripped after a successful exchange
        if (!hasOAuthParam && getAccessToken() && getSessionUser()) {
          setIsAuthenticated(true);
          return;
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
          setPendingOAuth(false);
        }
      }
    };

    verifyUserAuth();
    return () => {
      cancelled = true;
    };
  }, [router, isPublicRoute, hasOAuthParam]);

  // Sync real IP GeoLocation & device/browser/OS hints once per authenticated session
  useEffect(() => {
    if (isAuthenticated === true) {
      void syncClientContextApi();
    }
  }, [isAuthenticated]);

  // Keep the public login/Home tree out of the first callback paint as well as hydration.
  if (pendingOAuth || hasOAuthParam) return <LoadingSpinner />;

  // When reloading Home ("/") with an active session cookie (e.g. after switching accounts
  // or F5), keep the full-screen Loading splash until checkAuth()/refresh resolves so the
  // login/auth screen NEVER flashes briefly.
  if (
    pathname === "/" &&
    loading &&
    isAuthenticated !== true &&
    hasSessionHintCookie()
  ) {
    return <LoadingSpinner />;
  }

  if (isPublicRoute) {
    return <>{children}</>;
  }

  // While silent refresh is in progress or redirecting unauthenticated visitors to /accounts/login,
  // keep the full-screen Loading splash so no blank or half-mounted UI flashes.
  if (loading || !isAuthenticated) {
    return <LoadingSpinner />;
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
