import React from "react";
import { ChevronRight } from "lucide-react";

interface SettingItemProps {
  label: string | React.ReactNode;
  noHover?: boolean;
}

export default function SettingItem({
  label,
  noHover = false,
}: SettingItemProps) {
  return (
    <div
      className={`flex items-center justify-between p-4 rounded-lg transition-colors
        ${noHover ? "" : "hover:bg-white/10 cursor-pointer"}`}
    >
      <div className="text-[#f5f5f5] text-sm w-full">{label}</div>
      {typeof label === "string" && (
        <ChevronRight size={18} className="text-[#a8a8a8] shrink-0" />
      )}
    </div>
  );
}
