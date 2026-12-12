import mongoose from "mongoose";

const postSchema = new mongoose.Schema({
  caption: {
    type: String,
    max: 500,
    default: "",
  },
  desc: {
    type: String,
    max: 500,
  },
  fileUrl: {
    type: String, // URL từ Cloudinary
    required: true,
  },
  posterUrl: {
    type: String,
    default: "",
  },
  filePublicId: {
    type: String, // ID để xoá file khỏi Cloudinary
    required: true,
  },
  type: {
    type: String,
    enum: ['image', 'video'],
    required: true,
  },
  media: [
    {
      url: { type: String, required: true },
      posterUrl: { type: String, default: "" },
      publicId: { type: String, required: true },
      type: { type: String, enum: ['image', 'video'], default: 'image' },
    },
  ],
  author: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  taggedUsers: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    index: true,
  }],
  likes: [
    {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    }
  ],
  comments: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Comment'
  }],
  buffedLikes: {
    type: Number,
    default: null
  },
  buffedCommentCount: {
    type: Number,
    default: null
  },
  buffedReplyCount: {
    type: Number,
    default: null
  }
}, { timestamps: true });

const Post = mongoose.model('Post', postSchema);
export default Post;
