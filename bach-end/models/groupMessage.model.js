import mongoose from 'mongoose';

const schema = new mongoose.Schema({
  conversationId: { type: mongoose.Schema.Types.ObjectId, ref: 'GroupConversation', required: true },
  sender: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  text: { type: String, default: '', maxlength: 10000 },
  mediaUrl: String,
  mediaType: { type: String, enum: ['image', 'video'] },
  replyTo: { type: mongoose.Schema.Types.ObjectId, ref: 'GroupMessage' },
  readBy: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
}, { timestamps: true });
schema.index({ conversationId: 1, createdAt: -1, _id: -1 });
export default mongoose.model('GroupMessage', schema);
