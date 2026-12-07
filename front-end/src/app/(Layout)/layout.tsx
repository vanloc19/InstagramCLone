import type { Metadata, Viewport } from "next";
import "../globals.css";
import SiderBar from "@/components/SiderBar";
import Footer from "@/components/Footer";
import ClientProviders from "@/components/ClientProviders";
import MainContent from "@/components/ClientProviders/MainContent";
import NotificationPermissionRequester from "@/components/NotificationPermissionRequester";
import MessengerPreview from "@/components/MessengerPreview";
import GlobalMessengerNotificationListener from "@/components/GlobalMessengerNotificationListener";
import JsonLd from "@/components/Seo/JsonLd";
import CloudflareAnalytics from "@/components/Seo/CloudflareAnalytics";
import { createBaseMetadata, sharedViewport } from "@/lib/seo";

export const metadata: Metadata = createBaseMetadata();
export const viewport: Viewport = sharedViewport;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="vi">
      <body
        className="antialiased"
        style={{ margin: 0, padding: 0 }}
      >
        <JsonLd />
        <CloudflareAnalytics />
        <ClientProviders>
          <NotificationPermissionRequester />
          <GlobalMessengerNotificationListener />
          <MessengerPreview />
          <div style={{ display: "flex", minHeight: "100vh" }}>
            <SiderBar />
            <div style={{ flex: 1, display: "flex", flexDirection: "column" }}>
              <MainContent>{children}</MainContent>
              <Footer type="home" />
            </div>
          </div>
        </ClientProviders>
      </body>
    </html>
  );
}
