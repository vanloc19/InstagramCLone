import mongoose from "mongoose";
import jwt from "jsonwebtoken";
import cloudinary from "cloudinary";
import Post from "../models/post.model.js";
import User from "../models/user.model.js";
import Comment from "../models/comment.model.js";
import VirtualInteraction from "../models/virtualInteraction.model.js";
import { uploadImage, uploadVideo } from "../utils/cloudinaryUpload.js";
import {
  createCommentForPost,
  createCommentForReel,
  createReplyForComment,
  getCommentsListForItem,
} from "../server/comment.service.js";
import {
  buildPostMatchQuery,
  findSeedCommentBaseLikes,
  getPostBaseLikes,
  getSeedCommentSummaryForPost,
  getVirtualPostById,
  getVirtualPostsByUsername,
  getVirtualUserByIdentifier,
  isVanlocPost,
  isVirtualCommentId,
  isVirtualPostId,
} from "../helper/realisticEngagement.js";
import {
  createNotification,
  removeLikeNotification,
} from "../server/notification.service.js";

// Đăng bài viết (ảnh hoặc video)
export const createPost = async (req, res) => {
  try {
    const { caption, desc, type } = req.body;
    const authorId = req.user.id;

    const currentUser = await User.findById(authorId);
    if (!currentUser) {
      return res.status(404).json({
        success: false,
        message: "Không tìm thấy người dùng",
      });
    }

    if (!req.file) {
      return res
        .status(400)
        .json({ success: false, message: "Không có file nào được tải lên" });
    }

    if (!["image", "video"].includes(type)) {
      return res.status(400).json({
        success: false,
        message: "Loại file không hợp lệ (image hoặc video)",
      });
    }

    let result;
    if (type === "image") {
      result = await uploadImage(req.file.path, "posts");
    } else {
      result = await uploadVideo(req.file.path, "reels");
    }

    const newPost = new Post({
      caption,
      desc,
      fileUrl: result.secure_url,
      filePublicId: result.public_id,
      type,
      author: authorId,
    });

    await newPost.save();

    // Lưu cả ảnh và video vào danh sách posts của user
    await User.findByIdAndUpdate(authorId, {
      $addToSet: { posts: newPost._id },
    });

    res.status(201).json({
      success: true,
      message: "Đăng bài viết thành công",
      post: newPost,
    });
  } catch (error) {
    console.error("Lỗi khi tạo bài viết:", error);
    res.status(500).json({ success: false, message: "Lỗi máy chủ" });
  }
};

// Xóa bài viết theo ID
export const deletePostById = async (req, res) => {
  try {
    const { postId } = req.params;
    const currentUserId = req.user.id;

    if (!mongoose.Types.ObjectId.isValid(postId)) {
      return res
        .status(404)
        .json({ success: false, message: "Không tìm thấy bài viết" });
    }

    const currentUser = await User.findById(currentUserId);
    if (!currentUser) {
      return res.status(404).json({
        success: false,
        message: "Không tìm thấy người dùng hiện tại",
      });
    }

    const post = await Post.findById(postId).populate("author", "_id username");
    if (!post) {
      return res
        .status(404)
        .json({ success: false, message: "Không tìm thấy bài viết" });
    }

    if (post.author._id.toString() !== currentUserId) {
      return res.status(403).json({
        success: false,
        message: "Bạn chỉ có thể xóa bài viết của chính mình",
      });
    }

    if (post.filePublicId) {
      try {
        await cloudinary.v2.uploader.destroy(post.filePublicId, {
          resource_type: post.type === "video" ? "video" : "image",
        });
      } catch (cloudinaryError) {
        console.error("Lỗi khi xóa file từ Cloudinary:", cloudinaryError);
      }
    }

    await post.deleteOne();
    await User.findByIdAndUpdate(currentUserId, { $pull: { posts: postId } });

    res.status(200).json({ success: true, message: "Xóa bài viết thành công" });
  } catch (error) {
    console.error("Lỗi khi xóa bài viết:", error);
    res.status(500).json({ success: false, message: "Lỗi máy chủ" });
  }
};

