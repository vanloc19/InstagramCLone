export const MessageSkeleton = () => {
  return (
    <div className="flex mb-4 items-end">
      <div className="w-8 h-8 rounded-full ig-skeleton mr-3 flex-shrink-0" />
      <div className="max-w-xs space-y-1.5">
        <div className="ig-skeleton rounded-2xl h-12 w-52" />
      </div>
    </div>
  );
};

export const MessageSkeletonRight = () => {
  return (
    <div className="flex mb-4 justify-end">
      <div className="max-w-xs flex flex-col items-end space-y-1.5">
        <div className="ig-skeleton rounded-2xl h-11 w-48" />
      </div>
    </div>
  );
};

export const MessageSkeletonShort = () => {
  return (
    <div className="flex mb-4 items-end">
      <div className="w-8 h-8 rounded-full ig-skeleton mr-3 flex-shrink-0" />
      <div className="ig-skeleton rounded-2xl h-9 w-36" />
    </div>
  );
};

export const MessageSkeletonRightShort = () => {
  return (
    <div className="flex mb-4 justify-end">
      <div className="ig-skeleton rounded-2xl h-9 w-32" />
    </div>
  );
};

export const MessengerChatSkeleton = () => {
  return (
    <div className="py-2">
      <MessageSkeleton />
      <MessageSkeletonRightShort />
      <MessageSkeletonShort />
      <MessageSkeletonRight />
    </div>
  );
};
