import { createSlice, createAsyncThunk, PayloadAction } from "@reduxjs/toolkit";
import {
  getAvailableUsers,
  getMessagesWithPagination,
  getUserStatus,
} from "@/server/messenger";
import { Message, User } from "@/types/user.type";
import { MessengerState } from "@/types/messenger.types";
import { createRef } from "react";

const PAGE_SIZE = 20;

// Active AbortController for initial conversation fetches so rapid switching cancels stale requests immediately
let activeConversationAbortController: AbortController | null = null;

interface AvailableUser {
  _id: string;
  username: string;
  fullName?: string;
  profilePicture?: string;
  checkMark?: boolean;
  lastActive?: string | number | null;
  lastOnline?: string | number | null;
  isOnline?: boolean;
  hasStory?: boolean;
  hasViewedStories?: boolean;
  isSelf?: boolean;
}

export const fetchAvailableUsers = createAsyncThunk(
  "messenger/fetchAvailableUsers",
  async () => {
    const response = await getAvailableUsers();
    const users: User[] = Array.isArray(response)
      ? response.map((user: AvailableUser) => ({
          id: user._id,
          _id: user._id,
          username: user.username,
          fullName: user.fullName || user.username,
          email: "",
          phoneNumber: 0,
          profilePicture: user.profilePicture || "",
          bio: "",
          followers: [],
          following: [],
          isPrivate: false,
          authType: "local",
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          checkMark: user.checkMark || false,
          lastActive: user.lastActive || null,
          lastOnline: user.lastOnline || null,
          isFollowing: false,
          followersCount: 0,
          followingCount: 0,
          hasStory: user.hasStory || false,
          hasViewedStories: Boolean(user.hasViewedStories),
          isSelf: Boolean(user.isSelf),
        }))
      : [];
    return users;
  }
);

export const fetchMessages = createAsyncThunk(
  "messenger/fetchMessages",
  async (
    {
      userId,
      before,
      replace = false,
    }: {
      userId: string;
      before?: string;
      replace?: boolean;
    },
    { rejectWithValue }
  ) => {
    let controller: AbortController | null = null;
    if (replace) {
      if (activeConversationAbortController) {
        activeConversationAbortController.abort();
      }
      controller = new AbortController();
      activeConversationAbortController = controller;
    }

    try {
      const res = await getMessagesWithPagination(
        userId,
        before,
        PAGE_SIZE,
        controller?.signal
      );
      return { ...res, targetUserId: userId, before, replace };
    } catch (err: unknown) {
      if (
        err instanceof Error &&
        (err.name === "AbortError" || err.message?.includes("aborted"))
      ) {
        return rejectWithValue({ aborted: true, targetUserId: userId });
      }
      return rejectWithValue({
        aborted: false,
        targetUserId: userId,
        message: err instanceof Error ? err.message : "Lỗi khi tải tin nhắn",
      });
    } finally {
      if (controller && activeConversationAbortController === controller) {
        activeConversationAbortController = null;
      }
    }
  }
);

export const checkOnline = createAsyncThunk(
  "messenger/checkOnline",
  async (identifier: string) => {
    const response = await getUserStatus(identifier);
    return response;
  }
);

export type ConversationCache = {
  messages: Message[];
  before?: string;
  hasMore: boolean;
  loaded: boolean;
};

const initialState: MessengerState & {
  conversations: Record<string, ConversationCache>;
} = {
  availableUsers: [],
  selectedUser: null,
  messages: [],
  message: "",
  loading: false,
  loadingMore: false,
  hasMore: true,
  before: undefined,
  showMainChat: false,
  ringtoneRef: createRef<HTMLAudioElement>(),
  inCall: false,
  incoming: null,
  callHistory: [],
  userStatus: null,
  checkingStatus: false,
  timestamp: 0,
  status: "missed",
  lastFetchedUserId: undefined,
  replyTo: null,
  conversations: {},
};

