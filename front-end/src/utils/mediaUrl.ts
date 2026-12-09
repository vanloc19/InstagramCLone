// Chuẩn hóa URL video Cloudinary sang H.264 + AAC MP4 để phát nhất quán trên mọi trình duyệt (Chrome/Firefox/Safari/Mobile)

const CLOUDINARY_VIDEO_REGEX =
  /^(https?:\/\/res\.cloudinary\.com\/[^/]+\/video\/upload\/)(.*)$/i;

const VIDEO_EXT_REGEX = /\.(mov|mp4|webm|avi|mkv|m4v)(\?.*)?$/i;

function isCompactMobileViewport(): boolean {
  return typeof window !== "undefined" && window.innerWidth <= 768;
}

export function getCompatibleVideoUrl(url?: string | null): string {
  if (!url || typeof url !== "string") return "";
  const trimmed = url.trim();
  if (!trimmed) return "";

  const match = trimmed.match(CLOUDINARY_VIDEO_REGEX);
  if (!match) return trimmed;

  const prefix = match[1];
  let rest = match[2];

  // Chỉ bỏ qua transform cho rv2_/rv3_ (đã transcode sạch H.264/AAC faststart trước khi upload);
  // lô cũ rv_ vẫn có file HEVC gốc nên bắt buộc giữ f_mp4,vc_h264,ac_aac,q_auto
  if (/\/rv[23]_[a-f0-9]+/i.test(rest)) {
    return trimmed;
  }

  // Nếu URL chưa có transform codec H.264/MP4 thì chèn vào trước version/publicId.
  // Dùng cùng một canonical transform giữa PC và Mobile để mobile iOS luôn trúng CDN edge cache
  // và nhận HTTP 206 byte-range tức thì (tránh Cloudinary transcode on-the-fly trả HTTP 200 làm treo CoreMedia trên iOS).
  if (!/(^|[\/,])vc_h264([\/,]|$)/.test(rest)) {
    const isMuted = /(^|[\/,])ac_none([\/,]|$)/.test(rest);
    const codecTransform = isMuted
      ? "f_mp4,vc_h264,q_auto"
      : "f_mp4,vc_h264,ac_aac,q_auto";
    rest = `${codecTransform}/${rest}`;
  }

  // Đảm bảo đuôi file là .mp4
  rest = rest.replace(VIDEO_EXT_REGEX, ".mp4$2");
  return `${prefix}${rest}`;
}

export function getVideoPosterUrl(url?: string | null): string | undefined {
  if (!url || typeof url !== "string") return undefined;
  const trimmed = url.trim();
  if (!trimmed) return undefined;

  const match = trimmed.match(CLOUDINARY_VIDEO_REGEX);
  if (!match) return undefined;

  const prefix = match[1];
  let rest = match[2];

  // Preserve crop coordinates (c_crop,w_...,h_...,x_...,y_...) & chosen start offset if present on the video URL
  const cropMatch = rest.match(/c_crop,w_\d+,h_\d+,x_\d+,y_\d+/);
  const soMatch = rest.match(/(?:^|[\/,])(so_[\d.]+)/);

  // Bỏ các transform video cũ nếu có ở segment đầu trước v<digits>/
  const versionIdx = rest.search(/(?:^|\/)v\d+\//);
  if (versionIdx > 0) {
    rest = rest.slice(versionIdx + 1);
  } else if (versionIdx === -1 && /^[^/]*[,_]/.test(rest) && rest.includes("/")) {
    rest = rest.slice(rest.indexOf("/") + 1);
  }

  rest = rest.replace(VIDEO_EXT_REGEX, ".jpg$2");
  const posterParts = [
    ...(cropMatch ? [cropMatch[0]] : []),
    ...(isCompactMobileViewport() ? ["w_720", "c_limit"] : []),
    soMatch ? soMatch[1] : "so_0",
    "f_jpg",
    "q_auto:eco",
  ];
  return `${prefix}${posterParts.join(",")}/${rest}`;
}
