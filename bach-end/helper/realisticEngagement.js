import mongoose from "mongoose";

// Deterministic string hash & Mulberry32 PRNG so virtual users, posts, and 100k seed comments stay 100% stable across refreshes
function hashString(str) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function createRng(seedStr) {
  let a = hashString(String(seedStr)) || 1;
  return function rng() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pick(rng, arr) {
  return arr[Math.floor(rng() * arr.length)];
}

// 60 curated Vietnamese community personas (used for feed posts & small engagement)
const PERSONA_SPECS = [
  { username: "khanhlinh.daily", fullName: "Nguyễn Khánh Linh", gender: "women", checkMark: false, bio: "Cà phê sáng & những góc phố bình yên ☕✨" },
  { username: "minhkhoi.99", fullName: "Trần Minh Khôi", gender: "men", checkMark: false, bio: "Chụp ảnh dạo | Sài Gòn - Đà Lạt 📷" },
  { username: "thaovy.corner", fullName: "Lê Thảo Vy", gender: "women", checkMark: false, bio: "Sống chậm lại một nhịp 🌿" },
  { username: "hoangnam.film", fullName: "Phạm Hoàng Nam", gender: "men", checkMark: false, bio: "35mm & street stories 🎞️" },
  { username: "ngocanh.vibes", fullName: "Vũ Ngọc Ánh", gender: "women", checkMark: false, bio: "Foodie & travel addict 🍜✈️" },
  { username: "quocbao.dev", fullName: "Đặng Quốc Bảo", gender: "men", checkMark: false, bio: "Code, coffee and weekend rides 💻🏍️" },
  { username: "maiphuong_04", fullName: "Bùi Mai Phương", gender: "women", checkMark: false, bio: "Bookstore & matcha lover 🍵📚" },
  { username: "tuananh.nguyen", fullName: "Nguyễn Tuấn Anh", gender: "men", checkMark: false, bio: "Hà Nội mùa thu đẹp nhất 🍂" },
  { username: "hathu.studio", fullName: "Đỗ Hà Thu", gender: "women", checkMark: true, bio: "Visual designer & lifestyle ✨" },
  { username: "giabao_tran", fullName: "Trần Gia Bảo", gender: "men", checkMark: false, bio: "Chạy bộ mỗi sáng 🏃‍♂️" },
  { username: "myduyen.21", fullName: "Hồ Mỹ Duyên", gender: "women", checkMark: false, bio: "Nắng gió biển xanh 🌊" },
  { username: "ducmanh.le", fullName: "Lê Đức Mạnh", gender: "men", checkMark: false, bio: "Minimalist living." },
  { username: "baotram.art", fullName: "Ngô Bảo Trâm", gender: "women", checkMark: false, bio: "Sketchbook & rainy days 🎨" },
  { username: "thanhdat_pt", fullName: "Dương Thanh Đạt", gender: "men", checkMark: false, bio: "Gym • Nutrition • Consistency 💪" },
  { username: "yennhi.pham", fullName: "Phạm Yến Nhi", gender: "women", checkMark: false, bio: "Mỗi ngày một niềm vui nhỏ 🌸" },
  { username: "hoangphuc.sg", fullName: "Lý Hoàng Phúc", gender: "men", checkMark: false, bio: "Sài Gòn không vội." },
  { username: "kimngan_diary", fullName: "Mai Kim Ngân", gender: "women", checkMark: false, bio: "Skincare & cozy home 🕯️" },
  { username: "vietanh.ho", fullName: "Hồ Việt Anh", gender: "men", checkMark: false, bio: "Acoustic guitar & late nights 🎸" },
  { username: "lanphuong.98", fullName: "Trương Lan Phương", gender: "women", checkMark: false, bio: "Tìm kiếm những quán cafe mới ☕" },
  { username: "nhatminh.vo", fullName: "Võ Nhật Minh", gender: "men", checkMark: false, bio: "Tech & photography 📸" },
  { username: "phuongthao.2k", fullName: "Cao Phương Thảo", gender: "women", checkMark: false, bio: "Sunshine on my mind ☀️" },
  { username: "trungduc_bui", fullName: "Bùi Trung Đức", gender: "men", checkMark: false, bio: "Du lịch bụi khắp Việt Nam 🗺️" },
  { username: "thanhhuyen.hn", fullName: "Đinh Thanh Huyền", gender: "women", checkMark: false, bio: "Baking & flowers 🧁🌷" },
  { username: "huyhoang_k", fullName: "Phan Huy Hoàng", gender: "men", checkMark: false, bio: "Coffee first, talk later." },
  { username: "minhthu.notes", fullName: "Nguyễn Minh Thư", gender: "women", checkMark: false, bio: "Lưu giữ thanh xuân 📷" },
  { username: "quanghuy.01", fullName: "Trần Quang Huy", gender: "men", checkMark: false, bio: "UI/UX & motion ✨" },
  { username: "tuyetnhi_le", fullName: "Lê Tuyết Nhi", gender: "women", checkMark: false, bio: "Đà Lạt trong tim 🌲" },
  { username: "khangduy.vu", fullName: "Vũ Khang Duy", gender: "men", checkMark: false, bio: "Football & sneakers ⚽👟" },
  { username: "ngocdiep.97", fullName: "Hoàng Ngọc Diệp", gender: "women", checkMark: false, bio: "Tự do và bình yên ☁️" },
  { username: "phuocthinh.do", fullName: "Đỗ Phước Thịnh", gender: "men", checkMark: false, bio: "Music producer 🎧" },
  { username: "diemmy.travel", fullName: "Huỳnh Diễm My", gender: "women", checkMark: false, bio: "Check-in mọi cung đường 🚗" },
  { username: "anhkiet_96", fullName: "Ngô Anh Kiệt", gender: "men", checkMark: false, bio: "Architecture & light 🏛️" },
  { username: "kieuoanh.vn", fullName: "Đặng Kiều Oanh", gender: "women", checkMark: false, bio: "Yêu bếp & mèo 🐱" },
  { username: "tanphat.nguyen", fullName: "Nguyễn Tấn Phát", gender: "men", checkMark: false, bio: "Keep moving forward." },
  { username: "linhchi.02", fullName: "Phạm Linh Chi", gender: "women", checkMark: false, bio: "Pastel skies & iced latte 🧋" },
  { username: "hoanglong_b", fullName: "Trần Hoàng Long", gender: "men", checkMark: false, bio: "Camping & mountains ⛰️" },
  { username: "bichngoc.99", fullName: "Võ Bích Ngọc", gender: "women", checkMark: false, bio: "Đọc sách và viết lách ✍️" },
  { username: "minhquan.dn", fullName: "Lê Minh Quân", gender: "men", checkMark: false, bio: "Đà Nẵng đáng sống 🌊" },
  { username: "thuhien_c", fullName: "Cao Thu Hiền", gender: "women", checkMark: false, bio: "Healthy & happy 🥗" },
  { username: "tiendung.95", fullName: "Nguyễn Tiến Dũng", gender: "men", checkMark: false, bio: "Classic cars & espresso ☕" },
  { username: "khanhvy.ly", fullName: "Lý Khánh Vy", gender: "women", checkMark: false, bio: "Weekend mood ✨" },
  { username: "giakhanh_p", fullName: "Phan Gia Khánh", gender: "men", checkMark: false, bio: "Film maker in progress 🎬" },
  { username: "quynhnhu.03", fullName: "Trương Quỳnh Như", gender: "women", checkMark: false, bio: "Chụp ảnh film 🎞️" },
  { username: "duythanh.hn", fullName: "Mai Duy Thành", gender: "men", checkMark: false, bio: "Hà Nội phố cổ." },
  { username: "hongnhung_24", fullName: "Đỗ Hồng Nhung", gender: "women", checkMark: false, bio: "Sunset chaser 🌅" },
  { username: "trungkien.le", fullName: "Lê Trung Kiên", gender: "men", checkMark: false, bio: "Product & design 🛠️" },
  { username: "vananh.studio", fullName: "Nguyễn Vân Anh", gender: "women", checkMark: true, bio: "Photographer & creative director 📸" },
  { username: "hoangson_t", fullName: "Trần Hoàng Sơn", gender: "men", checkMark: false, bio: "Night runner 🌃" },
  { username: "thaonhi.88", fullName: "Bùi Thảo Nhi", gender: "women", checkMark: false, bio: "Gia đình & những chuyến đi ❤️" },
  { username: "ducthinh.vu", fullName: "Vũ Đức Thịnh", gender: "men", checkMark: false, bio: "Sống hết mình mỗi ngày." },
  { username: "myhanh.99", fullName: "Phạm Mỹ Hạnh", gender: "women", checkMark: false, bio: "Bánh ngọt và trà chiều 🍰" },
  { username: "hoangkhang_n", fullName: "Nguyễn Hoàng Khang", gender: "men", checkMark: false, bio: "Đơn giản là hạnh phúc." },
  { username: "thanhthuy.00", fullName: "Hồ Thanh Thủy", gender: "women", checkMark: false, bio: "Ocean breeze 🐚" },
  { username: "minhthuan.sg", fullName: "Đặng Minh Thuận", gender: "men", checkMark: false, bio: "Streetwear & sneakers 👟" },
  { username: "camtu.tran", fullName: "Trần Cẩm Tú", gender: "women", checkMark: false, bio: "Hoa cỏ mùa xuân 🌼" },
  { username: "xuanbach_97", fullName: "Lê Xuân Bách", gender: "men", checkMark: false, bio: "Cycling & nature 🚴" },
  { username: "ngoclan.01", fullName: "Hoàng Ngọc Lan", gender: "women", checkMark: false, bio: "Tận hưởng từng khoảnh khắc ✨" },
  { username: "phuongnam.ho", fullName: "Hồ Phương Nam", gender: "men", checkMark: false, bio: "Mê xê dịch 🧭" },
  { username: "trucquynh_v", fullName: "Võ Trúc Quỳnh", gender: "women", checkMark: false, bio: "Lo-fi & chill 🎶" },
  { username: "baolong.dn", fullName: "Ngô Bảo Long", gender: "men", checkMark: false, bio: "Bình minh trên biển 🌅" },
];

export const VIRTUAL_USERS = PERSONA_SPECS.map((spec, idx) => {
  const num = String(idx + 1).padStart(2, "0");
  const portraitIdx = (idx % 68) + 1;
  return {
    _id: `vuser_${num}`,
    id: `vuser_${num}`,
    username: spec.username,
    fullName: spec.fullName,
    profilePicture: `https://randomuser.me/api/portraits/${spec.gender}/${portraitIdx}.jpg`,
    bio: spec.bio,
    checkMark: spec.checkMark,
    isVerified: spec.checkMark,
    isFake: true,
    isVirtual: true,
  };
});

// Extended 2,400 deterministic realistic Vietnamese community accounts for high-volume comment threads
const SURNAMES = [
  { text: "Nguyễn", slug: "nguyen" },
  { text: "Trần", slug: "tran" },
  { text: "Lê", slug: "le" },
  { text: "Phạm", slug: "pham" },
  { text: "Huỳnh", slug: "huynh" },
  { text: "Hoàng", slug: "hoang" },
  { text: "Phan", slug: "phan" },
  { text: "Vũ", slug: "vu" },
  { text: "Võ", slug: "vo" },
  { text: "Đặng", slug: "dang" },
  { text: "Bùi", slug: "bui" },
  { text: "Đỗ", slug: "do" },
  { text: "Hồ", slug: "ho" },
  { text: "Ngô", slug: "ngo" },
  { text: "Dương", slug: "duong" },
  { text: "Lý", slug: "ly" },
];

const WOMEN_GIVEN = [
  { text: "Khánh Linh", slug: "khanhlinh" },
  { text: "Thảo Vy", slug: "thaovy" },
  { text: "Ngọc Ánh", slug: "ngocanh" },
  { text: "Mai Phương", slug: "maiphuong" },
  { text: "Hà Thu", slug: "hathu" },
  { text: "Mỹ Duyên", slug: "myduyen" },
  { text: "Bảo Trâm", slug: "baotram" },
  { text: "Yến Nhi", slug: "yennhi" },
  { text: "Kim Ngân", slug: "kimngan" },
  { text: "Lan Phương", slug: "lanphuong" },
  { text: "Phương Thảo", slug: "phuongthao" },
  { text: "Thanh Huyền", slug: "thanhhuyen" },
  { text: "Minh Thư", slug: "minhthu" },
  { text: "Tuyết Nhi", slug: "tuyetnhi" },
  { text: "Ngọc Diệp", slug: "ngocdiep" },
  { text: "Diễm My", slug: "diemmy" },
  { text: "Kiều Oanh", slug: "kieuoanh" },
  { text: "Linh Chi", slug: "linhchi" },
  { text: "Bích Ngọc", slug: "bichngoc" },
  { text: "Thu Hiền", slug: "thuhien" },
  { text: "Khánh Vy", slug: "khanhvy" },
  { text: "Quỳnh Như", slug: "quynhnhu" },
  { text: "Hồng Nhung", slug: "hongnhung" },
  { text: "Vân Anh", slug: "vananh" },
  { text: "Thảo Nhi", slug: "thaonhi" },
  { text: "Mỹ Hạnh", slug: "myhanh" },
  { text: "Thanh Thủy", slug: "thanhthuy" },
  { text: "Cẩm Tú", slug: "camtu" },
  { text: "Ngọc Lan", slug: "ngoclan" },
  { text: "Trúc Quỳnh", slug: "trucquynh" },
];

const MEN_GIVEN = [
  { text: "Minh Khôi", slug: "minhkhoi" },
  { text: "Hoàng Nam", slug: "hoangnam" },
  { text: "Quốc Bảo", slug: "quocbao" },
  { text: "Tuấn Anh", slug: "tuananh" },
  { text: "Gia Bảo", slug: "giabao" },
  { text: "Đức Mạnh", slug: "ducmanh" },
  { text: "Thành Đạt", slug: "thanhdat" },
  { text: "Hoàng Phúc", slug: "hoangphuc" },
  { text: "Việt Anh", slug: "vietanh" },
  { text: "Nhật Minh", slug: "nhatminh" },
  { text: "Trung Đức", slug: "trungduc" },
  { text: "Huy Hoàng", slug: "huyhoang" },
  { text: "Quang Huy", slug: "quanghuy" },
  { text: "Khang Duy", slug: "khangduy" },
  { text: "Phước Thịnh", slug: "phuocthinh" },
  { text: "Anh Kiệt", slug: "anhkiet" },
  { text: "Tấn Phát", slug: "tanphat" },
  { text: "Hoàng Long", slug: "hoanglong" },
  { text: "Minh Quân", slug: "minhquan" },
  { text: "Tiến Dũng", slug: "tiendung" },
  { text: "Gia Khánh", slug: "giakhanh" },
  { text: "Duy Thành", slug: "duythanh" },
  { text: "Trung Kiên", slug: "trungkien" },
  { text: "Hoàng Sơn", slug: "hoangson" },
  { text: "Đức Thịnh", slug: "ducthinh" },
  { text: "Hoàng Khang", slug: "hoangkhang" },
  { text: "Minh Thuận", slug: "minhthuan" },
  { text: "Xuân Bách", slug: "xuanbach" },
  { text: "Phương Nam", slug: "phuongnam" },
  { text: "Bảo Long", slug: "baolong" },
];

const HANDLE_SUFFIXES = [
  ".daily",
  "_sg",
  ".hn",
  ".99",
  "_01",
  ".02",
  ".2k3",
  "_dn",
  ".vibes",
  ".art",
  ".98",
  "_04",
  ".official",
  ".notes",
  "_97",
  ".2k",
  "_96",
  ".vn",
  "_00",
  ".95",
];

const EXTENDED_BIOS = [
  "Sống trọn từng khoảnh khắc ✨",
  "Coffee & quiet mornings ☕",
  "Photography | Travel | Music 📷🎶",
  "Đang tìm kiếm những điều tích cực 🌿",
  "Work hard, stay humble.",
  "Yêu cái đẹp & sự tử tế ❤️",
  "Sài Gòn - Hà Nội ✈️",
  "Keep it simple.",
  "Lưu lại vài mẩu chuyện nhỏ 📝",
  "Cuối tuần thích đi loanh quanh 🚲",
];

const EXTENDED_USER_COUNT = 2400;
const usedHandleSet = new Set(VIRTUAL_USERS.map((u) => u.username.toLowerCase()));

export const EXTENDED_USERS = Array.from({ length: EXTENDED_USER_COUNT }, (_, idx) => {
  const num = String(idx + 1).padStart(4, "0");
  const isWomen = idx % 2 === 0;
  const givenPool = isWomen ? WOMEN_GIVEN : MEN_GIVEN;
  const surname = SURNAMES[(idx * 7 + 3) % SURNAMES.length];
  const given = givenPool[(idx * 13 + Math.floor(idx / 11)) % givenPool.length];
  const suffix = HANDLE_SUFFIXES[(idx * 5 + Math.floor(idx / 29)) % HANDLE_SUFFIXES.length];

  const baseHandle =
    idx % 3 === 0
      ? `${given.slug}${suffix}`
      : idx % 3 === 1
      ? `${given.slug}.${surname.slug}`
      : `${surname.slug}_${given.slug}${suffix.replace(".", "")}`;

  let username = baseHandle;
  let dup = 2;
  while (usedHandleSet.has(username.toLowerCase())) {
    username = `${baseHandle}${dup}`;
    dup++;
  }
  usedHandleSet.add(username.toLowerCase());

  const portraitIdx = (idx % 95) + 1;
  const gender = isWomen ? "women" : "men";
  return {
    _id: `vuser_e${num}`,
    id: `vuser_e${num}`,
    username,
    fullName: `${surname.text} ${given.text}`,
    profilePicture: `https://randomuser.me/api/portraits/${gender}/${portraitIdx}.jpg`,
    bio: EXTENDED_BIOS[idx % EXTENDED_BIOS.length],
    checkMark: idx % 97 === 0,
    isVerified: idx % 97 === 0,
    isFake: true,
    isVirtual: true,
  };
});

export const ALL_COMMENTERS = [...VIRTUAL_USERS, ...EXTENDED_USERS];

const ALL_VIRTUAL_USERS_BY_KEY = new Map();
for (const u of ALL_COMMENTERS) {
  ALL_VIRTUAL_USERS_BY_KEY.set(u._id.toLowerCase(), u);
  ALL_VIRTUAL_USERS_BY_KEY.set(u.username.toLowerCase(), u);
}

const VIRTUAL_POST_SPECS = [
  { topic: "travel", type: "image", fileUrl: "https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=1080&q=80", caption: "Sáng sớm ở thung lũng, không khí trong lành đến lạ 🌿⛰️", baseLikes: 184, daysAgo: 1 },
  { topic: "coffee", type: "image", fileUrl: "https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?auto=format&fit=crop&w=1080&q=80", caption: "Cà phê sáng nhẹ nhàng trước khi bắt đầu tuần mới ☕", baseLikes: 92, daysAgo: 1.5 },
  { topic: "nature", type: "image", fileUrl: "https://images.unsplash.com/photo-1465101046530-73398c7f28ca?auto=format&fit=crop&w=1080&q=80", caption: "Đêm đầy sao trên đỉnh đồi, nhìn lên bầu trời thấy mọi muộn phiền tan biến ✨🌌", baseLikes: 245, daysAgo: 2 },
  { topic: "lifestyle", type: "video", fileUrl: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4", caption: "Một đoạn clip ngắn lưu lại khoảnh khắc cuối tuần 🔥🎬", baseLikes: 156, daysAgo: 2.3 },
  { topic: "travel", type: "image", fileUrl: "https://images.unsplash.com/photo-1500534314209-a25ddb2bd429?auto=format&fit=crop&w=1080&q=80", caption: "Hoàng hôn hôm nay đẹp quá mọi người ơi 🌅", baseLikes: 138, daysAgo: 2.7 },
  { topic: "work", type: "image", fileUrl: "https://images.unsplash.com/photo-1498050108023-c5249f4df085?auto=format&fit=crop&w=1080&q=80", caption: "Góc làm việc nhỏ nhưng đầy cảm hứng ngày mưa 💻🌧️", baseLikes: 112, daysAgo: 3 },
  { topic: "coffee", type: "image", fileUrl: "https://images.unsplash.com/photo-1509042239860-f550ce710b93?auto=format&fit=crop&w=1080&q=80", caption: "Tìm được quán quen mới ngay góc phố, nhạc hay mà đồ uống cũng ổn áp lắm 🧋", baseLikes: 76, daysAgo: 3.4 },
  { topic: "travel", type: "image", fileUrl: "https://images.unsplash.com/photo-1476514525535-07fb3b4ae5f1?auto=format&fit=crop&w=1080&q=80", caption: "Chèo thuyền giữa mặt hồ phẳng lặng, chỉ muốn thời gian trôi chậm lại 🚣‍♂️", baseLikes: 214, daysAgo: 4 },
  { topic: "lifestyle", type: "image", fileUrl: "https://images.unsplash.com/photo-1519125323398-675f0ddb6308?auto=format&fit=crop&w=1080&q=80", caption: "Cuộc sống là những chuyến đi, cứ đi rồi sẽ đến 🚗💨", baseLikes: 129, daysAgo: 4.5 },
  { topic: "nature", type: "image", fileUrl: "https://images.pexels.com/photos/210186/pexels-photo-210186.jpeg?auto=compress&cs=tinysrgb&w=1080", caption: "Tiếng suối chảy róc rách nghe thật sự thư giãn 🌊🌿", baseLikes: 165, daysAgo: 5 },
  { topic: "lifestyle", type: "image", fileUrl: "https://images.unsplash.com/photo-1519985176271-adb1088fa94c?auto=format&fit=crop&w=1080&q=80", caption: "Chiều nay trời nhẹ lên cao, rủ hội bạn đi dạo phố 📸", baseLikes: 88, daysAgo: 5.5 },
  { topic: "coffee", type: "image", fileUrl: "https://images.unsplash.com/photo-1442512595331-e89e73853f31?auto=format&fit=crop&w=1080&q=80", caption: "Chút nắng chiều xuyên qua ô cửa sổ quán quen ☀️☕", baseLikes: 103, daysAgo: 6 },
  { topic: "travel", type: "video", fileUrl: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerEscapes.mp4", caption: "Trốn phố vài ngày để nạp lại năng lượng 🏔️✨", baseLikes: 194, daysAgo: 6.4 },
  { topic: "nature", type: "image", fileUrl: "https://images.pexels.com/photos/34950/pexels-photo.jpg?auto=compress&cs=tinysrgb&w=1080", caption: "Con đường lá xanh mát rượi sau cơn mưa đầu hạ 🌳", baseLikes: 147, daysAgo: 7 },
  { topic: "work", type: "image", fileUrl: "https://images.unsplash.com/photo-1517694712202-14dd9538aa97?auto=format&fit=crop&w=1080&q=80", caption: "Chạy deadline xuyên tối nhưng vẫn chill cùng playlist quen thuộc 🎧", baseLikes: 64, daysAgo: 7.3 },
  { topic: "travel", type: "image", fileUrl: "https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=1080&q=80", caption: "Vitamin Sea cho những ngày đầu hè 🌊🐚", baseLikes: 231, daysAgo: 8 },
  { topic: "lifestyle", type: "image", fileUrl: "https://images.unsplash.com/photo-1504674900247-0877df9cc836?auto=format&fit=crop&w=1080&q=80", caption: "Cuối tuần tự thưởng cho bản thân một bữa thật ngon 🍽️😋", baseLikes: 173, daysAgo: 8.5 },
  { topic: "nature", type: "image", fileUrl: "https://images.pexels.com/photos/355465/pexels-photo-355465.jpeg?auto=compress&cs=tinysrgb&w=1080", caption: "Bầu trời đêm tím biếc, đẹp như một bức tranh 🎨", baseLikes: 189, daysAgo: 9 },
  { topic: "coffee", type: "image", fileUrl: "https://images.unsplash.com/photo-1511920170033-f8396924c348?auto=format&fit=crop&w=1080&q=80", caption: "Một ly latte ấm cho buổi sáng se lạnh 🧣☕", baseLikes: 95, daysAgo: 9.4 },
  { topic: "travel", type: "image", fileUrl: "https://images.unsplash.com/photo-1469474968028-56623f02e42e?auto=format&fit=crop&w=1080&q=80", caption: "Đứng giữa núi rừng mới thấy mình nhỏ bé đến nhường nào 🌲🌄", baseLikes: 268, daysAgo: 10 },
  { topic: "lifestyle", type: "image", fileUrl: "https://images.unsplash.com/photo-1513151233558-d860c5398176?auto=format&fit=crop&w=1080&q=80", caption: "Thêm chút sắc màu cho ngày mới rực rỡ hơn ✨🌈", baseLikes: 81, daysAgo: 10.6 },
  { topic: "work", type: "image", fileUrl: "https://images.unsplash.com/photo-1486312338219-ce68d2c6f44d?auto=format&fit=crop&w=1080&q=80", caption: "Tập trung hết công suất để kịp nghỉ lễ sớm nào 🔥", baseLikes: 72, daysAgo: 11 },
  { topic: "nature", type: "image", fileUrl: "https://images.pexels.com/photos/247917/pexels-photo-247917.jpeg?auto=compress&cs=tinysrgb&w=1080", caption: "Nắng sớm xuyên qua hàng cây, bình yên đến lạ 🌤️", baseLikes: 141, daysAgo: 11.5 },
  { topic: "travel", type: "image", fileUrl: "https://images.unsplash.com/photo-1501785888041-af3ef285b470?auto=format&fit=crop&w=1080&q=80", caption: "Check-in khung cảnh hùng vĩ này cuối cùng cũng thành hiện thực 💙", baseLikes: 219, daysAgo: 12 },
  { topic: "lifestyle", type: "image", fileUrl: "https://images.unsplash.com/photo-1529156069898-49953e39b3ac?auto=format&fit=crop&w=1080&q=80", caption: "Cảm ơn những người bạn luôn đồng hành cùng mình trên mọi nẻo đường 🫶", baseLikes: 162, daysAgo: 12.5 },
  { topic: "coffee", type: "image", fileUrl: "https://images.unsplash.com/photo-1453614512568-c4024d13c247?auto=format&fit=crop&w=1080&q=80", caption: "Góc ban công lộng gió cuối tuần 🍃☕", baseLikes: 118, daysAgo: 13 },
  { topic: "nature", type: "image", fileUrl: "https://images.unsplash.com/photo-1441974231531-c6227db76b6e?auto=format&fit=crop&w=1080&q=80", caption: "Đi lạc vào khu rừng đầy nắng 🌲☀️", baseLikes: 197, daysAgo: 13.6 },
  { topic: "travel", type: "image", fileUrl: "https://images.unsplash.com/photo-1470071459604-3b5ec3a7fe05?auto=format&fit=crop&w=1080&q=80", caption: "Sương mù giăng kín lối sáng nay, lạnh nhưng mà phê 🌫️", baseLikes: 205, daysAgo: 14 },
  { topic: "lifestyle", type: "image", fileUrl: "https://images.unsplash.com/photo-1511632765486-a01980e01a18?auto=format&fit=crop&w=1080&q=80", caption: "Những buổi tối tụ tập cười nói quên giờ giấc 😄✨", baseLikes: 134, daysAgo: 14.5 },
  { topic: "work", type: "image", fileUrl: "https://images.unsplash.com/photo-1522202176988-66273c2fd55f?auto=format&fit=crop&w=1080&q=80", caption: "Brainstorm dự án mới cùng team, năng lượng tích cực 💯", baseLikes: 99, daysAgo: 15 },
];

const REFERENCE_ANCHOR_MS = new Date("2026-11-28T10:00:00.000Z").getTime();

export const VIRTUAL_POSTS = VIRTUAL_POST_SPECS.map((spec, idx) => {
  const num = String(idx + 1).padStart(2, "0");
  const author = VIRTUAL_USERS[idx % VIRTUAL_USERS.length];
  return {
    _id: `vpost_${num}`,
    caption: spec.caption,
    desc: "",
    fileUrl: spec.fileUrl,
    type: spec.type,
    topic: spec.topic,
    author: {
      _id: author._id,
      username: author.username,
      fullName: author.fullName,
      profilePicture: author.profilePicture,
      checkMark: author.checkMark,
      isFake: true,
    },
    baseLikes: spec.baseLikes,
    createdAt: new Date(REFERENCE_ANCHOR_MS - spec.daysAgo * 86400000).toISOString(),
    hasStories: false,
    isFake: true,
    isVirtual: true,
  };
});

function buildExtendedUserPosts(user) {
  const h = hashString(user._id);
  const count = (h % 2) + 1;
  const results = [];
  for (let k = 0; k < count; k++) {
    const spec = VIRTUAL_POST_SPECS[(h + k * 7) % VIRTUAL_POST_SPECS.length];
    results.push({
      _id: `vpost_ext_${user._id}_${k}`,
      caption: spec.caption,
      desc: "",
      fileUrl: spec.fileUrl,
      type: spec.type,
      topic: spec.topic,
      author: {
        _id: user._id,
        username: user.username,
        fullName: user.fullName,
        profilePicture: user.profilePicture,
        checkMark: user.checkMark,
        isFake: true,
      },
      baseLikes: 35 + ((h + k * 19) % 140),
      createdAt: new Date(
        REFERENCE_ANCHOR_MS - (3 + ((h + k * 5) % 25)) * 86400000
      ).toISOString(),
      hasStories: false,
      isFake: true,
      isVirtual: true,
    });
  }
  return results;
}

const COMMENTS_BY_TOPIC = {
  travel: [
    "Cảnh đẹp xỉu luôn bạn ơi 😍",
    "Chỗ này ở đâu vậy ạ, nhìn mê quá trời!",
    "Ước gì cuối tuần này cũng được đi một chuyến như vậy 🌿",
    "Màu ảnh lên trong trẻo nhìn thích thật sự 👏",
    "Góc chụp đỉnh quá, đi mùa này chắc mát lắm nhỉ",
    "Lưu lại liền để tháng sau làm chuyến đi với hội bạn 📌",
    "Nhìn bình yên ghê, đúng kiểu chữa lành tâm hồn ✨",
    "Khung cảnh này nhìn ngoài đời chắc còn mê hơn nữa",
    "Chụp bằng máy gì mà nét căng vậy bạn 📷",
    "Trời xanh mây trắng nhìn đã con mắt thật sự",
    "Lên đồ đi phượt liền thôi chứ chờ gì nữa 😎",
    "Khoảnh khắc bắt được tia nắng đẹp quá ạ ☀️",
  ],
  coffee: [
    "Quán này ở quận mấy vậy bạn ơi, nhìn chill quá ☕",
    "Nhìn ly cà phê là thấy tỉnh ngủ liền luôn á 😄",
    "Cuối tuần ra đây ngồi đọc sách chắc hết sảy",
    "Ánh sáng ở quán đẹp quá, ngồi góc nào chụp cũng xinh ✨",
    "Cho mình xin tên quán với nha, cuối tuần ghé thử liền!",
    "Vibe quán này nhẹ nhàng dễ chịu ghê 🌿",
    "Sáng nào cũng làm một ly thế này thì còn gì bằng",
    "Nhìn thôi đã thấy thơm mùi cà phê rồi 😋",
    "Hôm trước mình cũng mới ghé đây, đồ uống khá ổn áp nha",
    "Góc này ngồi làm việc chắc tập trung lắm nè 💻",
  ],
  nature: [
    "Thiên nhiên đúng là tuyệt tác, nhìn mà mê mẩn luôn 🌳",
    "Không khí ở đây chắc trong lành lắm nhỉ 🌿",
    "Bức ảnh này mang lại cảm giác yên bình thật sự",
    "Đẹp như một bức tranh vẽ luôn á 😍",
    "Ngắm cảnh này xong tự nhiên thấy hết mệt hẳn",
    "Màu xanh nhìn dịu mắt quá trời ✨",
    "Chỗ này sáng sớm đi bộ hít thở là hết ý",
    "Đẹp quá bạn ơi, bắt đúng khoảnh khắc vàng luôn 👏",
    "Ước gì sáng mở mắt ra được thấy cảnh này mỗi ngày",
    "Quá xuất sắc, giữ nguyên nét tự nhiên nhìn thích thật",
  ],
  work: [
    "Góc setup gọn gàng nhìn có động lực làm việc hẳn 💻✨",
    "Chúc bạn hoàn thành dự án thật suôn sẻ nha 🔥",
    "Nhìn góc bàn làm việc là biết người cẩn thận rồi",
    "Cố lên nha, xong deadline rồi đi ăn mừng thôi 🎉",
    "Team năng lượng tích cực quá trời 💯",
    "Cơ hội xịn quá, cho mình hỏi còn nhận hồ sơ vị trí dev không ạ 🙋‍♂️",
    "Chúc dự án ngày càng phát triển mạnh mẽ hơn nữa nha 🚀",
    "Ngưỡng mộ tinh thần làm việc của bạn với team thật sự 👏",
  ],
  art: [
    "Nét vẽ nhìn có hồn thật sự, ngắm mãi không chán 🎨✨",
    "Bố cục tối giản mà truyền cảm ghê 😍",
    "Tác phẩm này nhìn vừa mạnh mẽ vừa tinh tế luôn á 👏",
    "Đỉnh cao thật sự, xin phép lưu về làm hình nền ạ 🖤",
    "Càng nhìn càng thấy chiều sâu của bức tranh luôn",
    "Quá nghệ luôn bạn ơi, chúc bạn ra nhiều tác phẩm chất lượng nữa ❤️",
  ],
  video: [
    "Đoạn chuyển cảnh mượt thật sự luôn á 🔥🎬",
    "Nhạc với hình khớp từng nhịp nghe đã tai ghê 🎧",
    "Xem đi xem lại mấy lần vẫn thấy cuốn 😍",
    "Quay góc này nhìn xịn chẳng khác gì MV luôn 👏",
    "Chất lượng quá bạn ơi, ra thêm nhiều clip nữa nha 💯",
    "Đoạn này chill thật sự, coi lúc tối thư giãn hết sảy ✨",
  ],
  lifestyle: [
    "Nhìn năng lượng tích cực quá luôn á ✨",
    "Khoảnh khắc này đáng nhớ thật sự, giữ gìn kỷ niệm nha 🫶",
    "Vibe nhẹ nhàng mà cuốn ghê 😍",
    "Cuối tuần chill vậy là nhất rồi bạn ơi",
    "Nhìn vui vẻ hạnh phúc lây luôn á 😄",
    "Màu ảnh ấm áp nhìn thích ghê",
    "Quá tuyệt vời luôn, chúc bạn luôn giữ năng lượng này nha 💯",
    "Xem xong tự nhiên cũng muốn ra ngoài dạo phố liền",
  ],
  general: [
    "Tuyệt vời quá bạn ơi 🔥",
    "Bài viết chất lượng thật sự 👏",
    "Nhìn thích quá trời luôn 😍",
    "Ủng hộ hết mình nha 💯",
    "Rất ấn tượng luôn ạ ✨",
    "Chúc bạn ngày mới thật nhiều năng lượng tốt lành ☀️",
    "Đỉnh quá luôn, xem đi xem lại mấy lần rồi 😎",
    "Nội dung hay quá, chia sẻ thêm nhiều nữa nha!",
    "Quá chất lượng luôn ạ 👍",
    "Thả tim liền không cần nghĩ ❤️",
    "Chuẩn chỉnh từng chi tiết luôn 👌",
    "Càng xem càng thấy cuốn nha ✨",
  ],
};

// Combinatorial natural Vietnamese parts for high-volume (100k) comments so adjacent threads read genuinely varied
const VIRAL_OPENERS = [
  "Quá đỉnh luôn",
  "Nhìn mê thật sự",
  "Ưng cái vibe này quá trời",
  "Đúng gu mình luôn á",
  "Thật sự ấn tượng",
  "Xem mà cuốn không rời mắt",
  "Xịn sò quá bạn ơi",
  "Chấm điểm tuyệt đối luôn",
  "Ngắm hoài không thấy chán",
  "Chất lượng từ hình ảnh tới thần thái",
  "Thích cách thể hiện này ghê",
  "Năng lượng tích cực quá",
  "Rất có tâm luôn á",
  "Nhìn sang với tinh tế lắm",
  "Quá xuất sắc rồi",
  "Mãi ủng hộ bạn nha",
  "Bài nào lên cũng chất hết trơn",
  "Chuẩn chỉnh không cần chỉnh luôn",
  "Càng ngày càng lên tay",
  "Đỉnh cao thật sự",
];

const VIRAL_MIDDLES_BY_TOPIC = {
  video: [
    "đoạn edit nhịp mượt dã man",
    "âm thanh với khung hình quá hợp nhau",
    "góc quay trông chuyên nghiệp ghê",
    "xem một lần là phải tua lại xem tiếp",
    "màu video lên điện ảnh thật sự",
    "coi xong thấy có thêm cảm hứng quay chụp",
    "clip ngắn mà truyền tải trọn vẹn ghê",
    "chuyển cảnh mượt mà không chê vào đâu được",
  ],
  work: [
    "môi trường năng động thế này ai cũng muốn gia nhập",
    "team làm sản phẩm nhìn chỉn chu quá",
    "đã gửi CV rồi mong sớm có cơ hội đồng hành",
    "tư duy làm việc rất chuyên nghiệp luôn",
    "chúc dự án bùng nổ mạnh mẽ hơn nữa",
    "nhìn là thấy tâm huyết của cả đội ngũ",
    "hy vọng sắp tới thấy thêm nhiều cột mốc mới",
    "cơ hội quá tốt cho các bạn trẻ đam mê công nghệ",
  ],
  art: [
    "đường nét phóng khoáng mà đầy chiều sâu",
    "phong cách tối giản trắng đen cuốn hút ghê",
    "cảm xúc toát lên từ từng mảng mực",
    "nhìn rất nghệ thuật và có cá tính riêng",
    "đẹp từ thần thái đến bố cục",
    "tác phẩm nhìn càng kỹ càng thấy hay",
  ],
  travel: [
    "khung cảnh bình yên đúng nghĩa chữa lành",
    "màu trời với ánh sáng bắt trọn khoảnh khắc",
    "nhìn là muốn xách ba lô lên đi ngay",
    "góc chụp thoáng đãng nhìn thích mắt",
  ],
  lifestyle: [
    "cách chia sẻ gần gũi dễ thương ghê",
    "luôn giữ được chất riêng rất cuốn",
    "nhìn vào là thấy tích cực hẳn lên",
    "phong độ lúc nào cũng ổn định quá trời",
  ],
  general: [
    "chi tiết nào cũng trau chuốt kỹ càng",
    "phong cách rất riêng không lẫn vào đâu được",
    "ngày càng phát triển rực rỡ hơn nữa nhé",
    "coi xong tâm trạng tốt hẳn lên luôn",
    "luôn mang lại cảm giác mới mẻ mỗi lần ghé xem",
    "những nội dung như vậy thật sự rất giá trị",
  ],
};

const VIRAL_ENDINGS = [
  "🔥",
  "✨",
  "❤️",
  "👏",
  "😍",
  "💯",
  "🫶",
  "🙌",
  "luôn á!",
  "nha bạn ơi!",
  "thật sự luôn 😎",
  "cực kỳ ưng ý 👍",
  "không chê đâu được ✨",
  "hết nước chấm 💯",
  "quá tuyệt vời ❤️",
  "tuyệt lắm nha!",
];

const REALISTIC_REPLIES = [
  "Công nhận luôn á, xem mãi vẫn thấy cuốn 😍",
  "Cảm ơn bạn nhiều nha 🥰",
  "Đồng tình 100%, chất lượng khỏi bàn luôn!",
  "Mình cũng thấy vậy á, đúng gu thật sự ✨",
  "Chuẩn bài luôn rồi đó bạn ơi 😂",
  "Ủng hộ hết mình trên những chặng đường tiếp theo nha 🚀",
  "Nghe mà vui lây luôn á ❤️",
  "Mình lưu lại để tham khảo liền đây 🙌",
  "Quá chuẩn chỉnh, chúc mọi người ngày mới vui vẻ 🌸",
  "Thả nhẹ chiếc tim ủng hộ nhiệt tình luôn 🫶",
];

function detectTopic(postContext = {}) {
  if (postContext.topic && COMMENTS_BY_TOPIC[postContext.topic]) {
    return postContext.topic;
  }
  const text = `${postContext.caption || ""} ${postContext.desc || ""}`.toLowerCase();
  if (/hiring|join|việc|code|team|dự án|deadline|setup/.test(text)) return "work";
  if (postContext.type === "video") return "video";
  if (/tranh|vẽ|art|sketch|ink|paint/.test(text)) return "art";
  if (/cà phê|cafe|coffee|latte|trà/.test(text)) return "coffee";
  if (/du lịch|biển|núi|đà lạt|hoàng hôn|chuyến đi|hồ|sương/.test(text)) return "travel";
  if (/lúa|cây|rừng|suối|thiên nhiên|trời|đêm|nắng/.test(text)) return "nature";
  return "general";
}

export function isVirtualPostId(id) {
  return typeof id === "string" && id.startsWith("vpost_");
}

export function isVirtualCommentId(id) {
  return typeof id === "string" && id.startsWith("vcmt_");
}

export function isVirtualUserId(id) {
  return typeof id === "string" && id.startsWith("vuser_");
}

export function isVanlocPost(postContext = {}, vanlocUserId = null) {
  if (!postContext) return false;
  if (postContext?.author?.username === "vanloc19_6") return true;
  const authorId =
    postContext?.author?._id?.toString?.() ||
    postContext?.author?.toString?.() ||
    "";
  if (vanlocUserId && authorId && authorId === String(vanlocUserId)) {
    return true;
  }
  return false;
}

export function getPostBaseLikes(postId, postContext = {}, vanlocUserId = null) {
  if (isVirtualPostId(postId)) {
    return postContext?.baseLikes || getVirtualPostById(postId)?.baseLikes || 0;
  }
  if (isVanlocPost(postContext, vanlocUserId)) {
    return 400000 + (hashString(`vl_likes_${String(postId)}`) % 45);
  }
  return 0;
}

export function getVirtualPostById(postId) {
  const direct = VIRTUAL_POSTS.find((p) => p._id === postId);
  if (direct) return direct;
  if (typeof postId === "string" && postId.startsWith("vpost_ext_")) {
    const rest = postId.slice("vpost_ext_".length);
    const lastIdx = rest.lastIndexOf("_");
    if (lastIdx > 0) {
      const uid = rest.slice(0, lastIdx);
      const idx = parseInt(rest.slice(lastIdx + 1), 10);
      const user = ALL_VIRTUAL_USERS_BY_KEY.get(uid.toLowerCase());
      if (user) {
        const list = buildExtendedUserPosts(user);
        return list[idx] || list[0] || null;
      }
    }
  }
  return null;
}

export function getVirtualPostsByUsername(identifier) {
  if (!identifier) return [];
  const lower = String(identifier).toLowerCase();
  const direct = VIRTUAL_POSTS.filter(
    (p) =>
      p.author._id.toLowerCase() === lower ||
      p.author.username.toLowerCase() === lower
  );
  if (direct.length > 0) return direct;
  const user = ALL_VIRTUAL_USERS_BY_KEY.get(lower);
  if (user && user._id.startsWith("vuser_e")) {
    return buildExtendedUserPosts(user);
  }
  return [];
}

export function getVirtualUserByIdentifier(identifier) {
  if (!identifier) return null;
  const lower = String(identifier).toLowerCase();
  const user = ALL_VIRTUAL_USERS_BY_KEY.get(lower);
  if (!user) return null;
  const userPosts = getVirtualPostsByUsername(user._id);
  return {
    ...user,
    posts: userPosts.map((p) => p._id),
    followers: [],
    following: [],
    archivedStories: [],
    isOnline: false,
    isPrivate: false,
    authType: "local",
    followersCount: 120 + (hashString(user._id) % 850),
    followingCount: 45 + (hashString(user.username) % 180),
    archivedStoriesCount: 0,
    hasStories: false,
    createdAt: new Date(REFERENCE_ANCHOR_MS - 120 * 86400000).toISOString(),
    updatedAt: new Date(REFERENCE_ANCHOR_MS).toISOString(),
  };
}

// 20-slot periodic reply count pattern: sums to 11 replies per 20 top-level threads
// At seedTopCount >= 64520, totalComments = seedTopCount + seedReplyCount >= 100006 (formats cleanly as "100k")
const VIRAL_REPLY_PATTERN = [2, 0, 1, 0, 0, 2, 0, 0, 1, 0, 2, 0, 0, 0, 1, 0, 2, 0, 0, 0];

function getViralSeedTopCount(idStr) {
  return 64520 + (hashString(`vl_top_${idStr}`) % 45);
}

function getViralReplyCountAt(idStr, index) {
  const phase = hashString(`phase_${idStr}`) % 20;
  return VIRAL_REPLY_PATTERN[(index + phase) % 20];
}

function computeViralCommentBaseLikes(postIdStr, topIndex, replyIndex = null) {
  if (replyIndex !== null && replyIndex !== undefined) {
    const h = hashString(`vl_rlike_${postIdStr}_${topIndex}_${replyIndex}`);
    if (topIndex < 5) return 12 + (h % 95);
    if (topIndex < 30) return h % 3 === 0 ? 0 : 1 + (h % 18);
    return h % 10 < 6 ? 0 : 1 + (h % 7);
  }
  const h = hashString(`vl_clike_${postIdStr}_${topIndex}`);
  if (topIndex < 5) return 450 + (h % 2400);
  if (topIndex < 25) return 45 + (h % 380);
  if (topIndex < 120) return 5 + (h % 65);
  return h % 10 < 4 ? 0 : 1 + (h % 18);
}

function generateViralCommentText(idStr, index, topic) {
  const rng = createRng(`vl_txt_${idStr}_${index}`);
  const topicComments = COMMENTS_BY_TOPIC[topic] || COMMENTS_BY_TOPIC.general;
  if (index < topicComments.length && index % 2 === 0) {
    return topicComments[index % topicComments.length];
  }
  const middles =
    VIRAL_MIDDLES_BY_TOPIC[topic] || VIRAL_MIDDLES_BY_TOPIC.general;
  const opener = pick(rng, VIRAL_OPENERS);
  const middle = pick(rng, middles);
  const ending = pick(rng, VIRAL_ENDINGS);
  return index % 3 === 0
    ? `${opener} ${ending}`
    : `${opener}, ${middle} ${ending}`;
}

/**
 * O(1) summary for post card counts (`seedTopCount`, `seedReplyCount`) without allocating 100k comment objects.
 */
export function getSeedCommentSummaryForPost(
  postId,
  postContext = {},
  vanlocUserId = null
) {
  const idStr = String(postId);
  if (isVanlocPost(postContext, vanlocUserId)) {
    const seedTopCount = getViralSeedTopCount(idStr);
    const fullBlocks = Math.floor(seedTopCount / 20);
    let seedReplyCount = fullBlocks * 11;
    for (let i = fullBlocks * 20; i < seedTopCount; i++) {
      seedReplyCount += getViralReplyCountAt(idStr, i);
    }
    return { seedTopCount, seedReplyCount, isViral: true };
  }

  const { seedTopCount, seedReplyCount } = getSeedCommentsForPost(
    postId,
    postContext
  );
  return { seedTopCount, seedReplyCount, isViral: false };
}

/**
 * O(count) paginated seed comment generator supporting both small posts and 100k-comment viral posts cleanly.
 */
export function getSeedCommentsSliceForPost(
  postId,
  postContext = {},
  startIndex = 0,
  count = 15,
  vanlocUserId = null
) {
  const idStr = String(postId);
  if (!isVanlocPost(postContext, vanlocUserId)) {
    const { seedComments } = getSeedCommentsForPost(idStr, postContext);
    const sorted = [...seedComments].sort(
      (a, b) => new Date(b.createdAt) - new Date(a.createdAt)
    );
    return sorted.slice(startIndex, startIndex + count);
  }

  const seedTopCount = getViralSeedTopCount(idStr);
  const start = Math.max(0, startIndex);
  const end = Math.min(seedTopCount, start + Math.max(0, count));
  if (start >= end) return [];

  const topic = detectTopic(postContext);
  const idHash = hashString(idStr);
  const postCreatedMs = postContext?.createdAt
    ? new Date(postContext.createdAt).getTime()
    : REFERENCE_ANCHOR_MS - 30 * 86400000;
  const topAnchorMs = Math.max(REFERENCE_ANCHOR_MS, postCreatedMs + 86400000);
  const minMs = Math.min(postCreatedMs + 60000, topAnchorMs - seedTopCount * 1000);
  const slotStep = Math.max(1000, (topAnchorMs - 180000 - minMs) / seedTopCount);

  const result = [];
  for (let i = start; i < end; i++) {
    const cRng = createRng(`vl_cmt_${idStr}_${i}`);
    const userIdx = (idHash + i * 104729) % ALL_COMMENTERS.length;
    const author = ALL_COMMENTERS[userIdx];
    const commentId = `vcmt_${idStr}_${i}`;
    const baseLikes = computeViralCommentBaseLikes(idStr, i, null);

    // Strictly monotonic descending timestamp for deterministic pagination across 100k rows
    const baseSlotMs = topAnchorMs - 180000 - i * slotStep;
    const jitter = Math.floor(cRng() * 0.6 * slotStep);
    const createdAtMs = Math.round(baseSlotMs - jitter);

    const replyNum = getViralReplyCountAt(idStr, i);
    const replies = [];
    for (let j = 0; j < replyNum; j++) {
      const replyId = `vcmt_${idStr}_${i}_r${j}`;
      const rRng = createRng(`vl_reply_${idStr}_${i}_${j}`);
      const authorReplied = j === 0 && i < 20 && rRng() < 0.4 && postContext?.author?.username;
      const replyUser = authorReplied
        ? {
            _id: postContext.author._id || author._id,
            username: postContext.author.username,
            fullName: postContext.author.fullName || postContext.author.username,
            profilePicture: postContext.author.profilePicture || author.profilePicture,
            checkMark: !!postContext.author.checkMark,
          }
        : ALL_COMMENTERS[(userIdx + (j + 1) * 3571) % ALL_COMMENTERS.length];

      const replyBaseLikes = computeViralCommentBaseLikes(idStr, i, j);
      const rawReplyText = pick(rRng, REALISTIC_REPLIES);
      const replyText =
        j === 0 && replyUser.username !== author.username
          ? `@${author.username} ${rawReplyText}`
          : rawReplyText;

      replies.push({
        _id: replyId,
        text: replyText,
        author: {
          _id: replyUser._id,
          username: replyUser.username,
          fullname: replyUser.fullName,
          fullName: replyUser.fullName,
          profilePicture: replyUser.profilePicture,
          checkMark: !!replyUser.checkMark,
          isVerified: !!replyUser.checkMark,
        },
        createdAt: new Date(createdAtMs + (j + 1) * 45000).toISOString(),
        baseLikes: replyBaseLikes,
        likeCount: replyBaseLikes,
        likes: replyBaseLikes,
        isLiked: false,
        parentId: commentId,
        replies: [],
        isSeed: true,
      });
    }

    result.push({
      _id: commentId,
      text: generateViralCommentText(idStr, i, topic),
      author: {
        _id: author._id,
        username: author.username,
        fullname: author.fullName,
        fullName: author.fullName,
        profilePicture: author.profilePicture,
        checkMark: !!author.checkMark,
        isVerified: !!author.checkMark,
      },
      createdAt: new Date(createdAtMs).toISOString(),
      baseLikes,
      likeCount: baseLikes,
      likes: baseLikes,
      isLiked: false,
      parentId: null,
      replies,
      isSeed: true,
    });
  }

  return result;
}

/**
 * Deterministically builds realistic seed comments + replies for standard posts (real non-vanloc & virtual posts).
 */
export function getSeedCommentsForPost(postId, postContext = {}) {
  const idStr = String(postId);
  const rng = createRng(`seed_comments_${idStr}`);
  const isVirtual = isVirtualPostId(idStr);
  const topic = detectTopic(postContext);

  const primaryPool = COMMENTS_BY_TOPIC[topic] || COMMENTS_BY_TOPIC.general;
  const combinedPool = [...primaryPool, ...COMMENTS_BY_TOPIC.general];

  // Real non-vanloc posts get 14-26 top-level realistic comments; virtual posts get 6-14
  const topCount = isVirtual
    ? 6 + Math.floor(rng() * 9)
    : 14 + Math.floor(rng() * 13);

  const postAuthorId =
    postContext?.author?._id?.toString?.() || postContext?.author?.toString?.() || "";
  const postCreatedMs = postContext?.createdAt
    ? new Date(postContext.createdAt).getTime()
    : REFERENCE_ANCHOR_MS - 10 * 86400000;
  const spanMs = Math.max(
    3600000,
    Math.min(REFERENCE_ANCHOR_MS - postCreatedMs, 20 * 86400000)
  );

  const usedUserIndices = new Set();
  const seedComments = [];
  const seedLikeBaseMap = new Map();
  let seedReplyCount = 0;

  for (let i = 0; i < topCount; i++) {
    let userIdx = Math.floor(rng() * VIRTUAL_USERS.length);
    let attempts = 0;
    while (
      (usedUserIndices.has(userIdx) ||
        VIRTUAL_USERS[userIdx]._id === postAuthorId) &&
      attempts < 10
    ) {
      userIdx = (userIdx + 1) % VIRTUAL_USERS.length;
      attempts++;
    }
    usedUserIndices.add(userIdx);

    const author = VIRTUAL_USERS[userIdx];
    const commentId = `vcmt_${idStr}_${i}`;
    const baseLikes = rng() < 0.35 ? 0 : 1 + Math.floor(rng() * 24);
    const createdAtMs = postCreatedMs + Math.floor(rng() * spanMs);
    const text =
      combinedPool[(i + Math.floor(rng() * combinedPool.length)) % combinedPool.length];

    seedLikeBaseMap.set(commentId, baseLikes);

    const replies = [];
    if (rng() < 0.38) {
      const replyNum = 1 + Math.floor(rng() * 3);
      for (let j = 0; j < replyNum; j++) {
        seedReplyCount++;
        const replyId = `vcmt_${idStr}_${i}_r${j}`;
        const replyUser =
          j === 0 && postContext?.author?.username && rng() < 0.45
            ? {
                _id: postContext.author._id || author._id,
                username: postContext.author.username,
                fullName:
                  postContext.author.fullName || postContext.author.username,
                profilePicture:
                  postContext.author.profilePicture || author.profilePicture,
                checkMark: !!postContext.author.checkMark,
                isVerified: !!postContext.author.checkMark,
              }
            : VIRTUAL_USERS[(userIdx + j + 7) % VIRTUAL_USERS.length];

        const replyBaseLikes = rng() < 0.5 ? 0 : 1 + Math.floor(rng() * 8);
        seedLikeBaseMap.set(replyId, replyBaseLikes);

        const rawReplyText = pick(rng, REALISTIC_REPLIES);
        const replyText =
          j === 0 && replyUser.username !== author.username
            ? `@${author.username} ${rawReplyText}`
            : rawReplyText;

        replies.push({
          _id: replyId,
          text: replyText,
          author: {
            _id: replyUser._id,
            username: replyUser.username,
            fullname: replyUser.fullName,
            fullName: replyUser.fullName,
            profilePicture: replyUser.profilePicture,
            checkMark: !!replyUser.checkMark,
            isVerified: !!replyUser.checkMark,
          },
          createdAt: new Date(
            createdAtMs + (j + 1) * (120000 + Math.floor(rng() * 1800000))
          ).toISOString(),
          baseLikes: replyBaseLikes,
          likeCount: replyBaseLikes,
          likes: replyBaseLikes,
          isLiked: false,
          parentId: commentId,
          replies: [],
          isSeed: true,
        });
      }
    }

    seedComments.push({
      _id: commentId,
      text,
      author: {
        _id: author._id,
        username: author.username,
        fullname: author.fullName,
        fullName: author.fullName,
        profilePicture: author.profilePicture,
        checkMark: !!author.checkMark,
        isVerified: !!author.checkMark,
      },
      createdAt: new Date(createdAtMs).toISOString(),
      baseLikes,
      likeCount: baseLikes,
      likes: baseLikes,
      isLiked: false,
      parentId: null,
      replies,
      isSeed: true,
    });
  }

  return {
    seedComments,
    seedTopCount: seedComments.length,
    seedReplyCount,
    seedLikeBaseMap,
  };
}

export function findSeedCommentBaseLikes(commentId, isViralPost = false) {
  if (!isVirtualCommentId(commentId)) return 0;
  const stripped = commentId.replace(/^vcmt_/, "");
  const match = stripped.match(/^(.*?)_(\d+)(?:_r(\d+))?$/);
  if (!match) return 0;
  const postId = match[1];
  const topIndex = parseInt(match[2], 10);
  const replyIndex = match[3] !== undefined ? parseInt(match[3], 10) : null;

  if (isViralPost) {
    return computeViralCommentBaseLikes(postId, topIndex, replyIndex);
  }

  const vpost = getVirtualPostById(postId);
  const { seedLikeBaseMap } = getSeedCommentsForPost(postId, vpost || {});
  return seedLikeBaseMap.get(commentId) || 0;
}

export function buildPostMatchQuery(postId) {
  if (typeof postId === "string" && mongoose.Types.ObjectId.isValid(postId)) {
    return { $in: [postId, new mongoose.Types.ObjectId(postId)] };
  }
  return postId;
}
