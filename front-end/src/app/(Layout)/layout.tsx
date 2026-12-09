import type { Metadata, Viewport } from "next";
import { cookies } from "next/headers";
import "../globals.css";
import ClientProviders from "@/components/ClientProviders";
import AppShell from "@/components/AppShell";
import JsonLd from "@/components/Seo/JsonLd";
import { createBaseMetadata, sharedViewport } from "@/lib/seo";

export const metadata: Metadata = createBaseMetadata();
export const viewport: Viewport = sharedViewport;

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const cookieStore = await cookies();
  const initialHasSession = Boolean(
    cookieStore.get("ig_rt")?.value ||
      cookieStore.get("token")?.value ||
      cookieStore.get("ig_session_hint")?.value
  );

  return (
    <html lang="vi">
      <body className="antialiased" style={{ margin: 0, padding: 0 }}>
        <JsonLd />
        <ClientProviders>
          <AppShell initialHasSession={initialHasSession}>{children}</AppShell>
        </ClientProviders>
      </body>
    </html>
  );
}
