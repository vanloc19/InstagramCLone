import { create } from 'zustand';
import { getGroups, getGroup, getGroupMessages, markGroupRead, type GroupConversation, type GroupMessage } from '@/server/groups';

type Conversation = { messages: GroupMessage[]; hasMore: boolean; nextCursor: string | null };
type State = { groups: GroupConversation[]; conversations: Record<string, Conversation>; error: string; loaded: boolean };
export const useGroupStore = create<State>(() => ({ groups: [], conversations: {}, error: '', loaded: false }));
let listRequest: Promise<void> | undefined;
const requests = new Map<string, Promise<void>>();
export const updateGroup = (group: GroupConversation) => useGroupStore.setState(state => ({ groups: [group, ...state.groups.filter(g => g._id !== group._id)] }));
export function loadGroups() {
  if (listRequest) return listRequest;
  listRequest = getGroups().then(({ groups }) => { useGroupStore.setState({ groups, loaded: true, error: '' }); }).catch(error => { useGroupStore.setState({ error: error.message }); }).finally(() => { listRequest = undefined; });
  return listRequest;
}
export function loadGroup(id: string) {
  if (useGroupStore.getState().conversations[id]) return Promise.resolve();
  if (requests.has(id)) return requests.get(id)!;
  const request = Promise.all([getGroup(id), getGroupMessages(id)]).then(([detail, page]) => {
    updateGroup(detail.group);
    useGroupStore.setState(state => {
      const arrived = state.conversations[id]?.messages || [];
      return { conversations: { ...state.conversations, [id]: { ...page, messages: [...page.messages, ...arrived.filter(m => !page.messages.some(p => p._id === m._id))] } } };
    });
  }).finally(() => { requests.delete(id); });
  requests.set(id, request);
  return request;
}
export function receiveGroupMessage({ groupId, message }: { groupId: string; message: GroupMessage }) {
  useGroupStore.setState(state => {
    const current = state.conversations[groupId];
    const duplicate = current?.messages.some(m => m._id === message._id);
    const ownId = localStorage.getItem('id');
    return {
      groups: state.groups.map(group => group._id === groupId ? { ...group, lastMessage: message, updatedAt: message.createdAt, unreadCount: group.unreadCount + (!duplicate && message.sender._id !== ownId ? 1 : 0) } : group).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
      conversations: current ? { ...state.conversations, [groupId]: { ...current, messages: duplicate ? current.messages : [...current.messages, message] } } : state.conversations,
    };
  });
}
export function receiveGroupRead({ groupId, userId, throughMessageId }: { groupId: string; userId: string; throughMessageId: string }) {
  useGroupStore.setState(state => {
    const current = state.conversations[groupId];
    const through = current?.messages.findIndex(m => m._id === throughMessageId) ?? -1;
    return {
      groups: userId === localStorage.getItem('id') ? state.groups.map(group => group._id === groupId ? { ...group, unreadCount: 0 } : group) : state.groups,
      conversations: current && through >= 0 ? { ...state.conversations, [groupId]: { ...current, messages: current.messages.map((m, i) => i <= through && !m.readBy.includes(userId) ? { ...m, readBy: [...m.readBy, userId] } : m) } } : state.conversations,
    };
  });
}
export function prependGroupMessages(id: string, page: Conversation) {
  useGroupStore.setState(state => {
    const current = state.conversations[id];
    return { conversations: { ...state.conversations, [id]: { ...page, messages: [...page.messages, ...(current?.messages || []).filter(m => !page.messages.some(p => p._id === m._id))] } } };
  });
}
const reading = new Map<string, string>();
export async function readGroup(id: string, messageId: string) {
  const userId = localStorage.getItem('id');
  if (!userId || reading.get(id) === messageId) return;
  const message = useGroupStore.getState().conversations[id]?.messages.find(m => m._id === messageId);
  if (message?.readBy.includes(userId)) return;
  reading.set(id, messageId);
  try { await markGroupRead(id, messageId); receiveGroupRead({ groupId: id, userId, throughMessageId: messageId }); }
  finally { if (reading.get(id) === messageId) reading.delete(id); }
}
export function clearGroupCache() {
  useGroupStore.setState({ groups: [], conversations: {}, loaded: false, error: '' });
  reading.clear();
}
