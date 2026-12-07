import Post from "../models/post.model.js";
import Comment from "../models/comment.model.js";
import User from "../models/user.model.js";
import Story from "../models/story.model.js";
import VirtualInteraction from "../models/virtualInteraction.model.js";
import { archiveExpiredStories } from "../helper/ScanStory.js";
import { getVirtualHomeStories } from "../helper/virtualStories.js";
import { ensureVirtualMessengerSeeded } from "../helper/virtualMessengerSeed.js";
import {
  VIRTUAL_HOME_FEED,
  getPostBaseLikes,
  getSeedCommentSummaryForPost,
} from "../helper/realisticEngagement.js";

export const getPostHome = async (req, res) => {
  try {
    const page = Math.max(1, parseInt(req.query.page) || 1);
    const limit = Math.max(1, parseInt(req.query.limit) || 15);
    const loggedInUserId = req.user?.id?.toString() || null;

    // 1. Lấy bài viết thật
    const posts = await Post.find()
      .populate("author", "username profilePicture fullName checkMark")
      .sort({ createdAt: -1 })
      .lean();

    // 2. Lấy danh sách story đang hoạt động & trạng thái đã xem từ DB
    const now = new Date();
    const vanlocUserForFeed = await User.findOne({ username: "vanloc19_6" })
      .select("_id")
      .lean();
    const activeStoriesForFeed = await Story.find({
      isArchived: false,
      $or: [
        { expiresAt: { $gt: now } },
        ...(vanlocUserForFeed ? [{ author: vanlocUserForFeed._id }] : []),
      ],
    })
      .select("author viewers")
      .lean();

    const storiesByAuthorFeed = new Map();
    for (const s of activeStoriesForFeed) {
      const aid = s.author?.toString();
      if (!aid) continue;
      if (!storiesByAuthorFeed.has(aid)) storiesByAuthorFeed.set(aid, []);
      storiesByAuthorFeed.get(aid).push(s);
    }

    const usersWithStoriesSet = new Set(storiesByAuthorFeed.keys());
    const usersViewedAllStoriesMap = new Map();
    for (const [aid, authorStories] of storiesByAuthorFeed.entries()) {
      const allViewed =
        Boolean(loggedInUserId) &&
        authorStories.length > 0 &&
        authorStories.every((s) =>
          Array.isArray(s.viewers) &&
          s.viewers.some((v) => (v.user || v._id)?.toString() === loggedInUserId)
        );
      usersViewedAllStoriesMap.set(aid, allViewed);
    }

    // 3. Pin bài viết nổi bật của camtu.tran (53k tim, 10k cmt) vào đúng vị trí thứ 2 (index 1) trên Trang chủ
    const validRealPosts = posts.filter((post) => post.author);
    const PINNED_ID = "vpost_u_vuser_55_0";
    const pinnedCamtu = VIRTUAL_HOME_FEED.find((p) => p._id === PINNED_ID);
    const virtualWithoutPinned = pinnedCamtu
      ? VIRTUAL_HOME_FEED.filter((p) => p._id !== PINNED_ID)
      : VIRTUAL_HOME_FEED;

    const totalPosts =
      validRealPosts.length +
      virtualWithoutPinned.length +
      (pinnedCamtu ? 1 : 0);
    const startIndex = (page - 1) * limit;
    const endIndex = startIndex + limit;
    const hasMore = endIndex < totalPosts;

    // Build combined index-accurate slice: [real[0], pinnedCamtu, ...real[1..], ...virtual]
    const pageItems = [];
    for (let idx = startIndex; idx < Math.min(endIndex, totalPosts); idx++) {
      if (idx === 0 && validRealPosts.length > 0) {
        pageItems.push({ kind: "real", post: validRealPosts[0] });
      } else if (pinnedCamtu && idx === (validRealPosts.length > 0 ? 1 : 0)) {
        pageItems.push({ kind: "virtual", post: pinnedCamtu });
      } else {
        const shiftedIdx = pinnedCamtu && idx > (validRealPosts.length > 0 ? 1 : 0) ? idx - 1 : idx;
        if (shiftedIdx < validRealPosts.length) {
          pageItems.push({ kind: "real", post: validRealPosts[shiftedIdx] });
        } else {
          const vIdx = shiftedIdx - validRealPosts.length;
          if (virtualWithoutPinned[vIdx]) {
            pageItems.push({ kind: "virtual", post: virtualWithoutPinned[vIdx] });
          }
        }
      }
    }

    const pageRealPosts = pageItems
      .filter((item) => item.kind === "real")
      .map((item) => item.post);
    const pageVirtualPosts = pageItems
      .filter((item) => item.kind === "virtual")
      .map((item) => item.post);

    // 4. Batch-fetch số lượng comment thật CHỈ cho các bài viết trên trang hiện tại
    const realPostObjectIds = pageRealPosts.map((p) => p._id);
    const realPostIdStrings = pageRealPosts.map((p) => p._id.toString());
    const virtualPostIdStrings = pageVirtualPosts.map((p) => p._id);

    const matchIds = [
      ...realPostObjectIds,
      ...realPostIdStrings,
      ...virtualPostIdStrings,
    ];

    const commentAgg =
      matchIds.length > 0
        ? await Comment.aggregate([
            { $match: { post: { $in: matchIds } } },
            {
              $group: {
                _id: {
                  postId: { $toString: "$post" },
                  isReply: { $ne: ["$parentId", null] },
                },
                count: { $sum: 1 },
              },
            },
          ])
        : [];

    const realCommentCounts = new Map();
    for (const row of commentAgg) {
      const pid = row._id.postId;
      const entry = realCommentCounts.get(pid) || { top: 0, reply: 0 };
      if (row._id.isReply) {
        entry.reply += row.count;
      } else {
        entry.top += row.count;
      }
      realCommentCounts.set(pid, entry);
    }

    // 5. Batch-fetch likes thật trên các bài viết ảo của trang hiện tại
    const virtualLikesDocs =
      virtualPostIdStrings.length > 0
        ? await VirtualInteraction.find({
            targetType: "post",
            targetId: { $in: virtualPostIdStrings },
          }).lean()
        : [];
    const virtualLikesMap = new Map(
      virtualLikesDocs.map((d) => [d.targetId, d.likes || []])
    );

    // 6. Xử lý bài viết thật trên trang hiện tại
    const processedRealPosts = pageRealPosts.map((post) => {
        const pid = post._id.toString();
        const likesArr = Array.isArray(post.likes)
          ? post.likes.map((id) => id?.toString()).filter(Boolean)
          : [];
        const isLike = loggedInUserId
          ? likesArr.includes(loggedInUserId)
          : false;

        const dbCounts = realCommentCounts.get(pid) || { top: 0, reply: 0 };
        const { seedTopCount, seedReplyCount } = getSeedCommentSummaryForPost(
          pid,
          post,
          vanlocUserForFeed?._id
        );

        const commentCount = dbCounts.top + seedTopCount;
        const replyCount = dbCounts.reply + seedReplyCount;
        const totalComments = commentCount + replyCount;
        const totalLikes =
          getPostBaseLikes(pid, post, vanlocUserForFeed?._id) + likesArr.length;

        return {
          ...post,
          likes: totalLikes,
          totalLikes,
          commentCount,
          replyCount,
          totalComments,
          engagement: {
            likes: totalLikes,
            comments: totalComments,
            total: totalLikes + totalComments,
          },
          isLike,
          isBuffed: false,
          hasStories: usersWithStoriesSet.has(post.author._id.toString()),
          hasViewedStories:
            usersViewedAllStoriesMap.get(post.author._id.toString()) || false,
        };
      });

    // 7. Xử lý bài viết ảo trên trang hiện tại
    const processedVirtualPosts = pageVirtualPosts.map((vpost) => {
      const extraLikes = virtualLikesMap.get(vpost._id) || [];
      const isLike = loggedInUserId
        ? extraLikes.some((id) => id.toString() === loggedInUserId)
        : false;
      const totalLikes =
        getPostBaseLikes(vpost._id, vpost) + extraLikes.length;

      const dbCounts = realCommentCounts.get(vpost._id) || { top: 0, reply: 0 };
      const { seedTopCount, seedReplyCount } = getSeedCommentSummaryForPost(
        vpost._id,
        vpost
      );

      const commentCount = dbCounts.top + seedTopCount;
      const replyCount = dbCounts.reply + seedReplyCount;
      const totalComments = commentCount + replyCount;

      return {
        ...vpost,
        likes: totalLikes,
        totalLikes,
        commentCount,
        replyCount,
        totalComments,
        engagement: {
          likes: totalLikes,
          comments: totalComments,
          total: totalLikes + totalComments,
        },
        isLike,
        isBuffed: false,
        hasStories: false,
        hasViewedStories: false,
      };
    });

    const realById = new Map(processedRealPosts.map((p) => [p._id.toString(), p]));
    const virtualById = new Map(
      processedVirtualPosts.map((p) => [p._id.toString(), p])
    );
    const paginatedPosts = pageItems
      .map((item) =>
        item.kind === "real"
          ? realById.get(item.post._id.toString())
          : virtualById.get(item.post._id.toString())
      )
      .filter(Boolean);

    res.status(200).json({
      success: true,
      posts: paginatedPosts,
      total: totalPosts,
      page,
      limit,
      hasMore,
      totalPages: Math.ceil(totalPosts / limit),
    });
  } catch (error) {
    console.error("Lỗi khi lấy bài viết trang chủ:", error);
    res.status(500).json({ success: false, message: "Lỗi máy chủ" });
  }
};

