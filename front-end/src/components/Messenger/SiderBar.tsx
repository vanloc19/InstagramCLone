"use client";

import Image from "next/image";
import styles from "./Messenger.module.scss";
import { ChevronDown, Edit, Search, X, ArrowLeft } from "lucide-react";
import type { User } from "@/types/user.type";
import { useState, useEffect, useRef, useCallback } from "react";
import { useRouter } from "next/navigation";
import { useCheckOnline } from "@/app/hooks/useCheckOnline";
import { OnlineIndicator } from "@/components/OnlineIndicator";
import {
  getRecentChats,
  type RecentChat,
  markMessagesAsRead as markMessagesAsReadApi,
} from "@/server/messenger";
import { socketService, type MessageData } from "@/server/socket";
import StoryAvatar from "@/components/Story/StoryAvatar";
import { SiderBarSkeleton } from "@/Skeleton/siderbar";
import { useRecentChatsStore } from "@/store/recentChatsStore";
import { useDelayedLoading } from "@/app/hooks/useDelayedLoading";
import { useAppDispatch } from "@/store/hooks";
import { markConversationEmpty } from "@/store/messengerSlice";
import type { GroupConversation } from "@/server/groups";
import GroupAvatar from './GroupAvatar';
import { formatMessageTime } from './messageTime';

type UserWithStory = User & {
  hasStory?: boolean;
  hasViewedStories?: boolean;
  isSelf?: boolean;
};

type SiderBarProps = {
  availableUsers: UserWithStory[];
  selectedUser: User | null;
  setSelectedUser: (user: User) => void;
  setShowMainChat: (show: boolean) => void;
  userId: string;
  hasStory?: boolean;
  preview?: boolean;
  onClose?: () => void;
  groups?: GroupConversation[];
  selectedGroupId?: string | null;
  onSelectGroup?: (id: string) => void;
  onCreateGroup?: () => void;
  groupError?: string;
};

interface ExtendedUser extends User {
  id: string;
  fullName: string;
  email: string;
  phoneNumber: number;
  bio: string;
  followers: string[];
  following: string[];
  isPrivate: boolean;
  authType: string;
  createdAt: string;
  updatedAt: string;
  isOnline?: boolean;
  hasStory?: boolean;
  className?: string;
}

