import StoryMusic from "../models/storyMusic.model.js";
import { REAL_VIRTUAL_VIDEOS, buildFaceAvatarFromVideoUrl } from "./realVirtualVideos.js";
import {
  VIRTUAL_USERS,
  EXTENDED_USERS,
  VIRTUAL_HOME_FEED,
} from "./realisticEngagement.js";

// Varied slide count pattern per creator (mix of 1 to 5 slides: videos + photos with music)
const SLIDE_COUNT_PATTERN = [
  3, 2, 4, 2, 5, 1, 3, 2, 4, 2, 3, 1,
  4, 2, 3, 5, 2, 3, 1, 4, 2, 3, 2, 3,
];

const STORY_PHOTO_CAPTIONS = [
  "Một buổi chiều thật chill 🌤️✨",
  "Mood hôm nay nhẹ nhàng thế thôi 🤍",
  "Cà phê sáng tiếp năng lượng ☕🌿",
  "Góc nhỏ bình yên giữa tuần 🌸",
  "Lưu lại khoảnh khắc đáng nhớ 💫",
  "Ánh nắng hôm nay đẹp quá trời ☀️",
  "Đi đâu không quan trọng, miễn vui là được 🌊",
  "Chút vibe cuối tuần siêu mê 🎶",
];

// Collect verified high-res portrait/lifestyle photo URLs from VIRTUAL_HOME_FEED
const PHOTO_POOL = (() => {
  const urls = [];
  const seen = new Set();
  for (const post of VIRTUAL_HOME_FEED) {
    if (post.type === "image" && post.fileUrl && !seen.has(post.fileUrl)) {
      seen.add(post.fileUrl);
      urls.push(post.fileUrl);
      if (urls.length >= 60) break;
    }
  }
  return urls;
})();

// Cache StoryMusic tracks for 5 minutes to avoid redundant DB queries
let cachedMusic = [];
let cachedMusicAt = 0;
const MUSIC_CACHE_TTL_MS = 5 * 60 * 1000;

async function getCachedStoryMusic() {
  const now = Date.now();
  if (cachedMusic.length > 0 && now - cachedMusicAt < MUSIC_CACHE_TTL_MS) {
    return cachedMusic;
  }
  try {
    const list = await StoryMusic.find().sort({ createdAt: -1 }).lean();
    cachedMusic = list.filter((m) => m && m.media);
    cachedMusicAt = now;
  } catch {
    // Keep previous cache on transient error
  }
  return cachedMusic;
}

// Track viewed virtual stories per viewerId in memory
const viewedByUser = new Map();

export function isVirtualStoryId(storyId) {
  return typeof storyId === "string" && storyId.startsWith("vstory_");
}

export function markVirtualStoryViewed(storyId, viewerId) {
  if (!storyId || !viewerId) return [];
  const key = viewerId.toString();
  if (!viewedByUser.has(key)) {
    viewedByUser.set(key, new Set());
  }
  viewedByUser.get(key).add(storyId);
  return [];
}

function hasViewerSeen(storyId, viewerId) {
  if (!viewerId) return false;
  const set = viewedByUser.get(viewerId.toString());
  return Boolean(set && set.has(storyId));
}

// Deterministic creator list: 44 creators (36 pretty female creators + 8 male creators)
// using both original & newly uploaded real vertical videos across Stories
const STORY_CREATORS = (() => {
  const baseWomen = VIRTUAL_USERS.filter((u) => u.gender === "women");
  const extraWomen = EXTENDED_USERS.filter((u) => u.gender === "women")
    .slice(0, Math.max(0, 36 - baseWomen.length))
    .map((u, idx) => {
      // Assign extra female story creators to newly uploaded videos (index 59+) first
      const poolLen = Math.max(1, REAL_VIRTUAL_VIDEOS.length);
      const vidIdx = poolLen > 59 ? 59 + ((idx * 3) % (poolLen - 59)) : idx % poolLen;
      return {
        ...u,
        primaryRealVideoIndex: vidIdx,
        profilePicture:
          REAL_VIRTUAL_VIDEOS[vidIdx]?.url
            ? buildFaceAvatarFromVideoUrl(REAL_VIRTUAL_VIDEOS[vidIdx].url, 2)
            : u.profilePicture,
      };
    });
  const women = [...baseWomen, ...extraWomen].slice(0, 36);
  const men = VIRTUAL_USERS.filter((u) => u.gender === "men").slice(0, 8);
  const interleaved = [];
  let wi = 0;
  let mi = 0;
  while (wi < women.length || mi < men.length) {
    for (let k = 0; k < 4 && wi < women.length; k++) {
      interleaved.push(women[wi++]);
    }
    if (mi < men.length) {
      interleaved.push(men[mi++]);
    }
  }
  return interleaved;
})();

