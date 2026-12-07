"use client";

import React from "react";
import styles from "./Footer.module.scss";
import { usePathname } from "next/navigation";

interface FooterProps {
  type?: "login" | "home";
}

const Footer: React.FC<FooterProps> = ({ type = "home" }) => {
  const pathname = usePathname();

  if (
    pathname &&
    (pathname.includes("call-modal") ||
      pathname.includes("post") ||
      pathname.startsWith("/reels"))
  ) {
    return null;
  }

  const footerLinks = [
    "Meta",
    "Giới thiệu",
    "Blog",
    "Việc làm",
    "Trợ giúp",
    "API",
    "Quyền riêng tư",
    "Điều khoản",
    "Vị trí",
    "Instagram Lite",
    "Threads",
    "Tải thông tin người liên hệ lên & người không phải người dùng",
  ];

  const containerClass =
    type === "login" ? styles.container : styles["container-home"];

  return (
    <footer className={containerClass}>
      <nav className={styles.linksList} aria-label="Liên kết chân trang">
        {footerLinks.map((link, index) => (
          <a key={index} href="#" className={styles.linkItem}>
            {link}
          </a>
        ))}
      </nav>
      <div className={styles.metaRow}>
        <span>Tiếng Việt</span>
        <span>© 2026 Instagram from Meta</span>
      </div>
    </footer>
  );
};

export default Footer;
