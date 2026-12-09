"use client";

import { useEffect, useState } from "react";
import HomeClient from "./HomeClient";
import LoginComponent from "@/components/Login";
import LoadingSpinner from "@/components/Loading/Loading";
import {
  getAccessToken,
  hasSessionHintCookie,
  subscribeAuthSession,
} from "@/utils/authSession";

interface HomeGateProps {
  initialHasSession: boolean;
}

export default function HomeGate({ initialHasSession }: HomeGateProps) {
  const [hasSession, setHasSession] = useState<boolean>(initialHasSession);
  const [pendingOAuth, setPendingOAuth] = useState<boolean>(false);

  useEffect(() => {
    const syncAuth = () => {
      const hasOAuthCode =
        typeof window !== "undefined" &&
        new URLSearchParams(window.location.search).has("oauthCode");
      const authed = Boolean(getAccessToken() || hasSessionHintCookie());
      setHasSession(authed);
      setPendingOAuth(Boolean(hasOAuthCode && !authed));
    };

    syncAuth();
    return subscribeAuthSession(syncAuth);
  }, []);

  if (pendingOAuth) {
    return <LoadingSpinner />;
  }

  if (!hasSession) {
    return <LoginComponent />;
  }

  return <HomeClient />;
}
