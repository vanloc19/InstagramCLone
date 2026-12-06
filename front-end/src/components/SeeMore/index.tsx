"use client";

import Image from "next/image";
import { useEffect, useRef } from "react";
import { Settings, Activity, Bookmark, Moon, FileWarning } from "lucide-react";
import { useRouter } from "next/navigation";
import { logout } from "@/server/auth";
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

  const handleLogout = async () => {
    try {
      await logout();
      router.push("/accounts");
      localStorage.clear();
    } catch (error) {
      console.error("Logout failed:", error);
    }
  };

  return (
    <div
      ref={modalRef}
      className="fixed rounded-xl shadow-2xl overflow-y-auto"
      style={{
        zIndex: 1000,
        left: "12px",
        bottom: "64px",
        width: "min(290px, calc(100vw - 24px))",
        maxHeight: "calc(100dvh - 76px)",
        backgroundColor: "#262626",
        border: "1px solid #363636",
        color: "white",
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
                className="w-full text-left px-4 py-2.5 hover:bg-[#363636] flex items-center gap-3 transition-colors"
                style={{ color: "white" }}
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
          <div className="h-px my-1" style={{ backgroundColor: "#363636" }} />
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
            className="w-full text-left px-4 py-2.5 hover:bg-[#363636] flex items-center gap-3 transition-colors"
            style={{ color: "white" }}
          >
            <Icon size={20} color="white" />
            <span className="text-sm">{label}</span>
          </button>
        ))}
      </div>

      <div className="h-px my-1" style={{ backgroundColor: "#363636" }}></div>

      <button
        type="button"
        className="w-full text-left px-4 py-2.5 hover:bg-[#363636] flex items-center gap-3 transition-colors"
        style={{ color: "white" }}
      >
        <span className="text-sm">Threads</span>
      </button>

      <div className="h-px my-1" style={{ backgroundColor: "#363636" }}></div>

      <button
        type="button"
        className="w-full text-left px-4 py-2.5 hover:bg-[#363636] transition-colors"
        style={{ color: "white" }}
      >
        <span className="text-sm">Chuyển tài khoản</span>
      </button>
      <button
        type="button"
        className="w-full text-left px-4 py-2.5 hover:bg-[#363636] transition-colors"
        onClick={handleLogout}
        style={{ color: "white" }}
      >
        <span className="text-sm">Đăng xuất</span>
      </button>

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
