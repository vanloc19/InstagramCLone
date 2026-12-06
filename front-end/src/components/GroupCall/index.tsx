"use client";

import { useEffect, useRef, useState } from 'react';
import { Mic, MicOff, PhoneOff, UserPlus, Video, VideoOff } from 'lucide-react';
import { useUser } from '@/app/hooks/useUser';
import { socketService } from '@/server/socket';
import { addGroupMembers, getActiveGroupCall, getGroup, inviteGroupCall, type CallParticipant, type GroupCall as Call } from '@/server/groups';
import { Mesh, type Signal } from './call';
import InvitePeople from './InvitePeople';
import styles from './GroupCall.module.scss';

function Tile({ participant, stream, local }: { participant: CallParticipant; stream?: MediaStream; local: boolean }) {
  const ref = useRef<HTMLVideoElement>(null);
  const [blocked, setBlocked] = useState(false);
  useEffect(() => {
    const video = ref.current;
    if (!video) return;
    video.srcObject = stream || null;
    if (stream) void video.play().catch(() => setBlocked(true));
    return () => { video.srcObject = null; };
  }, [stream]);
  return <div className={styles.tile}>
    <video ref={ref} autoPlay playsInline muted={local} className={participant.videoOff ? styles.hiddenVideo : ''} />
    {(participant.videoOff || !stream) && <div className={styles.avatar}>
      {participant.user.profilePicture ? <img src={participant.user.profilePicture} alt="" /> : participant.user.username.slice(0, 1).toUpperCase()}
    </div>}
    <span>{participant.user.username}{local ? ' (Bạn)' : ''} {participant.micMuted && <MicOff size={16} aria-label="Đã tắt mic" />}</span>
    {blocked && <button onClick={() => { void ref.current?.play().then(() => setBlocked(false)); }}>Phát âm thanh</button>}
  </div>;
}

