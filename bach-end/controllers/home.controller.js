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
import {
  getCache,
  setCache,
  parseFeedSeed,
  seededShuffle,
} from "../utils/responseCache.js";

async function getCachedVanlocUser() {
  const cached = getCache("meta:vanlocUser");
  if (cached !== undefined) return cached;
  const doc = await User.findOne({ username: "vanloc19_6" })
    .select("_id username")
    .lean();
  return setCache("meta:vanlocUser", doc || null, 300_000);
}

async function getCachedHomeRealPosts() {
  const cached = getCache("home:realPosts");
  if (cached !== undefined) return cached;
  const posts = await Post.find()
    .populate("author", "username profilePicture fullName checkMark")
    .sort({ createdAt: -1 })
    .lean();
  return setCache("home:realPosts", posts, 30_000);
}

function isVideoPost(post) {
  return (
    post?.type === "video" ||
    (Array.isArray(post?.media) && post.media.some((m) => m?.type === "video"))
  );
}

export const getPostHome = async (req, res) => {
  try {
    const page = Math.max(1, parseInt(req.query.page) || 1);
    const limit = Math.max(1, parseInt(req.query.limit) || 15);
    const loggedInUserId = req.user?.id?.toString() || null;
    const effectiveSeed =
      parseFeedSeed(req.query.seed) ||
      (Math.floor(Date.now() / 1_800_000) >>> 0) ||
      1;

    // 1 & 2. Fetch real posts, cached vanloc meta, and active stories in parallel
    const now = new Date();
    const [posts, vanlocUserForFeed] = await Promise.all([
      getCachedHomeRealPosts(),
      getCachedVanlocUser(),
    ]);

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

    // 3. Keep ONLY the 3 exact pinned posts (_huyenn.004, camtu.tran video, ngoclan.01 video)
    // and shuffle their top order randomly per session seed (while keeping brand-new <10m uploads #1).
    const validRealPosts = posts.filter((post) => post.author);
    const pinnedRealIds = new Set();
    const pinnedVirtualIds = new Set();
    const pinnedItems = [];

    // If the newest real post was just published (within last 10 minutes), keep it #1 so user immediately sees their new upload
    const freshThresholdMs = 10 * 60 * 1000;
    let freshTopCreator = null;
    if (validRealPosts.length > 0) {
      const newest = validRealPosts[0];
      const newestAgeMs = Date.now() - new Date(newest.createdAt || 0).getTime();
      if (Number.isFinite(newestAgeMs) && newestAgeMs >= 0 && newestAgeMs < freshThresholdMs) {
        pinnedItems.push({ kind: "real", post: newest });
        pinnedRealIds.add(newest._id.toString());
        freshTopCreator = String(newest.author?.username || "").toLowerCase();
      }
    }

    const pinnedTrio = [];

    // Pinned #1: _huyenn.004's newest pinned real post
    if (freshTopCreator !== "_huyenn.004") {
      const pinnedHuyen = validRealPosts.find(
        (p) =>
          !pinnedRealIds.has(p._id.toString()) &&
          /huyen/i.test(String(p.author?.username || ""))
      );
      if (pinnedHuyen) {
        pinnedTrio.push({ kind: "real", post: pinnedHuyen });
        pinnedRealIds.add(pinnedHuyen._id.toString());
      }
    }

    // Pinned #2: camtu.tran's exact pinned video (vpost_u_vuser_55_0)
    const PINNED_CAMTU_ID = "vpost_u_vuser_55_0";
    const pinnedCamtu = VIRTUAL_HOME_FEED.find((p) => p._id === PINNED_CAMTU_ID);
    if (pinnedCamtu) {
      pinnedTrio.push({ kind: "virtual", post: pinnedCamtu });
      pinnedVirtualIds.add(pinnedCamtu._id);
    }

    // Pinned #3: ngoclan.01's exact pinned video (vpost_u_vuser_57_0)
    const PINNED_NGOCLAN_ID = "vpost_u_vuser_57_0";
    const pinnedNgoclan = VIRTUAL_HOME_FEED.find((p) => p._id === PINNED_NGOCLAN_ID);
    if (pinnedNgoclan) {
      pinnedTrio.push({ kind: "virtual", post: pinnedNgoclan });
      pinnedVirtualIds.add(pinnedNgoclan._id);
    }

    // Randomly rotate ONLY those 3 exact pinned posts per session seed
    pinnedItems.push(
      ...seededShuffle(pinnedTrio, (effectiveSeed ^ 0x1b873593) >>> 0)
    );

    const virtualWithoutPinned = pinnedVirtualIds.size
      ? VIRTUAL_HOME_FEED.filter((p) => !pinnedVirtualIds.has(p._id))
      : VIRTUAL_HOME_FEED;

    const remainingReal = validRealPosts.filter(
      (p) => !pinnedRealIds.has(p._id.toString())
    );
    const realVideos = seededShuffle(
      remainingReal.filter((p) => isVideoPost(p)),
      effectiveSeed
    );
    const realImages = seededShuffle(
      remainingReal.filter((p) => !isVideoPost(p)),
      (effectiveSeed ^ 0x5bd1e995) >>> 0
    );

    // Keep user-uploaded real-audio videos & photo posts ahead of silent stock videos
    // Also exclude any virtual video whose URL already exists in real DB posts
    const realVideoUrlSet = new Set();
    for (const rp of validRealPosts) {
      if (rp.type === "video" && rp.fileUrl) realVideoUrlSet.add(rp.fileUrl);
      if (Array.isArray(rp.media)) {
        for (const m of rp.media) {
          if (m?.type === "video" && m?.url) realVideoUrlSet.add(m.url);
        }
      }
    }
    const virtualWithoutDupVideos = virtualWithoutPinned.filter(
      (p) => p.type !== "video" || !realVideoUrlSet.has(p.fileUrl)
    );

    const priorityVirtualVideos = seededShuffle(
      virtualWithoutDupVideos.filter(
        (p) =>
          p.type === "video" &&
          (p.isPriorityRealVideo === true || p.hasNativeAudio === true)
      ),
      (effectiveSeed ^ 0x9e3779b9) >>> 0
    );
    const virtualPhotos = seededShuffle(
      virtualWithoutDupVideos.filter((p) => p.type !== "video"),
      (effectiveSeed ^ 0x7f4a7c15) >>> 0
    );
    const stockSilentVideos = seededShuffle(
      virtualWithoutDupVideos.filter(
        (p) =>
          p.type === "video" &&
          !p.isPriorityRealVideo &&
          p.hasNativeAudio === false
      ),
      (effectiveSeed ^ 0x27d4eb2d) >>> 0
    );

    // Interleave prioritized real videos, real posts, priority real-audio videos, and photo posts naturally;
    // append silent stock videos strictly after the primary feed.
    const rotatedTail = [];
    let rv = 0;
    let ri = 0;
    let pv = 0;
    let vp = 0;
    while (
      rv < realVideos.length ||
      ri < realImages.length ||
      pv < priorityVirtualVideos.length ||
      vp < virtualPhotos.length
    ) {
      if (rv < realVideos.length) {
        rotatedTail.push({ kind: "real", post: realVideos[rv++] });
      } else if (pv < priorityVirtualVideos.length) {
        rotatedTail.push({ kind: "virtual", post: priorityVirtualVideos[pv++] });
      }

      if (vp < virtualPhotos.length) {
        rotatedTail.push({ kind: "virtual", post: virtualPhotos[vp++] });
      }

      if (ri < realImages.length) {
        rotatedTail.push({ kind: "real", post: realImages[ri++] });
      } else if (pv < priorityVirtualVideos.length) {
        rotatedTail.push({ kind: "virtual", post: priorityVirtualVideos[pv++] });
      }

      if (vp < virtualPhotos.length) {
        rotatedTail.push({ kind: "virtual", post: virtualPhotos[vp++] });
      }
    }

    for (const stockVid of stockSilentVideos) {
      rotatedTail.push({ kind: "virtual", post: stockVid });
    }

    const combinedFeed = [...pinnedItems, ...rotatedTail];
    const totalPosts = combinedFeed.length;
    const startIndex = (page - 1) * limit;
    const endIndex = startIndex + limit;
    const hasMore = endIndex < totalPosts;
    const pageItems = combinedFeed.slice(startIndex, endIndex);

    const pageRealPosts = pageItems
      .filter((item) => item.kind === "real")
      .map((item) => item.post);
    const pageVirtualPosts = pageItems
      .filter((item) => item.kind === "virtual")
      .map((item) => item.post);

    // 4 & 5. Batch-fetch real comments and virtual likes IN PARALLEL for the current page only
    const realPostObjectIds = pageRealPosts.map((p) => p._id);
    const realPostIdStrings = pageRealPosts.map((p) => p._id.toString());
    const virtualPostIdStrings = pageVirtualPosts.map((p) => p._id);

    const matchIds = [
      ...realPostObjectIds,
      ...realPostIdStrings,
      ...virtualPostIdStrings,
    ];

    const [commentAgg, virtualLikesDocs] = await Promise.all([
      matchIds.length > 0
        ? Comment.aggregate([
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
        : Promise.resolve([]),
      virtualPostIdStrings.length > 0
        ? VirtualInteraction.find({
            targetType: "post",
            targetId: { $in: virtualPostIdStrings },
          }).lean()
        : Promise.resolve([]),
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

    const vanlocUser = await getCachedVanlocUser();
    if (vanlocUser) {
      if (!userId) {
        storyCondition.author = { $ne: vanlocUser._id };
        const [vanlocStories, stories, virtualStories] = await Promise.all([
          Story.find({
            author: vanlocUser._id,
            isArchived: false,
          })
            .select("_id author viewers")
            .populate("author", "username profilePicture checkMark")
            .sort({ createdAt: -1 })
            .lean(),
          Story.find(storyCondition)
            .select("_id author viewers")
            .populate("author", "username profilePicture checkMark")
            .sort({ createdAt: -1 })
            .lean(),
          getVirtualHomeStories(myId),
        ]);
        const allStories = [...vanlocStories, ...stories];
        const myStories = allStories.filter(
          (story) => story.author?._id?.toString() === myId.toString()
        );
        const otherStories = allStories.filter(
          (story) => story.author?._id?.toString() !== myId.toString()
        );
        const sortedStories = [...myStories, ...otherStories];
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

    const [stories, virtualStories] = await Promise.all([
      Story.find(storyCondition)
        .select("_id author viewers")
        .populate("author", "username profilePicture checkMark")
        .sort({ createdAt: -1 })
        .lean(),
      !userId ? getVirtualHomeStories(myId) : Promise.resolve([]),
    ]);

    const myStories = stories.filter(
      (story) => story.author?._id?.toString() === myId.toString()
    );
    const otherStories = stories.filter(
      (story) => story.author?._id?.toString() !== myId.toString()
    );
    const sortedStories = [...myStories, ...otherStories];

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