export const suggestUsers = async (req, res) => {
  try {
    await ensureVirtualMessengerSeeded().catch(() => {});
    const myId = req.user.id;
    const limit = Math.min(30, Math.max(1, parseInt(req.query.limit) || 15));

    const currentUser = await User.findById(myId).select("following").lean();
    const followingIds = currentUser
      ? currentUser.following.map((id) => id.toString())
      : [];

    let users = await User.find({
      _id: { $ne: myId, $nin: followingIds },
    })
      .select("username fullName profilePicture checkMark bio")
      .limit(limit * 2)
      .lean();

    const NEARBY_ZONES = [
      "Quận 1",
      "Quận 3",
      "Bình Thạnh",
      "Phú Nhuận",
      "Thủ Đức",
      "Cầu Giấy",
      "Hoàn Kiếm",
      "Hải Châu",
    ];

    users = users.map((u, idx) => {
      const seed = [...String(u.username || u._id)].reduce(
        (acc, ch) => (acc * 31 + ch.charCodeAt(0)) % 10000,
        7
      );
      const kmRaw = (0.3 + ((seed % 42) / 10)).toFixed(1);
      const zone = NEARBY_ZONES[(seed + idx) % NEARBY_ZONES.length];
      return {
        ...u,
        checkMark: !!u.checkMark,
        isBuffed: false,
        distanceKm: Number(kmRaw),
        locationLabel: `Gần bạn · ${kmRaw} km (${zone})`,
      };
    });

    users.sort((a, b) => a.distanceKm - b.distanceKm);
    users = users.slice(0, limit);

    res.status(200).json({
      success: true,
      users,
    });
  } catch (error) {
    console.error("Lỗi khi gợi ý người dùng:", error);
    res
      .status(500)
      .json({ success: false, message: "Lỗi máy chủ khi gợi ý người dùng" });
  }
};

