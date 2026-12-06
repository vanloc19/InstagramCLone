import User from "../models/user.model.js";
import Post from "../models/post.model.js";
import cloudinary from "../config/cloudinary.config.js";
import { uploadImage } from "../utils/cloudinaryUpload.js";
import mongoose from "mongoose";
import { getVirtualUserByIdentifier } from "../helper/realisticEngagement.js";
import { createNotification } from "../server/notification.service.js";

const getCookieClearOptions = () => {
  const isProd = process.env.NODE_ENV === "production";
  return {
    httpOnly: true,
    secure: isProd,
    sameSite: isProd ? "None" : "Lax",
    path: "/",
  };
};

export const deleteUser = async (req, res) => {
  try {
    const userId = req.params.id;

    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({
        success: false,
        message: "Không tìm thấy người dùng",
      });
    }

    if (req.user.id !== userId && req.user.role !== "admin") {
      return res.status(403).json({
        success: false,
        message: "Bạn không có quyền xóa người dùng này",
      });
    }

    await User.findByIdAndDelete(userId);

    if (req.user.id === userId) {
      res.clearCookie("token", getCookieClearOptions());
    }

    res.status(200).json({
      success: true,
      message: "Đã xóa người dùng thành công",
    });
  } catch (error) {
    console.error("Lỗi khi xóa người dùng:", error);
    res.status(500).json({
      success: false,
      message: "Lỗi máy chủ",
    });
  }
};

export const getUser = async (req, res) => {
  try {
    const { identifier } = req.params;

    let user = null;
    const isValidObjectId = mongoose.Types.ObjectId.isValid(identifier);

    if (isValidObjectId) {
      user = await User.findById(identifier)
        .select("-password")
        .populate(
          "archivedStories",
          "media mediaType caption createdAt viewCount"
        )
        .lean();
    }

    if (!user) {
      user = await User.findOne({ username: identifier })
        .select("-password")
        .populate(
          "archivedStories",
          "media mediaType caption createdAt viewCount"
        )
        .lean();
    }

    // Nếu không tìm thấy user thật, thử tìm persona cộng đồng
    if (!user) {
      const virtualUser = getVirtualUserByIdentifier(identifier);
      if (virtualUser) {
        return res.status(200).json({
          success: true,
          user: virtualUser,
        });
      }
      return res.status(404).json({
        success: false,
        message: "Không tìm thấy người dùng",
      });
    }

    // Đồng bộ danh sách post thật (bao gồm cả ảnh và video)
    const realPosts = await Post.find({ author: user._id })
      .select("_id")
      .lean();
    user.posts = realPosts.map((p) => p._id);

    user.followersCount = Array.isArray(user.followers)
      ? user.followers.length
      : 0;
    user.followingCount = Array.isArray(user.following)
      ? user.following.length
      : 0;
    user.isBuffed = false;

    user.archivedStories = user.archivedStories || [];
    user.archivedStoriesCount = user.archivedStories.length;
    user.archivedStories.sort((a, b) => b.createdAt - a.createdAt);

    const now = new Date();
    const storyModel = (await import("../models/story.model.js")).default;
    const storyFilter = {
      author: user._id,
      isArchived: false,
    };
    if (user.username !== "vanloc19_6") {
      storyFilter.expiresAt = { $gt: now };
    }
    const activeUserStories = await storyModel
      .find(storyFilter)
      .select("_id viewers")
      .lean();
    user.hasStories = activeUserStories.length > 0;
    const viewerId = req.user?.id?.toString() || null;
    user.hasViewedStories =
      user.hasStories && viewerId
        ? activeUserStories.every((s) =>
            s.viewers?.some((v) => (v.user || v._id)?.toString() === viewerId)
          )
        : false;

    res.status(200).json({
      success: true,
      user,
    });
  } catch (error) {
    console.error("Lỗi khi lấy thông tin người dùng:", error);
    res.status(500).json({
      success: false,
      message: "Lỗi máy chủ",
    });
  }
};

// Upload avatar
export const uploadAvatar = async (req, res) => {
  try {
    const userId = req.user.id;

    if (!req.file) {
      return res
        .status(400)
        .json({ success: false, message: "Không có file nào được tải lên" });
    }

    const userToUpdate = await User.findById(userId);
    if (!userToUpdate) {
      return res
        .status(404)
        .json({ success: false, message: "Không tìm thấy người dùng" });
    }

    if (userToUpdate.profilePicturePublicId) {
      try {
        await cloudinary.uploader.destroy(userToUpdate.profilePicturePublicId);
      } catch (cloudinaryError) {
        console.error("Lỗi khi xóa ảnh cũ trên Cloudinary:", cloudinaryError);
      }
    }

    const result = await uploadImage(req.file.path, "avatars");

    const updatedUser = await User.findByIdAndUpdate(
      userId,
      {
        profilePicture: result.secure_url,
        profilePicturePublicId: result.public_id,
      },
      { new: true }
    )
      .select("-password")
      .lean();

    res.status(200).json({
      success: true,
      message: "Tải ảnh đại diện thành công",
      user: updatedUser,
    });
  } catch (error) {
    console.error("Lỗi khi upload avatar:", error);
    res
      .status(500)
      .json({ success: false, message: "Lỗi máy chủ khi tải ảnh đại diện" });
  }
};

