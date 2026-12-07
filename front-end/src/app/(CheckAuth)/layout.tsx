import type { Metadata, Viewport } from "next";
import "../globals.css";
import Footer from "@/components/Footer";
import styles from "./Layout.module.scss";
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
      <body className="antialiased">
        <JsonLd />
        <CloudflareAnalytics />
        <div className={styles.container}>
          {children}
          <Footer type="login" />
        </div>
      </body>
    </html>
  );
}
