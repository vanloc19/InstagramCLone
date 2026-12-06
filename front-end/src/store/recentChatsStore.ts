import { create } from "zustand";
import { RecentChat } from "@/server/messenger";

interface RecentChatsState {
  recentChats: RecentChat[];
  hasLoaded: boolean;
  setRecentChats: (chats: RecentChat[]) => void;
  setHasLoaded: (loaded: boolean) => void;
  updateRecentChat: (chat: RecentChat) => void;
  clearRecentChats: () => void;
}

export const useRecentChatsStore = create<RecentChatsState>((set) => ({
  recentChats: [],
  hasLoaded: false,
  setRecentChats: (chats) => set({ recentChats: chats, hasLoaded: true }),
  setHasLoaded: (loaded) => set({ hasLoaded: loaded }),
  updateRecentChat: (chat) =>
    set((state) => {
      const idx = state.recentChats.findIndex(
        (c) => c.user._id === chat.user._id
      );
      if (idx !== -1) {
        const updated = [...state.recentChats];
        updated[idx] = chat;
        const [item] = updated.splice(idx, 1);
        return { recentChats: [item, ...updated] };
      } else {
        return { recentChats: [chat, ...state.recentChats] };
      }
    }),
  clearRecentChats: () => set({ recentChats: [], hasLoaded: false }),
}));