// Xóa avatar
export const deleteAvatar = async (req, res) => {
  try {
    const userId = req.user.id;

    const user = await User.findById(userId);
    if (!user) {
      return res
        .status(404)
        .json({ success: false, message: "Không tìm thấy người dùng" });
    }

    if (user.profilePicturePublicId) {
      await cloudinary.uploader.destroy(user.profilePicturePublicId);
    }

    user.profilePicture = User.schema.path("profilePicture").defaultValue;
    user.profilePicturePublicId = null;
    await user.save();

    const userResponse = user.toObject();
    delete userResponse.password;

    res.status(200).json({
      success: true,
      message: "Đã xóa ảnh đại diện",
      profilePicture: userResponse.profilePicture,
    });
  } catch (error) {
    console.error("Lỗi khi xóa avatar:", error);
    res
      .status(500)
      .json({ success: false, message: "Lỗi máy chủ khi xóa ảnh đại diện" });
  }
};

export const updateBio = async (req, res) => {
  try {
    const userId = req.user.id;
    const { bio } = req.body;

    const updatedUser = await User.findByIdAndUpdate(
      userId,
      { bio: bio || "" },
      { new: true, runValidators: true }
    )
      .select("-password")
      .lean();

    if (!updatedUser) {
      return res
        .status(404)
        .json({ success: false, message: "Không tìm thấy người dùng" });
    }

    res.status(200).json({
      success: true,
      message: "Cập nhật bio thành công",
      user: updatedUser,
    });
  } catch (error) {
    console.error("Lỗi khi cập nhật bio:", error);
    if (error.name === "ValidationError") {
      return res
        .status(400)
        .json({ success: false, message: "Dữ liệu không hợp lệ", errors: error.errors });
    }
    res
      .status(500)
      .json({ success: false, message: "Lỗi máy chủ khi cập nhật bio" });
  }
};

export const toggleFollowUser = async (req, res) => {
  try {
    const currentUserId = req.user.id;
    const param = req.params.id;

    let targetUser;

    if (mongoose.Types.ObjectId.isValid(param)) {
      targetUser = await User.findById(param).select("username followers");
    }
    if (!targetUser) {
      targetUser = await User.findOne({ username: param }).select(
        "username followers"
      );
    }

    if (!targetUser) {
      return res
        .status(404)
        .json({ success: false, message: "Không tìm thấy người dùng mục tiêu." });
    }

    if (currentUserId === targetUser._id.toString()) {
      return res.status(400).json({
        success: false,
        message: "Bạn không thể tự tương tác với chính mình theo cách này.",
      });
    }

    const currentUser = await User.findById(currentUserId).select("following");

    if (!currentUser) {
      return res
        .status(404)
        .json({ success: false, message: "Không tìm thấy người dùng hiện tại." });
    }

    const isCurrentlyFollowing = currentUser.following.includes(targetUser._id);

    let message;
    let actionStatus;

    if (isCurrentlyFollowing) {
      await User.findByIdAndUpdate(currentUserId, {
        $pull: { following: targetUser._id },
      });
      await User.findByIdAndUpdate(targetUser._id, {
        $pull: { followers: currentUserId },
      });
      message = `Đã hủy theo dõi ${targetUser.username} thành công.`;
      actionStatus = "unfollowed";
    } else {
      await User.findByIdAndUpdate(currentUserId, {
        $addToSet: { following: targetUser._id },
      });
      await User.findByIdAndUpdate(targetUser._id, {
        $addToSet: { followers: currentUserId },
      });
      message = `Đã theo dõi ${targetUser.username} thành công.`;
      actionStatus = "followed";
      await createNotification({
        user: targetUser._id,
        type: "follow",
        fromUser: currentUserId,
      });
    }

    return res.status(200).json({
      success: true,
      message,
      action: actionStatus,
      followUser: actionStatus === "followed",
    });
  } catch (error) {
    console.error("Lỗi khi xử lý theo dõi/hủy theo dõi:", error);
    if (error.name === "CastError" && error.kind === "ObjectId") {
      return res
        .status(400)
        .json({ success: false, message: "ID người dùng không hợp lệ." });
    }
    return res
      .status(500)
      .json({ success: false, message: "Lỗi máy chủ khi xử lý yêu cầu." });
  }
};

export const getFollowing = async (req, res) => {
  try {
    const userId = req.params.id;

    const user = await User.findById(userId)
      .populate({
        path: "following",
        select: "username fullName profilePicture checkMark isPrivate",
      })
      .select("username fullName")
      .lean();

    if (!user) {
      return res
        .status(404)
        .json({ success: false, message: "Không tìm thấy người dùng" });
    }

    res.status(200).json({
      success: true,
      message: `Lấy danh sách đang theo dõi của ${user.username} thành công`,
      username: user.username,
      fullName: user.fullName,
      totalFollowingCount: user.following.length,
      realFollowingCount: user.following.length,
      displayedFollowingCount: user.following.length,
      following: user.following,
    });
  } catch (error) {
    console.error("Lỗi khi lấy danh sách đang theo dõi:", error);
    res.status(500).json({
      success: false,
      message: "Lỗi máy chủ khi lấy danh sách đang theo dõi",
    });
  }
};

export const getFollowers = async (req, res) => {
  try {
    const userId = req.params.id;

    const user = await User.findById(userId)
      .populate({
        path: "followers",
        select: "username fullName profilePicture checkMark isPrivate",
      })
      .select("username fullName")
      .lean();

    if (!user) {
      return res
        .status(404)
        .json({ success: false, message: "Không tìm thấy người dùng" });
    }

    const followers = user.followers || [];

    res.status(200).json({
      success: true,
      message: `Lấy danh sách người theo dõi của ${user.username} thành công`,
      username: user.username,
      fullName: user.fullName,
      totalFollowersCount: followers.length,
      realFollowersCount: followers.length,
      displayedFollowersCount: followers.length,
      isBuffed: false,
      followers,
    });
  } catch (error) {
    console.error("Lỗi khi lấy danh sách người theo dõi:", error);
    res.status(500).json({
      success: false,
      message: "Lỗi máy chủ khi lấy danh sách người theo dõi",
    });
  }
};
