"use client";

import { useEffect, useState, useRef } from "react";
import { Message } from "@/types/user.type";
import styles from "./Messenger.module.scss";
import { socketService } from "@/server/socket";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import {
  fetchAvailableUsers,
  fetchMessages,
  setSelectedUser,
  setMessage,
  addMessage,
  setShowMainChat,
  clearActiveConversation,
} from "@/store/messengerSlice";
import { useNotification } from "@/utils/useNotification";
import { useRecentChatsStore } from "@/store/recentChatsStore";

import SiderBar from "./SiderBar";
import MainChat from "./MainChat";
import GroupConversation, { type GroupDraft } from "./GroupConversation";
import GroupPicker from "./GroupPicker";
import { createGroup, type GroupConversation as Group } from "@/server/groups";
import { useGroupStore, loadGroups, updateGroup, receiveGroupMessage, receiveGroupRead } from '@/store/groups';

interface MessengerComponentProps {
  ringtoneRef: React.RefObject<HTMLAudioElement | null>;
  isModal?: boolean;
  preview?: boolean;
  onClose?: () => void;
}

function getId(val: unknown): string {
  if (!val) return "";
  if (typeof val === "string") return val;
  if (
    typeof val === "object" &&
    val !== null &&
    "_id" in val &&
    typeof (val as { _id: unknown })._id === "string"
  ) {
    return (val as { _id: string })._id;
  }
  return "";
}

