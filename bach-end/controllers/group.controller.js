import fs from 'node:fs/promises';
import mongoose from 'mongoose';
import Group from '../models/groupConversation.model.js';
import Message from '../models/groupMessage.model.js';
import User from '../models/user.model.js';
import { uploadImage, uploadVideo } from '../utils/cloudinaryUpload.js';
import { validId, groupError, requireGroupMember, memberView, emitGroupUsers } from '../server/groupAuth.js';

const memberFields = 'username profilePicture';
const messagePopulate = [{ path: 'sender', select: memberFields }, { path: 'replyTo', select: 'text sender', populate: { path: 'sender', select: memberFields } }];
export function memberIds(value) {
  if (!Array.isArray(value) || value.length > 100) throw groupError(400, 'Danh sách thành viên không hợp lệ');
  return [...new Set(value.map(validId))];
}
async function existingUsers(ids) {
  const users = await User.find({ _id: { $in: ids } }).select(memberFields);
  if (users.length !== ids.length) throw groupError(400, 'Thành viên không tồn tại');
  return users;
}
function groupName(name) {
  if (typeof name !== 'string' || !name.trim() || name.trim().length > 100) throw groupError(400, 'Tên nhóm cần từ 1 đến 100 ký tự');
  return name.trim();
}
export const messageView = message => ({
  _id: String(message._id), conversationId: String(message.conversationId), sender: memberView(message.sender),
  text: message.text, mediaUrl: message.mediaUrl, mediaType: message.mediaType,
  replyTo: message.replyTo ? { _id: String(message.replyTo._id), text: message.replyTo.text, sender: memberView(message.replyTo.sender) } : undefined,
  readBy: (message.readBy || []).map(String), createdAt: message.createdAt,
});
async function groupView(group, userId) {
  const [lastMessage, unreadCount] = await Promise.all([
    Message.findOne({ conversationId: group._id }).sort({ createdAt: -1, _id: -1 }).populate(messagePopulate),
    Message.countDocuments({ conversationId: group._id, readBy: { $ne: userId } }),
  ]);
  return { _id: String(group._id), name: group.name, creator: String(group.creator), members: group.members.map(memberView), updatedAt: group.updatedAt, unreadCount, lastMessage: lastMessage ? messageView(lastMessage) : undefined };
}
async function publishGroup(group) {
  await Promise.all(group.members.map(async member => emitGroupUsers([member._id], 'group:updated', { group: await groupView(group, member._id) })));
}
const handler = run => async (req, res) => {
  try {
    if (!req.user?._id) throw groupError(401, 'Vui lòng đăng nhập');
    return await run(req, res);
  } catch (error) {
    return res.status(error.status || 500).json({ message: error.status ? error.message : 'Không thể xử lý yêu cầu nhóm' });
  } finally {
    if (req.file?.path) await fs.unlink(req.file.path).catch(() => {});
  }
};
export const authorizeGroup = async (req, res, next) => {
  try { await requireGroupMember(req.params.groupId, req.user._id); next(); }
  catch (error) { res.status(error.status || 500).json({ message: error.status ? error.message : 'Không thể kiểm tra nhóm' }); }
};
export const listGroups = handler(async (req, res) => {
  const groups = await Group.find({ members: req.user._id }).sort({ updatedAt: -1 }).populate('members', memberFields);
  res.json({ groups: await Promise.all(groups.map(group => groupView(group, req.user._id))) });
});
export const createGroup = handler(async (req, res) => {
  const name = groupName(req.body?.name);
  const ids = [...new Set([String(req.user._id), ...memberIds(req.body?.memberIds)])];
  if (ids.length < 2 || ids.length > 100) throw groupError(400, 'Nhóm cần từ 2 đến 100 thành viên');
  const users = await existingUsers(ids);
  const created = await Group.create({ name, creator: req.user._id, members: ids });
  const group = { _id: created._id, name, creator: req.user._id, members: users, updatedAt: created.updatedAt };
  await publishGroup(group);
  res.status(201).json({ group: await groupView(group, req.user._id) });
});
export const getGroup = handler(async (req, res) => res.json({ group: await groupView(await requireGroupMember(req.params.groupId, req.user._id), req.user._id) }));
export const renameGroup = handler(async (req, res) => {
  await requireGroupMember(req.params.groupId, req.user._id);
  const name = groupName(req.body?.name);
  const group = await Group.findOneAndUpdate({ _id: req.params.groupId, members: req.user._id }, { $set: { name } }, { new: true, runValidators: true }).populate('members', memberFields);
  if (!group) throw groupError(403, 'Bạn không phải thành viên nhóm');
  await publishGroup(group);
  res.json({ group: await groupView(group, req.user._id) });
});
export const addGroupMembers = handler(async (req, res) => {
  await requireGroupMember(req.params.groupId, req.user._id);
  const ids = memberIds(req.body?.memberIds);
  if (!ids.length) throw groupError(400, 'Chọn thành viên cần mời');
  await existingUsers(ids);
  const objectIds = ids.map(id => new mongoose.Types.ObjectId(id));
  const union = { $setUnion: ['$members', objectIds] };
  // The union size is checked inside the same atomic write, including concurrent invitations.
  const group = await Group.findOneAndUpdate({ _id: req.params.groupId, members: req.user._id, $expr: { $lte: [{ $size: union }, 100] } }, [ { $set: { members: union, updatedAt: '$$NOW' } } ], { new: true }).populate('members', memberFields);
  if (!group) throw groupError(409, 'Nhóm đã đạt giới hạn 100 thành viên');
  await publishGroup(group);
  res.json({ group: await groupView(group, req.user._id) });
});
export const getGroupMessages = handler(async (req, res) => {
  await requireGroupMember(req.params.groupId, req.user._id);
  const limit = req.query.limit === undefined ? 30 : Number(req.query.limit);
  if (!Number.isInteger(limit) || limit < 1 || limit > 50) throw groupError(400, 'Giới hạn trang cần từ 1 đến 50');
  const filter = { conversationId: req.params.groupId };
  if (req.query.before !== undefined) {
    const cursor = await Message.findOne({ _id: validId(req.query.before), conversationId: req.params.groupId });
    if (!cursor) throw groupError(400, 'Mốc trang không thuộc nhóm');
    filter.$or = [{ createdAt: { $lt: cursor.createdAt } }, { createdAt: cursor.createdAt, _id: { $lt: cursor._id } }];
  }
  const rows = await Message.find(filter).sort({ createdAt: -1, _id: -1 }).limit(limit + 1).populate(messagePopulate);
  const hasMore = rows.length > limit;
  const page = rows.slice(0, limit).reverse().map(messageView);
  res.json({ messages: page, hasMore, nextCursor: hasMore ? page[0]._id : null });
});
export const sendGroupMessage = handler(async (req, res) => {
  const group = await requireGroupMember(req.params.groupId, req.user._id);
  const text = req.body?.text ?? '';
  if (typeof text !== 'string' || text.length > 10000 || (!text.trim() && !req.file)) throw groupError(400, 'Tin nhắn cần nội dung, tối đa 10000 ký tự');
  let reply;
  if (req.body?.replyTo) {
    reply = await Message.findOne({ _id: validId(req.body.replyTo), conversationId: group._id });
    if (!reply) throw groupError(400, 'Tin nhắn trả lời không thuộc nhóm');
  }
  let mediaUrl, mediaType;
  if (req.file) {
    mediaType = req.file.mimetype.startsWith('image/') ? 'image' : req.file.mimetype.startsWith('video/') ? 'video' : null;
    if (!mediaType || req.file.size > (mediaType === 'image' ? 10 : 100) * 1024 * 1024) throw groupError(400, 'Ảnh tối đa 10MB, video tối đa 100MB');
    const uploaded = await (mediaType === 'image' ? uploadImage : uploadVideo)(req.file.path, `messenger/groups/${mediaType}`);
    mediaUrl = uploaded.secure_url;
  }
  const created = await Message.create({ conversationId: group._id, sender: req.user._id, text: text.trim(), replyTo: reply?._id, mediaUrl, mediaType, readBy: [req.user._id] });
  const message = messageView(await Message.findById(created._id).populate(messagePopulate));
  await Group.updateOne({ _id: group._id }, { $max: { updatedAt: created.createdAt } }, { timestamps: false });
  group.updatedAt = created.createdAt;
  emitGroupUsers(group.members, 'group:message', { groupId: String(group._id), message });
  res.status(201).json({ message });
});
export const markGroupRead = handler(async (req, res) => {
  const group = await requireGroupMember(req.params.groupId, req.user._id);
  const cursor = await Message.findOne({ _id: validId(req.body?.throughMessageId), conversationId: group._id });
  if (!cursor) throw groupError(400, 'Mốc đã đọc không thuộc nhóm');
  const result = await Message.updateMany({ conversationId: req.params.groupId, readBy: { $ne: req.user._id }, $or: [{ createdAt: { $lt: cursor.createdAt } }, { createdAt: cursor.createdAt, _id: { $lte: cursor._id } }] }, { $addToSet: { readBy: req.user._id } });
  if (result.modifiedCount > 0) emitGroupUsers(group.members, 'group:read', { groupId: String(group._id), userId: String(req.user._id), throughMessageId: String(cursor._id) });
  res.json({ ok: true });
});
export const startGroupCall = handler(async (req, res) => {
  const group = await requireGroupMember(req.params.groupId, req.user._id);
  const { createGroupCall } = await import('../server/groupCall.service.js');
  res.json({ call: createGroupCall({ group, user: req.user, type: req.body?.type, inviteeIds: memberIds(req.body?.inviteeIds) }) });
});
export const activeGroupCall = handler(async (req, res) => {
  await requireGroupMember(req.params.groupId, req.user._id);
  const { getActiveGroupCall } = await import('../server/groupCall.service.js');
  res.json({ call: getActiveGroupCall(req.params.groupId) });
});
export const inviteGroupCall = handler(async (req, res) => {
  const group = await requireGroupMember(req.params.groupId, req.user._id);
  const { inviteToGroupCall } = await import('../server/groupCall.service.js');
  res.json({ call: inviteToGroupCall({ callId: req.params.callId, group, user: req.user, memberIds: memberIds(req.body?.memberIds) }) });
});
export const promoteDirectCall = handler(async (req, res) => {
  const { requireDirectSession } = await import('../server/call.service.js');
  const { createGroupCall, beginPromotion, assertCallAvailable } = await import('../server/groupCall.service.js');
  const direct = requireDirectSession(req.body?.directCallId, String(req.user._id));
  const name = groupName(req.body?.name);
  const ids = [...new Set([...direct.users, ...memberIds(req.body?.memberIds)])];
  if (ids.length > 6) throw groupError(409, 'Cuộc gọi tối đa 6 người');
  assertCallAvailable(ids);
  const users = await existingUsers(ids);
  const created = await Group.create({ name, creator: req.user._id, members: ids });
  const group = { _id: created._id, name, creator: req.user._id, members: users, updatedAt: created.updatedAt };
  const call = createGroupCall({ group, user: req.user, type: direct.type, inviteeIds: ids.filter(id => id !== String(req.user._id)), pending: true });
  beginPromotion(call.callId, direct, req.user);
  await publishGroup(group);
  res.json({ call, group: await groupView(group, req.user._id) });
});
