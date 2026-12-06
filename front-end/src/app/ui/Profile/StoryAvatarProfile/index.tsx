import React from "react";
import Image from "next/image";
import { useStory } from "@/contexts/StoryContext";
import StoryRingProfile from "../StoryRingProfile";

interface AuthorType {
  _id: string;
  username: string;
  profilePicture?: string;
  checkMark?: boolean;
}

interface StoryAvatarProfileProps {
  author: AuthorType;
  hasStories?: boolean;
  showUsername?: boolean;
  className?: string;
  initialIndex?: number;
  hasViewed?: boolean;
  onClick?: () => void | Promise<void>;
  profileOpen?: boolean;
}

const StoryAvatarProfile: React.FC<StoryAvatarProfileProps> = ({
  author,
  hasStories = true,
  className = "",
  initialIndex = 0,
  hasViewed,
  profileOpen,
  onClick,
}) => {
  const { openStory, isLoading: isStoryContextLoading, isAuthorViewed } =
    useStory();
  const isCurrentlyViewed = author?._id
    ? isAuthorViewed(author._id, hasViewed)
    : false;

  const handleClick = async () => {
    if (!hasStories || isStoryContextLoading || !author?._id) return;
    if (profileOpen && onClick) {
      onClick();
    } else {
      await openStory(author, initialIndex);
    }
  };

  return (
    <div
      className={`flex flex-col items-center cursor-pointer mr-[30px] max-[735px]:mr-0 max-[480px]:mr-3 ${className}`}
      onClick={handleClick}
    >
      <div className="relative flex items-center justify-center w-[156px] h-[156px] max-[480px]:w-[76px] max-[480px]:h-[76px]">
        <StoryRingProfile
          hasStories={hasStories}
          isViewed={isCurrentlyViewed}
          className="w-full h-full"
        >
          <div className="w-[138px] h-[138px] max-[480px]:w-[64px] max-[480px]:h-[64px] rounded-full overflow-hidden bg-black flex items-center justify-center ring-2 ring-black">
            <Image
              src={author.profilePicture || "/api/placeholder/150/150"}
              alt={author.username}
              width={150}
              height={150}
              className="w-full h-full object-cover rounded-full"
              priority
            />
          </div>
        </StoryRingProfile>
      </div>
    </div>
  );
};

export default StoryAvatarProfile;