// Lấy stories cho trang chủ - đã cập nhật để hỗ trợ audio
export const getStoryHome = async (req, res) => {
  try {
    const myId = req.user.id;
    const { userId } = req.query;

    // Tất cả story giữ vĩnh viễn (không tự động hết hạn / archive sau 24h)
    let storyCondition = {
      isArchived: false,
    };

    const isStoryViewedByMe = (story) =>
      Boolean(
        Array.isArray(story.viewers) &&
          story.viewers.some(
            (v) => (v.user || v._id)?.toString() === myId.toString()
          )
      );

    const vanlocUser = await User.findOne({ username: "vanloc19_6" }).lean();
    if (vanlocUser) {
      if (!userId) {
        const vanlocStories = await Story.find({
          author: vanlocUser._id,
          isArchived: false,
        })
          .select("_id author viewers")
          .populate("author", "username profilePicture checkMark")
          .sort({ createdAt: -1 })
          .lean();
        storyCondition.author = { $ne: vanlocUser._id };
        const stories = await Story.find(storyCondition)
          .select("_id author viewers")
          .populate("author", "username profilePicture checkMark")
          .sort({ createdAt: -1 })
          .lean();
        const allStories = [...vanlocStories, ...stories];
        const myStories = allStories.filter(
          (story) => story.author._id.toString() === myId.toString()
        );
        const otherStories = allStories.filter(
          (story) => story.author._id.toString() !== myId.toString()
        );
        const sortedStories = [...myStories, ...otherStories];
        const virtualStories = await getVirtualHomeStories(myId);
        return res.status(200).json({
          success: true,
          stories: [
            ...sortedStories.map((story) => ({
              _id: story._id,
              author: story.author,
              hasViewed: isStoryViewedByMe(story),
            })),
            ...virtualStories,
          ],
          isSpecificUser: !!userId,
        });
      } else if (userId && userId.toString() === vanlocUser._id.toString()) {
        const vanlocStories = await Story.find({
          author: vanlocUser._id,
          isArchived: false,
        })
          .select("_id author viewers")
          .populate("author", "username profilePicture checkMark")
          .sort({ createdAt: -1 })
          .lean();
        return res.status(200).json({
          success: true,
          stories: vanlocStories.map((story) => ({
            _id: story._id,
            author: story.author,
            hasViewed: isStoryViewedByMe(story),
          })),
          isSpecificUser: !!userId,
        });
      }
    }

    const stories = await Story.find(storyCondition)
      .select("_id author viewers")
      .populate("author", "username profilePicture checkMark")
      .sort({ createdAt: -1 })
      .lean();

    const myStories = stories.filter(
      (story) => story.author._id.toString() === myId.toString()
    );
    const otherStories = stories.filter(
      (story) => story.author._id.toString() !== myId.toString()
    );
    const sortedStories = [...myStories, ...otherStories];
    const virtualStories = !userId ? await getVirtualHomeStories(myId) : [];

    res.status(200).json({
      success: true,
      stories: [
        ...sortedStories.map((story) => ({
          _id: story._id,
          author: story.author,
          hasViewed: isStoryViewedByMe(story),
        })),
        ...virtualStories,
      ],
      isSpecificUser: !!userId,
    });
  } catch (error) {
    console.error("Lỗi khi lấy stories:", error);
    res
      .status(500)
      .json({ success: false, message: "Lỗi server khi lấy stories" });
  }
};
