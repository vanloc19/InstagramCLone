import User from "../models/user.model.js";
import Post from "../models/post.model.js";
import cloudinary from "../config/cloudinary.config.js";
import { uploadImage } from "../utils/cloudinaryUpload.js";
import mongoose from "mongoose";
import {
  VIRTUAL_USERS,
  EXTENDED_USERS,
  getVirtualUserByIdentifier,
} from "../helper/realisticEngagement.js";
import { getVirtualStoryStatusMap } from "../helper/virtualStories.js";
import { ensureVirtualUserDoc } from "../helper/virtualMessengerSeed.js";
import { createNotification } from "../server/notification.service.js";

function buildVirtualFollowSample(virtualMeta, listType, realUsers = [], maxItems = 40) {
  const pool = [...VIRTUAL_USERS, ...EXTENDED_USERS];
  if (!virtualMeta?.username || pool.length === 0) return realUsers;
  const targetTotal = Math.max(
    0,
    listType === "followers"
      ? Number(virtualMeta.followersCount || 0)
      : Number(virtualMeta.followingCount || 0)
  );
  const desiredVirtualCount = Math.min(maxItems, targetTotal);
  const seen = new Set([
    virtualMeta.username.toLowerCase(),
    ...realUsers.map((u) => String(u?.username || "").toLowerCase()),
  ]);

  let seed = 2166136261 >>> 0;
  const seedKey = `${virtualMeta.username}:${listType}`;
  for (let i = 0; i < seedKey.length; i++) {
    seed ^= seedKey.charCodeAt(i);
    seed = Math.imul(seed, 16777619) >>> 0;
  }

  const sampled = [];
  const step = 17;
  let cursor = seed % pool.length;
  for (let tries = 0; tries < pool.length && sampled.length < desiredVirtualCount; tries++) {
    const candidate = pool[cursor];
    cursor = (cursor + step) % pool.length;
    const uname = String(candidate?.username || "").toLowerCase();
    if (!uname || seen.has(uname)) continue;
    seen.add(uname);
    sampled.push({
      _id: candidate._id,
      username: candidate.username,
      fullName: candidate.fullName || candidate.username,
      profilePicture: candidate.profilePicture || "",
      checkMark: Boolean(candidate.checkMark),
      isPrivate: false,
    });
  }
  return [...realUsers, ...sampled];
}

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

    // Nếu không tìm thấy user thật, thử tìm persona cộng đồng (và kiểm tra bản ghi DB theo username)
    if (!user) {
      const virtualUser = getVirtualUserByIdentifier(identifier);
      if (virtualUser) {
        user = await User.findOne({ username: virtualUser.username })
          .select("-password")
          .populate(
            "archivedStories",
            "media mediaType caption createdAt viewCount"
          )
          .lean();
        if (!user) {
          const viewerId = req.user?.id?.toString() || null;
          const virtualStoryStatus = getVirtualStoryStatusMap(viewerId).get(
            virtualUser.username
          );
          return res.status(200).json({
            success: true,
            user: {
              ...virtualUser,
              isFollowing: false,
              hasStories: Boolean(virtualStoryStatus?.hasStory),
              hasViewedStories: Boolean(virtualStoryStatus?.hasViewedStories),
            },
          });
        }
      } else {
        return res.status(404).json({
          success: false,
          message: "Không tìm thấy người dùng",
        });
      }
    }

    // Đồng bộ danh sách post thật + virtual creator nếu là tài khoản cộng đồng đã seed
    const realPosts = await Post.find({ author: user._id })
      .select("_id")
      .lean();
    const viewerId = req.user?.id?.toString() || null;
    const isSeededVirtual = Boolean(
      user.email?.endsWith("@virtual.ig.local") || user.isFake || user.isVirtual
    );
    const virtualMeta = isSeededVirtual
      ? getVirtualUserByIdentifier(user.username)
      : null;

    if (virtualMeta) {
      const realPostIds = realPosts.map((p) => p._id.toString());
      user.posts = [...realPostIds, ...(virtualMeta.posts || [])];
      const realFollowersLen = Array.isArray(user.followers)
        ? user.followers.length
        : 0;
      const realFollowingLen = Array.isArray(user.following)
        ? user.following.length
        : 0;
      user.followersCount = (virtualMeta.followersCount || 0) + realFollowersLen;
      user.followingCount = (virtualMeta.followingCount || 0) + realFollowingLen;
      user.isVirtual = true;
    } else {
      user.posts = realPosts.map((p) => p._id);
      user.followersCount = Array.isArray(user.followers)
        ? user.followers.length
        : 0;
      user.followingCount = Array.isArray(user.following)
        ? user.following.length
        : 0;
    }
    user.isFollowing = Boolean(
      viewerId &&
        Array.isArray(user.followers) &&
        user.followers.some((f) => f?.toString() === viewerId)
    );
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
    const virtualStoryStatus = virtualMeta
      ? getVirtualStoryStatusMap(viewerId).get(user.username)
      : null;
    user.hasStories =
      activeUserStories.length > 0 || Boolean(virtualStoryStatus?.hasStory);
    user.hasViewedStories =
      activeUserStories.length > 0
        ? Boolean(
            viewerId &&
              activeUserStories.every((s) =>
                s.viewers?.some((v) => (v.user || v._id)?.toString() === viewerId)
              )
          )
        : Boolean(virtualStoryStatus?.hasViewedStories);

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
      profilePicture: updatedUser.profilePicture,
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
      user: userResponse,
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

