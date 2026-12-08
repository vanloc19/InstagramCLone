// components/ClientProviders/index.tsx
"use client";

import { Provider } from "react-redux";
import { store } from "@/store";
import GlobalProvider from "@/contexts/GlobalContext";
import ProtectedRoute from "@/components/ClientProviders/ProtectedRoute";
import LoadingBar from "@/components/Loading/LoadingBar";
import IOSDetector from "@/components/ClientProviders/IOSDetector";
import { StoryProvider } from "@/contexts/StoryContext";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { useUser } from "@/app/hooks/useUser";
import { initGlobalMediaAudioUnlock } from "@/utils/iosVideoPool";
import { scheduleAppBootWarmup } from "@/utils/profilePrefetch";
import CallProvider from "./CallProvider";
import InboxSync from './InboxSync';

function AuthenticatedCallProvider() {
  const { user } = useUser();
  const pathname = usePathname();
  const [storedUserId, setStoredUserId] = useState<string | null>(null);

  useEffect(() => {
    const syncId = () => {
      if (typeof window === "undefined") return;
      setStoredUserId(localStorage.getItem("id"));
    };
    syncId();
    window.addEventListener("storage", syncId);
    return () => window.removeEventListener("storage", syncId);
  }, [pathname, user?._id, user?.id]);

  useEffect(() => {
    scheduleAppBootWarmup(user);
  }, [user]);

  const activeUserId = user?._id || user?.id || storedUserId;
  if (!activeUserId) return null;
  return <CallProvider userId={activeUserId} />;
}

export default function ClientProviders({
  children,
}: {
  children: React.ReactNode;
}) {
  useEffect(() => {
    initGlobalMediaAudioUnlock();
  }, []);

  return (
    <ProtectedRoute>
      <Provider store={store}>
        <GlobalProvider>
          <StoryProvider>
            <LoadingBar />
            <IOSDetector />
            <InboxSync />
            <AuthenticatedCallProvider />
            {children}
          </StoryProvider>
        </GlobalProvider>
      </Provider>
    </ProtectedRoute>
  );
}
