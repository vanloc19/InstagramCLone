import { ProfileSkeleton } from "@/Skeleton";

export default function ProfileLoading() {
  return (
    <div className="min-h-[100dvh] w-full bg-[#0c1014]">
      <ProfileSkeleton />
    </div>
  );
}
