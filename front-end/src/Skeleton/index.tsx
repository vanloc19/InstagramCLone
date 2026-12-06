import React from "react";

export function SkeletonBox({
  className = "",
  style,
}: {
  className?: string;
  style?: React.CSSProperties;
}) {
  return <div className={`ig-skeleton ${className}`} style={style} />;
}

export function SuggestionsSkeleton({ count = 5 }: { count?: number }) {
  return (
    <div className="space-y-3 py-1">
      {Array.from({ length: count }).map((_, idx) => (
        <div key={idx} className="flex items-center justify-between gap-3 py-1">
          <div className="flex items-center gap-3 flex-1 min-w-0">
            <SkeletonBox className="w-9 h-9 rounded-full flex-shrink-0" />
            <div className="flex-1 space-y-1.5 min-w-0">
              <SkeletonBox className="h-3.5 w-28 rounded" />
              <SkeletonBox className="h-3 w-20 rounded" />
            </div>
          </div>
          <SkeletonBox className="h-4 w-14 rounded" />
        </div>
      ))}
    </div>
  );
}

export function NotificationListSkeleton({ count = 6 }: { count?: number }) {
  return (
    <div className="space-y-3 py-2">
      {Array.from({ length: count }).map((_, idx) => (
        <div key={idx} className="flex items-center gap-3 p-2.5 rounded-lg">
          <SkeletonBox className="w-9 h-9 rounded-full flex-shrink-0" />
          <div className="flex-1 space-y-2 min-w-0">
            <SkeletonBox className="h-3.5 w-4/5 rounded" />
            <SkeletonBox className="h-3 w-1/3 rounded" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function UserListSkeleton({ count = 6 }: { count?: number }) {
  return (
    <div className="space-y-2 px-4 py-3">
      {Array.from({ length: count }).map((_, idx) => (
        <div key={idx} className="flex items-center justify-between gap-3 py-1.5">
          <div className="flex items-center gap-3 flex-1 min-w-0">
            <SkeletonBox className="w-11 h-11 rounded-full flex-shrink-0" />
            <div className="flex-1 space-y-1.5 min-w-0">
              <SkeletonBox className="h-3.5 w-28 rounded" />
              <SkeletonBox className="h-3 w-36 rounded" />
            </div>
          </div>
          <SkeletonBox className="h-8 w-20 rounded-md flex-shrink-0" />
        </div>
      ))}
    </div>
  );
}

export function PostDetailSkeleton() {
  return (
    <div className="flex items-center justify-center min-h-[85vh] px-4 py-6">
      <div className="w-full max-w-[1000px] h-[82vh] max-h-[760px] bg-black border border-[#262626] rounded flex flex-col md:flex-row overflow-hidden">
        <div className="flex-1 min-h-[300px] bg-black p-4 flex items-center justify-center">
          <SkeletonBox className="w-full h-full rounded" />
        </div>
        <div className="w-full md:w-[440px] border-t md:border-t-0 md:border-l border-[#262626] flex flex-col">
          <div className="flex items-center gap-3 p-4 border-b border-[#262626]">
            <SkeletonBox className="w-8 h-8 rounded-full flex-shrink-0" />
            <div className="flex-1 space-y-1.5">
              <SkeletonBox className="h-3.5 w-28 rounded" />
              <SkeletonBox className="h-3 w-40 rounded" />
            </div>
          </div>
          <div className="flex-1 p-4 space-y-4 overflow-hidden">
            {Array.from({ length: 5 }).map((_, idx) => (
              <div key={idx} className="flex items-start gap-3">
                <SkeletonBox className="w-8 h-8 rounded-full flex-shrink-0" />
                <div className="flex-1 space-y-1.5">
                  <SkeletonBox className="h-3.5 w-24 rounded" />
                  <SkeletonBox className="h-3.5 w-4/5 rounded" />
                </div>
              </div>
            ))}
          </div>
          <div className="p-4 border-t border-[#262626] space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex gap-3">
                <SkeletonBox className="w-6 h-6 rounded" />
                <SkeletonBox className="w-6 h-6 rounded" />
              </div>
              <SkeletonBox className="w-6 h-6 rounded" />
            </div>
            <SkeletonBox className="h-3.5 w-24 rounded" />
            <SkeletonBox className="h-9 w-full rounded" />
          </div>
        </div>
      </div>
    </div>
  );
}

export function ProfileSkeleton() {
  return (
    <div className="max-w-[935px] mx-auto px-5 py-8">
      <div className="flex flex-col sm:flex-row items-center sm:items-start gap-8 pb-10 border-b border-[#262626]">
        <SkeletonBox className="w-24 h-24 sm:w-36 sm:h-36 rounded-full flex-shrink-0" />
        <div className="flex-1 space-y-4 w-full">
          <div className="flex items-center gap-4">
            <SkeletonBox className="h-6 w-36 rounded" />
            <SkeletonBox className="h-8 w-24 rounded-lg" />
          </div>
          <div className="flex items-center gap-8">
            <SkeletonBox className="h-4 w-20 rounded" />
            <SkeletonBox className="h-4 w-28 rounded" />
            <SkeletonBox className="h-4 w-28 rounded" />
          </div>
          <SkeletonBox className="h-4 w-32 rounded" />
          <SkeletonBox className="h-3.5 w-60 rounded" />
        </div>
      </div>
      <div className="grid grid-cols-2 md:grid-cols-3 gap-4 mt-8">
        {Array.from({ length: 6 }).map((_, idx) => (
          <SkeletonBox key={idx} className="aspect-square w-full rounded-lg" />
        ))}
      </div>
    </div>
  );
}
