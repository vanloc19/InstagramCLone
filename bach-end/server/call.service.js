import User from '../models/user.model.js';
import { randomUUID } from 'node:crypto';
import { authenticateGroupSocket, emitGroupUsers, groupError, validId } from './groupAuth.js';

const directSessions = new Map();
function currentDirect(id) {
  const session = directSessions.get(id);
  if (session && session.expiresAt <= Date.now()) { directSessions.delete(id);return null; }
  return session;
}
export function requireDirectSession(id, userId) {
  const session = currentDirect(id);
  if (!session) throw groupError(404, 'Không tìm thấy cuộc gọi trực tiếp');
  if (!session.users.includes(userId)) throw groupError(403, 'Bạn không tham gia cuộc gọi này');
  if (!session.active) throw groupError(409, 'Cuộc gọi chưa được chấp nhận');
  return session;
}
async function verified(socket) {
  try { return await authenticateGroupSocket(socket); } catch { return null; }
}
export function retireDirectSession(id) { directSessions.delete(id); }
export const handleCall = (socket, io, onlineUsers) => {
  const ownedDirectSessions = new Set();
  socket.on('disconnect', () => { for (const id of ownedDirectSessions) directSessions.delete(id); });
  socket.on('direct:session', async (payload, ack) => {
    try {
      const user = await authenticateGroupSocket(socket);
      const peerId = validId(payload?.peerId);
      const session = [...directSessions.keys()].map(currentDirect).find(session => session?.active && session.users.includes(String(user._id)) && session.users.includes(peerId) && peerId !== String(user._id));
      if (!session) throw groupError(404, 'Không có cuộc gọi trực tiếp đang hoạt động');
      ownedDirectSessions.add(session.callId);
      if (typeof ack === 'function') ack({ ok: true, directCallId: session.callId });
    } catch (error) { if (typeof ack === 'function') ack({ ok: false, message: error.status ? error.message : 'Không thể xác thực cuộc gọi' }); }
  });
  // Khi user gọi cho người khác
  socket.on('callUser', async ({ callerId, calleeId, callType }) => {
    const authenticated = await verified(socket);
    if (authenticated) callerId = String(authenticated._id);
    if (typeof calleeId !== 'string' || !/^[a-f\d]{24}$/i.test(calleeId)) return;
    let directCallId;
    if (authenticated && callerId !== calleeId && ['audio', 'video'].includes(callType)) {
      for (const id of directSessions.keys()) currentDirect(id);
      if ([...directSessions.values()].some(session => session.users.includes(callerId) || session.users.includes(calleeId))) return;
      directCallId = randomUUID();
      directSessions.set(directCallId, { callId: directCallId, users: [callerId, calleeId], type: callType, active: false, expiresAt: Date.now() + 45000 });
      emitGroupUsers([callerId], 'direct:created', { directCallId });
    }
    // Lấy thông tin user gọi
    const caller = authenticated || await User.findById(callerId).select('username fullName profilePicture');
    // Gửi sự kiện "incomingCall" cho người nhận (callee) kèm username
    const incoming = {
      callerId,
      directCallId,
      callType,
      callerName: caller?.username || 'Người lạ',
      callerProfilePicture: caller?.profilePicture || '',
    };
    if (authenticated) emitGroupUsers([calleeId], 'incomingCall', incoming);
    else io.to(calleeId).emit('incomingCall', incoming);
  });

  // Khi người nhận đồng ý cuộc gọi
  socket.on('acceptCall', async ({ callerId, calleeId, directCallId }) => {
    const authenticated = await verified(socket);
    if (authenticated) {
      calleeId = String(authenticated._id);
      const session = directCallId ? currentDirect(directCallId) : [...directSessions.keys()].map(currentDirect).find(session => session && !session.active && session.users[0] === callerId && session.users[1] === calleeId);
      if (session && session.users[0] === callerId && session.users[1] === calleeId) {
        session.active = true;
        // ponytail: authenticated direct sessions last at most 24 hours; add heartbeat renewal for longer calls.
        session.expiresAt = Date.now() + 24 * 60 * 60 * 1000;
        directCallId = session.callId;
      } else directCallId = undefined;
    }
    // Gửi cho người gọi biết là người nhận đã đồng ý
    if (authenticated && directCallId) emitGroupUsers([callerId], 'callAccepted', { calleeId, directCallId });
    else io.to(callerId).emit('callAccepted', { calleeId });
  });

  // Khi người nhận từ chối cuộc gọi
  socket.on('rejectCall', async ({ callerId, calleeId }) => {
    const authenticated = await verified(socket);
    if (authenticated) {
      calleeId = String(authenticated._id);
      for (const [id, session] of directSessions) if (!session.active && session.users[0] === callerId && session.users[1] === calleeId) directSessions.delete(id);
    }
    io.to(callerId).emit('callRejected', { calleeId });
  });

  // Khi user nhận cuộc gọi và gửi tín hiệu trả lời
  socket.on('answerCall', ({ to, from, signal }) => {
    io.to(to).emit('callAnswered', { from, signal });
  });

  // Khi user gửi ICE candidate
  socket.on('iceCandidate', ({ to, candidate }) => {
    io.to(to).emit('iceCandidate', { from: socket.userId, candidate });
  });

  // Khi user hủy cuộc gọi
  socket.on('endCall', async ({ to, from, callerId, calleeId, endedBy }) => {
    const authenticated = await verified(socket);
    from = authenticated ? String(authenticated._id) : (from || endedBy || callerId);
    to = to || (callerId === from ? calleeId : callerId);
    if (typeof from !== 'string' || typeof to !== 'string') return;
    if (authenticated) {
      for (const [id, session] of directSessions) if (session.users.includes(from) && session.users.includes(to)) directSessions.delete(id);
      emitGroupUsers([to], 'callEnded', { from });
    } else io.to(to).emit('callEnded', { from });
  });

  // Khi user gửi offer
  socket.on('webrtc-offer', ({ to, from, offer }) => {
    const receiverSockets = onlineUsers.get(to);
    if (receiverSockets) {
      receiverSockets.forEach(socketId => {
        io.to(socketId).emit('webrtc-offer', { from, offer });
      });
    }
  });

  // Khi user gửi answer
  socket.on('webrtc-answer', ({ to, from, answer }) => {
    const receiverSockets = onlineUsers.get(to);
    if (receiverSockets) {
      receiverSockets.forEach(socketId => {
        io.to(socketId).emit('webrtc-answer', { from, answer });
      });
    }
  });

  // Khi user gửi ICE candidate
  socket.on('webrtc-ice-candidate', ({ to, from, candidate }) => {
    const receiverSockets = onlineUsers.get(to);
    if (receiverSockets) {
      receiverSockets.forEach(socketId => {
        io.to(socketId).emit('webrtc-ice-candidate', { from, candidate });
      });
    }
  });
};