function mergeOrUpdateMessage(list: Message[], newMsg: Message): Message[] {
  // Replace optimistic message when server confirms with matching tempId
  if (newMsg.tempId) {
    const tempIdx = list.findIndex(
      (m) => m.tempId === newMsg.tempId || m._id === newMsg.tempId
    );
    if (tempIdx !== -1) {
      const next = [...list];
      next[tempIdx] = { ...newMsg, tempId: undefined };
      return next;
    }
  }

  const exists = list.some(
    (msg) =>
      (msg._id && newMsg._id && msg._id === newMsg._id) ||
      (msg.id && newMsg.id && msg.id === newMsg.id)
  );
  if (exists) return list;
  return [...list, newMsg];
}

const messengerSlice = createSlice({
  name: "messenger",
  initialState,
  reducers: {
    setSelectedUser: (state, action: PayloadAction<User | null>) => {
      const newSelectedUser = action.payload;
      const previousSelectedUserId = state.selectedUser?._id;

      // Nếu chuyển sang user khác, hủy request initial fetch cũ nếu đang chạy
      if (
        previousSelectedUserId !== newSelectedUser?._id &&
        activeConversationAbortController
      ) {
        activeConversationAbortController.abort();
        activeConversationAbortController = null;
      }

      // CHỈ lưu cache cho cuộc trò chuyện trước nếu nó thực sự đã load xong
      if (
        previousSelectedUserId &&
        state.conversations[previousSelectedUserId]?.loaded
      ) {
        state.conversations[previousSelectedUserId] = {
          messages: state.messages,
          before: state.before,
          hasMore: state.hasMore,
          loaded: true,
        };
      }

      state.selectedUser = newSelectedUser;
      state.replyTo = null;

      if (newSelectedUser) {
        const cachedConversation = state.conversations[newSelectedUser._id];
        if (cachedConversation?.loaded) {
          state.messages = cachedConversation.messages;
          state.before = cachedConversation.before;
          state.hasMore = cachedConversation.hasMore;
          state.loading = false;
          state.loadingMore = false;
        } else {
          state.messages = [];
          state.before = undefined;
          state.hasMore = true;
          state.loading = false;
          state.loadingMore = false;
        }
        state.showMainChat = true;
      } else {
        state.messages = [];
        state.before = undefined;
        state.hasMore = true;
        state.loading = false;
        state.loadingMore = false;
        state.showMainChat = false;
      }
    },
    markConversationEmpty: (state, action: PayloadAction<string>) => {
      const userId = action.payload;
      if (!state.conversations[userId]?.loaded) {
        state.conversations[userId] = {
          messages: [],
          before: undefined,
          hasMore: false,
          loaded: true,
        };
      }
      if (state.selectedUser?._id === userId) {
        state.messages = state.conversations[userId].messages;
        state.before = undefined;
        state.hasMore = false;
        state.loading = false;
      }
    },
    setMessage: (state, action: PayloadAction<string>) => {
      state.message = action.payload;
    },
    addMessage: (
      state,
      action: PayloadAction<Message & { partnerId?: string }>
    ) => {
      const { partnerId: explicitPartnerId, ...newMsg } = action.payload;
      const partnerId =
        explicitPartnerId || state.selectedUser?._id || "";

      if (partnerId) {
        const cached = state.conversations[partnerId];
        if (cached?.loaded) {
          state.conversations[partnerId] = {
            ...cached,
            messages: mergeOrUpdateMessage(cached.messages, newMsg),
          };
        } else if (state.selectedUser?._id === partnerId) {
          state.conversations[partnerId] = {
            messages: mergeOrUpdateMessage(state.messages, newMsg),
            before: state.before,
            hasMore: state.hasMore,
            loaded: true,
          };
        }
      }

      // CHỈ cập nhật state.messages nếu tin nhắn thuộc user đang mở
      if (partnerId && state.selectedUser?._id === partnerId) {
        state.messages = mergeOrUpdateMessage(state.messages, newMsg);
      }
    },
    setShowMainChat: (state, action: PayloadAction<boolean>) => {
      state.showMainChat = action.payload;
    },
    setReplyTo: (state, action: PayloadAction<string | null>) => {
      state.replyTo = action.payload;
    },
    clearReplyTo: (state) => {
      state.replyTo = null;
    },
    setInCall: (state, action: PayloadAction<boolean>) => {
      state.inCall = action.payload;
    },
    setIncoming: (
      state,
      action: PayloadAction<{
        callerId: string;
        callType: "audio" | "video";
      } | null>
    ) => {
      state.incoming = action.payload;
    },
    addCallHistory: (
      state,
      action: PayloadAction<{
        userId: string;
        callType: "audio" | "video";
        timestamp: number;
        duration?: number;
        status: "missed" | "answered" | "outgoing";
      }>
    ) => {
      state.callHistory.push(action.payload);
    },
    setMessages: (state, action: PayloadAction<Message[]>) => {
      state.messages = action.payload;
    },
    clearActiveConversation: (state) => {
      if (activeConversationAbortController) {
        activeConversationAbortController.abort();
        activeConversationAbortController = null;
      }
      state.selectedUser = null;
      state.messages = [];
      state.before = undefined;
      state.hasMore = true;
      state.loading = false;
      state.loadingMore = false;
      state.showMainChat = false;
    },
    resetMessagesState: (state) => {
      if (activeConversationAbortController) {
        activeConversationAbortController.abort();
        activeConversationAbortController = null;
      }
      state.messages = [];
      state.before = undefined;
      state.hasMore = true;
      state.loading = false;
      state.loadingMore = false;
      state.conversations = {};
    },
    resetUserStatus: (state) => {
      state.userStatus = null;
      state.checkingStatus = false;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchAvailableUsers.fulfilled, (state, action) => {
        state.availableUsers = action.payload;
      })
      .addCase(fetchAvailableUsers.rejected, (state) => {
        state.availableUsers = [];
      })
      .addCase(fetchMessages.pending, (state, action) => {
        const { userId, replace } = action.meta.arg;
        if (state.selectedUser?._id !== userId) return;
        if (replace) {
          if (!state.conversations[userId]?.loaded) {
            state.loading = true;
          }
        } else {
          state.loadingMore = true;
        }
      })
      .addCase(fetchMessages.fulfilled, (state, action) => {
        const { messages, hasMore, oldestTimestamp, replace, targetUserId } =
          action.payload;
        const nextBefore = oldestTimestamp === null ? undefined : oldestTimestamp;

        const prevCached = state.conversations[targetUserId];
        const nextMessages = replace
          ? messages
          : [...messages, ...(prevCached?.messages || [])];

        // Luôn lưu cache đúng vào key targetUserId
        state.conversations[targetUserId] = {
          messages: nextMessages,
          before: nextBefore,
          hasMore,
          loaded: true,
        };

        // STRICT GUARD: Chỉ cập nhật UI đang hiển thị nếu vẫn đang chọn đúng user này
        if (state.selectedUser?._id === targetUserId) {
          state.messages = nextMessages;
          state.before = nextBefore;
          state.hasMore = hasMore;
          state.loading = false;
          state.loadingMore = false;
          state.lastFetchedUserId = targetUserId;
        }
      })
      .addCase(fetchMessages.rejected, (state, action) => {
        const payload = action.payload as
          | { aborted?: boolean; targetUserId?: string }
          | undefined;
        const targetUserId = payload?.targetUserId || action.meta.arg.userId;

        if (state.selectedUser?._id === targetUserId) {
          state.loading = false;
          state.loadingMore = false;
        }
      })
      .addCase(checkOnline.pending, (state) => {
        state.checkingStatus = true;
      })
      .addCase(checkOnline.fulfilled, (state, action) => {
        state.userStatus = action.payload;
        state.checkingStatus = false;
      })
      .addCase(checkOnline.rejected, (state) => {
        state.userStatus = null;
        state.checkingStatus = false;
      });
  },
});

export const {
  setSelectedUser,
  markConversationEmpty,
  setMessage,
  addMessage,
  setShowMainChat,
  setInCall,
  setIncoming,
  addCallHistory,
  clearActiveConversation,
  resetMessagesState,
  resetUserStatus,
  setReplyTo,
  clearReplyTo,
  setMessages,
} = messengerSlice.actions;

export default messengerSlice.reducer;