// Cập nhật bài viết
export const updatePost = async (req, res) => {
  try {
    const { postId } = req.params;
    const currentUserId = req.user.id;
    const { caption, desc } = req.body;

    if (!mongoose.Types.ObjectId.isValid(postId)) {
      return res.status(404).json({
        success: false,
        message: "Không tìm thấy bài viết",
      });
    }

    const post = await Post.findById(postId).populate("author", "_id username");
    if (!post) {
      return res.status(404).json({
        success: false,
        message: "Không tìm thấy bài viết",
      });
    }

    if (post.author._id.toString() !== currentUserId) {
      return res.status(403).json({
        success: false,
        message: "Bạn chỉ có thể cập nhật bài viết của chính mình",
      });
    }

    const updatedPost = await Post.findByIdAndUpdate(
      postId,
      {
        caption: caption !== undefined ? caption : post.caption,
        desc: desc !== undefined ? desc : post.desc,
        updatedAt: new Date(),
      },
      { new: true }
    ).populate("author", "username profilePicture fullName checkMark");

    res.status(200).json({
      success: true,
      message: "Cập nhật bài viết thành công",
      post: updatedPost,
    });
  } catch (error) {
    console.error("Lỗi khi cập nhật bài viết:", error);
    res.status(500).json({ success: false, message: "Lỗi máy chủ" });
  }
};

