"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { Eye, EyeOff, Heart, Star } from "lucide-react";
import LoginGoogle from "@/components/LoginGoogle";
import styles from "./Login.module.scss";

interface LoginProps {
  identifier: string;
  setIdentifier: (value: string) => void;
  password: string;
  setPassword: (value: string) => void;
  error: string | null;
  handleLogin: () => void;
  handleKeyDown: (e: React.KeyboardEvent<HTMLInputElement>) => void;
}

const META_LOGO = (
  <svg width="26" height="17" viewBox="0 0 28 18" fill="none" aria-hidden="true">
    <path
      d="M7.1 2.2C4.1 2.2 2 5 2 8.9c0 3.7 1.8 6.3 4.6 6.3 2.3 0 3.9-1.5 6.4-5.7l1-1.7 1 1.7c2.5 4.2 4.1 5.7 6.4 5.7 2.8 0 4.6-2.6 4.6-6.3 0-3.9-2.1-6.7-5.1-6.7-2.4 0-4.2 1.7-6.9 6.1-2.7-4.4-4.5-6.1-6.9-6.1Zm-.1 2.3c1.5 0 2.9 1.4 5.2 5.1-2.2 3.3-3.4 4.1-5.1 4.1-1.6 0-2.7-1.6-2.7-4.4 0-2.9 1.1-4.8 2.6-4.8Zm14 0c1.5 0 2.6 1.9 2.6 4.8 0 2.8-1.1 4.4-2.7 4.4-1.7 0-2.9-.8-5.1-4.1 2.3-3.7 3.7-5.1 5.2-5.1Z"
      fill="currentColor"
    />
  </svg>
);

export default function Login({
  identifier,
  setIdentifier,
  password,
  setPassword,
  error,
  handleLogin,
  handleKeyDown,
}: LoginProps) {
  const [showPassword, setShowPassword] = useState(false);
  const canSubmit = identifier.trim().length > 0 && password.length > 0;

  return (
    <div role="main" className={styles.page}>
      {/* Left showcase column (official Instagram dark split hero) */}
      <section className={styles.leftColumn} aria-label="Giới thiệu Instagram">
        <div className={styles.brandMark}>
          <Image
            src="/Images/instagram.png"
            alt="Instagram"
            width={56}
            height={56}
            priority
          />
        </div>

        <div className={styles.heroCenter}>
          <h1 className={styles.heroHeading}>
            Hãy xem các khoảnh khắc thường ngày của{" "}
            <span className={styles.gradientText}>bạn thân</span> nhé.
          </h1>

          <div className={styles.collageStage} aria-hidden="true">
            <div className={styles.floatingReaction}>😍🔥✨</div>

            <div className={styles.floatingHeart}>
              <Heart size={20} fill="#ffffff" color="#ffffff" />
            </div>

            <div className={styles.floatingCloseFriends}>
              <Star size={17} fill="#ffffff" color="#ffffff" />
            </div>

            <div className={styles.cardLeft}>
              <div className={styles.cardLeftInner}>
                <div className={styles.storyBars}>
                  <span className={`${styles.storyBar} ${styles.storyBarActive}`} />
                  <span className={styles.storyBar} />
                </div>
              </div>
            </div>

            <div className={styles.cardRight}>
              <div className={styles.cardRightInner}>
                <div className={styles.storyBars}>
                  <span className={`${styles.storyBar} ${styles.storyBarActive}`} />
                  <span className={styles.storyBar} />
                </div>
              </div>
            </div>

            <div className={styles.cardCenter}>
              <Image
                src="/Images/filter-balloon.png"
                alt=""
                fill
                sizes="180px"
                className={styles.cardCenterImg}
              />
              <div className={styles.cardOverlayGradient}>
                <div className={styles.storyBars}>
                  <span className={`${styles.storyBar} ${styles.storyBarActive}`} />
                  <span className={styles.storyBar} />
                  <span className={styles.storyBar} />
                </div>
                <div className={styles.storyReplyRow}>
                  <div className={styles.storyReplyPill} />
                  <Heart size={18} color="#ffffff" />
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Right auth column */}
      <section className={styles.rightColumn}>
        <div className={styles.authBox}>
          <div className={styles.mobileBrand}>
            <Image
              src="/Images/instagram.png"
              alt="Instagram"
              width={56}
              height={56}
              priority
            />
          </div>

          <h2 className={styles.formHeading}>Đăng nhập vào Instagram</h2>

          <div className={styles.formFields}>
            <div className={styles.inputWrap}>
              <input
                type="text"
                autoComplete="username"
                placeholder="Số di động, tên người dùng hoặc email"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                className={styles.input}
                onKeyDown={handleKeyDown}
              />
            </div>

            <div className={styles.inputWrap}>
              <input
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                placeholder="Mật khẩu"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className={`${styles.input} ${styles.passwordInput}`}
                onKeyDown={handleKeyDown}
              />
              {password.length > 0 && (
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className={styles.togglePassBtn}
                  aria-label={showPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={handleLogin}
              className={`${styles.primaryBtn} ${
                !canSubmit ? styles.primaryBtnMuted : ""
              }`}
            >
              Đăng nhập
            </button>

            {error && <div className={styles.errorBox}>{error}</div>}
          </div>

          <div className={styles.forgotLinkWrap}>
            <a href="#" className={styles.forgotLink}>
              Quên mật khẩu?
            </a>
          </div>

          <div className={styles.secondaryGroup}>
            <LoginGoogle mode="signin" maxWidth={400} />

            <Link href="/accounts/register" className={styles.createAccountBtn}>
              Tạo tài khoản mới
            </Link>
          </div>

          <div className={styles.metaFooter}>
            {META_LOGO}
            <span>Meta</span>
          </div>
        </div>
      </section>
    </div>
  );
}