function buildCreatorStories(creator, creatorIdx, musicList) {
  const slideCount =
    SLIDE_COUNT_PATTERN[creatorIdx % SLIDE_COUNT_PATTERN.length];
  const isWoman = creator.gender === "women";
  const slides = [];
  const now = Date.now();

  for (let sIdx = 0; sIdx < slideCount; sIdx++) {
    const seed = creatorIdx * 7 + sIdx * 3;
    // Female creators get rich mix of real Reels videos (~65%) + photo-with-music (~35%)
    // Male creators get photo-with-music + occasional video
    const useVideo =
      REAL_VIRTUAL_VIDEOS.length > 0 &&
      (isWoman ? sIdx % 3 !== 1 : sIdx === 0 && creatorIdx % 2 === 0);

    const createdAt = new Date(
      now - ((creatorIdx * 37 + (slideCount - sIdx) * 23) % 720) * 60 * 1000
    ).toISOString();

    const storyId = `vstory_${creator._id}_${sIdx}`;
    const author = {
      _id: creator._id,
      username: creator.username,
      profilePicture: creator.profilePicture,
      checkMark: Boolean(creator.checkMark),
    };

    if (useVideo) {
      // Match first slide directly to creator's own face-avatar video so avatar face matches video 1:1!
      const baseVidIdx =
        typeof creator.primaryRealVideoIndex === "number"
          ? creator.primaryRealVideoIndex
          : creatorIdx * 3;
      // Slide 0 matches creator's face avatar 1:1; subsequent video slides pull fresh videos from the expanded catalog
      const vid =
        REAL_VIRTUAL_VIDEOS[
          (baseVidIdx + sIdx * 17) % REAL_VIRTUAL_VIDEOS.length
        ];
      const vDur = Math.min(Math.max(Number(vid.duration) || 15, 6), 45);
      slides.push({
        _id: storyId,
        author,
        media: vid.url,
        mediaType: "video",
        caption: vid.caption || "",
        audio: null,
        audioStart: 0,
        audioDuration: null,
        videoDuration: vDur,
        muteOriginalAudio: false,
        hasAudio: false,
        isVideoWithAudio: false,
        isImageWithAudio: false,
        musicInfo: null,
        createdAt,
        expiresAt: "2099-01-01T00:00:00.000Z",
        isArchived: false,
        isVirtual: true,
      });
    } else {
      const photoUrl =
        PHOTO_POOL[seed % Math.max(1, PHOTO_POOL.length)] ||
        creator.profilePicture;
      const track =
        musicList.length > 0 ? musicList[seed % musicList.length] : null;
      const attachMusic = Boolean(track) && sIdx % 4 !== 3;
      const trackDur = Number(track?.duration) || 20;
      const clipStart =
        track && trackDur > 25 ? Math.min(Math.floor(trackDur * 0.2), 18) : 0;
      const clipDuration = attachMusic
        ? Math.min(15, Math.max(8, Math.round(trackDur - clipStart)))
        : null;

      slides.push({
        _id: storyId,
        author,
        media: photoUrl,
        mediaType: attachMusic ? "image/audio" : "image",
        caption: STORY_PHOTO_CAPTIONS[seed % STORY_PHOTO_CAPTIONS.length],
        audio: attachMusic ? track.media : null,
        audioStart: attachMusic ? clipStart : 0,
        audioDuration: clipDuration,
        videoDuration: null,
        muteOriginalAudio: false,
        hasAudio: attachMusic,
        isVideoWithAudio: false,
        isImageWithAudio: attachMusic,
        musicInfo: attachMusic
          ? {
              _id: track._id?.toString?.() || "",
              nameMusic: track.nameMusic,
              author: track.author,
              image: track.image,
            }
          : null,
        createdAt,
        expiresAt: "2099-01-01T00:00:00.000Z",
        isArchived: false,
        isVirtual: true,
      });
    }
  }

  return slides;
}

export async function getVirtualHomeStories(viewerId = null) {
  const musicList = await getCachedStoryMusic();
  const flat = [];

  for (let i = 0; i < STORY_CREATORS.length; i++) {
    const creator = STORY_CREATORS[i];
    const slides = buildCreatorStories(creator, i, musicList);
    for (const s of slides) {
      flat.push({
        _id: s._id,
        author: s.author,
        hasViewed: hasViewerSeen(s._id, viewerId),
      });
    }
  }

  return flat;
}

export { STORY_CREATORS as VIRTUAL_STORY_CREATORS };

export function getVirtualStoryStatusMap(viewerId = null) {
  const statusMap = new Map();
  for (let i = 0; i < STORY_CREATORS.length; i++) {
    const creator = STORY_CREATORS[i];
    const slideCount = SLIDE_COUNT_PATTERN[i % SLIDE_COUNT_PATTERN.length];
    let allViewed = slideCount > 0;
    for (let sIdx = 0; sIdx < slideCount; sIdx++) {
      const storyId = `vstory_${creator._id}_${sIdx}`;
      if (!hasViewerSeen(storyId, viewerId)) {
        allViewed = false;
        break;
      }
    }
    statusMap.set(creator.username, {
      hasStory: slideCount > 0,
      hasViewedStories: allViewed,
    });
  }
  return statusMap;
}

export async function getVirtualStoriesByUser(userIdOrUsername, viewerId = null) {
  if (!userIdOrUsername) return null;
  const normalized = userIdOrUsername.toString().toLowerCase();
  const idx = STORY_CREATORS.findIndex(
    (u) =>
      u._id.toLowerCase() === normalized ||
      u.username.toLowerCase() === normalized
  );
  if (idx === -1) return null;

  const musicList = await getCachedStoryMusic();
  const slides = buildCreatorStories(STORY_CREATORS[idx], idx, musicList).map(
    (s) => ({
      ...s,
      hasViewed: hasViewerSeen(s._id, viewerId),
    })
  );

  return {
    author: STORY_CREATORS[idx],
    stories: slides,
    hasStory: slides.length > 0,
    allViewed: slides.length > 0 && slides.every((s) => s.hasViewed),
  };
}