export const authenticateUser = async (req, res, next) => {
  try {
    const token = req.headers.authorization?.replace("Bearer ", "");
    if (!token) {
      return res
        .status(401)
        .json({ success: false, message: "Token không tồn tại" });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findById(decoded.id);

    if (!user) {
      return res
        .status(401)
        .json({ success: false, message: "User không tồn tại" });
    }

    req.user = {
      id: user._id.toString(),
      username: user.username,
      email: user.email,
    };

    next();
  } catch {
    res.status(401).json({ success: false, message: "Token không hợp lệ" });
  }
};

// Helper tính thống kê comment + like đồng nhất cho 1 post
async function enrichPost(post, loggedInUserId) {
  const pid = post._id.toString();
  const isVirtual = isVirtualPostId(pid);
  const matchId = buildPostMatchQuery(pid);

  const [realTopCount, realReplyCount, virtualInteraction] = await Promise.all([
    Comment.countDocuments({ post: matchId, parentId: null }),
    Comment.countDocuments({ post: matchId, parentId: { $ne: null } }),
    isVirtual
      ? VirtualInteraction.findOne({
          targetType: "post",
          targetId: pid,
        }).lean()
      : null,
  ]);

  const { seedTopCount, seedReplyCount } = getSeedCommentSummaryForPost(
    pid,
    post
  );
  const commentCount = realTopCount + seedTopCount;
  const replyCount = realReplyCount + seedReplyCount;
  const totalComments = commentCount + replyCount;

  let totalLikes = 0;
  let isLike = false;

  if (isVirtual) {
    const extraLikes = virtualInteraction?.likes || [];
    totalLikes = getPostBaseLikes(pid, post) + extraLikes.length;
    isLike = loggedInUserId
      ? extraLikes.some((id) => id.toString() === loggedInUserId.toString())
      : false;
  } else {
    const likesArr = (post.likes || []).map((id) => id.toString());
    totalLikes = getPostBaseLikes(pid, post) + likesArr.length;
    isLike = loggedInUserId ? likesArr.includes(loggedInUserId.toString()) : false;
  }

  return {
    ...post,
    likes: totalLikes,
    totalLikes,
    commentCount,
    replyCount,
    totalComments,
    isBuffed: false,
    engagement: {
      likes: totalLikes,
      comments: totalComments,
      total: totalLikes + totalComments,
    },
    isLike,
  };
}

export const getPostUser = async (req, res) => {
  try {
    const { userId } = req.params;
    const { type } = req.query;
    const loggedInUserId = req.user?.id;

    let user = null;
    if (mongoose.Types.ObjectId.isValid(userId)) {
      user = await User.findById(userId);
    }
    if (!user) {
      user = await User.findOne({ username: userId });
    }

    // Nếu không phải user thật trong DB -> kiểm tra persona ảo
    if (!user) {
      const virtualUser = getVirtualUserByIdentifier(userId);
      if (!virtualUser) {
        return res.status(404).json({
          success: false,
          message: "Không tìm thấy người dùng",
        });
      }
      let vPosts = getVirtualPostsByUsername(virtualUser._id);
      if (type === "image" || type === "video") {
        vPosts = vPosts.filter((p) => p.type === type);
      }
      const processedVirtualPosts = await Promise.all(
        vPosts.map((p) => enrichPost(p, loggedInUserId))
      );
      return res.status(200).json({
        success: true,
        posts: processedVirtualPosts,
        isBuffedUser: false,
      });
    }

    const filter = { author: user._id };
    if (type === "image" || type === "video") {
      filter.type = type;
    }

    const posts = await Post.find(filter)
      .sort({ createdAt: -1 })
      .populate("author", "username profilePicture fullName checkMark")
      .lean();

    const processedPosts = await Promise.all(
      posts.map((post) => enrichPost(post, loggedInUserId))
    );

    res.status(200).json({
      success: true,
      posts: processedPosts,
      isBuffedUser: false,
    });
  } catch (error) {
    console.error("Lỗi khi lấy bài viết người dùng:", error);
    res.status(500).json({ success: false, message: "Lỗi máy chủ" });
  }
};

export const getPostById = async (req, res) => {
  try {
    const { postId } = req.params;
    const loggedInUserId = req.user?.id;

    if (isVirtualPostId(postId)) {
      const vpost = getVirtualPostById(postId);
      if (!vpost) {
        return res.status(404).json({
          success: false,
          message: "Không tìm thấy bài viết",
        });
      }
      const postWithCounts = await enrichPost(vpost, loggedInUserId);
      return res.status(200).json({
        success: true,
        post: postWithCounts,
        isBuffedPost: false,
      });
    }

    if (!mongoose.Types.ObjectId.isValid(postId)) {
      return res.status(404).json({
        success: false,
        message: "Không tìm thấy bài viết",
      });
    }

    const post = await Post.findById(postId)
      .populate("author", "username profilePicture fullName checkMark")
      .lean();

    if (!post) {
      return res.status(404).json({
        success: false,
        message: "Không tìm thấy bài viết",
      });
    }

    const postWithCounts = await enrichPost(post, loggedInUserId);

    res.status(200).json({
      success: true,
      post: postWithCounts,
      isBuffedPost: false,
    });
  } catch (error) {
    console.error("Lỗi khi lấy bài viết:", error);
    res.status(500).json({ success: false, message: "Lỗi máy chủ" });
  }
};

// Thêm comment hoặc reply (hỗ trợ cả bài viết thật lẫn bài viết ảo vpost_*)
export const addComment = async (req, res) => {
  try {
    const authorId = req.user.id;
    const { itemId, itemType, text, parentId } = req.body;

    if (!itemId || !itemType || !text?.trim()) {
      return res.status(400).json({
        success: false,
        message: "Thiếu thông tin cần thiết.",
      });
    }

    const mappedType = itemType === "reel" ? "reel" : "post";

    let savedComment;
    if (parentId) {
      savedComment = await createReplyForComment(
        authorId,
        parentId,
        text,
        itemId,
        mappedType
      );
    } else if (mappedType === "post") {
      savedComment = await createCommentForPost(authorId, itemId, text);
    } else {
      savedComment = await createCommentForReel(authorId, itemId, text);
    }

    if (!savedComment) {
      throw new Error("Không thể lưu bình luận");
    }

    const populatedComment = await Comment.findById(savedComment._id)
      .populate(
        "author",
        "username profilePicture fullName isVerified checkMark"
      )
      .lean();

    res.status(201).json({
      success: true,
      message: "Bình luận đã được thêm thành công",
      comment: {
        ...populatedComment,
        likeCount: populatedComment.likes?.length || 0,
        likes: populatedComment.likes?.length || 0,
        isLiked: false,
        isOwnComment: true,
        replies: [],
      },
    });
  } catch (error) {
    console.error("Lỗi khi thêm bình luận:", error);
    if (!res.headersSent) {
      res.status(500).json({
        success: false,
        message: error.message || "Lỗi máy chủ khi thêm bình luận",
      });
    }
  }
};

// Lấy danh sách comment và reply của một post hoặc reel (hỗ trợ skip & limit chuẩn)
export const getCommentsForItem = async (req, res) => {
  try {
    const { itemId, itemType } = req.params;
    const limit = Math.max(1, parseInt(req.query.limit) || 15);
    const skip = Math.max(0, parseInt(req.query.skip) || 0);
    const loggedInUserId = req.user?.id?.toString() || null;

    if (!itemId || !itemType) {
      return res.status(400).json({
        success: false,
        message: "Thiếu thông tin item ID hoặc type.",
      });
    }

    const normalizedType = itemType === "reel" ? "reel" : "post";

    const { comments, metrics } = await getCommentsListForItem(
      itemId,
      normalizedType,
      limit,
      loggedInUserId,
      skip
    );

    res.status(200).json({
      success: true,
      comments,
      metrics,
      isBuffedComments: false,
      currentLimit: limit,
      hasUserComments: comments.some((c) => c.isOwnComment),
    });
  } catch (error) {
    console.error("Lỗi khi lấy bình luận:", error);
    res.status(500).json({
      success: false,
      message: "Lỗi máy chủ khi lấy bình luận",
    });
  }
};

// Like/Unlike Post (hỗ trợ cả bài viết thật lẫn bài viết ảo vpost_*)
export const likePost = async (req, res) => {
  try {
    const userId = req.user.id;
    const { postId } = req.params;

    if (isVirtualPostId(postId)) {
      const vpost = getVirtualPostById(postId);
      if (!vpost) {
        return res
          .status(404)
          .json({ success: false, message: "Không tìm thấy bài viết" });
      }

      const existing = await VirtualInteraction.findOne({
        targetType: "post",
        targetId: postId,
      });

      let isLike = false;
      let updatedDoc;

      if (
        existing &&
        existing.likes.some((id) => id.toString() === userId.toString())
      ) {
        updatedDoc = await VirtualInteraction.findOneAndUpdate(
          { targetType: "post", targetId: postId },
          { $pull: { likes: userId } },
          { new: true }
        );
        isLike = false;
      } else {
        updatedDoc = await VirtualInteraction.findOneAndUpdate(
          { targetType: "post", targetId: postId },
          { $addToSet: { likes: userId } },
          { new: true, upsert: true }
        );
        isLike = true;
      }

      const totalLikes =
        (vpost.baseLikes || 0) + (updatedDoc?.likes?.length || 0);
      return res.status(200).json({ success: true, isLike, totalLikes });
    }

    if (!mongoose.Types.ObjectId.isValid(postId)) {
      return res
        .status(404)
        .json({ success: false, message: "Không tìm thấy bài viết" });
    }

    const post = await Post.findById(postId).populate("author", "username");
    if (!post) {
      return res
        .status(404)
        .json({ success: false, message: "Không tìm thấy bài viết" });
    }

    let isLike = false;
    const alreadyLiked =
      post.likes &&
      post.likes.some((id) => id.toString() === userId.toString());

    if (alreadyLiked) {
      post.likes = post.likes.filter(
        (id) => id.toString() !== userId.toString()
      );
      isLike = false;
      if (post.author && post.author._id.toString() !== userId.toString()) {
        await removeLikeNotification({
          user: post.author._id,
          fromUser: userId,
          post: post._id,
        });
      }
    } else {
      post.likes = [...(post.likes || []), userId];
      isLike = true;
      if (post.author && post.author._id.toString() !== userId.toString()) {
        await createNotification({
          user: post.author._id,
          type: "like",
          fromUser: userId,
          post: post._id,
        });
      }
    }

    await post.save();
    const totalLikes =
      getPostBaseLikes(post._id.toString(), post) + post.likes.length;
    res.status(200).json({ success: true, isLike, totalLikes });
  } catch (error) {
    console.error("Lỗi khi like/unlike bài viết:", error);
    res.status(500).json({ success: false, message: "Lỗi máy chủ" });
  }
};

// Like/Unlike Comment (hỗ trợ cả comment thật lẫn comment seed vcmt_*)
export const toggleCommentLike = async (req, res) => {
  try {
    const userId = req.user.id;
    const { commentId } = req.params;

    if (!commentId) {
      return res
        .status(400)
        .json({ success: false, message: "Thiếu commentId" });
    }

    if (isVirtualCommentId(commentId)) {
      const existing = await VirtualInteraction.findOne({
        targetType: "comment",
        targetId: commentId,
      });

      let isLiked = false;
      let updatedDoc;

      if (
        existing &&
        existing.likes.some((id) => id.toString() === userId.toString())
      ) {
        updatedDoc = await VirtualInteraction.findOneAndUpdate(
          { targetType: "comment", targetId: commentId },
          { $pull: { likes: userId } },
          { new: true }
        );
        isLiked = false;
      } else {
        updatedDoc = await VirtualInteraction.findOneAndUpdate(
          { targetType: "comment", targetId: commentId },
          { $addToSet: { likes: userId } },
          { new: true, upsert: true }
        );
        isLiked = true;
      }

      const stripped = commentId.replace(/^vcmt_/, "");
      const m = stripped.match(/^(.*?)_(\d+)(?:_r(\d+))?$/);
      const parsedPostId = m ? m[1] : "";
      let isViralPost = false;
      if (
        parsedPostId &&
        !isVirtualPostId(parsedPostId) &&
        mongoose.Types.ObjectId.isValid(parsedPostId)
      ) {
        const postDoc = await Post.findById(parsedPostId)
          .populate("author", "username")
          .select("author")
          .lean();
        isViralPost = isVanlocPost(postDoc);
      }

      const baseLikes = findSeedCommentBaseLikes(commentId, isViralPost);
      const likeCount = baseLikes + (updatedDoc?.likes?.length || 0);
      return res.status(200).json({
        success: true,
        commentId,
        isLiked,
        likeCount,
      });
    }

    if (!mongoose.Types.ObjectId.isValid(commentId)) {
      return res
        .status(404)
        .json({ success: false, message: "Không tìm thấy bình luận" });
    }

    const comment = await Comment.findById(commentId);
    if (!comment) {
      return res
        .status(404)
        .json({ success: false, message: "Không tìm thấy bình luận" });
    }

    const alreadyLiked =
      Array.isArray(comment.likes) &&
      comment.likes.some((id) => id.toString() === userId.toString());

    let isLiked = false;
    if (alreadyLiked) {
      comment.likes = comment.likes.filter(
        (id) => id.toString() !== userId.toString()
      );
      isLiked = false;
    } else {
      comment.likes = [...(comment.likes || []), userId];
      isLiked = true;
    }

    await comment.save();
    return res.status(200).json({
      success: true,
      commentId,
      isLiked,
      likeCount: comment.likes.length,
    });
  } catch (error) {
    console.error("Lỗi khi thích bình luận:", error);
    res.status(500).json({ success: false, message: "Lỗi máy chủ" });
  }
};
