"use client";

import Image from "next/image";
import { useEffect, useRef } from "react";
import { Settings, Activity, Bookmark, Moon, FileWarning } from "lucide-react";
import { useRouter } from "next/navigation";
import { useLogout } from '@/app/hooks/useLogout';
import type { NavItem } from "@/app/hooks/useNavItems";

const getAbsolutePath = (href: string | undefined) => {
  if (!href || href === "#") return "#";
  return href.startsWith("/") ? href : `/${href}`;
};

export default function MoreMenu({
  onClose,
  overflowItems = [],
}: {
  onClose: () => void;
  overflowItems?: NavItem[];
}) {
  const modalRef = useRef<HTMLDivElement>(null);
  const router = useRouter();

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as HTMLElement | null;
      if (target?.closest('[data-more-menu-trigger="true"]')) {
        return;
      }
      if (modalRef.current && !modalRef.current.contains(target as Node)) {
        onClose();
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [onClose]);

  const { handleLogout: logout, isLoggingOut, logoutError } = useLogout();
  const handleLogout = () => { void logout(); };

  return (
    <div
      ref={modalRef}
      className="fixed rounded-xl shadow-2xl overflow-y-auto"
      style={{
        zIndex: 1000,
        left: "clamp(12px, 1vw, 24px)",
        bottom: "clamp(64px, 7.5dvh, 120px)",
        width: "min(290px, calc(100vw - 24px))",
        maxHeight: "calc(100dvh - 76px)",
        backgroundColor: "var(--ig-menu-background)",
        border: "1px solid var(--ig-elevated-separator)",
        color: "var(--ig-menu-text)",
        scrollbarWidth: "none",
        animation: "moreMenuIn 160ms cubic-bezier(0.16, 1, 0.3, 1)",
        transformOrigin: "bottom left",
      }}
    >
      {overflowItems.length > 0 && (
        <>
          <div>
            {overflowItems.map((item) => (
              <button
                key={item.label}
                type="button"
                onClick={() => {
                  onClose();
                  if (item.type === "link") {
                    router.push(getAbsolutePath(item.href));
                    if (item.onClick) item.onClick();
                  } else if (item.onClick) {
                    item.onClick();
                  }
                }}
                className="w-full text-left px-4 py-2.5 hover:bg-white/10 flex items-center gap-3 transition-colors"
                style={{ color: "var(--ig-menu-text)" }}
              >
                <span className="w-6 h-6 inline-flex items-center justify-center flex-shrink-0">
                  {item.className === "avatar" &&
                  typeof item.icon === "string" ? (
                    <Image
                      src={item.icon}
                      alt={item.label}
                      width={22}
                      height={22}
                      className="rounded-full object-cover"
                    />
                  ) : (
                    item.icon
                  )}
                </span>
                <span className="text-sm">{item.label}</span>
              </button>
            ))}
          </div>
          <div className="h-px my-1" style={{ backgroundColor: "var(--ig-elevated-separator)" }} />
        </>
      )}

      <div>
        {[
          { icon: Settings, label: "Cài đặt" },
          { icon: Activity, label: "Hoạt động của bạn" },
          { icon: Bookmark, label: "Đã lưu" },
          { icon: Moon, label: "Chuyển chế độ" },
          { icon: FileWarning, label: "Báo cáo sự cố" },
        ].map(({ icon: Icon, label }) => (
          <button
            key={label}
            type="button"
            className="w-full text-left px-4 py-2.5 hover:bg-white/10 flex items-center gap-3 transition-colors"
            style={{ color: "var(--ig-menu-text)" }}
          >
            <Icon size={20} color="#f8f9f9" />
            <span className="text-sm">{label}</span>
          </button>
        ))}
      </div>

      <div className="h-px my-1" style={{ backgroundColor: "var(--ig-elevated-separator)" }}></div>

      <button
        type="button"
        className="w-full text-left px-4 py-2.5 hover:bg-white/10 flex items-center gap-3 transition-colors"
        style={{ color: "var(--ig-menu-text)" }}
      >
        <span className="text-sm">Threads</span>
      </button>

      <div className="h-px my-1" style={{ backgroundColor: "var(--ig-elevated-separator)" }}></div>

      <button
        type="button"
        className="w-full text-left px-4 py-2.5 hover:bg-white/10 transition-colors"
        style={{ color: "var(--ig-menu-text)" }}
      >
        <span className="text-sm">Chuyển tài khoản</span>
      </button>
      <button
        type="button"
        className="w-full text-left px-4 py-2.5 hover:bg-white/10 transition-colors"
        onClick={handleLogout}
        disabled={isLoggingOut}
        style={{ color: "var(--ig-menu-text)" }}
      >
        <span className="text-sm">Đăng xuất</span>
      </button>
      {logoutError && <p role="alert" className="px-4 py-2 text-sm text-[#ed4956]">{logoutError}</p>}

      <style jsx>{`
        @keyframes moreMenuIn {
          from {
            opacity: 0;
            transform: translateY(6px) scale(0.97);
          }
          to {
            opacity: 1;
            transform: translateY(0) scale(1);
          }
        }
      `}</style>
    </div>
  );
}
