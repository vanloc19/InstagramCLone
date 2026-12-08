// Normalize video & poster URLs for both encrypted same-origin media gateway paths (`/api/v1/media/asset/...`)
// and legacy/direct Cloudinary URLs so playback and cover posters work consistently across all browsers.

const CLOUDINARY_VIDEO_REGEX =
  /^(https?:\/\/res\.cloudinary\.com\/[^/]+\/video\/upload\/)(.*)$/i;

const VIDEO_EXT_REGEX = /\.(mov|mp4|webm|avi|mkv|m4v)(\?.*)?$/i;

const OPAQUE_MEDIA_REGEX = /^\/api\/v1\/media\/asset\/[A-Za-z0-9_-]+(\?.*)?$/;

export function getCompatibleVideoUrl(url?: string | null): string {
  if (!url || typeof url !== "string") return "";
  const trimmed = url.trim();
  if (!trimmed) return "";

  // Encrypted same-origin media gateway already normalizes Cloudinary video streams to H.264/AAC MP4 on the server
  if (OPAQUE_MEDIA_REGEX.test(trimmed)) {
    return trimmed;
  }

  const match = trimmed.match(CLOUDINARY_VIDEO_REGEX);
  if (!match) return trimmed;

  const prefix = match[1];
  let rest = match[2];

  // Các video rv2_ đã được chuẩn hóa sạch H.264/AAC faststart trước khi upload -> phát trực tiếp không cần transform đồng thời
  if (/\/rv2_[a-f0-9]+/i.test(rest)) {
    return trimmed;
  }

  // Nếu URL chưa có transform codec H.264/MP4 thì chèn vào trước version/publicId
  if (!/(^|[\/,])vc_h264([\/,]|$)/.test(rest)) {
    rest = `f_mp4,vc_h264,ac_aac,q_auto/${rest}`;
  }

  // Đảm bảo đuôi file là .mp4
  rest = rest.replace(VIDEO_EXT_REGEX, ".mp4$2");
  return `${prefix}${rest}`;
}

export function getVideoPosterUrl(url?: string | null): string | undefined {
  if (!url || typeof url !== "string") return undefined;
  const trimmed = url.trim();
  if (!trimmed) return undefined;

  // Encrypted same-origin media gateway resolves the JPEG first-frame poster server-side via `?poster=1`
  if (OPAQUE_MEDIA_REGEX.test(trimmed)) {
    const base = trimmed.split("?")[0];
    return `${base}?poster=1`;
  }

  const match = trimmed.match(CLOUDINARY_VIDEO_REGEX);
  if (!match) return undefined;

  const prefix = match[1];
  let rest = match[2];

  // Bỏ các transform video cũ nếu có ở segment đầu trước v<digits>/
  const versionIdx = rest.search(/(?:^|\/)v\d+\//);
  if (versionIdx > 0) {
    rest = rest.slice(versionIdx + 1);
  } else if (versionIdx === -1 && /^[^/]*[,_]/.test(rest) && rest.includes("/")) {
    rest = rest.slice(rest.indexOf("/") + 1);
  }

  rest = rest.replace(VIDEO_EXT_REGEX, ".jpg$2");
  return `${prefix}so_0,f_jpg,q_auto/${rest}`;
}
