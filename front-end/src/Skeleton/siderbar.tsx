import styles from "@/components/Messenger/Messenger.module.scss";

export const SiderBarSkeleton = ({
  preview = false,
}: {
  preview?: boolean;
}) => {
  return (
    <div
      aria-hidden="true"
      className={`bg-[#0f0f0f] border-r border-[#222] flex flex-col w-full ${styles.sidebar}`}
      style={
        preview
          ? { width: "100%", minWidth: 0, maxWidth: "100%", background: "#212328" }
          : {}
      }
    >
      <div className="flex justify-between items-center px-4 py-3 border-b border-[#222]">
        <div className="flex items-center">
          <div className="md:hidden w-9 h-9 rounded-full mr-3 ig-skeleton" />
          <div className="h-6 ig-skeleton rounded-md w-28" />
          <div className="ml-2 h-4 w-4 ig-skeleton rounded" />
        </div>
        <div className="w-9 h-9 rounded-full ig-skeleton" />
      </div>

      <div className="px-4 py-3">
        <div className={`relative flex items-center rounded-full px-3 py-2 ig-skeleton ${styles.searchInput}`}>
          <div className="h-4 w-4 mr-2 flex-shrink-0" />
          <input disabled tabIndex={-1} className="flex-1 bg-transparent text-sm outline-none" />
        </div>
      </div>

      <div className={`flex flex-col flex-1 min-h-0 overflow-hidden ${styles.chatList}`}>
        <div className="flex px-4 pb-2 flex-shrink-0">
          {["Hộp thư", "Tin nhắn chờ"].map((label) => (
            <div key={label} className="flex-1 py-2 px-4 mx-1 rounded-full text-sm font-medium text-center ig-skeleton">
              <span className="invisible">{label}</span>
            </div>
          ))}
        </div>
        <div
          className="flex-1 overflow-y-auto px-2 py-1"
          style={{ scrollbarWidth: "thin", scrollbarColor: "#2e3138 transparent" }}
        >
          {Array.from({ length: 7 }).map((_, index) => (
            <ChatItemSkeleton key={index} />
          ))}
        </div>
      </div>
    </div>
  );
};

export const ChatItemSkeleton = () => {
  return (
    <div className="flex items-center p-2 rounded-lg mb-1">
      <div className="w-12 h-12 rounded-full mr-3 flex-shrink-0 ig-skeleton" />
      <div className="flex-1 min-w-0">
        <div className="flex items-center h-6 mb-0.5">
          <div className="h-3.5 ig-skeleton rounded w-24" />
        </div>
        <div className="flex items-center justify-between h-5">
          <div className="h-3 ig-skeleton rounded flex-1 mr-2" />
          <div className="h-3 ig-skeleton rounded w-10" />
        </div>
      </div>
    </div>
  );
};
