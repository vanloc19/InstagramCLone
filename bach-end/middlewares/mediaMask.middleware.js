import { isAllowlistedMediaUrl, toOpaqueMediaPath } from "../utils/cryptoToken.js";

// Internal / sensitive keys stripped from JSON API payloads before leaving the server
const STRIPPED_KEYS = new Set([
  "password",
  "filePublicId",
  "mediaPublicId",
  "profilePicturePublicId",
  "audioPublicId",
  "refreshTokenHash",
  "__v",
]);

// User-authored text fields that must NEVER be rewritten as media URLs
const TEXT_KEYS = new Set([
  "caption",
  "desc",
  "bio",
  "website",
  "text",
  "message",
  "content",
  "title",
  "fullName",
  "username",
  "nameMusic",
  "email",
  "phoneNumber",
]);

// SEO / sitemap endpoints must keep real absolute public URLs for search engine crawlers & OG tags
const SKIP_MASK_PREFIXES = [
  "/api/posts/public/seo",
  "/api/posts/public/sitemap",
  "/api/user/public/seo",
  "/api/user/public/sitemap",
];

function sanitizeAndMaskValue(value, keyName, depth, seen) {
  if (depth > 14 || value === null || value === undefined) return value;

  if (typeof value === "string") {
    if (keyName && TEXT_KEYS.has(keyName)) return value;
    if (isAllowlistedMediaUrl(value)) {
      return toOpaqueMediaPath(value);
    }
    return value;
  }

  if (typeof value !== "object") return value;
  if (value instanceof Date || Buffer.isBuffer(value)) return value;

  // Mongoose ObjectId / custom toJSON objects
  if (typeof value.toHexString === "function") return value;
  if (typeof value.toJSON === "function" && !Array.isArray(value)) {
    const plain = value.toJSON();
    if (plain !== value) {
      return sanitizeAndMaskValue(plain, keyName, depth + 1, seen);
    }
  }

  if (seen.has(value)) return value;
  seen.add(value);

  if (Array.isArray(value)) {
    return value.map((item) => sanitizeAndMaskValue(item, keyName, depth + 1, seen));
  }

  const out = {};
  for (const [k, v] of Object.entries(value)) {
    if (STRIPPED_KEYS.has(k)) continue;
    out[k] = sanitizeAndMaskValue(v, k, depth + 1, seen);
  }
  return out;
}

export function mediaMaskMiddleware(req, res, next) {
  const path = req.originalUrl || req.url || "";
  if (SKIP_MASK_PREFIXES.some((prefix) => path.startsWith(prefix))) {
    return next();
  }

  const originalJson = res.json.bind(res);
  res.json = (body) => {
    try {
      const sanitized = sanitizeAndMaskValue(body, "", 0, new WeakSet());
      return originalJson(sanitized);
    } catch {
      return originalJson(body);
    }
  };
  next();
}
