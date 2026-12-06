import { useState, useEffect } from "react";
import styles from "./StoryRingProfile.module.scss";

interface StoryRingProfileProps {
  hasStories: boolean;
  isViewed?: boolean;
  children: React.ReactNode;
  onClick?: () => void;
  className?: string;
}

export default function StoryRingProfile({
  hasStories,
  isViewed = false,
  children,
  onClick,
  className = "",
}: StoryRingProfileProps) {
  const [internalViewed, setInternalViewed] = useState(isViewed);
  const [animationKey, setAnimationKey] = useState(0);
  const [shouldAnimate, setShouldAnimate] = useState(false);

  useEffect(() => {
    setInternalViewed(isViewed);
    setShouldAnimate(false);
  }, [isViewed]);

  useEffect(() => {
    if (shouldAnimate) {
      const timer = setTimeout(() => {
        setShouldAnimate(false);
      }, 1100);
      return () => clearTimeout(timer);
    }
  }, [shouldAnimate]);

  const handleClick = () => {
    if (hasStories && !internalViewed) {
      setInternalViewed(true);
    }
    setAnimationKey((prev) => prev + 1);
    setShouldAnimate(true);
    onClick?.();
  };

  if (!hasStories) {
    return (
      <div
        className={`relative flex items-center justify-center rounded-full ${className}`}
        onClick={handleClick}
      >
        {children}
      </div>
    );
  }

  return (
    <div
      className={`relative flex items-center justify-center rounded-full ${styles.container} ${className} cursor-pointer`}
      onClick={handleClick}
    >
      <svg
        key={animationKey}
        className="absolute inset-0 w-full h-full -rotate-90 pointer-events-none"
        viewBox="0 0 156 156"
      >
        <defs>
          <linearGradient
            id={`storyGradient-profile-${animationKey}`}
            x1="0%"
            y1="0%"
            x2="100%"
            y2="100%"
          >
            <stop offset="0%" stopColor="#f09433" />
            <stop offset="25%" stopColor="#e6683c" />
            <stop offset="50%" stopColor="#dc2743" />
            <stop offset="75%" stopColor="#cc2366" />
            <stop offset="100%" stopColor="#bc1888" />
          </linearGradient>
        </defs>

        <circle
          cx="78"
          cy="78"
          r="75"
          fill="none"
          stroke={
            internalViewed
              ? "rgba(255, 255, 255, 0.24)"
              : `url(#storyGradient-profile-${animationKey})`
          }
          strokeWidth="3"
          className={`${styles.storyCircle} ${
            internalViewed ? styles.viewed : ""
          } ${shouldAnimate ? styles.dashAnimation : ""}`}
        />
      </svg>

      <div className="relative z-[1] flex items-center justify-center rounded-full">
        {children}
      </div>
    </div>
  );
}
