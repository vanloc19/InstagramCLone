import express from "express";
import { Readable } from "stream";
import { decryptMediaUrl } from "../utils/cryptoToken.js";

const router = express.Router();

const CLOUDINARY_VIDEO_REGEX =
  /^(https?:\/\/res\.cloudinary\.com\/[^/]+\/video\/upload\/)(.*)$/i;
const VIDEO_EXT_REGEX = /\.(mov|mp4|webm|avi|mkv|m4v)(\?.*)?$/i;

function toCompatibleCloudinaryVideo(url) {
  const match = url.match(CLOUDINARY_VIDEO_REGEX);
  if (!match) return url;
  const prefix = match[1];
  let rest = match[2];
  if (/\/rv2_[a-f0-9]+/i.test(rest)) return url;
  if (!/(^|[\/,])vc_h264([\/,]|$)/.test(rest)) {
    rest = `f_mp4,vc_h264,ac_aac,q_auto/${rest}`;
  }
  rest = rest.replace(VIDEO_EXT_REGEX, ".mp4$2");
  return `${prefix}${rest}`;
}

function toCloudinaryVideoPoster(url) {
  const match = url.match(CLOUDINARY_VIDEO_REGEX);
  if (!match) return null;
  const prefix = match[1];
  let rest = match[2];
  const versionIdx = rest.search(/(?:^|\/)v\d+\//);
  if (versionIdx > 0) {
    rest = rest.slice(versionIdx + 1);
  } else if (versionIdx === -1 && /^[^/]*[,_]/.test(rest) && rest.includes("/")) {
    rest = rest.slice(rest.indexOf("/") + 1);
  }
  rest = rest.replace(VIDEO_EXT_REGEX, ".jpg$2");
  return `${prefix}so_0,f_jpg,q_auto/${rest}`;
}

// Streaming encrypted media gateway: hides upstream CDN domains while preserving HTTP Range 206
// video seeking, TikTok-style Range prefetching, and immutable browser caching.
router.get("/asset/:token", async (req, res) => {
  try {
    const rawTarget = decryptMediaUrl(req.params.token);
    if (!rawTarget) {
      return res.status(403).end();
    }

    const wantPoster = req.query.poster === "1";
    let upstreamUrl = rawTarget;
    if (wantPoster) {
      const posterUrl = toCloudinaryVideoPoster(rawTarget);
      if (!posterUrl) {
        return res.status(404).end();
      }
      upstreamUrl = posterUrl;
    } else if (CLOUDINARY_VIDEO_REGEX.test(rawTarget)) {
      upstreamUrl = toCompatibleCloudinaryVideo(rawTarget);
    }

    const fetchHeaders = {};
    if (req.headers.range && !wantPoster) {
      fetchHeaders.Range = req.headers.range;
    }
    if (req.headers["if-none-match"]) {
      fetchHeaders["If-None-Match"] = req.headers["if-none-match"];
    }

    const upstream = await fetch(upstreamUrl, {
      method: "GET",
      headers: fetchHeaders,
      redirect: "follow",
    });

    if (upstream.status === 304) {
      res.status(304);
      res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
      return res.end();
    }

    if (!upstream.ok && upstream.status !== 206) {
      return res.status(upstream.status === 404 ? 404 : 502).end();
    }

    res.status(upstream.status);

    // Whitelist ONLY safe media transport headers (strip all upstream CDN fingerprints)
    const passthrough = [
      "content-type",
      "content-length",
      "content-range",
      "accept-ranges",
      "etag",
    ];
    for (const h of passthrough) {
      const val = upstream.headers.get(h);
      if (val) res.setHeader(h, val);
    }

    res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Cross-Origin-Resource-Policy", "cross-origin");

    if (!upstream.body) {
      return res.end();
    }

    const nodeStream = Readable.fromWeb(upstream.body);
    nodeStream.on("error", () => {
      if (!res.headersSent) res.status(502).end();
      else res.end();
    });
    req.on("close", () => {
      nodeStream.destroy();
    });
    nodeStream.pipe(res);
  } catch {
    if (!res.headersSent) {
      res.status(502).end();
    }
  }
});

export default router;
