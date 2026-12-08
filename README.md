<div align="center">

# Insstagramz — Full-Stack Instagram Clone

**A production-grade social media platform engineered with Next.js 15, React 19, Express 5, MongoDB, Socket.IO, and WebRTC.**

[![Live Demo](https://img.shields.io/badge/Live%20Demo-insstagramz.vercel.app-000000?style=for-the-badge&logo=vercel&logoColor=white)](https://insstagramz.vercel.app)
[![Next.js](https://img.shields.io/badge/Next.js-15.3.9-000000?style=for-the-badge&logo=next.js&logoColor=white)](https://nextjs.org/)
[![React](https://img.shields.io/badge/React-19-149ECA?style=for-the-badge&logo=react&logoColor=white)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Express](https://img.shields.io/badge/Express-5.1-303030?style=for-the-badge&logo=express&logoColor=white)](https://expressjs.com/)
[![MongoDB](https://img.shields.io/badge/MongoDB-Mongoose%208-47A248?style=for-the-badge&logo=mongodb&logoColor=white)](https://www.mongodb.com/)
[![Socket.IO](https://img.shields.io/badge/Socket.IO-4.8-010101?style=for-the-badge&logo=socket.io&logoColor=white)](https://socket.io/)

<br />

<img src="docs/desktop-home-feed.jpeg" alt="Insstagramz Desktop Home Feed" width="100%" />

</div>

---

## Executive Summary

**Insstagramz** is an end-to-end Instagram-class web application built with a focus on real-world product polish, low-latency real-time interactions, and responsive parity across desktop and mobile browsers (including iOS Safari).

Rather than stopping at basic CRUD screens, the platform implements the complete social experience: virtualized multimedia feeds with YouTube-style ambient glow, TikTok/Instagram-style full-screen Reels, Stories & Highlights with music integration, real-time 1-on-1 and group messaging with 24-hour Notes, and instant WebRTC audio/video calling with screen sharing.

---

## Product Showcase

### Stories, Highlights & Adaptive Viewer

<div align="center">
  <img src="docs/stories-highlights-viewer.jpeg" alt="Stories and Highlights Full-Screen Viewer" width="100%" />
  <p><strong>Immersive Stories &amp; Highlights Stage</strong><br /><sub>Multi-album Highlights carousel, adaptive ambient backdrop, synced background audio, owner viewer analytics, and direct Story replies &amp; heart reactions into Messenger.</sub></p>
</div>

### Real-Time Direct Messenger & 24h Notes

<div align="center">
  <img src="docs/direct-messenger-notes.jpeg" alt="Direct Messenger Inbox with 24-Hour Notes and Call History" width="100%" />
  <p><strong>Direct &amp; Group Messaging Hub</strong><br /><sub>24-hour Notes tray, online presence &amp; Story rings, message recall/reply/media attachments, WebRTC call records, and cursor-paginated inbox caching.</sub></p>
</div>

### Authentication & Responsive Mobile Parity

<table>
  <tr>
    <td width="72%" valign="top">
      <img src="docs/auth-login-screen.jpeg" alt="Dark Split-Screen Login and Google OAuth" width="100%" />
      <p align="center"><strong>Modern Dark Authentication</strong><br /><sub>Split-screen sign-in experience with JWT session lifecycle, Google OAuth, and responsive onboarding.</sub></p>
    </td>
    <td width="28%" valign="top">
      <img src="docs/mobile-ios-home-feed.jpeg" alt="Mobile Feed on iOS Safari" width="100%" />
      <p align="center"><strong>Mobile Web (iOS Safari)</strong><br /><sub>Auto-hiding header &amp; bottom bar, edge-to-edge feed media, Stories tray, and native-feel swipe navigation.</sub></p>
    </td>
  </tr>
</table>

---

## Core Engineering Highlights

### Feed, Reels & Media Pipeline
- **Virtualized Home Feed**: Custom window virtualizer with aspect-ratio caching (`videoAspectCache`) to eliminate scroll jitter and layout shifts across mixed photo, carousel, and vertical/landscape video posts.
- **Reels Experience**: Vertical `scroll-snap` Reels feed with ambient glow on desktop, full-bleed adaptive viewport on mobile, synced fallback music tracks, and instant modal comment sheets.
- **Intelligent Video Playback**: Exclusive single-video playback coordinator, global volume/mute state, modal playback handoff, and H.264/AAC Cloudinary media normalization for cross-browser compatibility.
- **Public SSR & SEO**: Server-rendered metadata, OpenGraph/Twitter cards, and JSON-LD structured data for public profiles, posts, and Reels.

### Stories & Highlights
- **24-Hour Stories & Archival**: Image/video story composer with cropping, music overlays, draggable captions, real-time viewer tracking, and scheduled background archival (`node-cron`).
- **Resolution-Aware Desktop Stage**: Portrait and landscape stories adapt cleanly with resolution-aware ceilings so landscape videos stay sharp on large monitors without over-upscaling.
- **Unified Story Replies**: Replying or reacting with ❤️ attaches the Story media directly to Messenger with `"đã trả lời tin"` context and real-time Socket.IO delivery.

### Real-Time Messenger & WebRTC Calling
- **Direct & Group Conversations**: Cursor-paginated inbox (`GET /api/messenger/inbox`), instant Redux + Zustand state sync, typing/presence indicators, swipe-to-reply, recall, delete-for-me, chat nicknames, mute, block, and report controls.
- **24-Hour Notes**: Ephemeral status bubbles displayed at the top of Messenger with audience filtering and direct reply support.
- **Floating Mini Messenger**: Persistent bottom-right chat popover synchronized with the full `/messages` store so conversations stay live across routes.
- **Non-Blocking WebRTC Calls**: Direct and group audio/video calls with Twilio ICE/TURN negotiation, screen sharing, remote mirror toggle, multi-device call handling, and immediate peer connection without blocking on browser mic/camera permission prompts.

---

## System Architecture

```text
┌──────────────────────────────────────────────────────────────────────────┐
│                       Frontend — Next.js 15 / React 19                   │
│  App Router (SSR SEO + CSR App Shell) · TypeScript · Tailwind v4 + SCSS │
│  State Ownership: Redux Toolkit (Messages/Stories/Follow) · Zustand      │
│  (Inbox/Presence/Groups) · React Context (User/Post/Story/Call)          │
└───────────────────────────────┬──────────────────────┬───────────────────┘
                                │ REST (HTTPS + JWT)   │ Socket.IO + WebRTC
                                ▼                      ▼
┌──────────────────────────────────────────────────────────────────────────┐
│                     Backend — Express 5 / Node.js ESM                    │
│  REST Controllers & Routes · Auth/Socket Middleware · Realtime Services  │
│  (Messaging, Comments, Stories, Direct/Group Call Signaling, Presence)   │
│  Scheduled Jobs (Expired Story Archival) · Media Upload Pipeline         │
└───────────────┬───────────────────────────────────────────┬──────────────┘
                │ Mongoose 8                                │ External APIs
                ▼                                           ▼
┌───────────────────────────────┐           ┌──────────────────────────────┐
│       MongoDB Atlas / 6+      │           │  Cloudinary · Google OAuth   │
│ Users · Posts · Comments      │           │  Twilio ICE/TURN · FFmpeg    │
│ Messages · Groups · Stories   │           └──────────────────────────────┘
│ Highlights · Notes · Notifs   │
└───────────────────────────────┘
```

---

## Repository Structure

Single Git repository organizing frontend, backend, and documentation cleanly side by side:

```text
InstagramClone/
├── front-end/                      # Next.js 15 App Router client (Port 3000)
│   ├── src/
│   │   ├── app/                    # Route groups: (Layout), (CheckAuth), UI modules, hooks
│   │   ├── components/             # Messenger, Reels, Modal (Story/Post/Call), SiderBar, VideoPlayer
│   │   ├── contexts/               # GlobalContext, UserContext, PostContext, StoryContext
│   │   ├── store/                  # Redux Toolkit slices & Zustand stores (inbox, groups, presence)
│   │   ├── server/                 # Typed browser API & Socket.IO client adapters
│   │   ├── Skeleton/               # Unified dark shimmer skeleton components
│   │   ├── lib/                    # Public SSR SEO helpers & JSON-LD builders
│   │   ├── types/                  # Shared domain TypeScript interfaces
│   │   └── utils/                  # Media compression, call media, scroll lock, URL helpers
│   ├── public/                     # Static icons, audio cues, fallback assets
│   └── next.config.ts
│
├── bach-end/                       # Express 5 + Socket.IO API server (Port 5000)
│   ├── routes/                     # Feature route modules mounted via index.routes.js
│   ├── controllers/                # REST business logic (auth, home, posts, messenger, story, ...)
│   ├── models/                     # Mongoose schemas & indexes
│   ├── middlewares/                # JWT HTTP auth, Socket.IO auth/presence, Multer upload
│   ├── server/                     # Socket.IO realtime handlers (messages, comments, stories, calls)
│   ├── helper/                     # Story archival cron & engagement helpers
│   ├── utils/                      # Cloudinary upload & FFmpeg video utilities
│   ├── config/                     # MongoDB, Cloudinary & environment configuration
│   └── app.js                      # HTTP/Express + Socket.IO bootstrap
│
├── docs/                           # Product showcase screenshots
├── render.yaml                     # Render deployment blueprint
└── README.md
```

---

## Technology Stack

| Layer | Technologies |
| --- | --- |
| **Frontend Core** | Next.js `15.3.9` (App Router + Turbopack), React `19`, TypeScript `5` |
| **State & Data** | Redux Toolkit `2.8`, Zustand `5.0`, SWR `2.3`, React Context |
| **UI & Motion** | Tailwind CSS `v4`, Sass/SCSS Modules, Framer Motion `12`, Lucide & React Icons, Swiper `11` |
| **Media & Real-Time** | Socket.IO Client `4.8`, WebRTC / PeerJS `1.5`, CropperJS / React Easy Crop |
| **Backend Core** | Node.js `18+` (ESM), Express `5.1`, Socket.IO `4.8`, Mongoose `8.14` (MongoDB `6+`) |
| **Auth, Security & Infra** | JWT, Google Auth Library, Bcrypt, Helmet, CORS, Compression, `node-cron` |
| **Media & Comms Services** | Cloudinary, Multer, `fluent-ffmpeg`, Twilio (TURN/ICE) |

---

## API & Real-Time Surface

All backend endpoints are mounted via [`bach-end/routes/index.routes.js`](bach-end/routes/index.routes.js):

| Prefix | Responsibility |
| --- | --- |
| `/api/auth` | Registration, login, Google OAuth, token/session verification |
| `/api/user` | Profiles, follow/unfollow, avatar upload, privacy & account preferences |
| `/api/home` | Paginated personalized home feed & suggestions |
| `/api/posts` | Post CRUD, Reels feed, likes, comments & nested replies |
| `/api/messenger` | Cursor-paginated inbox, direct & group messaging, recall/delete, Notes, chat preferences |
| `/api/story` | Story creation, active stories feed, view tracking & archive |
| `/api/highlights` | Profile Story Highlight albums CRUD |
| `/api/notification` | Real-time & persisted interaction notifications |
| `/api/ice-token` | Ephemeral WebRTC STUN/TURN credentials |
| `/api/admin` | Administrative utilities & moderation endpoints |

**Socket.IO Real-Time Channels:** Online presence snapshots, direct & group message delivery/read receipts/recalls, live likes & nested comments, Story view analytics, notifications, and WebRTC direct/group call signaling (`callUser`, `direct:join`, `webrtc-offer/answer/ice-candidate`, `group:call-*`).

---

## Local Development

### Prerequisites

- **Node.js** `>= 18.x`
- **MongoDB** `>= 6.x` (local instance or MongoDB Atlas)
- **FFmpeg** installed on `PATH` (for server-side video processing)
- Accounts/keys for **Cloudinary**, **Google OAuth**, and optionally **Twilio** (for TURN relay on restrictive networks)

### 1. Clone & Install

```bash
git clone https://github.com/vanloc19/InstagramClone.git
cd InstagramClone

# Install backend dependencies
cd bach-end && npm install

# Install frontend dependencies
cd ../front-end && npm install
```

### 2. Environment Configuration

Create `.env` files in both `bach-end/` and `front-end/` (never commit secrets):

- **`bach-end/.env`**: MongoDB connection URI, JWT secret, Cloudinary credentials, Google OAuth client ID, Twilio ICE credentials, allowed frontend origin(s), `PORT=5000`.
- **`front-end/.env.local`**: `NEXT_PUBLIC_API_URL=http://localhost:5000`, Google OAuth client ID, and public site URL for SSR SEO metadata.

### 3. Start Services

```bash
# Terminal 1 — Backend API & Socket.IO (http://localhost:5000)
cd bach-end
npm run server

# Terminal 2 — Frontend Next.js Dev Server (http://localhost:3000)
cd front-end
npm run dev
```

### Scripts Reference

| App | Command | Description |
| --- | --- | --- |
| `front-end` | `npm run dev` | Start Next.js dev server with Turbopack (`:3000`) |
| `front-end` | `npm run build && npm start` | Production build & server start |
| `front-end` | `npm run lint` | Run ESLint checks |
| `bach-end` | `npm run server` | Start Express + Socket.IO with Nodemon (`:5000`) |
| `bach-end` | `npm start` | Start production Node.js server |

---

## Deployment

- **Frontend**: Deployed on **Vercel** ([insstagramz.vercel.app](https://insstagramz.vercel.app)) with root directory set to `front-end`.
- **Backend**: Configured for **Render** via [`render.yaml`](render.yaml) with root directory `bach-end` and WebSocket/CORS origins aligned to the production frontend domain.

---

## License & Author

Copyright © 2025–2026 **vanloc19**. All rights reserved.
Built for educational and portfolio demonstration purposes. Not affiliated with Instagram or Meta Platforms, Inc.

**Maintainer — (`@vanloc19`)**
- Live App: [insstagramz.vercel.app](https://insstagramz.vercel.app)
- GitHub: [@vanloc19](https://github.com/vanloc19)
- Email: [tovanloc19@gmail.com](mailto:tovanloc19@gmail.com)
- Facebook: [vanloc1963](https://www.facebook.com/vanloc1963/)
