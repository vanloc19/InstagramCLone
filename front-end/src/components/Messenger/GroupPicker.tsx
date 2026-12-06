"use client";
import { useEffect, useRef, useState } from 'react';
import { X, Search, Check } from 'lucide-react';
import type { GroupMember } from '@/server/groups';
import styles from './GroupConversation.module.scss';
import GroupAvatar from './GroupAvatar';
import { formatMessageTime } from './messageTime';

type Props = { users: GroupMember[]; excluded?: string[]; title?: string; create?: boolean; preview?: boolean; onClose: () => void; onSubmit: (ids: string[], name: string) => Promise<void> };
export default function GroupPicker({ users, excluded = [], title = 'Thêm thành viên', create = false, preview = false, onClose, onSubmit }: Props) {
  const [query, setQuery] = useState('');
  const [name, setName] = useState('');
  const [ids, setIds] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const dialog = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    dialog.current?.querySelector<HTMLInputElement>('input')?.focus();
    return () => previous?.focus();
  }, []);
  const submit = async () => {
    if (busy || !ids.length || (create && !name.trim())) return;
    setBusy(true); setError('');
    try { await onSubmit(ids, name.trim()); onClose(); }
    catch (e) { setError(e instanceof Error ? e.message : 'Không thể thêm thành viên.'); }
    finally { setBusy(false); }
  };
  return <div className={preview ? `${styles.pickerPanel} ${styles.previewPicker}` : styles.overlay} onMouseDown={e => { if (e.target === e.currentTarget && !busy) onClose(); }}>
    <div ref={dialog} role="dialog" aria-modal="true" aria-label={title} className={`${styles.picker} ${preview ? styles.fullPicker : ''}`} onKeyDown={e => {
      if (e.key === 'Escape' && !busy) onClose();
      if (e.key !== 'Tab') return;
      const nodes = dialog.current?.querySelectorAll<HTMLElement>('button:not(:disabled),input');
      if (!nodes?.length) return;
      if (e.shiftKey && document.activeElement === nodes[0]) { e.preventDefault(); nodes[nodes.length - 1].focus(); }
      else if (!e.shiftKey && document.activeElement === nodes[nodes.length - 1]) { e.preventDefault(); nodes[0].focus(); }
    }}>
      <header><h2>{title}</h2><button type="button" aria-label="Đóng" onClick={onClose} disabled={busy}><X size={22}/></button></header>
      {create && <label className={styles.field}>Tên nhóm<input maxLength={100} value={name} onChange={e => setName(e.target.value)} placeholder="Đặt tên cho nhóm"/></label>}
      <label className={styles.search}><Search size={18}/><input aria-label="Tìm thành viên" placeholder="Tìm người bạn muốn mời" value={query} onChange={e => setQuery(e.target.value)}/></label>
      <p className={styles.notice}>Thành viên mới sẽ xem được lịch sử trò chuyện của nhóm.</p>
      <div className={styles.people}>{users.filter(u => !excluded.includes(u._id) && u.username.toLocaleLowerCase().includes(query.toLocaleLowerCase())).map(u => <button type="button" key={u._id} aria-pressed={ids.includes(u._id)} onClick={() => setIds(current => current.includes(u._id) ? current.filter(id => id !== u._id) : [...current, u._id])}>
        <GroupAvatar members={[u]} size={48}/><span className="min-w-0 flex-1"><span className="block truncate">{u.username}</span>{(u.isOnline || u.lastActive || u.lastOnline) && <span className="block text-xs text-gray-400 mt-1">{u.isOnline ? 'Đang hoạt động' : `Hoạt động ${formatMessageTime(String(u.lastActive || u.lastOnline))}`}</span>}</span><span className={styles.check}>{ids.includes(u._id) && <Check size={17}/>}</span>
      </button>)}</div>
      {error && <p role="alert" className={styles.error}>{error}</p>}
      <button type="button" className={styles.primary} disabled={busy || !ids.length || (create && !name.trim())} onClick={submit}>{busy ? 'Đang xử lý…' : `${create ? 'Tạo nhóm' : 'Thêm vào nhóm'}${ids.length ? ` (${ids.length})` : ''}`}</button>
    </div>
  </div>;
}
