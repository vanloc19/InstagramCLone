"use client";

import Image from "next/image";
import { ArrowLeft } from "lucide-react";
import styles from "./Messenger.module.scss";
import type { User, Message } from "@/types/user.type";
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useCallback,
} from "react";
import Call from "./call";
import { useCheckOnline } from "@/app/hooks/useCheckOnline";
import { useTimeOffline } from "@/app/hooks/useTimeOffline";
import { OnlineIndicator } from "@/components/OnlineIndicator";
import StoryAvatar from "@/components/Story/StoryAvatar";
import { useHandleUserClick } from "@/utils/useHandleUserClick";
import MessageInput from "./MessageInput";
import MessageList from "./MessageList";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { clearReplyTo, setReplyTo } from "@/store/messengerSlice";
import { MessengerChatSkeleton } from "@/Skeleton/messenger";
import { useDelayedLoading } from "@/app/hooks/useDelayedLoading";
function getId(id: unknown): string {
  if (!id) return "";
  if (typeof id === "string") return id;
  if (
    typeof id === "object" &&
    id !== null &&
    "_id" in id &&
    typeof (id as { _id: unknown })._id === "string"
  ) {
    return (id as { _id: string })._id;
  }
  return "";
}

export type MainChatProps = {
  selectedUser: (User & { hasStory?: boolean }) | null;
  messages: Message[];
  message: string;
  setMessage: (msg: string) => void;
  handleSendMessage: () => void;
  handleKeyPress: (e: React.KeyboardEvent<HTMLInputElement>) => void;
  loading: boolean;
  userId: string;
  onLoadMore: () => void;
  hasMore: boolean;
  loadingMore: boolean;
  ringtoneRef: React.RefObject<HTMLAudioElement | null>;
  availableUsers: User[];
  showMainChat: boolean;
  setShowMainChat: (show: boolean) => void;
  file?: File | null;
  setFile?: (f: File | null) => void;
  filePreview?: string | null;
  setFilePreview?: (url: string | null) => void;
  fileInputRef?: React.RefObject<HTMLInputElement | null>;
  preview?: boolean;
  replace?: boolean;
};

