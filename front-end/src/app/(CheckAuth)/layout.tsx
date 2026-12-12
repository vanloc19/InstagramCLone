import type { Metadata, Viewport } from "next";
import { Grand_Hotel } from "next/font/google";
import "../globals.css";
import Footer from "@/components/Footer";
import styles from "./Layout.module.scss";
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

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="vi" className={grandHotel.variable} suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://res.cloudinary.com" crossOrigin="anonymous" />
        <link rel="dns-prefetch" href="https://res.cloudinary.com" />
        <ThemeScript />
      </head>
      <body className="antialiased">
        <JsonLd />
        <ThemeProvider>
          <div className={styles.container}>
            {children}
            <Footer type="login" />
          </div>
        </ThemeProvider>
      </body>
    </html>
  );
}