export default function GroupCall({ callId, groupId, onEnd }: { callId: string; groupId: string; onEnd: () => void }) {
  const { user } = useUser();
  const self = user?._id;
  const [call, setCall] = useState<Call | null>(null);
  const [streams, setStreams] = useState<Record<string, MediaStream>>({});
  const [error, setError] = useState('');
  const [status, setStatus] = useState('Đang xin quyền thiết bị…');
  const [muted, setMuted] = useState(false);
  const [videoOff, setVideoOff] = useState(true);
  const [invite, setInvite] = useState(false);
  const [reconnect, setReconnect] = useState(0);
  const [disconnected, setDisconnected] = useState(false);
  const stream = useRef<MediaStream | null>(null);
  const mesh = useRef<Mesh | null>(null);
  const stop = useRef<() => void>(() => {});
  const toggling = useRef(false);

  useEffect(() => {
    if (!self) return;
    let cancelled = false;
    let joined = false;
    let attempted = false;
    let work = Promise.resolve();
    const earlySignals: (Signal & { callId: string; from: string })[] = [];
    const socket = socketService.getSocket();
    const release = () => {
      if (attempted && socket.connected) socket.emit('group:call-leave', { callId });
      attempted = false; joined = false;
      mesh.current?.close(); mesh.current = null;
      stream.current?.getTracks().forEach(track => track.stop()); stream.current = null;
    };
    stop.current = release;
    const report = (e: unknown) => { if (!cancelled) setError(e instanceof Error ? e.message : 'Không thể kết nối cuộc gọi.'); };
    const update = (value: Call) => {
      if (value.callId !== callId || value.groupId !== groupId || cancelled) return;
      setCall(value);
      if (joined) work = work.then(async () => { if (!cancelled) await mesh.current?.update(value.participants.map(p => p.user._id)); }).catch(report);
    };
    const signal = (value: Signal & { callId: string; from: string }) => {
      if (value.callId !== callId || cancelled) return;
      if (!joined) { if (earlySignals.length < 256) earlySignals.push(value); return; }
      work = work.then(async () => { if (!cancelled) await mesh.current?.signal(value.from, value); }).catch(report);
    };
    const ended = (value: { callId: string }) => { if (value.callId === callId) { cancelled = true; release(); setStatus('Cuộc gọi đã kết thúc.'); setDisconnected(true); } };
    const lost = () => { cancelled = true; release(); setDisconnected(true); setStatus('Mất kết nối. Nhấn Kết nối lại để tham gia lại.'); };
    const unload = () => release();
    const updated = ({ call: value }: { call: Call }) => update(value);
    socket.on('group:call-updated', updated);
    socket.on('group:call-signal', signal);
    socket.on('group:call-ended', ended);
    socket.on('disconnect', lost);
    window.addEventListener('beforeunload', unload);
    setError(''); setDisconnected(false); setStreams({});
    void (async () => {
      try {
        const { call: active } = await getActiveGroupCall(groupId);
        if (!active || active.callId !== callId) throw new Error('Cuộc gọi không còn hoạt động.');
        if (cancelled) return;
        setCall(active);
        const local = await navigator.mediaDevices.getUserMedia({ audio: true, video: active.type === 'video' });
        if (cancelled) { local.getTracks().forEach(track => track.stop()); return; }
        stream.current = local; setVideoOff(active.type !== 'video'); setMuted(false);
        setStreams({ [self]: local });
        const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/ice-token`);
        if (!response.ok) throw new Error('Không thể lấy cấu hình kết nối.');
        const config = await response.json();
        if (cancelled) return;
        mesh.current = new Mesh(self, local, () => new RTCPeerConnection({ iceServers: config.iceServers }), (to, payload) => {
          socket.emit('group:call-signal', { callId, to, ...payload });
        }, (id, remote) => { if (!cancelled) setStreams(old => { const next = { ...old }; if (remote) next[id] = remote; else delete next[id]; return next; }); }, report);
        if (!socket.connected) throw new Error('Mất kết nối máy chủ. Hãy kết nối lại.');
        attempted = true;
        const value = await new Promise<Call>((resolve, reject) => {
          socket.timeout(10000).emit('group:call-join', { callId }, (timeout: Error | null, result: { ok: boolean; call?: Call; message?: string }) => {
            if (timeout || !result?.ok || !result.call) reject(new Error(result?.message || 'Không thể tham gia cuộc gọi.'));
            else resolve(result.call);
          });
        });
        if (cancelled) { if (socket.connected) socket.emit('group:call-leave', { callId }); release(); return; }
        joined = true; update(value);
        earlySignals.splice(0).forEach(signal);
        setStatus('Đã tham gia cuộc gọi');
      } catch (e) {
        report(e); release(); setDisconnected(true);
        if (!cancelled && socket.connected) socket.emit('group:call-decline', { callId });
      }
    })();
    return () => {
      cancelled = true; release();
      socket.off('group:call-updated', updated); socket.off('group:call-signal', signal);
      socket.off('group:call-ended', ended); socket.off('disconnect', lost);
      window.removeEventListener('beforeunload', unload);
    };
  }, [callId, groupId, self, reconnect]);

  const publish = (micMuted: boolean, off: boolean) => socketService.getSocket().emit('group:call-state', { callId, micMuted, videoOff: off });
  const toggleVideo = async () => {
    if (!stream.current || toggling.current) return;
    toggling.current = true;
    const local = stream.current;
    try {
      if (!local.getVideoTracks().length) {
        const camera = await navigator.mediaDevices.getUserMedia({ video: true });
        if (stream.current !== local) { camera.getTracks().forEach(t => t.stop()); return; }
        const track = camera.getVideoTracks()[0];
        try { await mesh.current?.video(track); local.addTrack(track); } catch (e) { camera.getTracks().forEach(t => t.stop()); throw e; }
        setVideoOff(false); publish(muted, false);
        setStreams(old => ({ ...old, [self!]: new MediaStream(local.getTracks()) }));
      } else {
        local.getVideoTracks().forEach(t => { t.enabled = videoOff; });
        setVideoOff(!videoOff); publish(muted, !videoOff);
      }
    } catch (e) { setError(e instanceof Error ? e.message : 'Không thể bật camera.'); }
    finally { toggling.current = false; }
  };
  const participants = call?.participants || [];
  return <main className={styles.call}>
    <header><h1>{call?.groupName || 'Cuộc gọi nhóm'}</h1><p>{status} · {participants.length}/6</p></header>
    {error && <p role="alert" className={styles.error}>{error}</p>}
    <div className={styles.grid}>{participants.map(p => <Tile key={p.user._id} participant={p.user._id === self ? { ...p, micMuted: muted, videoOff } : p} stream={streams[p.user._id]} local={p.user._id === self} />)}</div>
    <div className={styles.controls}>
      {disconnected ? <button onClick={() => setReconnect(n => n + 1)}>Kết nối lại</button> : <>
        <button aria-label={muted ? 'Bật mic' : 'Tắt mic'} aria-pressed={muted} onClick={() => { if (!stream.current) return; stream.current.getAudioTracks().forEach(t => { t.enabled = muted; }); setMuted(!muted); publish(!muted, videoOff); }}>{muted ? <MicOff /> : <Mic />}</button>
        <button aria-label={videoOff ? 'Bật camera' : 'Tắt camera'} aria-pressed={!videoOff} onClick={toggleVideo}>{videoOff ? <VideoOff /> : <Video />}</button>
        <button aria-label="Thêm người" disabled={participants.length >= 6} onClick={() => setInvite(true)}><UserPlus /></button>
      </>}
      <button className={styles.hangup} aria-label="Rời cuộc gọi" onClick={() => { stop.current(); onEnd(); }}><PhoneOff /></button>
    </div>
    {invite && <InvitePeople excluded={participants.map(p => p.user._id)} max={6 - participants.length} onClose={() => setInvite(false)} onInvite={async ids => {
      const { group } = await getGroup(groupId);
      const additions = ids.filter(id => !group.members.some(m => m._id === id));
      if (additions.length) await addGroupMembers(groupId, additions);
      await inviteGroupCall(groupId, callId, ids);
    }} />}
  </main>;
}
