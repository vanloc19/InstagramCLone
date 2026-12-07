"use client";

import React from "react";
import { Settings, X } from "lucide-react";

export type TabType = {
  id: string;
  label: string;
  icon?: React.ReactNode;
};

export type MobileSidebarProps = {
  mobileMenuOpen: boolean;
  setMobileMenuOpen: (open: boolean) => void;
  activeTab: string;
  setActiveTab: (tabId: string) => void;
  tabs: TabType[];
};

export default function MobileSidebar({
  mobileMenuOpen,
  setMobileMenuOpen,
  activeTab,
  setActiveTab,
  tabs,
}: MobileSidebarProps) {
  return (
    <div
      className={`fixed inset-0 z-50 transition-transform duration-200 bg-[#0c1014] md:hidden ${
        mobileMenuOpen ? "translate-x-0" : "-translate-x-full pointer-events-none"
      }`}
    >
      <div className="flex items-center justify-between px-4 h-[52px] border-b border-[#262626]">
        <div className="flex items-center space-x-2">
          <Settings size={20} className="text-[#f5f5f5]" />
          <h1 className="text-[18px] font-bold text-[#f5f5f5]">Cài đặt</h1>
        </div>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          className="text-[#f5f5f5] p-1"
          aria-label="Đóng menu cài đặt"
        >
          <X size={22} />
        </button>
      </div>

      <div className="p-3 space-y-1 overflow-y-auto h-[calc(100dvh-52px)]">
        {tabs.map((tab) => {
          const isDanger = tab.id === "logout";
          const isActive = activeTab === tab.id && !isDanger;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setActiveTab(tab.id);
                setMobileMenuOpen(false);
              }}
              className={`w-full flex items-center gap-3 px-3 py-3 rounded-lg text-left text-sm transition-colors ${
                isActive
                  ? "bg-[#25292e] text-[#f5f5f5] font-semibold"
                  : isDanger
                  ? "text-[#ed4956] hover:bg-[#ed4956]/10 font-medium"
                  : "text-[#f5f5f5] hover:bg-white/5"
              }`}
            >
              <span>{tab.icon}</span>
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
