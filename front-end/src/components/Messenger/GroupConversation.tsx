"use client";
import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, Phone, Video, UserPlus, X, Info } from 'lucide-react';
import type { Message } from '@/types/user.type';
import MessageList from './MessageList';
import { addGroupMembers, getGroupMessages, sendGroupMessage, startGroupCall, renameGroup, type GroupConversation as Group, type GroupMember } from '@/server/groups';
import { useGroupStore, loadGroup, receiveGroupMessage, prependGroupMessages, readGroup } from '@/store/groups';
import { sentDraft, type GroupDraft } from './groupDraft';
import MessageInput from './MessageInput';
import GroupPicker from './GroupPicker';
import GroupAvatar from './GroupAvatar';
import messenger from './Messenger.module.scss';
import styles from './GroupConversation.module.scss';
export type { GroupDraft } from './groupDraft';

export default function GroupConversation({ groupId, users, onBack, preview = false, drafts, onUpdated }: { groupId: string; users: GroupMember[]; onBack: () => void; preview?: boolean; drafts: React.MutableRefObject<Record<string, GroupDraft>>; onUpdated: (group: Group) => void }) {
  const group = useGroupStore(state => state.groups.find(g => g._id === groupId));
  const conversation = useGroupStore(state => state.conversations[groupId]);
  const messages = conversation?.messages;
  const displayMessages = useMemo(() => (messages || []).map((m): Message => ({
    id: m._id, _id: m._id, content: m.text, message: m.text,
    senderId: m.sender._id, receiverId: groupId,
    read: m.readBy.length > 1, createdAt: m.createdAt, updatedAt: m.createdAt,
    mediaUrl: m.mediaUrl, mediaType: m.mediaType, replyTo: m.replyTo?._id,
  })), [messages, groupId]);
  const replyMessages = useMemo(() => [...displayMessages, ...(messages || []).flatMap(m => m.replyTo && !displayMessages.some(item => item._id === m.replyTo?._id) ? [{
    id: m.replyTo._id, _id: m.replyTo._id, content: m.replyTo.text, message: m.replyTo.text,
    senderId: m.replyTo.sender._id, receiverId: groupId, read: false, createdAt: '', updatedAt: '',
  }] : [])], [displayMessages, messages, groupId]);
  const [draft, setDraft] = useState(drafts.current[groupId]?.text || '');
  const [file, setFile] = useState<File | undefined>(drafts.current[groupId]?.file);
  const [reply, setReply] = useState(drafts.current[groupId]?.reply);
  const [filePreview, setFilePreview] = useState<string | null>(null);
  const [invite, setInvite] = useState(false);
  const [details, setDetails] = useState(false);
  const [name, setName] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(!conversation);
  const [sending, setSending] = useState(false);
  const [paging, setPaging] = useState(false);
  const [retry, setRetry] = useState(0);
  const selection = useRef(groupId);
  const calling = useRef(false);
  const list = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const dialog = useRef<HTMLDivElement>(null);
  const ownId = typeof window !== 'undefined' ? localStorage.getItem('id') : '';
  useEffect(() => { drafts.current[groupId] = { text: draft, file, reply }; }, [draft, file, reply, groupId, drafts]);
  useEffect(() => {
    if (!file) { setFilePreview(null); return; }
    const url = URL.createObjectURL(file); setFilePreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);
  useEffect(() => {
    const sync = (event: Event) => { if ((event as CustomEvent<string>).detail !== groupId) return; const value = drafts.current[groupId]; setDraft(value?.text || ''); setFile(value?.file); setReply(value?.reply); };
    window.addEventListener('group:draft-sent', sync);
    return () => window.removeEventListener('group:draft-sent', sync);
  }, [groupId, drafts]);
  useEffect(() => {
    selection.current = groupId;
    let active = true;
    setError('');
    void loadGroup(groupId).catch(e => { if (active) setError(e.message); }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; selection.current = ''; };
  }, [groupId, retry]);
  useEffect(() => {
    if (!details) return;
    const previous = document.activeElement as HTMLElement | null;
    dialog.current?.querySelector<HTMLInputElement>('input')?.focus();
    return () => previous?.focus();
  }, [details]);
  const lastId = messages?.[messages.length - 1]?._id;
  useEffect(() => {
    if (!lastId) return;
    list.current?.scrollTo({ top: list.current.scrollHeight });
    void readGroup(groupId, lastId).catch(e => { if (selection.current === groupId) setError(e.message); });
  }, [lastId, groupId]);
  const send = async () => {
    if (sending || (!draft.trim() && !file)) return;
    const submitted = { text: draft, file, reply }; const target = groupId;
    setSending(true); setError('');
    try {
      const { message } = await sendGroupMessage(target, submitted.text, submitted.file, submitted.reply?._id);
      receiveGroupMessage({ groupId: target, message });
      drafts.current[target] = sentDraft(drafts.current[target] || submitted, submitted);
      window.dispatchEvent(new CustomEvent('group:draft-sent', { detail: target }));
    } catch (e) { if (selection.current === target) setError(e instanceof Error ? e.message : 'Gửi tin nhắn thất bại.'); }
    finally { if (selection.current === target) setSending(false); }
  };
  const older = async () => {
    if (!conversation?.nextCursor || paging) return;
    const target = groupId; const height = list.current?.scrollHeight || 0;
    setPaging(true);
    try { const page = await getGroupMessages(target, conversation.nextCursor); prependGroupMessages(target, page);
      if (selection.current === target) requestAnimationFrame(() => { if (list.current) list.current.scrollTop = list.current.scrollHeight - height; });
    } catch (e) { if (selection.current === target) setError(e instanceof Error ? e.message : 'Không thể tải tin nhắn.'); }
    finally { if (selection.current === target) setPaging(false); }
  };
  const call = async (type: 'audio' | 'video') => {
    if (calling.current) return;
    const popup = window.open('about:blank', '_blank', 'width=1100,height=760,resizable=yes');
    if (!popup) { setError('Hãy cho phép cửa sổ bật lên để bắt đầu cuộc gọi.'); return; }
    calling.current = true;
    try { const { call } = await startGroupCall(groupId, type, (group?.members || []).filter(m => m._id !== ownId).slice(0, 5).map(m => m._id));
      popup.location.href = `/call-modal?groupId=${encodeURIComponent(call.groupId)}&callId=${encodeURIComponent(call.callId)}`;
    } catch (e) { popup.close(); setError(e instanceof Error ? e.message : 'Không thể bắt đầu cuộc gọi.'); }
    finally { calling.current = false; }
  };
  const openDetails = () => { setName(group?.name || ''); setDetails(true); };
  return <section className={`${styles.conversation} ${preview ? styles.preview : ''}`} aria-label="Hội thoại nhóm">
    <header className={`flex justify-between items-center p-4 border-b border-[#222] bg-[#0f0f0f] ${messenger.chatHeader}`}>
      <div className="flex items-center min-w-0 flex-1">
        <button type="button" aria-label="Quay lại danh sách" className={preview ? 'mr-2' : styles.mobileBack} onClick={onBack}><ArrowLeft size={24}/></button>
        <button type="button" className="flex items-center min-w-0 text-left" onClick={openDetails} aria-label="Xem thành viên nhóm">
          <GroupAvatar members={(group?.members || []).filter(m => m._id !== ownId)} size={40}/>
          <span className="ml-4 min-w-0"><span className="block font-medium text-white truncate">{group?.name || 'Hội thoại nhóm'}</span><span className="block text-xs text-gray-400">{group ? `${group.members.length} thành viên` : 'Đang tải…'}</span></span>
        </button>
      </div>
      <div className="flex items-center gap-2 text-gray-300"><button type="button" aria-label="Gọi thoại nhóm" disabled={!group} onClick={() => call('audio')}><Phone size={21}/></button><button type="button" aria-label="Gọi video nhóm" disabled={!group} onClick={() => call('video')}><Video size={23}/></button><button type="button" aria-label="Thông tin nhóm" onClick={openDetails}><Info size={22}/></button></div>
    </header>
    {error && <div role="alert" className={styles.error}>{error} {!group && <button type="button" onClick={() => { setLoading(true); setRetry(x => x + 1); }}>Thử lại</button>}</div>}
    <div className={`flex-1 min-h-0 overflow-y-auto overflow-x-hidden p-4 bg-[#111] ${messenger.messages}`} ref={list}>
      {conversation?.hasMore && <button type="button" className={styles.load} disabled={paging} onClick={older}>{paging ? 'Đang tải…' : 'Tin nhắn trước'}</button>}
      {loading && !conversation && <p className={styles.empty}>Đang tải hội thoại…</p>}
      {!loading && group && !displayMessages.length && <p className={styles.empty}>Bắt đầu cuộc trò chuyện cùng nhóm.</p>}
      <MessageList messages={displayMessages} replyMessages={replyMessages} userId={ownId || ''} senders={group?.members || users} showNames preview={preview} onReply={id => setReply(messages?.find(m => m._id === id))}/>
    </div>
    <MessageInput message={draft} setMessage={setDraft} handleSendMessage={() => { void send(); }} handleKeyPress={e => { if (e.key === 'Enter' && !e.nativeEvent.isComposing) { e.preventDefault(); void send(); } }} inputLabel="Tin nhắn nhóm" replyTo={reply?._id} clearReplyTo={() => setReply(undefined)} messages={replyMessages} availableUsers={group?.members || users} userId={ownId || ''} replyToMediaType={reply?.mediaType} file={file || null} setFile={value => setFile(value || undefined)} filePreview={filePreview} setFilePreview={setFilePreview} fileInputRef={input}/>
    {details && group && <div className={styles.overlay} onMouseDown={e => { if (e.target === e.currentTarget && !saving) setDetails(false); }}>
      <div ref={dialog} role="dialog" aria-modal="true" aria-label="Thông tin nhóm" className={styles.picker} onKeyDown={e => {
        if (e.key === 'Escape' && !saving) setDetails(false);
        if (e.key !== 'Tab') return;
        const nodes = dialog.current?.querySelectorAll<HTMLElement>('button:not(:disabled),input');
        if (!nodes?.length) return;
        if (e.shiftKey && document.activeElement === nodes[0]) { e.preventDefault(); nodes[nodes.length - 1].focus(); }
        else if (!e.shiftKey && document.activeElement === nodes[nodes.length - 1]) { e.preventDefault(); nodes[0].focus(); }
      }}>
        <header><h2>Thông tin nhóm</h2><button type="button" aria-label="Đóng thông tin nhóm" disabled={saving} onClick={() => setDetails(false)}><X size={22}/></button></header>
        <form onSubmit={async e => { e.preventDefault(); if (saving || !name.trim()) return; setSaving(true); setError(''); try { const { group: next } = await renameGroup(groupId, name.trim()); onUpdated(next); } catch (e) { setError(e instanceof Error ? e.message : 'Không thể đổi tên nhóm.'); } finally { setSaving(false); } }}>
          <label className={styles.field}>Tên nhóm<input aria-label="Tên nhóm" maxLength={100} value={name} onChange={e => setName(e.target.value)}/></label>
          <button className={styles.primary} disabled={saving || !name.trim() || name.trim() === group.name}>{saving ? 'Đang lưu…' : 'Lưu tên nhóm'}</button>
        </form>
        <div className="flex justify-between items-center my-4"><h3>Thành viên ({group.members.length})</h3><button type="button" aria-label="Thêm thành viên" onClick={() => { setDetails(false); setInvite(true); }}><UserPlus size={20}/></button></div>
        <div className={styles.people}>{group.members.map(member => <div key={member._id} className="flex items-center gap-3 py-2"><GroupAvatar members={[member]} size={40}/><span>{member.username}{member._id === ownId ? ' (Bạn)' : ''}</span></div>)}</div>
        {error && <p role="alert" className={styles.error}>{error}</p>}
      </div>
    </div>}
    {invite && group && <GroupPicker preview={preview} users={users} excluded={group.members.map(m => m._id)} onClose={() => setInvite(false)} onSubmit={async ids => { const { group: next } = await addGroupMembers(groupId, ids); onUpdated(next); }}/ >}
  </section>;
}
