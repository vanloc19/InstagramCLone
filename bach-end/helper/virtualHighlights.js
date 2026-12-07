import { REAL_VIRTUAL_VIDEOS } from './realVirtualVideos.js';
import { VIRTUAL_HOME_FEED } from './realisticEngagement.js';

function hashString(str) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

const PHOTO_POOL = (() => {
  const urls = [];
  const seen = new Set();
  for (const post of VIRTUAL_HOME_FEED) {
    if (post.type === 'image' && post.fileUrl && !seen.has(post.fileUrl)) {
      seen.add(post.fileUrl);
      urls.push({ url: post.fileUrl, caption: post.caption || '' });
    }
    if (Array.isArray(post.media)) {
      for (const m of post.media) {
        if (m?.type === 'image' && m.url && !seen.has(m.url)) {
          seen.add(m.url);
          urls.push({ url: m.url, caption: post.caption || '' });
        }
      }
    }
  }
  return urls;
})();

const HIGHLIGHT_THEMES = [
  { title: 'Đà Lạt 🌲', captions: ['Sáng sớm sương mù Đà Lạt 🌫️', 'Ly cà phê ấm giữa đồi thông ☕', 'Hoàng hôn chill cực kỳ ✨'] },
  { title: 'Cà phê ☕', captions: ['Góc quen cuối tuần ☕', 'Matcha đá xay siêu ngon 🍵', 'Ngồi chill đọc sách cả buổi 📖'] },
  { title: 'OOTD ✨', captions: ['Outfit hôm nay nhẹ nhàng thôi 👗', 'Lên đồ dạo phố cuối tuần 💫', 'Gương quen mỗi sáng 🪞'] },
  { title: 'Du lịch 🌊', captions: ['Biển xanh nắng vàng ☀️', 'Lưu lại cung đường siêu đẹp 🚗', 'Một chuyến đi chữa lành 🌴'] },
  { title: 'Foodie 🍜', captions: ['Quán ruột không thể bỏ qua 😋', 'Tối nay ăn gì cho ngon ta 🥢', 'Bánh ngọt chiều mưa 🍰'] },
  { title: 'Film 🎞️', captions: ['Cuộn film mới tráng xong 📷', 'Khoảnh khắc bình yên qua ống kính 35mm', 'Nắng chiều xuyên qua tán lá 🍃'] },
  { title: 'Vibes 🎶', captions: ['Mood hôm nay rất vui 🎀', 'Nhạc hay cho ngày năng động 🎧', 'Ánh đèn thành phố về đêm 🌃'] },
  { title: 'Besties 💖', captions: ['Cuối tuần cùng hội bạn thân 🥰', 'Đi đâu cũng vui miễn có nhau ✨', 'Kỷ niệm đáng nhớ 2026 💕'] },
];

function buildVideoThumb(videoUrl) {
  if (!videoUrl) return '';
  if (videoUrl.includes('/video/upload/') && videoUrl.endsWith('.mp4')) {
    return videoUrl
      .replace('/video/upload/', '/video/upload/so_1.5,w_480,c_limit/')
      .replace(/\.mp4$/i, '.jpg');
  }
  return '';
}

export function getVirtualHighlightsForUser(virtualUser) {
  if (!virtualUser?.username) return [];
  const seedBase = hashString(virtualUser.username);
  const albumCount = 4 + (seedBase % 3); // 4 to 6 rich albums per creator
  const highlights = [];
  const baseVideoIdx =
    typeof virtualUser.primaryRealVideoIndex === 'number'
      ? virtualUser.primaryRealVideoIndex
      : seedBase % Math.max(1, REAL_VIRTUAL_VIDEOS.length);

  for (let a = 0; a < albumCount; a++) {
    const theme = HIGHLIGHT_THEMES[(seedBase + a * 3) % HIGHLIGHT_THEMES.length];
    const slideCount = 3 + ((seedBase + a) % 4); // 3 to 6 slides mixing photos + videos
    const items = [];
    let coverUrl = '';

    for (let s = 0; s < slideCount; s++) {
      const preferVideo =
        REAL_VIRTUAL_VIDEOS.length > 0 &&
        (s % 2 === 1 || (a === 0 && s === 0 && virtualUser.gender === 'women'));

      const createdAt = new Date(
        Date.now() - ((a * 19 + s * 4 + 2) % 90) * 86400000
      ).toISOString();

      if (preferVideo) {
        const vIdx = (baseVideoIdx + a * 11 + s * 7) % REAL_VIRTUAL_VIDEOS.length;
        const vid = REAL_VIRTUAL_VIDEOS[vIdx];
        if (!coverUrl) {
          coverUrl = buildVideoThumb(vid.url);
        }
        items.push({
          _id: `vhitem_${virtualUser.username}_${a}_${s}`,
          media: vid.url,
          mediaType: 'video',
          caption: vid.caption || theme.captions[s % theme.captions.length],
          createdAt,
        });
      } else if (PHOTO_POOL.length > 0) {
        const pIdx = (seedBase + a * 13 + s * 5) % PHOTO_POOL.length;
        const photo = PHOTO_POOL[pIdx];
        if (!coverUrl) {
          coverUrl = photo.url;
        }
        items.push({
          _id: `vhitem_${virtualUser.username}_${a}_${s}`,
          media: photo.url,
          mediaType: 'image',
          caption: theme.captions[s % theme.captions.length] || photo.caption,
          createdAt,
        });
      }
    }

    if (!coverUrl && items[0]) {
      coverUrl = items[0].mediaType === 'image' ? items[0].media : buildVideoThumb(items[0].media);
    }

    if (items.length > 0) {
      highlights.push({
        _id: `vhl_${virtualUser.username}_${a}`,
        owner: String(virtualUser._id || virtualUser.id || ''),
        title: theme.title,
        coverUrl: coverUrl || virtualUser.profilePicture || '',
        items,
        isVirtual: true,
        createdAt: items[0].createdAt,
      });
    }
  }

  return highlights;
}
