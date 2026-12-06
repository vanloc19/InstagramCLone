export type Signal = { description?: RTCSessionDescriptionInit; candidate?: RTCIceCandidateInit };

type PeerState = { pc: RTCPeerConnection; candidates: RTCIceCandidateInit[]; work: Promise<void>; makingOffer: boolean };

// ponytail: six-person mesh only; use an SFU before increasing the room limit.
export class Mesh {
  private peers = new Map<string, PeerState>();
  private roster = new Set<string>();
  constructor(
    private self: string,
    private stream: MediaStream,
    private create: () => RTCPeerConnection,
    private send: (to: string, signal: Signal) => void,
    private onStream: (id: string, stream: MediaStream | null) => void,
    private onError: (error: unknown) => void = () => {},
  ) {}
  async update(ids: string[]) {
    if (new Set(ids).size > 6) throw new Error('Cuộc gọi tối đa 6 người.');
    this.roster = new Set(ids);
    for (const [id, peer] of this.peers) {
      if (!this.roster.has(id)) {
        peer.pc.close(); this.peers.delete(id); this.onStream(id, null);
      }
    }
    for (const id of ids) {
      if (id === this.self || this.peers.has(id)) continue;
      const pc = this.create();
      const state: PeerState = { pc, candidates: [], work: Promise.resolve(), makingOffer: false };
      this.peers.set(id, state);
      this.stream.getTracks().forEach(track => pc.addTrack(track, this.stream));
      // Reserve video so an audio caller can enable camera without renegotiation.
      if (!this.stream.getVideoTracks?.().length && pc.addTransceiver) pc.addTransceiver('video', { direction: 'sendrecv' });
      pc.onicecandidate = event => { if (event.candidate) this.send(id, { candidate: event.candidate.toJSON() }); };
      const remote = new MediaStream();
      pc.ontrack = event => {
        if (!remote.getTracks().some(track => track.id === event.track.id)) remote.addTrack(event.track);
        this.onStream(id, remote);
      };
      pc.onconnectionstatechange = () => {
        if (pc.connectionState === 'failed') this.onError(new Error('Kết nối người tham gia thất bại. Hãy kết nối lại.'));
      };
      if (this.self < id) {
        state.work = state.work.then(async () => {
          if (pc.signalingState === 'closed') return;
          state.makingOffer = true;
          try {
            await pc.setLocalDescription(await pc.createOffer());
            this.send(id, { description: pc.localDescription!.toJSON?.() || pc.localDescription! });
          } finally { state.makingOffer = false; }
        });
        await state.work;
      }
    }
  }
  async signal(from: string, payload: Signal) {
    const peer = this.peers.get(from);
    if (!peer || !this.roster.has(from)) return;
    peer.work = peer.work.then(async () => {
      const { pc } = peer;
      if (pc.signalingState === 'closed') return;
      if (payload.description) {
        const collision = payload.description.type === 'offer' && (peer.makingOffer || pc.signalingState !== 'stable');
        if (collision && this.self < from) return;
        if (collision) await pc.setLocalDescription({ type: 'rollback' });
        await pc.setRemoteDescription(payload.description);
        for (const candidate of peer.candidates.splice(0)) await pc.addIceCandidate(candidate);
        if (payload.description.type === 'offer') {
          await pc.setLocalDescription(await pc.createAnswer());
          this.send(from, { description: pc.localDescription!.toJSON?.() || pc.localDescription! });
        }
      }
      if (payload.candidate) {
        if (pc.remoteDescription) await pc.addIceCandidate(payload.candidate);
        else if (peer.candidates.length < 256) peer.candidates.push(payload.candidate);
      }
    }).catch(error => { this.onError(error); });
    await peer.work;
  }
  async video(track: MediaStreamTrack) {
    await Promise.all([...this.peers.values()].map(({ pc }) => {
      const transceiver = pc.getTransceivers().find(t => t.receiver.track.kind === 'video');
      if (!transceiver) throw new Error('Không tìm thấy kênh camera. Hãy kết nối lại.');
      return transceiver.sender.replaceTrack(track);
    }));
  }
  close() {
    for (const [id, { pc }] of this.peers) { pc.close(); this.onStream(id, null); }
    this.peers.clear(); this.roster.clear();
  }
}

export function openGroupCall(call: { groupId: string; callId: string }, browser: Pick<Window, 'open'> = window) {
  return browser.open(`/call-modal?groupId=${encodeURIComponent(call.groupId)}&callId=${encodeURIComponent(call.callId)}`, `GroupCall-${call.callId}`, 'width=1100,height=760,resizable=yes');
}
