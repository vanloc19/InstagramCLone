"use client";

import { useEffect, useRef, useState } from 'react';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { socketService } from '@/server/socket';
import { setIncoming, fetchAvailableUsers, setInCall } from '@/store/messengerSlice';
import { getUser } from '@/server/user';
import type { GroupCall, GroupMember } from '@/server/groups';
import { openGroupCall } from '@/components/GroupCall/call';
import IncomingCall from './IncomingCall';

type Invitation = { callerId: string; callType: 'audio' | 'video'; caller?: GroupMember; directCallId?: string; call?: GroupCall };

export default function CallProvider({ userId }: { userId: string }) {
  const dispatch = useAppDispatch();
  const { availableUsers, inCall } = useAppSelector(state => state.messenger);
  const [incoming, setCurrent] = useState<Invitation | null>(null);
  const [metadata, setMetadata] = useState<GroupMember | null>(null);
  const [error, setError] = useState('');
  const ringtone = useRef<HTMLAudioElement>(null);
  const current = useRef<Invitation | null>(null);
  const busy = useRef(false);
  const popup = useRef<Window | null>(null);
  busy.current = inCall || !!(popup.current && !popup.current.closed);
  const clear = () => {
    current.current = null; setCurrent(null); setMetadata(null); setError(''); dispatch(setIncoming(null));
    if (ringtone.current) { ringtone.current.pause(); ringtone.current.currentTime = 0; }
  };
  useEffect(() => {
    const timer = window.setInterval(() => {
      if (popup.current?.closed) { popup.current = null; busy.current = false; dispatch(setInCall(false)); }
    }, 1000);
    return () => window.clearInterval(timer);
  }, [dispatch]);
  useEffect(() => { if (userId && !window.location.pathname.includes('call-modal')) dispatch(fetchAvailableUsers()); }, [dispatch, userId]);
  useEffect(() => {
    if (!userId || window.location.pathname.includes('call-modal')) return;
    const socket = socketService.initSocket();
    if (!socket) return;
    socketService.registerUser(userId);
    const receive = (data: Invitation) => {
      if (!data.callerId || !['audio', 'video'].includes(data.callType)) return;
      if (busy.current || current.current) {
        if (current.current?.call?.callId && current.current.call.callId === data.call?.callId) return;
        if (data.call) socket.emit('group:call-decline', { callId: data.call.callId });
        else socket.emit('rejectCall', { callerId: data.callerId, calleeId: userId, reason: 'Đang bận' });
        return;
      }
      current.current = data; setCurrent(data); setError('');
      if (!data.call) dispatch(setIncoming({ callerId: data.callerId, callType: data.callType }));
      void ringtone.current?.play().catch(() => {});
    };
    const direct = (data: Invitation) => receive(data);
    const group = ({ call, caller }: { call: GroupCall; caller: GroupMember }) => receive({ call, caller, callerId: caller._id, callType: call.type });
    const ended = (data: { from?: string; callerId?: string; endedBy?: string }) => {
      const value = current.current;
      if (value && !value.call && [data.from, data.callerId, data.endedBy].includes(value.callerId)) clear();
    };
    const groupEnded = ({ callId }: { callId: string }) => { if (current.current?.call?.callId === callId) clear(); };
    socket.on('incomingCall', direct); socket.on('group:call-incoming', group);
    socket.on('callEnded', ended); socket.on('group:call-ended', groupEnded);
    return () => {
      socket.off('incomingCall', direct); socket.off('group:call-incoming', group);
      socket.off('callEnded', ended); socket.off('group:call-ended', groupEnded);
      ringtone.current?.pause();
    };
    // Listener identity is stable; mutable refs carry current invitation/busy state.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId, dispatch]);
  useEffect(() => {
    if (!incoming) return;
    let active = true;
    if (!incoming.caller && !availableUsers.some(u => u._id === incoming.callerId)) {
      void getUser(incoming.callerId).then(data => { if (active && data.user) setMetadata({ _id: incoming.callerId, username: data.user.username, profilePicture: data.user.profilePicture }); }).catch(() => {});
    }
    const timer = window.setTimeout(() => {
      const socket = socketService.getSocket();
      if (incoming.call) socket.emit('group:call-decline', { callId: incoming.call.callId });
      else socket.emit('rejectCall', { callerId: incoming.callerId, calleeId: userId, reason: 'Không trả lời' });
      clear();
    }, 45000);
    return () => { active = false; window.clearTimeout(timer); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [incoming, userId]);
  const reject = () => {
    if (!incoming) return;
    const socket = socketService.getSocket();
    if (incoming.call) socket.emit('group:call-decline', { callId: incoming.call.callId });
    else socket.emit('rejectCall', { callerId: incoming.callerId, calleeId: userId, reason: 'Người dùng đã từ chối cuộc gọi' });
    clear();
  };
  const accept = () => {
    if (!incoming || busy.current) return;
    const socket = socketService.getSocket();
    if (!socket.connected) { setError('Mất kết nối. Vui lòng thử lại.'); return; }
    const child = incoming.call ? openGroupCall(incoming.call) : window.open(`/call-modal?${new URLSearchParams({ userId, calleeId: incoming.callerId, callType: incoming.callType, role: 'receiver', ...(incoming.directCallId ? { directCallId: incoming.directCallId } : {}) })}`, 'CallWindow', 'width=1100,height=760,resizable=yes');
    if (!child) { setError('Trình duyệt đã chặn cửa sổ cuộc gọi. Hãy cho phép cửa sổ bật lên rồi thử lại.'); return; }
    popup.current = child; busy.current = true;
    if (!incoming.call) socket.emit('acceptCall', { callerId: incoming.callerId, calleeId: userId, directCallId: incoming.directCallId });
    dispatch(setInCall(true));
    child.addEventListener('beforeunload', () => { busy.current = false; dispatch(setInCall(false)); });
    clear();
  };
  const caller = incoming?.caller || availableUsers.find(u => u._id === incoming?.callerId) || metadata || { _id: incoming?.callerId || '', username: 'Người dùng' };
  return <><audio ref={ringtone} src="/RingTone.mp3" loop />{incoming && <IncomingCall caller={caller} groupName={incoming.call?.groupName} type={incoming.callType} onAccept={accept} onReject={reject} error={error} />}</>;
}
