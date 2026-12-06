import Post from "../models/post.model.js";
import Comment from "../models/comment.model.js";
import User from "../models/user.model.js";
import Story from "../models/story.model.js";
import VirtualInteraction from "../models/virtualInteraction.model.js";
import { archiveExpiredStories } from "../helper/ScanStory.js";
import {
  VIRTUAL_POSTS,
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

    // 3. Batch-fetch số lượng comment thật cho cả bài thật lẫn bài ảo (1 query duy nhất)
    const realPostObjectIds = posts.map((p) => p._id);
    const realPostIdStrings = posts.map((p) => p._id.toString());
    const virtualPostIdStrings = VIRTUAL_POSTS.map((p) => p._id);

    const commentAgg = await Comment.aggregate([
      {
        $match: {
          post: {
            $in: [
              ...realPostObjectIds,
              ...realPostIdStrings,
              ...virtualPostIdStrings,
            ],
          },
        },
      },
      {
        $group: {
          _id: {
            postId: { $toString: "$post" },
            isReply: { $ne: ["$parentId", null] },
          },
          count: { $sum: 1 },
        },
      },
    ]);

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

    // 4. Batch-fetch likes thật trên các bài viết ảo
    const virtualLikesDocs = await VirtualInteraction.find({
      targetType: "post",
      targetId: { $in: virtualPostIdStrings },
    }).lean();
    const virtualLikesMap = new Map(
      virtualLikesDocs.map((d) => [d.targetId, d.likes || []])
    );

    // 5. Xử lý bài viết thật (không còn buff admin 200k-500k)
    const processedRealPosts = posts
      .filter((post) => post.author)
      .map((post) => {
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

    // 6. Xử lý bài viết ảo (cho phép tim thật + comment thật + comment cộng đồng)
    const processedVirtualPosts = VIRTUAL_POSTS.map((vpost) => {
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

    // 7. Sắp xếp: bài viết thật mới nhất trước -> bài viết cộng đồng mới nhất sau
    const allPosts = [...processedRealPosts, ...processedVirtualPosts];

    const totalPosts = allPosts.length;
    const startIndex = (page - 1) * limit;
    const endIndex = startIndex + limit;
    const paginatedPosts = allPosts.slice(startIndex, endIndex);
    const hasMore = endIndex < totalPosts;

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
    const myId = req.user.id;
    const limit = parseInt(req.query.limit) || 10;

    const currentUser = await User.findById(myId).select("following").lean();
    const followingIds = currentUser
      ? currentUser.following.map((id) => id.toString())
      : [];

    let users = await User.find({
      _id: { $ne: myId, $nin: followingIds },
    })
      .select("-password -email -phoneNumber -followers -following -posts")
      .limit(limit)
      .lean();

    users = users.map((u) => ({
      ...u,
      checkMark: !!u.checkMark,
      isBuffed: false,
    }));

    users.sort((a, b) => {
      if (b.checkMark && !a.checkMark) return 1;
      if (!b.checkMark && a.checkMark) return -1;
      return a.username.localeCompare(b.username);
    });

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

    await archiveExpiredStories();

    let storyCondition = {
      isArchived: false,
      expiresAt: { $gt: new Date() },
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
        return res.status(200).json({
          success: true,
          stories: sortedStories.map((story) => ({
            _id: story._id,
            author: story.author,
            hasViewed: isStoryViewedByMe(story),
          })),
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

    res.status(200).json({
      success: true,
      stories: sortedStories.map((story) => ({
        _id: story._id,
        author: story.author,
        hasViewed: isStoryViewedByMe(story),
      })),
      isSpecificUser: !!userId,
    });
  } catch (error) {
    console.error("Lỗi khi lấy stories:", error);
    res
      .status(500)
      .json({ success: false, message: "Lỗi server khi lấy stories" });
  }
};