export const updateProfile = async (req, res) => {
  try {
    const userId = req.user.id;
    const {
      username,
      fullName,
      bio,
      website,
      gender,
      email,
      phoneNumber,
      isPrivate,
      showThreadsBadge,
      showActivityStatus,
      notificationPreferences,
      language,
    } = req.body;

    const currentUser = await User.findById(userId);
    if (!currentUser) {
      return res
        .status(404)
        .json({ success: false, message: "Không tìm thấy người dùng" });
    }

    const updateFields = {};

    if (typeof username === "string") {
      const normalizedUsername = username.trim().toLowerCase();
      if (normalizedUsername !== (currentUser.username || "").toLowerCase()) {
        if (normalizedUsername.length < 3 || normalizedUsername.length > 30) {
          return res.status(400).json({
            success: false,
            message: "Tên người dùng phải dài từ 3 đến 30 ký tự",
          });
        }
        if (
          !/^[a-z0-9._]+$/.test(normalizedUsername) ||
          normalizedUsername.startsWith(".") ||
          normalizedUsername.endsWith(".") ||
          normalizedUsername.includes("..")
        ) {
          return res.status(400).json({
            success: false,
            message:
              "Tên người dùng chỉ gồm chữ thường, số, dấu chấm (.) và gạch dưới (_)",
          });
        }
        const escaped = normalizedUsername.replace(
          /[.*+?^${}()|[\]\\]/g,
          "\\$&"
        );
        const existingUsername = await User.findOne({
          username: new RegExp(`^${escaped}$`, "i"),
          _id: { $ne: userId },
        }).lean();
        if (existingUsername) {
          return res.status(409).json({
            success: false,
            message: "Tên người dùng này đã có người sử dụng",
          });
        }
        updateFields.username = normalizedUsername;
      }
    }

    if (typeof fullName === "string") {
      const trimmedName = fullName.trim();
      if (!trimmedName) {
        return res
          .status(400)
          .json({ success: false, message: "Họ tên không được để trống" });
      }
      if (trimmedName.length > 60) {
        return res
          .status(400)
          .json({ success: false, message: "Họ tên tối đa 60 ký tự" });
      }
      updateFields.fullName = trimmedName;
    }

    if (typeof bio === "string") {
      if (bio.length > 150) {
        return res
          .status(400)
          .json({ success: false, message: "Tiểu sử tối đa 150 ký tự" });
      }
      updateFields.bio = bio;
    }

    if (typeof website === "string") {
      const trimmedSite = website.trim();
      if (trimmedSite.length > 200) {
        return res
          .status(400)
          .json({ success: false, message: "Trang web tối đa 200 ký tự" });
      }
      updateFields.website = trimmedSite;
    }

    if (typeof gender === "string") {
      const allowedGenders = ["male", "female", "custom", "prefer_not_to_say"];
      if (!allowedGenders.includes(gender)) {
        return res
          .status(400)
          .json({ success: false, message: "Giá trị giới tính không hợp lệ" });
      }
      updateFields.gender = gender;
    }

    if (typeof email === "string") {
      const normalizedEmail = email.trim().toLowerCase();
      if (normalizedEmail && normalizedEmail !== (currentUser.email || "").toLowerCase()) {
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!emailRegex.test(normalizedEmail)) {
          return res
            .status(400)
            .json({ success: false, message: "Địa chỉ email không hợp lệ" });
        }
        const existingEmail = await User.findOne({
          email: normalizedEmail,
          _id: { $ne: userId },
        }).lean();
        if (existingEmail) {
          return res
            .status(409)
            .json({ success: false, message: "Email này đã được sử dụng" });
        }
        updateFields.email = normalizedEmail;
      }
    }

    if (typeof phoneNumber === "string") {
      const normalizedPhone = phoneNumber.trim();
      if (normalizedPhone && normalizedPhone !== (currentUser.phoneNumber || "")) {
        const existingPhone = await User.findOne({
          phoneNumber: normalizedPhone,
          _id: { $ne: userId },
        }).lean();
        if (existingPhone) {
          return res
            .status(409)
            .json({ success: false, message: "Số điện thoại này đã được sử dụng" });
        }
        updateFields.phoneNumber = normalizedPhone;
      }
    }

    if (typeof isPrivate === "boolean") {
      updateFields.isPrivate = isPrivate;
    }

    if (typeof showThreadsBadge === "boolean") {
      updateFields.showThreadsBadge = showThreadsBadge;
    }

    if (typeof showActivityStatus === "boolean") {
      updateFields.showActivityStatus = showActivityStatus;
    }

    if (notificationPreferences && typeof notificationPreferences === "object") {
      const currentPrefs = currentUser.notificationPreferences?.toObject
        ? currentUser.notificationPreferences.toObject()
        : currentUser.notificationPreferences || {};
      const nextPrefs = { ...currentPrefs };
      for (const key of ["pauseAll", "likes", "comments", "follows", "messages"]) {
        if (typeof notificationPreferences[key] === "boolean") {
          nextPrefs[key] = notificationPreferences[key];
        }
      }
      updateFields.notificationPreferences = nextPrefs;
    }

    if (typeof language === "string" && ["vi", "en"].includes(language)) {
      updateFields.language = language;
    }

    const updatedUser = await User.findByIdAndUpdate(
      userId,
      { $set: updateFields },
      { new: true, runValidators: true }
    )
      .select("-password")
      .lean();

    return res.status(200).json({
      success: true,
      message: "Đã lưu thay đổi",
      user: updatedUser,
    });
  } catch (error) {
    console.error("Lỗi khi cập nhật hồ sơ:", error);
    if (error.code === 11000) {
      return res
        .status(409)
        .json({ success: false, message: "Thông tin liên hệ đã tồn tại" });
    }
    if (error.name === "ValidationError") {
      return res
        .status(400)
        .json({ success: false, message: "Dữ liệu không hợp lệ" });
    }
    return res
      .status(500)
      .json({ success: false, message: "Lỗi máy chủ khi cập nhật hồ sơ" });
  }
};

