"use client";

import { usePathname } from "next/navigation";

export default function MainContent({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const dataPage = pathname?.startsWith("/setting")
    ? "setting"
    : pathname?.startsWith("/messages")
    ? "messages"
    : undefined;

  return (
    <main style={{ flex: 1 }} data-page={dataPage}>
      {children}
    </main>
  );
}