export default function SiderBar({
  availableUsers,
  selectedUser,
  setSelectedUser,
  setShowMainChat,
  preview = false,
  onClose,
  groups = [],
  selectedGroupId,
  onSelectGroup,
  onCreateGroup,
  groupError,
}: SiderBarProps) {
  const dispatch = useAppDispatch();
  const [searchQuery, setSearchQuery] = useState("");
  const [isSearchFocused, setIsSearchFocused] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [username, setUsername] = useState("Người dùng");
  const router = useRouter();
  const currentUserIdRef = useRef<string | null>(null);
  const [userIdForSocket, setUserIdForSocket] = useState<string | null>(null);

  const {
    recentChats,
    hasLoaded: hasLoadedChats,
    setRecentChats,
    updateRecentChat,
  } = useRecentChatsStore();

  const showSidebarSkeleton = useDelayedLoading(
    isLoading && !hasLoadedChats && recentChats.length === 0,
    180
  );

  useEffect(() => {
    if (typeof window !== "undefined") {
      const idFromStorage = localStorage.getItem("id");
      const nameFromStorage = localStorage.getItem("username");
      currentUserIdRef.current = idFromStorage;
      setUserIdForSocket(idFromStorage);
      if (nameFromStorage) setUsername(nameFromStorage);
    }
  }, []);

  const { isUserOnline } = useCheckOnline(availableUsers);

  const markChatMessageAsRead = useCallback(
    (messageId: string, chatUserId: string) => {
      const updated = recentChats.map((chat) => {
        if (
          chat.user._id === chatUserId &&
          chat.lastMessage &&
          chat.lastMessage._id === messageId &&
          !chat.lastMessage.isOwnMessage
        ) {
          return {
            ...chat,
            lastMessage: {
              ...chat.lastMessage,
              isRead: true,
            },
          };
        }
        return chat;
      });
      setRecentChats(updated);
    },
    [recentChats, setRecentChats]
  );

  const updateRecentChatItem = useCallback(
    (newChatData: RecentChat) => {
      if (!newChatData.user) {
        return;
      }
      updateRecentChat({
        ...newChatData,
        user: {
          ...newChatData.user,
          isOnline: isUserOnline(newChatData.user._id),
        },
      });
    },
    [isUserOnline, updateRecentChat]
  );

  const handleNewMessage = useCallback(
    (messageData: MessageData) => {
      const currentId = currentUserIdRef.current;
      if (!currentId) return;

      const isOwnMessage = messageData.senderId === currentId;
      const chatPartnerId = isOwnMessage
        ? messageData.receiverId
        : messageData.senderId;

      let chatPartnerUser: Partial<ExtendedUser> = {};
      if (isOwnMessage) {
        const receiverDetails =
          availableUsers.find((u) => u._id === messageData.receiverId) ||
          (selectedUser?._id === messageData.receiverId ? selectedUser : null);
        chatPartnerUser = receiverDetails
          ? { ...receiverDetails }
          : { _id: messageData.receiverId, username: "Người dùng" };
      } else if (messageData.author) {
        chatPartnerUser = { ...messageData.author };
      } else {
        const senderDetails = availableUsers.find(
          (u) => u._id === messageData.senderId
        );
        chatPartnerUser = senderDetails
          ? { ...senderDetails }
          : { _id: messageData.senderId, username: "Người dùng" };
      }

      const recentChatItem: RecentChat = {
        user: {
          _id: chatPartnerId,
          username: chatPartnerUser.username || "Người dùng",
          profilePicture: chatPartnerUser.profilePicture || "",
          checkMark: chatPartnerUser.checkMark || false,
          isOnline: isUserOnline(chatPartnerId),
          lastActive: String(
            chatPartnerUser.lastActive || new Date().toISOString()
          ),
          lastOnline: String(
            chatPartnerUser.lastOnline || new Date().toISOString()
          ),
        },
        lastMessage: {
          _id: messageData._id,
          message: messageData.message,
          senderId: messageData.senderId,
          isOwnMessage,
          createdAt: messageData.createdAt,
          isRead: isOwnMessage ? true : messageData.isRead,
        },
      };
      updateRecentChatItem(recentChatItem);
    },
    [availableUsers, selectedUser, isUserOnline, updateRecentChatItem]
  );

  useEffect(() => {
    if (!userIdForSocket) return;

    socketService.initSocket();
    socketService.registerUser(userIdForSocket);

    const handleIncomingMessageCallback = (data: MessageData) =>
      handleNewMessage(data);
    const handleMessageReadUpdateCallback = (data: {
      messageId: string;
      chatUserId: string;
    }) => markChatMessageAsRead(data.messageId, data.chatUserId);

    socketService.onUpdateMessageRead(handleMessageReadUpdateCallback);
    socketService.onReceiveMessageSiderBar(handleIncomingMessageCallback);

    return () => {
      socketService.offUpdateMessageRead(handleMessageReadUpdateCallback);
      socketService.offReceiveMessageSiderBar(handleIncomingMessageCallback);
    };
  }, [userIdForSocket, handleNewMessage, markChatMessageAsRead]);

  useEffect(() => {
    const fetchAndSetRecentChats = async () => {
      const userId = currentUserIdRef.current;
      if (!userId) {
        setRecentChats([]);
        return;
      }
      if (hasLoadedChats) {
        setIsLoading(false);
        return;
      }
      try {
        setIsLoading(true);
        const chats = await getRecentChats();
        const filtered = chats.filter((chat) => Boolean(chat.user));
        setRecentChats(filtered);
      } catch (error) {
        console.error("Error fetching recent chats:", error);
        setRecentChats([]);
      } finally {
        setIsLoading(false);
      }
    };

    if (userIdForSocket) {
      fetchAndSetRecentChats();
    }
  }, [userIdForSocket, hasLoadedChats, setRecentChats]);

  useEffect(() => {
    const currentUserId = currentUserIdRef.current;
    if (!selectedUser || !currentUserId || recentChats.length === 0) return;

    const activeChatInSidebar = recentChats.find(
      (chat) => chat.user._id === selectedUser._id
    );

    if (
      activeChatInSidebar &&
      activeChatInSidebar.lastMessage &&
      !activeChatInSidebar.lastMessage.isOwnMessage &&
      !activeChatInSidebar.lastMessage.isRead
    ) {
      const messageIdToMark = activeChatInSidebar.lastMessage._id;
      const partnerId = activeChatInSidebar.user._id;

      markChatMessageAsRead(messageIdToMark, partnerId);
      markMessagesAsReadApi([messageIdToMark], partnerId).catch(() => {});
    }
  }, [selectedUser, recentChats, markChatMessageAsRead]);

  const syncUrlWithoutNavigation = (partnerId: string) => {
    if (!preview && typeof window !== "undefined") {
      window.history.replaceState(null, "", `/messages?id=${partnerId}`);
    }
  };

  const handleChatClick = (chat: RecentChat) => {
    if (!chat.user) return;
    const currentUserId = currentUserIdRef.current;

    if (
      chat.lastMessage &&
      !chat.lastMessage.isOwnMessage &&
      !chat.lastMessage.isRead &&
      currentUserId
    ) {
      const messageIdToMark = chat.lastMessage._id;
      const partnerId = chat.user._id;

      markChatMessageAsRead(messageIdToMark, partnerId);
      markMessagesAsReadApi([messageIdToMark], partnerId).catch(() => {});
    }

    const userToSelect: ExtendedUser = {
      _id: chat.user._id,
      username: chat.user.username,
      profilePicture: chat.user.profilePicture ?? "",
      checkMark: chat.user.checkMark ?? false,
      lastActive: chat.user.lastActive ?? "",
      lastOnline: chat.user.lastOnline ?? "",
      id: chat.user._id,
      fullName: (chat.user as ExtendedUser).fullName || chat.user.username,
      email: "",
      phoneNumber: 0,
      bio: "",
      followers: [],
      following: [],
      isPrivate: false,
      authType: "",
      createdAt: "",
      updatedAt: "",
    };

    setSelectedUser(userToSelect as User);
    setShowMainChat(true);
    syncUrlWithoutNavigation(chat.user._id);
  };

  const handleUserClick = (user: User) => {
    // Nếu recentChats đã load xong và người này chưa từng nhắn tin -> đánh dấu rỗng ngay lập tức (0 skeleton, 0 delay)
    if (hasLoadedChats && !recentChats.some((c) => c.user?._id === user._id)) {
      dispatch(markConversationEmpty(user._id));
    }
    setSelectedUser(user);
    setShowMainChat(true);
    syncUrlWithoutNavigation(user._id);
  };

  const formatTime = formatMessageTime;

  const formatMessage = (chat: RecentChat) => {
    const currentId = currentUserIdRef.current;
    if (!currentId) return "";

    const { lastMessage } = chat;
    const isOwn =
      lastMessage.isOwnMessage !== undefined
        ? lastMessage.isOwnMessage
        : lastMessage.senderId === currentId;

    let messageText = lastMessage.message;
    if (messageText && messageText.length > 25) {
      messageText = messageText.substring(0, 25) + "...";
    }

    return isOwn ? `Bạn: ${messageText}` : messageText;
  };

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const filteredChats = recentChats.filter((chat) => {
    if (!chat.user) return false;
    if (!normalizedQuery) return true;
    const currentId = currentUserIdRef.current;
    const isSelf = Boolean(currentId && chat.user._id === currentId);
    const fullName =
      ((chat.user as { fullName?: string }).fullName || "").toLowerCase();
    return (
      chat.user.username.toLowerCase().includes(normalizedQuery) ||
      fullName.includes(normalizedQuery) ||
      (isSelf &&
        ("bạn".includes(normalizedQuery) ||
          "tôi".includes(normalizedQuery) ||
          "me".includes(normalizedQuery)))
    );
  });

  const chatUserIds = recentChats.map((chat) => chat.user._id);
  const filteredAvailableUsers = availableUsers.filter((user) => {
    if (chatUserIds.includes(user._id)) return false;
    const currentId = currentUserIdRef.current;
    const isSelf = Boolean(user.isSelf || (currentId && user._id === currentId));
    if (!normalizedQuery) return !isSelf;
    const fullName = (user.fullName || "").toLowerCase();
    return (
      user.username.toLowerCase().includes(normalizedQuery) ||
      fullName.includes(normalizedQuery) ||
      (isSelf &&
        ("bạn".includes(normalizedQuery) ||
          "tôi".includes(normalizedQuery) ||
          "me".includes(normalizedQuery)))
    );
  });

  const handleBackClick = () => {
    router.push("/");
  };

  if (showSidebarSkeleton) {
    return <SiderBarSkeleton preview={preview} />;
  }

  return (
    <div
      className={`bg-[#0f0f0f] border-r border-[#222] flex flex-col w-full ${styles.sidebar}`}
      style={
        preview
          ? {
              width: "100%",
              minWidth: 0,
              maxWidth: "100%",
              background: "#212328",
            }
          : {}
      }
    >
      <div className="flex justify-between items-center px-4 py-3 border-b border-[#222]">
        <div className="flex items-center">
          <button
            type="button"
            onClick={handleBackClick}
            className={`md:hidden w-9 h-9 rounded-full bg-[#1a1a1a] hover:bg-[#2a2a2a] flex items-center justify-center cursor-pointer transition-colors mr-3 ${styles.backButton}`}
          >
            <ArrowLeft className="h-5 w-5 text-gray-200" />
          </button>
          <h1
            className={`font-bold text-[1.25rem] text-white${
              preview ? " !text-lg" : ""
            }`}
            style={preview ? { fontSize: "1.1rem" } : {}}
          >
            {username}
          </h1>
          <ChevronDown
            className={`ml-2 h-4 w-4 text-gray-300 ${styles.chevronDown}`}
          />
        </div>
        {preview && onClose ? (
          <button
            type="button"
            className="w-9 h-9 rounded-full bg-[#1a1a1a] hover:bg-[#2a2a2a] flex items-center justify-center cursor-pointer transition-colors"
            onClick={onClose}
            aria-label="Đóng Messenger"
          >
            <X className="h-4 w-4 text-gray-200" />
          </button>
        ) : (
          <button
            type="button"
            onClick={onCreateGroup}
            aria-label="Tạo hội thoại nhóm"
            className={`w-9 h-9 rounded-full bg-[#1a1a1a] hover:bg-[#2a2a2a] flex items-center justify-center cursor-pointer transition-colors ${styles.backButton}`}
          >
            <Edit className="h-4 w-4 text-gray-200" />
          </button>
        )}
      </div>

      <div className="px-4 py-3">
        <div
          className={`relative flex items-center bg-[#1a1a1a] rounded-full px-3 py-2 transition-all ${
            styles.searchInput
          } ${isSearchFocused ? "ring-1 ring-blue-500" : ""}`}
        >
          <Search className="h-4 w-4 text-gray-400 mr-2 flex-shrink-0" />
          <input
            type="text"
            placeholder="Tìm kiếm trên Messenger"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            onFocus={() => setIsSearchFocused(true)}
            onBlur={() => setIsSearchFocused(false)}
            className="flex-1 bg-transparent text-white placeholder-gray-400 text-sm outline-none"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery("")}
              className="ml-2 w-5 h-5 rounded-full bg-gray-500 hover:bg-gray-400 flex items-center justify-center transition-colors"
            >
              <X className="h-3 w-3 text-white" />
            </button>
          )}
        </div>
      </div>

      <div className={`flex flex-col flex-1 min-h-0 overflow-hidden ${styles.chatList}`}>
        <div className="flex px-4 pb-2 flex-shrink-0">
          <button
            type="button"
            className="flex-1 py-2 px-4 mx-1 rounded-full text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 transition-colors"
          >
            Hộp thư
          </button>
          <button
            type="button"
            onClick={onCreateGroup}
            aria-label="Tạo hội thoại nhóm"
            className="flex-1 py-2 px-4 mx-1 rounded-full text-sm font-medium text-gray-300 hover:bg-[#1a1a1a] transition-colors"
          >
            Tạo nhóm
          </button>
        </div>

        <div
          className="flex-1 overflow-y-auto px-2 py-1"
          style={{
            scrollbarWidth: "thin",
            scrollbarColor: "#2e3138 transparent",
          }}
        >
          {groupError && <p role="alert" className="text-red-300 text-xs p-2">{groupError}</p>}
          {groups.filter(group => group.name.toLocaleLowerCase().includes(searchQuery.toLocaleLowerCase())).map(group => <button type="button" key={group._id} onClick={() => onSelectGroup?.(group._id)} className={`flex items-center text-left p-2 w-full rounded-lg mb-1 hover:bg-[#1a1a1a] ${selectedGroupId === group._id ? 'bg-[#1a1a1a]' : ''}`}>
            <span className="mr-3"><GroupAvatar members={group.members.filter(m => m._id !== currentUserIdRef.current)} size={48} label={group.name}/></span>
            <span className="flex-1 min-w-0"><span className="block truncate font-medium text-white">{group.name}</span><span className="flex items-center justify-between gap-2"><span className="truncate text-sm text-gray-400">{group.lastMessage ? `${group.lastMessage.sender._id === currentUserIdRef.current ? 'Bạn: ' : ''}${group.lastMessage.text || 'Tệp đính kèm'}` : `${group.members.length} thành viên`}</span>{group.lastMessage && <time dateTime={group.lastMessage.createdAt} className="text-xs text-gray-500 flex-shrink-0">{formatTime(group.lastMessage.createdAt)}</time>}</span></span>
            {group.unreadCount > 0 && <span aria-label={`${group.unreadCount} tin chưa đọc`} className="bg-blue-600 text-white rounded-full px-2 text-xs ml-2">{group.unreadCount}</span>}
          </button>)}
          {filteredChats.length > 0 && (
            <>
              {filteredChats.map((chat) => {
                if (!chat.user) return null;
                const isSelf = Boolean(
                  currentUserIdRef.current &&
                    chat.user._id === currentUserIdRef.current
                );
                const isChatSelected =
                  selectedUser && selectedUser._id === chat.user._id;
                const isOnline = chat.user.isOnline ?? false;
                const hasUnreadMessage =
                  !isSelf &&
                  chat.lastMessage &&
                  !chat.lastMessage.isOwnMessage &&
                  !chat.lastMessage.isRead;
                const userFromList = availableUsers.find(
                  (u) => u._id === chat.user._id
                );
                const hasStory = (userFromList?.hasStory ?? false) === true;

                return (
                  <div
                    key={chat.user._id}
                    onClick={() => handleChatClick(chat)}
                    className={`flex items-center p-2 cursor-pointer rounded-lg hover:bg-[#1a1a1a] transition-colors mb-1 ${
                      isChatSelected ? "bg-[#1a1a1a]" : ""
                    }`}
                  >
                    <div className="w-12 h-12 rounded-full mr-3 relative flex-shrink-0">
                      {hasStory ? (
                        <StoryAvatar
                          author={chat.user}
                          hasStories={true}
                          hasViewed={Boolean(userFromList?.hasViewedStories)}
                          variant="messenger"
                          size="large"
                          showUsername={false}
                          initialIndex={0}
                        />
                      ) : chat.user.profilePicture ? (
                        <Image
                          src={chat.user.profilePicture}
                          alt={chat.user.username}
                          fill
                          className="rounded-full object-cover"
                        />
                      ) : (
                        <div className="w-full h-full bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center text-white font-semibold text-lg rounded-full">
                          {chat.user.username.charAt(0).toUpperCase()}
                        </div>
                      )}
                      <OnlineIndicator isOnline={isOnline} className={styles.onlineIndicator} />
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5 mb-0.5">
                        <p className="truncate font-medium text-white">
                          {chat.user.username}
                          {isSelf && (
                            <span className="ml-1.5 text-xs font-normal text-blue-400">
                              (Bạn)
                            </span>
                          )}
                        </p>
                        {chat.user.checkMark && (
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

                      <div className="flex items-center justify-between">
                        <span
                          className={`text-sm truncate flex-1 mr-2 ${
                            hasUnreadMessage
                              ? "text-white font-medium"
                              : "text-gray-400"
                          }`}
                        >
                          {formatMessage(chat)}
                        </span>
                        <div className="flex items-center gap-2 flex-shrink-0">
                          <span className="text-xs text-gray-500">
                            {chat.lastMessage
                              ? formatTime(chat.lastMessage.createdAt)
                              : ""}
                          </span>
                          {hasUnreadMessage && (
                            <div className="w-2 h-2 bg-blue-500 rounded-full" />
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </>
          )}

          {filteredAvailableUsers.length > 0 && (
            <>
              {searchQuery && filteredChats.length === 0 && (
                <hr className="border-gray-700 my-2" />
              )}
              {filteredAvailableUsers.map((user) => {
                const isSelf = Boolean(
                  user.isSelf ||
                    (currentUserIdRef.current &&
                      user._id === currentUserIdRef.current)
                );
                const isChatSelected =
                  selectedUser && selectedUser._id === user._id;
                const isOnline = isUserOnline(user._id);
                const hasStory = user.hasStory === true;
                return (
                  <div
                    key={user._id}
                    className={`flex items-center p-2 cursor-pointer rounded-lg hover:bg-[#1a1a1a] transition-colors mb-1 ${
                      isChatSelected ? "bg-[#1a1a1a]" : ""
                    }`}
                    onClick={() => handleUserClick(user)}
                  >
                    <div className="w-12 h-12 rounded-full mr-3 relative flex-shrink-0">
                      {hasStory ? (
                        <StoryAvatar
                          author={user}
                          hasStories={true}
                          hasViewed={Boolean(user.hasViewedStories)}
                          variant="messenger"
                          size="small"
                          showUsername={false}
                          initialIndex={0}
                          onClick={() => handleUserClick(user)}
                        />
                      ) : user.profilePicture ? (
                        <Image
                          src={user.profilePicture}
                          alt={user.username}
                          fill
                          className="rounded-full object-cover"
                        />
                      ) : (
                        <div className="w-full h-full bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center text-white font-semibold text-lg rounded-full">
                          {user.username.charAt(0).toUpperCase()}
                        </div>
                      )}
                      <OnlineIndicator isOnline={isOnline} className={styles.onlineIndicator} />
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1 mb-0.5">
                        <p className="text-white truncate font-medium">
                          {user.username}
                          {isSelf && (
                            <span className="ml-1.5 text-xs font-normal text-blue-400">
                              (Bạn)
                            </span>
                          )}
                        </p>
                        {user.checkMark && (
                          <Image
                            src="/icons/checkMark/checkMark.png"
                            alt="check mark"
                            width={14}
                            height={14}
                            className={styles.checkMark}
                            style={{ objectFit: "contain" }}
                          />
                        )}
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-sm text-gray-400">
                          {isSelf
                            ? "Nhắn tin cho chính bạn"
                            : "Nhấn để bắt đầu trò chuyện"}
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </>
          )}

          {filteredChats.length === 0 && filteredAvailableUsers.length === 0 && (
            <>
              {searchQuery ? (
                <div className="flex flex-col items-center justify-center py-12 text-center">
                  <div className="w-16 h-16 bg-[#1a1a1a] rounded-full flex items-center justify-center mb-4">
                    <Search className="h-8 w-8 text-gray-400" />
                  </div>
                  <p className="text-gray-300 font-medium">
                    Không tìm thấy kết quả
                  </p>
                  <p className="text-gray-500 text-sm mt-1">
                    Thử tìm kiếm với từ khóa khác hoặc kiểm tra danh sách bạn bè.
                  </p>
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center py-12 text-center">
                  <div className="w-16 h-16 bg-[#1a1a1a] rounded-full flex items-center justify-center mb-4">
                    <Edit className="h-8 w-8 text-gray-400" />
                  </div>
                  <p className="text-gray-300 font-medium">
                    Không có cuộc trò chuyện nào
                  </p>
                  <p className="text-gray-500 text-sm mt-1">
                    Bắt đầu cuộc trò chuyện mới với bạn bè hoặc tìm kiếm người
                    dùng.
                  </p>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