export const changePassword = async (req, res) => {
  try {
    const userId = req.user.id;
    const { currentPassword, newPassword } = req.body;

    if (!currentPassword || !newPassword) {
      return res.status(400).json({
        success: false,
        message: "Vui lòng nhập mật khẩu hiện tại và mật khẩu mới",
      });
    }

    if (typeof newPassword !== "string" || newPassword.length < 6) {
      return res.status(400).json({
        success: false,
        message: "Mật khẩu mới phải có ít nhất 6 ký tự",
      });
    }

    if (currentPassword === newPassword) {
      return res.status(400).json({
        success: false,
        message: "Mật khẩu mới không được trùng mật khẩu hiện tại",
      });
    }

    const user = await User.findById(userId);
    if (!user) {
      return res
        .status(404)
        .json({ success: false, message: "Không tìm thấy người dùng" });
    }

    if (user.authType && user.authType !== "local") {
      return res.status(400).json({
        success: false,
        message: `Tài khoản đăng nhập bằng ${user.authType} không hỗ trợ đổi mật khẩu tại đây`,
      });
    }

    const isMatch = await user.comparePassword(currentPassword);
    if (!isMatch) {
      return res.status(400).json({
        success: false,
        message: "Mật khẩu hiện tại không chính xác",
      });
    }

    user.password = newPassword;
    await user.save();

    return res.status(200).json({
      success: true,
      message: "Đổi mật khẩu thành công",
    });
  } catch (error) {
    console.error("Lỗi khi đổi mật khẩu:", error);
    return res
      .status(500)
      .json({ success: false, message: "Lỗi máy chủ khi đổi mật khẩu" });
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
      targetUser = await ensureVirtualUserDoc(param);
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
    let user = null;

    if (mongoose.Types.ObjectId.isValid(userId)) {
      user = await User.findById(userId)
        .populate({
          path: "following",
          select: "username fullName profilePicture checkMark isPrivate",
        })
        .select("username fullName email isFake isVirtual following")
        .lean();
    }
    if (!user) {
      user = await User.findOne({ username: userId })
        .populate({
          path: "following",
          select: "username fullName profilePicture checkMark isPrivate",
        })
        .select("username fullName email isFake isVirtual following")
        .lean();
    }

    const virtualFallback = !user ? getVirtualUserByIdentifier(userId) : null;
    if (!user && virtualFallback) {
      user = await User.findOne({ username: virtualFallback.username })
        .populate({
          path: "following",
          select: "username fullName profilePicture checkMark isPrivate",
        })
        .select("username fullName email isFake isVirtual following")
        .lean();
    }

    if (!user && !virtualFallback) {
      return res
        .status(404)
        .json({ success: false, message: "Không tìm thấy người dùng" });
    }

    const isSeededVirtual = Boolean(
      !user || user.email?.endsWith("@virtual.ig.local") || user.isFake || user.isVirtual
    );
    const virtualMeta = isSeededVirtual
      ? getVirtualUserByIdentifier(user?.username || virtualFallback?.username)
      : null;
    const realFollowing = Array.isArray(user?.following) ? user.following : [];

    if (virtualMeta) {
      const mergedFollowing = buildVirtualFollowSample(
        virtualMeta,
        "following",
        realFollowing
      );
      const totalCount = (virtualMeta.followingCount || 0) + realFollowing.length;
      return res.status(200).json({
        success: true,
        message: `Lấy danh sách đang theo dõi của ${virtualMeta.username} thành công`,
        username: user?.username || virtualMeta.username,
        fullName: user?.fullName || virtualMeta.fullName,
        totalFollowingCount: totalCount,
        realFollowingCount: realFollowing.length,
        displayedFollowingCount: totalCount,
        following: mergedFollowing,
      });
    }

    res.status(200).json({
      success: true,
      message: `Lấy danh sách đang theo dõi của ${user.username} thành công`,
      username: user.username,
      fullName: user.fullName,
      totalFollowingCount: realFollowing.length,
      realFollowingCount: realFollowing.length,
      displayedFollowingCount: realFollowing.length,
      following: realFollowing,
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
    let user = null;

    if (mongoose.Types.ObjectId.isValid(userId)) {
      user = await User.findById(userId)
        .populate({
          path: "followers",
          select: "username fullName profilePicture checkMark isPrivate",
        })
        .select("username fullName email isFake isVirtual followers")
        .lean();
    }
    if (!user) {
      user = await User.findOne({ username: userId })
        .populate({
          path: "followers",
          select: "username fullName profilePicture checkMark isPrivate",
        })
        .select("username fullName email isFake isVirtual followers")
        .lean();
    }

    const virtualFallback = !user ? getVirtualUserByIdentifier(userId) : null;
    if (!user && virtualFallback) {
      user = await User.findOne({ username: virtualFallback.username })
        .populate({
          path: "followers",
          select: "username fullName profilePicture checkMark isPrivate",
        })
        .select("username fullName email isFake isVirtual followers")
        .lean();
    }

    if (!user && !virtualFallback) {
      return res
        .status(404)
        .json({ success: false, message: "Không tìm thấy người dùng" });
    }

    const isSeededVirtual = Boolean(
      !user || user.email?.endsWith("@virtual.ig.local") || user.isFake || user.isVirtual
    );
    const virtualMeta = isSeededVirtual
      ? getVirtualUserByIdentifier(user?.username || virtualFallback?.username)
      : null;
    const realFollowers = Array.isArray(user?.followers) ? user.followers : [];

    if (virtualMeta) {
      const mergedFollowers = buildVirtualFollowSample(
        virtualMeta,
        "followers",
        realFollowers
      );
      const totalCount = (virtualMeta.followersCount || 0) + realFollowers.length;
      return res.status(200).json({
        success: true,
        message: `Lấy danh sách người theo dõi của ${virtualMeta.username} thành công`,
        username: user?.username || virtualMeta.username,
        fullName: user?.fullName || virtualMeta.fullName,
        totalFollowersCount: totalCount,
        realFollowersCount: realFollowers.length,
        displayedFollowersCount: totalCount,
        isBuffed: false,
        followers: mergedFollowers,
      });
    }

    res.status(200).json({
      success: true,
      message: `Lấy danh sách người theo dõi của ${user.username} thành công`,
      username: user.username,
      fullName: user.fullName,
      totalFollowersCount: realFollowers.length,
      realFollowersCount: realFollowers.length,
      displayedFollowersCount: realFollowers.length,
      isBuffed: false,
      followers: realFollowers,
    });
  } catch (error) {
    console.error("Lỗi khi lấy danh sách người theo dõi:", error);
    res.status(500).json({
      success: false,
      message: "Lỗi máy chủ khi lấy danh sách người theo dõi",
    });
  }
};