export default function MainChat({
  selectedUser,
  messages,
  message,
  setMessage,
  handleSendMessage,
  handleKeyPress,
  loading,
  userId,
  onLoadMore,
  hasMore,
  loadingMore,
  ringtoneRef,
  availableUsers,
  showMainChat,
  setShowMainChat,
  file,
  setFile,
  filePreview,
  setFilePreview,
  fileInputRef,
  preview = false,
}: MainChatProps) {
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const messagesContainerRef = useRef<HTMLDivElement>(null);
  const [shouldMaintainScrollPosition, setShouldMaintainScrollPosition] =
    useState(false);
  const [previousScrollHeight, setPreviousScrollHeight] = useState(0);
  const [previousMessageCount, setPreviousMessageCount] = useState(0);
  // Chỉ hiển thị skeleton khi thực sự đang tải lâu (>= 180ms) và chưa có tin nhắn
  const showChatSkeleton = useDelayedLoading(
    loading && messages.length === 0,
    180
  );

  const handleUserClick = useHandleUserClick();
  const { isUserOnline } = useCheckOnline(availableUsers);
  const { timeOffline } = useTimeOffline(
    selectedUser?.lastActive !== null && selectedUser?.lastActive !== undefined
      ? String(selectedUser.lastActive)
      : null,
    selectedUser?.lastOnline !== null && selectedUser?.lastOnline !== undefined
      ? String(selectedUser.lastOnline)
      : null,
    selectedUser?.lastActive !== null && selectedUser?.lastActive !== undefined
      ? String(selectedUser.lastActive)
      : null,
    selectedUser?.lastOnline !== null && selectedUser?.lastOnline !== undefined
      ? String(selectedUser.lastOnline)
      : null,
    isUserOnline(selectedUser?._id || "") ? "online" : "offline"
  );
  const dispatch = useAppDispatch();
  const replyTo = useAppSelector((state) => state.messenger.replyTo);

  const handleScroll = useCallback(() => {
    if (!messagesContainerRef.current || loadingMore) return;
    const { scrollTop, scrollHeight } = messagesContainerRef.current;
    if (scrollTop === 0 && hasMore) {
      setPreviousScrollHeight(scrollHeight);
      setShouldMaintainScrollPosition(true);
      onLoadMore();
    }
  }, [hasMore, loadingMore, onLoadMore]);

  useEffect(() => {
    if (
      shouldMaintainScrollPosition &&
      messagesContainerRef.current &&
      !loadingMore
    ) {
      const { scrollHeight } = messagesContainerRef.current;
      messagesContainerRef.current.scrollTop = scrollHeight - previousScrollHeight;
      setShouldMaintainScrollPosition(false);
    }
  }, [loadingMore, shouldMaintainScrollPosition, previousScrollHeight]);

  // Instant scroll to bottom when switching conversation or finishing initial load (0ms jump)
  const lastScrolledUserRef = useRef<string | null>(null);
  useLayoutEffect(() => {
    const container = messagesContainerRef.current;
    const currentId = selectedUser?._id || null;
    if (!container || !currentId) return;

    if (lastScrolledUserRef.current !== currentId && !loading) {
      container.scrollTop = container.scrollHeight;
      lastScrolledUserRef.current = currentId;
      setPreviousMessageCount(messages.length);
    }
  }, [selectedUser?._id, loading, messages.length]);

  // Smooth scroll when new message arrives in active conversation
  useEffect(() => {
    const container = messagesContainerRef.current;
    if (!container || loadingMore || loading) return;

    if (messages.length > previousMessageCount) {
      const { scrollTop, scrollHeight, clientHeight } = container;
      const isNearBottom = scrollHeight - scrollTop - clientHeight < 700;
      if (isNearBottom) {
        messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
      }
      setPreviousMessageCount(messages.length);
    }
  }, [messages.length, loadingMore, loading, previousMessageCount]);

  // Reset message count tracker on user switch
  useEffect(() => {
    lastScrolledUserRef.current = null;
    setPreviousMessageCount(0);
  }, [selectedUser?._id]);

  // Lọc chặt chẽ CHỈ hiển thị tin nhắn giữa userId và selectedUser._id (không bao giờ lọt tin nhắn người khác!)
  const isSelfChat = Boolean(
    selectedUser && userId && selectedUser._id === userId
  );

  const selectedPartnerFromList = selectedUser
    ? availableUsers.find((u) => u._id === selectedUser._id)
    : undefined;

  const conversationMessages = selectedUser
    ? messages.filter((msg) => {
        const msgSenderId = getId(msg.senderId);
        const msgReceiverId = getId(msg.receiverId);
        return (
          (msgSenderId === userId && msgReceiverId === selectedUser._id) ||
          (msgSenderId === selectedUser._id && msgReceiverId === userId)
        );
      })
    : [];

  return (
    <div
      className={`flex-1 flex flex-col bg-[#111] ${styles.mainChat} ${
        showMainChat ? styles.showMainChat : ""
      } ${preview ? "w-full h-full" : ""}`}
      style={
        preview
          ? {
              width: "100%",
              height: "100%",
              maxWidth: "100%",
              maxHeight: "100%",
            }
          : {}
      }
    >
      <div
        className={`flex justify-between items-center p-4 border-b border-[#222] position-relative bg-[#0f0f0f] ${styles.chatHeader}`}
      >
        {selectedUser ? (
          <>
            <div className="flex items-center">
              <button
                type="button"
                className={styles.backBtn}
                onClick={() => {
                  setShowMainChat(false);
                }}
                style={{
                  marginRight: 8,
                  display: preview ? "block" : "none",
                }}
              >
                <ArrowLeft className="h-6 w-6" />
              </button>
              <div className="w-10 h-10 rounded-full mr-4 relative">
                <StoryAvatar
                  author={selectedUser}
                  hasStories={!!selectedUser.hasStory}
                  hasViewed={Boolean(
                    selectedUser.hasViewedStories ??
                      selectedPartnerFromList?.hasViewedStories
                  )}
                  variant="messenger"
                  size="large"
                  showUsername={false}
                  initialIndex={0}
                />
                {!isSelfChat && (
                  <OnlineIndicator
                    isOnline={isUserOnline(selectedUser._id)}
                    className={`${styles.onlineIndicator} absolute bottom-[-5] right-[-8px]`}
                  />
                )}
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <p
                    className={`font-medium ${styles.text2} ${styles.username}`}
                    onClick={() => handleUserClick(selectedUser.username)}
                    style={{ cursor: "pointer" }}
                  >
                    {selectedUser.username}
                    {isSelfChat && (
                      <span className="ml-1.5 text-xs font-normal text-blue-400">
                        (Bạn)
                      </span>
                    )}
                  </p>
                  {selectedUser.checkMark && (
                    <svg
                      aria-label="Đã xác minh"
                      fill="#0095F6"
                      height="12"
                      role="img"
                      viewBox="0 0 40 40"
                      width="12"
                    >
                      <title>Đã xác minh</title>
                      <path
                        d="M19.998 3.094 14.638 0l-2.972 5.15H5.432v6.354L0 14.64 3.094 20 0 25.359l5.432 3.137v5.905h5.975L14.638 40l5.36-3.094L25.358 40l3.232-5.6h6.162v-6.01L40 25.359 36.905 20 40 14.641l-5.248-3.03v-6.46h-6.419L25.358 0l-5.36 3.094Zm7.415 11.225 2.254 2.287-11.43 11.5-6.835-6.93 2.244-2.258 4.587 4.581 9.18-9.18Z"
                        fillRule="evenodd"
                      />
                    </svg>
                  )}
                </div>
                <p className={`text-xs text-gray-400 ${styles.text2}`}>
                  {isSelfChat ? "Không gian cá nhân" : timeOffline}
                </p>
              </div>
            </div>
            {!isSelfChat && (
              <Call
                userId={userId}
                calleeId={selectedUser._id}
                ringtoneRef={ringtoneRef}
                availableUsers={availableUsers}
              />
            )}
          </>
        ) : (
          <div className="w-full text-center text-gray-500 min-h-[28px]" />
        )}
      </div>

      {/* Messages */}
      {selectedUser ? (
        <div
          className={`flex-1 overflow-y-auto overflow-x-hidden p-4 bg-[#111] ${styles.messages}`}
          ref={messagesContainerRef}
          onScroll={handleScroll}
          style={{
            WebkitOverflowScrolling: "touch",
            position: "relative",
          }}
        >
          {loadingMore && (
            <div className="flex justify-center py-2 mb-4">
              <div className="w-4 h-4 border-2 border-gray-600 border-t-blue-400 rounded-full animate-spin" />
            </div>
          )}

          {showChatSkeleton ? (
            <MessengerChatSkeleton />
          ) : loading && conversationMessages.length === 0 ? null : conversationMessages.length >
            0 ? (
            <MessageList messages={conversationMessages} userId={userId} senders={selectedUser ? [selectedUser, ...availableUsers.filter(u => u._id !== selectedUser._id)] : availableUsers} preview={preview} onReply={id => dispatch(setReplyTo(id))}/>
          ) : (
            <div className="flex flex-col justify-center items-center h-full text-center px-4">
              <div className="w-16 h-16 rounded-full overflow-hidden mb-3 border border-zinc-700 relative">
                {selectedUser.profilePicture ? (
                  <Image
                    src={selectedUser.profilePicture}
                    alt={selectedUser.username}
                    fill
                    className="object-cover"
                  />
                ) : (
                  <div className="w-full h-full bg-zinc-800 flex items-center justify-center text-white text-xl font-semibold">
                    {selectedUser.username.charAt(0).toUpperCase()}
                  </div>
                )}
              </div>
              <p className="text-white font-semibold text-base">
                {selectedUser.username}
              </p>
              <p className="text-gray-400 text-sm mt-1">
                Chưa có tin nhắn nào. Hãy bắt đầu cuộc trò chuyện!
              </p>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>
      ) : (
        <div className="flex-1 flex items-center justify-center bg-[#111] text-gray-500">
          Chọn một cuộc trò chuyện hoặc bắt đầu một cuộc trò chuyện mới
        </div>
      )}

      <MessageInput
        message={message}
        setMessage={setMessage}
        handleSendMessage={handleSendMessage}
        handleKeyPress={handleKeyPress}
        replyTo={replyTo}
        clearReplyTo={() => dispatch(clearReplyTo())}
        messages={conversationMessages}
        availableUsers={availableUsers}
        userId={userId}
        file={file}
        setFile={setFile}
        filePreview={filePreview}
        setFilePreview={setFilePreview}
        fileInputRef={fileInputRef}
        replyToMediaType={(() => {
          if (!replyTo) return undefined;
          if (
            typeof replyTo === "object" &&
            replyTo !== null &&
            "mediaType" in replyTo &&
            typeof (replyTo as { mediaType?: string }).mediaType === "string"
          ) {
            return (replyTo as { mediaType: string }).mediaType;
          }
          if (typeof replyTo === "string") {
            const found = conversationMessages.find(
              (msg) => msg._id === replyTo
            );
            return found?.mediaType;
          }
          return undefined;
        })()}
      />


    </div>
  );
}
