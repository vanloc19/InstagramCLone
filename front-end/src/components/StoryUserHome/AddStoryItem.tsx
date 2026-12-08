import React from "react";
import Image from "next/image";
import { FaPlus } from "react-icons/fa6";
import { useUser } from "@/app/hooks/useUser";

interface AddStoryItemProps {
  onClick?: () => void;
}

export default function AddStoryItem({ onClick }: AddStoryItemProps) {
  const { user } = useUser();

  return (
    <button
      type="button"
      onClick={onClick}
      className="flex flex-col items-center space-y-1"
      style={{ cursor: "pointer" }}
      aria-label="Tạo tin mới"
    >
      {/* Avatar Container */}
      <div className="relative">
        {/* Avatar Image */}
        <div className="relative w-[4.5rem] h-[4.5rem] sm:w-16 sm:h-16 rounded-full overflow-hidden bg-gray-800">
          <Image
            src={user?.profilePicture || "/api/placeholder/60/60"}
            alt="Thêm tin"
            width={72}
            height={72}
            className="w-full h-full object-cover"
          />
        </div>

        {/* Add Story Button */}
        <div className="absolute -bottom-0.5 -right-0.5 w-6 h-6 sm:w-5 sm:h-5 bg-white rounded-full flex items-center justify-center border-2 border-[#0c1014]">
          <FaPlus size={12} className="text-black leading-none p-0" />
        </div>
      </div>

      {/* them tin */}
      <span className="text-[#f5f5f5] text-[0.75rem] leading-[0.9375rem] text-center max-w-[4.625rem] sm:max-w-16 truncate mt-1">
        Tin của bạn
      </span>
    </button>
  );
}
