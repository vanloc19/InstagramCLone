import type { Metadata, Viewport } from "next";
import { cookies } from "next/headers";
import { Grand_Hotel } from "next/font/google";
import "../globals.css";
import ClientProviders from "@/components/ClientProviders";
import AppShell from "@/components/AppShell";
import JsonLd from "@/components/Seo/JsonLd";
import ThemeScript from "@/components/ThemeScript";
import { ThemeProvider } from "@/contexts/ThemeContext";
import { createBaseMetadata, sharedViewport } from "@/lib/seo";

const grandHotel = Grand_Hotel({
  weight: "400",
  subsets: ["latin"],
  variable: "--font-grand-hotel",
  display: "swap",
});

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
    <html lang="vi" className={grandHotel.variable} suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://res.cloudinary.com" crossOrigin="anonymous" />
        <link rel="dns-prefetch" href="https://res.cloudinary.com" />
        <ThemeScript />
      </head>
      <body className="antialiased" style={{ margin: 0, padding: 0 }}>
        <JsonLd />
        <ThemeProvider>
          <ClientProviders>
            <AppShell initialHasSession={initialHasSession}>{children}</AppShell>
          </ClientProviders>
        </ThemeProvider>
      </body>
    </html>
  );
}