export default function MessengerComponent({
  ringtoneRef,
  isModal = false,
  preview = false,
  onClose,
}: MessengerComponentProps) {
  const dispatch = useAppDispatch();
  const {
    availableUsers,
    selectedUser,
    messages,
    message,
    loading,
    loadingMore,
    hasMore,
    showMainChat,
    conversations,
  } = useAppSelector((state) => state.messenger);
  const { notify } = useNotification();
  const updateRecentChat = useRecentChatsStore((s) => s.updateRecentChat);

  const [userId, setUserId] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [filePreview, setFilePreview] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [lastFetchReplace, setLastFetchReplace] = useState(false);
  const [isClosed, setIsClosed] = useState(false);
  const groups = useGroupStore(state => state.groups);
  const groupError = useGroupStore(state => state.error);
  const groupDrafts = useRef<Record<string, GroupDraft>>({});
  const [groupPicker, setGroupPicker] = useState(false);
  const [selectedGroupId, setSelectedGroupId] = useState<string | null>(null);
  useEffect(() => {
    const readUrl = () => setSelectedGroupId(new URLSearchParams(window.location.search).get('groupId'));
    readUrl();
    window.addEventListener('popstate', readUrl);
    if (!useGroupStore.getState().loaded) void loadGroups();
    const socket = socketService.initSocket();
    const updated = ({ group }: { group: Group }) => updateGroup(group);
    socket?.on('group:updated', updated); socket?.on('group:message', receiveGroupMessage); socket?.on('group:read', receiveGroupRead);
    socket?.on('connect', loadGroups);
    return () => { window.removeEventListener('popstate', readUrl); socket?.off('group:updated', updated); socket?.off('group:message', receiveGroupMessage); socket?.off('group:read', receiveGroupRead); socket?.off('connect', loadGroups); };
  }, []);
  const selectGroup = (id: string | null) => {
    setSelectedGroupId(id);
    const url = new URL(window.location.href);
    if (id) { url.searchParams.set('groupId', id); url.searchParams.delete('id'); }
    else url.searchParams.delete('groupId');
    window.history.replaceState(null, '', url.pathname + url.search);
  };
  const groupProps = { groups, selectedGroupId, onSelectGroup: (id: string) => selectGroup(id), onCreateGroup: () => setGroupPicker(true), groupError };
  const picker = groupPicker ? <GroupPicker preview={isModal || preview} create title="Tạo hội thoại nhóm" users={availableUsers} excluded={[userId]} onClose={() => setGroupPicker(false)} onSubmit={async (ids, name) => { const { group } = await createGroup(name, ids); updateGroup(group); selectGroup(group._id); }}/> : null;


  // Refs for stable single-subscription socket listener
  const selectedUserRef = useRef(selectedUser);
  const userIdRef = useRef(userId);
  const availableUsersRef = useRef(availableUsers);
  const isClosedRef = useRef(isClosed);

  useEffect(() => {
    selectedUserRef.current = selectedUser;
  }, [selectedUser]);

  useEffect(() => {
    userIdRef.current = userId;
  }, [userId]);

  useEffect(() => {
    availableUsersRef.current = availableUsers;
  }, [availableUsers]);

  useEffect(() => {
    isClosedRef.current = isClosed;
  }, [isClosed]);

  const handleClose = () => {
    setIsClosed(true);
    if (onClose) onClose();
  };

  // Subscribe to incoming socket messages ONCE per mount
  useEffect(() => {
    const handleReceiveMessage = (rawMsg: unknown) => {
      const msg = rawMsg as {
        _id?: string;
        tempId?: string;
        senderId: unknown;
        receiverId?: unknown;
        message: string;
        createdAt?: string;
        updatedAt?: string;
        isRead?: boolean;
        timestamp?: string;
        replyTo?:
          | string
          | null
          | {
              _id: string;
              senderId?: { _id: string } | string;
              receiverId?: { _id: string } | string;
              message?: string;
              createdAt?: string;
              updatedAt?: string;
              isRead?: boolean;
              replyTo?: string | null;
            };
        mediaUrl?: string;
        mediaType?: "image" | "video" | "file";
        isOwnMessage?: boolean;
      };

      const currentUserId = userIdRef.current;
      if (!currentUserId) return;

      const senderIdStr = getId(msg.senderId);
      const receiverIdStr = getId(msg.receiverId);
      if (!senderIdStr || !receiverIdStr) return;

      // Determine who the chat partner is for this message
      const isOwn = senderIdStr === currentUserId;
      const partnerId = isOwn ? receiverIdStr : senderIdStr;
      if (!partnerId) return;

      let replyToValue: string | null = null;
      if (msg.replyTo) {
        if (typeof msg.replyTo === "string") {
          replyToValue = msg.replyTo;
        } else if (typeof msg.replyTo === "object" && msg.replyTo._id) {
          replyToValue = msg.replyTo._id;
        }
      }

      const id = msg._id || msg.timestamp || "";
      const createdAt = msg.createdAt || msg.timestamp || new Date().toISOString();
      const updatedAt = msg.updatedAt || msg.timestamp || createdAt;

      const convertedMsg: Message & { partnerId?: string } = {
        id,
        _id: id,
        senderId: senderIdStr,
        receiverId: receiverIdStr,
        content: msg.message,
        createdAt,
        updatedAt,
        read: msg.isRead ?? false,
        message: msg.message,
        replyTo: replyToValue,
        mediaUrl: msg.mediaUrl,
        mediaType: msg.mediaType,
        isOwnMessage: isOwn,
        tempId: msg.tempId,
        partnerId,
      };

      dispatch(addMessage(convertedMsg));

      // Notify on incoming messages from other users
      if (!isOwn && !isClosedRef.current) {
        const activeUser = selectedUserRef.current;
        const foundUser = availableUsersRef.current.find(
          (u) => u._id === senderIdStr
        );
        const senderName =
          foundUser?.username ||
          (activeUser?._id === senderIdStr ? activeUser.username : "Người dùng");

        notify("Tin nhắn mới", {
          body: `Bạn có tin nhắn mới từ ${senderName}`,
          icon: "/Images/instagram.png",
        });
      }
    };

    socketService.initSocket();
    socketService.onReceiveMessage(handleReceiveMessage);
    return () => {
      socketService.offReceiveMessage(handleReceiveMessage);
    };
  }, [dispatch, notify]);

  // Initial mount: read userId and load available users ONCE (no re-fetch on URL changes!)
  useEffect(() => {
    if (typeof window !== "undefined") {
      const storedId = localStorage.getItem("id");
      if (storedId) {
        setUserId(storedId);
      }
    }

    const applyInitialUrlSelection = (users: typeof availableUsers) => {
      if (typeof window === "undefined") return;
      const params = new URLSearchParams(window.location.search);
      const selectedId = params.get("id");
      if (selectedId && selectedUserRef.current?._id !== selectedId) {
        const foundUser = users.find((u) => u._id === selectedId);
        if (foundUser) {
          dispatch(setSelectedUser(foundUser));
        }
      }
    };

    if (availableUsers.length > 0) {
      applyInitialUrlSelection(availableUsers);
    } else {
      dispatch(fetchAvailableUsers())
        .unwrap()
        .then((users) => {
          applyInitialUrlSelection(users);
        })
        .catch(() => {});
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dispatch]);

  // Fetch initial messages ONLY when selectedUser is not yet cached/loaded
  useEffect(() => {
    const targetId = selectedUser?._id;
    if (!targetId || !userId) return;
    if (conversations[targetId]?.loaded) return;

    setLastFetchReplace(true);
    dispatch(
      fetchMessages({
        userId: targetId,
        before: undefined,
        replace: true,
      })
    );
  }, [selectedUser?._id, userId, dispatch, conversations]);

  const replyTo = useAppSelector((state) => state.messenger.replyTo);

  useEffect(() => {
    const handleUpdateMessageMedia = (data: {
      messageId: string;
      mediaUrl: string;
    }) => {
      dispatch({
        type: "messenger/updateMessageMedia",
        payload: { messageId: data.messageId, mediaUrl: data.mediaUrl },
      });
    };
    socketService.onUpdateMessageMedia(handleUpdateMessageMedia);
    return () => {
      socketService.offUpdateMessageMedia(handleUpdateMessageMedia);
    };
  }, [dispatch]);

  const handleSendMessage = async () => {
    if ((!message.trim() && !file) || !selectedUser || !userId) return;

    let replyToId: string | undefined = undefined;
    if (replyTo) {
      if (typeof replyTo === "string") {
        replyToId = replyTo;
      } else if (
        typeof replyTo === "object" &&
        replyTo !== null &&
        "_id" in replyTo
      ) {
        replyToId = (replyTo as { _id: string })._id;
      }
    }

    const tempId = `temp_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const nowIso = new Date().toISOString();

    if (file) {
      const currentFile = file;
      const mediaType: "image" | "video" = currentFile.type.startsWith("image/")
        ? "image"
        : "video";
      const textVal = message.trim();
      const reader = new FileReader();
      reader.onload = () => {
        const base64 = reader.result as string;
        socketService.sendMessage({
          senderId: userId,
          receiverId: selectedUser._id,
          message: textVal,
          tempId,
          replyTo: replyToId,
          media: base64,
          mediaType,
        });
      };
      reader.readAsDataURL(currentFile);
      setFile(null);
      setFilePreview(null);
      if (fileInputRef.current) fileInputRef.current.value = "";
    } else {
      const textVal = message.trim();
      // Optimistic instant bubble + sidebar update (0ms perceived latency)
      dispatch(
        addMessage({
          id: tempId,
          _id: tempId,
          tempId,
          senderId: userId,
          receiverId: selectedUser._id,
          content: textVal,
          message: textVal,
          replyTo: replyToId || null,
          read: false,
          isOwnMessage: true,
          createdAt: nowIso,
          updatedAt: nowIso,
          partnerId: selectedUser._id,
        })
      );

      updateRecentChat({
        user: {
          _id: selectedUser._id,
          username: selectedUser.username,
          profilePicture: selectedUser.profilePicture || "",
          checkMark: Boolean(selectedUser.checkMark),
          isOnline: false,
          lastActive: String(selectedUser.lastActive || nowIso),
          lastOnline: String(selectedUser.lastOnline || nowIso),
        },
        lastMessage: {
          _id: tempId,
          message: textVal,
          senderId: userId,
          isOwnMessage: true,
          createdAt: nowIso,
          isRead: true,
        },
      });

      socketService.sendMessage({
        senderId: userId,
        receiverId: selectedUser._id,
        message: textVal,
        tempId,
        ...(replyToId ? { replyTo: replyToId } : {}),
      });
    }

    dispatch(setMessage(""));
    dispatch({ type: "messenger/clearReplyTo" });
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") {
      handleSendMessage();
    }
  };

  const before = useAppSelector((state) => state.messenger.before);

  const handleLoadMore = () => {
    if (!loadingMore && hasMore && selectedUser && before) {
      setLastFetchReplace(false);
      dispatch(
        fetchMessages({
          userId: selectedUser._id,
          before,
          replace: false,
        })
      );
    }
  };

  // On unmount, only clear active selection while preserving conversations cache in Redux!
  useEffect(() => {
    return () => {
      dispatch(clearActiveConversation());
    };
  }, [dispatch]);

  const [isLargeScreen, setIsLargeScreen] = useState(true);

  useEffect(() => {
    const handleResize = () => {
      setIsLargeScreen(window.innerWidth > 768);
    };
    handleResize();
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  const [showMainChatModal, setShowMainChatModal] = useState(false);

  useEffect(() => {
    if (showMainChatModal) {
      setIsClosed(false);
    }
  }, [showMainChatModal]);

  if (selectedGroupId && (isModal || preview)) return <div className={`flex h-full text-gray-200 ${styles.container} ${styles.modalContainer}`}><GroupConversation key={selectedGroupId} groupId={selectedGroupId} users={availableUsers} drafts={groupDrafts} onUpdated={updateGroup} preview onBack={() => selectGroup(null)}/>{picker}</div>;

  if (isLargeScreen && (isModal || preview)) {
    if (selectedUser && showMainChatModal) {
      return (
        <div
          className={`flex h-full bg-[#0a0a0a] text-gray-200 ${styles.container} ${styles.modalContainer}`}
          style={{
            width: "100%",
            height: "100%",
            position: "static",
            padding: 0,
            margin: 0,
            left: "unset",
            top: "unset",
            transform: "none",
          }}
        >
          <MainChat
            selectedUser={selectedUser}
            messages={messages}
            message={message}
            setMessage={(msg) => dispatch(setMessage(msg))}
            handleSendMessage={handleSendMessage}
            handleKeyPress={handleKeyPress}
            loading={loading}
            userId={userId}
            onLoadMore={handleLoadMore}
            hasMore={hasMore}
            loadingMore={loadingMore}
            ringtoneRef={ringtoneRef}
            availableUsers={availableUsers}
            showMainChat={showMainChatModal}
            setShowMainChat={setShowMainChatModal}
            file={file}
            setFile={setFile}
            filePreview={filePreview}
            setFilePreview={setFilePreview}
            fileInputRef={fileInputRef}
            preview={true}
            replace={lastFetchReplace}
          />
        </div>
      );
    }
    return (
      <div
        className={`flex h-full bg-[#0a0a0a] text-gray-200 ${styles.container} ${styles.modalContainer}`}
        style={{
          width: "100%",
          height: "100%",
          position: "static",
          padding: 0,
          margin: 0,
          left: "unset",
          top: "unset",
          transform: "none",
        }}
      >
        <SiderBar
          {...groupProps}
          availableUsers={availableUsers}
          selectedUser={selectedUser}
          setSelectedUser={(user) => {
            dispatch(setSelectedUser(user));
            setShowMainChatModal(true);
          }}
          userId={userId}
          setShowMainChat={setShowMainChatModal}
          preview={true}
          onClose={handleClose}
        />
        {picker}
      </div>
    );
  }

  return (
    <div
      className={`flex h-screen bg-[#0a0a0a] text-gray-200 ${styles.container}`}
    >
      <SiderBar
        {...groupProps}
        availableUsers={availableUsers}
        selectedUser={selectedGroupId ? null : selectedUser}
        setSelectedUser={(user) => { selectGroup(null); dispatch(setSelectedUser(user)); }}
        userId={userId}
        setShowMainChat={(show) => dispatch(setShowMainChat(show))}
      />
      {selectedGroupId ? <GroupConversation key={selectedGroupId} groupId={selectedGroupId} users={availableUsers} drafts={groupDrafts} onUpdated={updateGroup} onBack={() => selectGroup(null)}/> : <MainChat
        selectedUser={selectedUser}
        messages={messages}
        message={message}
        setMessage={(msg) => dispatch(setMessage(msg))}
        handleSendMessage={handleSendMessage}
        handleKeyPress={handleKeyPress}
        loading={loading}
        userId={userId}
        onLoadMore={handleLoadMore}
        hasMore={hasMore}
        loadingMore={loadingMore}
        ringtoneRef={ringtoneRef}
        availableUsers={availableUsers}
        showMainChat={showMainChat}
        setShowMainChat={(show) => dispatch(setShowMainChat(show))}
        file={file}
        setFile={setFile}
        filePreview={filePreview}
        setFilePreview={setFilePreview}
        fileInputRef={fileInputRef}
        replace={lastFetchReplace}
      />}
      {picker}
    </div>
  );
}
