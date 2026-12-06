"use client";

import { useEffect, useId, useRef } from 'react';
import { Phone, PhoneOff, Video, UserRound } from 'lucide-react';
import type { GroupMember } from '@/server/groups';
import styles from './IncomingCall.module.scss';

export default function IncomingCall({ caller, groupName, type, onAccept, onReject, error }: {
  caller: GroupMember; groupName?: string; type: 'audio' | 'video'; onAccept: () => void; onReject: () => void; error?: string;
}) {
  const title = useId();
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    ref.current?.querySelector<HTMLButtonElement>('button')?.focus();
    return () => previous?.focus();
  }, []);
  return <div className={styles.overlay}>
    <div ref={ref} className={styles.card} role="dialog" aria-modal="true" aria-labelledby={title} onKeyDown={e => {
      if (e.key === 'Escape') { e.preventDefault(); onReject(); }
      if (e.key === 'Tab') {
        const buttons = ref.current?.querySelectorAll('button');
        if (!buttons?.length) return;
        if (e.shiftKey && document.activeElement === buttons[0]) { e.preventDefault(); buttons[buttons.length - 1].focus(); }
        if (!e.shiftKey && document.activeElement === buttons[buttons.length - 1]) { e.preventDefault(); buttons[0].focus(); }
      }
    }}>
      <p className={styles.eyebrow}>Cuộc gọi đến</p>
      <div className={styles.avatar}>{caller.profilePicture ? <img src={caller.profilePicture} alt="" /> : <UserRound size={48} />}</div>
      <h2 id={title}>{caller.username || 'Người dùng'}</h2>
      <p>{groupName ? `Nhóm ${groupName}` : 'Đang gọi cho bạn'}</p>
      <p className={styles.type}>{type === 'video' ? <Video size={16} /> : <Phone size={16} />} {type === 'video' ? 'Cuộc gọi video' : 'Cuộc gọi thoại'}</p>
      {error && <p role="alert" className={styles.error}>{error}</p>}
      <div className={styles.actions}>
        <button onClick={onReject}><span className={styles.reject}><PhoneOff /></span>Từ chối</button>
        <button onClick={onAccept}><span className={styles.accept}>{type === 'video' ? <Video /> : <Phone />}</span>Trả lời</button>
      </div>
    </div>
  </div>;
}
