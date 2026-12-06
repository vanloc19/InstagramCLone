import { useState, useEffect } from "react";
import styles from "./StoryRing.module.scss";

interface StoryRingProps {
  hasStories: boolean;
  isViewed?: boolean;
  size?: "small" | "medium" | "large";
  children: React.ReactNode;
  onClick?: () => void;
  className?: string;
}

export default function StoryRing({
  hasStories,
  isViewed = false,
  size = "medium",
  children,
  onClick,
  className = "",
}: StoryRingProps) {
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

  const sizeClasses = {
    small: {
      container: "w-11 h-11",
      viewSize: 44,
      radius: 20.5,
      strokeWidth: 2,
    },
    medium: {
      container: "w-16 h-16",
      viewSize: 64,
      radius: 30,
      strokeWidth: 2.3,
    },
    large: {
      container: "w-20 h-20",
      viewSize: 80,
      radius: 37.5,
      strokeWidth: 2.5,
    },
  };

  const currentSize = sizeClasses[size];
  const center = currentSize.viewSize / 2;

  if (!hasStories) {
    return (
      <div
        className={`relative flex items-center justify-center rounded-full ${currentSize.container} ${className}`}
        onClick={handleClick}
      >
        {children}
      </div>
    );
  }

  return (
    <div
      className={`relative flex items-center justify-center rounded-full ${currentSize.container} ${className} cursor-pointer`}
      onClick={handleClick}
    >
      <svg
        key={animationKey}
        className="absolute inset-0 w-full h-full -rotate-90 pointer-events-none"
        viewBox={`0 0 ${currentSize.viewSize} ${currentSize.viewSize}`}
      >
        <defs>
          <linearGradient
            id={`storyGradient-${size}-${animationKey}`}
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
          cx={center}
          cy={center}
          r={currentSize.radius}
          fill="none"
          stroke={
            internalViewed
              ? "rgba(255, 255, 255, 0.24)"
              : `url(#storyGradient-${size}-${animationKey})`
          }
          strokeWidth={currentSize.strokeWidth}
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
