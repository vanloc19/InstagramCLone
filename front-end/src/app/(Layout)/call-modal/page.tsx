"use client";

import { useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { socketService } from '@/server/socket';
import { setInCall } from '@/store/messengerSlice';
import { useAppDispatch } from '@/store/hooks';
import { useUser } from '@/app/hooks/useUser';
import CallModal from '@/components/Modal/Call_Messenger/CallModal';
import GroupCall from '@/components/GroupCall';

export default function CallModalPage() {
  const { user } = useUser();
  const params = useSearchParams();
  const groupId = params.get('groupId');
  const callId = params.get('callId');
  const [ended, setEnded] = useState(false);
  const dispatch = useAppDispatch();
  const end = () => { dispatch(setInCall(false)); setEnded(true); window.close(); };
  useEffect(() => { document.title = groupId ? 'Cuộc gọi nhóm' : 'Cuộc gọi'; }, [groupId]);
  if (!user?._id) return <p>Đang tải thông tin người dùng…</p>;
  if (ended) return <p role="status">Cuộc gọi đã kết thúc. Bạn có thể đóng cửa sổ này.</p>;
  // Group routes never mount the legacy direct call context or its global teardown listeners.
  if (groupId || callId) return groupId && callId ? <GroupCall groupId={groupId} callId={callId} onEnd={end} /> : <p role="alert">Liên kết cuộc gọi không hợp lệ.</p>;
  return <DirectCall peerId={params.get('calleeId')} onEnd={end} />;
}

function DirectCall({ peerId, onEnd }: { peerId: string | null; onEnd: () => void }) {
  const [status, setStatus] = useState('');
  useEffect(() => {
    const socket = socketService.getSocket();
    const rejected = (data: { callerId?: string; calleeId?: string; from?: string }) => {
      if ([data.callerId, data.calleeId, data.from].includes(peerId || '')) setStatus('Cuộc gọi đã bị từ chối.');
    };
    const ended = (data: { from?: string; callerId?: string; calleeId?: string; endedBy?: string }) => {
      if ([data.from, data.callerId, data.calleeId, data.endedBy].includes(peerId || '')) setStatus('Cuộc gọi đã kết thúc.');
    };
    socket.on('callRejected', rejected); socket.on('callEnded', ended);
    return () => { socket.off('callRejected', rejected); socket.off('callEnded', ended); };
  }, [peerId]);
  if (!peerId) return <p role="alert">Thiếu người tham gia cuộc gọi.</p>;
  return <div className="fixed inset-0 bg-zinc-900">{status ? <div role="status" className="p-8 text-white">{status}<button onClick={onEnd}>Đóng</button></div> : <CallModal handleEndCall={onEnd} />}</div>;
}
