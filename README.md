# CIRCLE — Social Media Platform

<p align="center"><img src="public/logo.png" alt="CIRCLE logo" width="160"></p>

**Live demo:** https://circle-social-snowy.vercel.app

**CodeAlpha Full Stack Development Internship — Task 2**
Developed by **Haris Khan**

A complete Instagram-style social media platform in a clean dark theme: profiles,
photo upload posts, 24h stories with replies, reels, direct messages, likes,
comments, follows, bookmarks, explore grid, search, notifications and admin.

## v6.3.0 — video playback, real ratios, big upgrades
- Feed/reel video playback fixed: real aspect ratio containers (Original / 1:1 / 4:5 / 16:9), muted autoplay, loading + error/retry states, fullscreen, HEVC/H.265 detection with clear H.264 guidance, HTTP Range streaming.
- Gallery videos up to 25 MB via chunked upload with real progress (media still stored in the database; no external storage keys configured).
- Photo filters + brightness/contrast, music tones / own audio, collaboration posts, poll posts, story poll/question/tones/scheduling/close friends.
- Push notifications (server-generated VAPID keys), TOTP two-factor + recovery codes, device sessions, data export.
- Creator dashboard (real view counts), shop order requests (DM, no payment processing), events + RSVP, communities, AMA, small-audience WebRTC live rooms, chat edit/delete/pin/themes/disappearing, design system polish, offline feed cache, Roman Urdu labels, accent themes.

## Features

- **Authentication** — register & login, passwords hashed with Node.js `crypto.scrypt`, HMAC-signed session tokens
- **Feed** — "For you" and "Following" feeds, device photo upload (auto-resized), double-tap like, hashtags
- **Stories** — upload from gallery/camera, 24-hour viewer, story replies go to DM
- **Reels** — vertical short-video section, create reel from MP4/WebM link + cover upload
- **Messages** — direct messages, conversations, unread badges
- **Explore** — photo grid + people discovery, live search
- **Engagement** — like/unlike, comments, bookmarks (Saved), share links
- **Follow system** — follow/unfollow, follower/following lists, suggestions
- **Profiles** — cover photo, avatar, bio, location, website, verified badge, edit profile
- **Explore & Search** — search people, posts and hashtags; trending tags
- **Notifications** — likes, comments and new followers, unread badge
- **Admin dashboard** — platform stats, user management, post moderation (delete any post/user)
- **Responsive premium UI** — editorial design, real photography, mobile bottom navigation

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | HTML, CSS, JavaScript (vanilla SPA) |
| Backend | Node.js + Express.js |
| Database | Supabase Postgres in production (`DATABASE_URL`, tables prefixed `social_`, auto-created + seeded); JSON database locally |
| Auth | scrypt password hashing + HMAC-signed tokens |
| Hosting | Vercel |

## Setup

```bash
npm install
npm start
```

Then open **http://localhost:3002**

For permanent production data, set the `DATABASE_URL` environment variable
(Supabase/Postgres connection string). The app creates `social_*` tables and
seeds demo data automatically on first run. Without it, a local JSON database
(`data/db.json`) is used.

## Demo Accounts

Demo users, posts, stories, comments, likes and follows are seeded automatically
on first run. Seeded passwords are taken from the `ADMIN_PASSWORD` /
`DEMO_PASSWORD` environment variables; if unset they are random, so set them
before first seed if you need those logins. Never commit real passwords.

## Security notes

- Set a strong `JWT_SECRET` in production (without it, an ephemeral secret is
  used and sessions reset on restart).
- Passwords are hashed with scrypt; session tokens are HMAC-signed and revoked
  on password change/reset. Auth and content endpoints are rate-limited and
  security headers (CSP, frame denial, nosniff, HSTS on Vercel) are set.

## API

| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/auth/register` · `/api/auth/login` | Create account / login |
| GET/PUT | `/api/me` | Current user / edit profile |
| GET | `/api/feed?scope=all\|following` | Feed posts |
| POST/DELETE | `/api/posts`, `/api/posts/:id` | Create / delete post |
| POST | `/api/posts/:id/like` · `/api/posts/:id/bookmark` | Like / save toggle |
| GET/POST/DELETE | `/api/posts/:id/comments`, `/api/comments/:id` | Comments |
| GET | `/api/users`, `/api/users/:username`, `/api/suggestions` | People & profiles |
| POST | `/api/users/:id/follow` | Follow/unfollow |
| GET/POST | `/api/stories` | 24h stories |
| GET | `/api/reels` | Reels feed |
| GET/POST | `/api/messages`, `/api/messages/:userId` | Direct messages |
| GET/POST | `/api/notifications`, `/api/notifications/read` | Notifications |
| GET | `/api/search?q=`, `/api/trending`, `/api/bookmarks` | Search, trends, saved |
| GET/DELETE | `/api/admin/stats`, `/api/admin/users`, `/api/admin/posts` | Admin only |
| GET | `/api/health` | Status + database mode |

Protected routes need header: `Authorization: Bearer <token>`

## Project Structure

```
CodeAlpha_SocialMediaPlatform/
├── server.js          # Express backend + REST API + data layer
├── vercel.json        # Vercel deployment config
├── package.json
└── public/
    └── index.html     # Frontend (HTML/CSS/JS SPA)
```

---
Developed by **Haris Khan** · GitHub: [@hariskhan123786](https://github.com/hariskhan123786)

## CIRCLE v4 — Instagram-level update
- Redesigned logo (gradient ring + inner circle) and dark Instagram-style interface, different from VELORA/FlowBoard; optional light theme in Settings.
- Stories: ring tray with seen state, 9:16 create preview with caption overlay, full-screen viewer with progress bars, replies, likes, view counts, delete own story.
- Posts: Instagram-style create flow (upload/sample/URL, preview, caption, location), edit caption, double-tap like, comments, save, share.
- Live communication: every registered user can DM any other user; messages arrive live via 2s polling, typing indicator, online/active-now presence, seen/sent status, unread badges.
- Settings page: edit profile, username/email change, private account, active-status toggle, who-can-message (everyone/following/nobody), notification preferences, theme, password change, block/unblock, logout, delete account.
- Explore tabs (All/People/Photos/Reels), search, notifications with follow-back/reply, profile highlights grid, reels with follow/comments, admin dashboard.
- No demo/admin credentials are shown anywhere in the UI.

## CIRCLE v5 — 10/10 update
- Gallery access everywhere: multi-photo post picker, story, reel video, profile/cover, highlight covers (file inputs accept image/video)
- Post carousel (up to 10 photos, swipe + dots + counter)
- Draft saving + post scheduling (auto-publishes at the scheduled time; publish or delete from the Drafts page)
- Story filters (Vivid/Warm/Cool/Mono/Fade/Sunset/Noir) + emoji/text stickers
- Reels uploaded directly from the phone gallery (max ~4MB) or via video link
- Voice messages in DM (mic record, audio player)
- Live video calls (WebRTC, incoming call accept/decline, polling signaling)
- Hashtag pages (#tag tap) + trending
- Profile highlights with editable gallery covers

## CIRCLE v6 — reliability, privacy & moderation update

### Architecture changes (the big ones)
- **Row-level persistence.** The old data layer rewrote the *entire* database
  (DELETE + re-INSERT of every table) on each like/comment. v6 diffs the
  in-memory state against the last loaded snapshot and writes **only changed
  rows** (upserts + deletes of removed ids) inside one transaction.
- **Optimistic concurrency.** A `version` counter in `social_meta` is locked
  per write. If another serverless instance wrote first, the writer reloads
  the remote state and re-applies only its own row-level changes on top, so
  concurrent activity can no longer overwrite other users' data. Instances
  also refresh when they detect a newer version.
- **Additive, idempotent migrations only** — new `social_*` tables
  (followRequests, reports, commentLikes, groups, pushSubscriptions,
  auditLog, emailChanges) and JSONB expression indexes are created with
  `IF NOT EXISTS`; existing live data is never wiped or reshaped.
- **Lazy media.** Uploaded photos/videos/voice notes are no longer inlined as
  base64 in feed/profile JSON. Serializers return signed `/api/media/...`
  URLs; the endpoint checks the signature or the viewer's permission
  (private posts, close-friends stories and DM media stay private), serves
  the bytes with ETag + private caching. Feed JSON shrinks from megabytes to
  kilobytes. (Object storage such as Supabase Storage is still the long-term
  home for media bytes; the URL-based API is already compatible with it.)
- **Pagination everywhere** — feed, reels, profile posts, comments,
  notifications, bookmarks, hashtags and admin posts accept
  `?limit=&cursor=` (or `offset`) and return `nextCursor`/`hasMore`.
  The feed infinite-scrolls, reels snap full-screen with muted autoplay and
  pause-offscreen, and pull-to-refresh works on the feed.
- **Cheaper real-time.** `/api/live` polling now sends an ETag (unchanged
  polls are 304s) and presence heartbeats are persisted (throttled) so
  "Active now" works across instances. Supabase Realtime remains a future
  upgrade; polling is the serverless-friendly transport today.

### Privacy & moderation
- **Private accounts are really private**: following one sends a follow
  request (approve/reject in Notifications); posts, stories, reels, follower
  lists and comments stay hidden until approved. Going public auto-approves
  pending requests.
- **Close Friends**: pick a list in Settings; stories can be shared with
  "Close friends only".
- **Report & moderation**: report any post/comment/user with a reason; the
  admin gets a reports queue (delete content / suspend user / dismiss),
  suspend/unsuspend any user (suspended accounts cannot log in or post and
  their sessions are revoked), and every moderation action lands in an
  audit log.
- **Email safety**: changing email requires the current password plus a
  verification link sent to the *new* address; new accounts get an email
  verification link (Resend). Admin identity comes from `ADMIN_EMAIL` env,
  never from hardcoded code. "Sign out all other devices" revokes sessions.

### Social features
- **Onboarding** for new users: pick interests, follow suggested people.
  Suggestions are ranked by mutuals, shared interests and followers, with a
  human reason ("Followed by 3 people you follow").
- **Comments**: one-level reply threading, comment likes, @mention
  notifications (mentions also work in post captions).
- **DM upgrades**: photo messages, emoji reactions, and **group chats**
  (create group, group thread with sender names, unread counts).
- **Push notifications (Web Push)**: service worker (`/sw.js`) + subscribe
  flow in Settings. Disabled gracefully until `VAPID_PUBLIC_KEY`,
  `VAPID_PRIVATE_KEY` (and optional `VAPID_SUBJECT`) env vars are set —
  generate a pair with `npx web-push generate-vapid-keys`. No keys in code.
- Loading skeletons, better empty states, OG/Twitter share tags, PWA
  manifest shortcuts, mobile access to Saved/Alerts/Settings.

### Tests
```bash
npm test   # node:test — boots the real server on a throwaway database
```
15 integration tests cover auth, the private follow-request flow, pagination,
the media endpoint (incl. unsigned private media blocked), comment threading/
likes/mentions, report → suspend → login blocked, draft IDOR, XSS handling,
email-change password gate, push-disabled behaviour, DM photo/reactions/
groups, onboarding/close-friends stories, and live-polling ETags.

### Environment variables
| Variable | Purpose |
|---|---|
| `DATABASE_URL` | Supabase/Postgres connection (permanent data) |
| `JWT_SECRET` | Session token signing (required in production) |
| `ADMIN_EMAIL` | Account promoted to admin on boot |
| `ADMIN_PASSWORD` / `DEMO_PASSWORD` | Seeded account passwords (first seed only) |
| `RESEND_API_KEY` + `EMAIL_FROM` | Transactional email (reset/verify); needs a verified Resend domain for real recipients |
| `VAPID_PUBLIC_KEY` / `VAPID_PRIVATE_KEY` / `VAPID_SUBJECT` | Web Push notifications |
| `APP_URL` | Canonical base URL for email links |

## CIRCLE v6.1 — create flow, video posts & chat polish (2026-12-20)

- **Post system fixed**: instant photo/video preview (before compression),
  robust compression with clear HEIC/large-photo errors, upload progress with
  retry that keeps your media + caption, and payload sizes that stay safely
  under the live serverless body limit (the old flow could fail silently on
  multi-photo posts and larger videos).
- **Video posts**: Create → Post now accepts one gallery video (up to 3 MB,
  MP4/MOV/WebM) as a normal feed post with an automatic cover frame, muted
  autoplay in view, tap for sound, play/pause + seek controls, and
  HTTP Range media serving for reliable mobile playback. Video posts also
  appear in Explore (Videos tab) and the profile grid with a play badge.
- **Create sheet**: full-screen mobile sheet, carousel swipe/dots, thumbnail
  row (remove / tap to make cover), caption + location + audience note,
  sticky Share button, drafts/scheduling kept. Story and Reel creation got
  the same instant-preview sheet treatment.
- **Chat (Instagram DM feel)**: chat search, Active-now row, merged
  groups + DMs sorted by activity, unread emphasis, date separators,
  reply quotes (DM + group, server-validated), photo preview with caption
  before sending, tap-to-view photos, voice-message player, Seen/Sent line,
  sticky auto-growing input, new-messages pill. Voice messages, reactions,
  groups and WebRTC video calls are unchanged.
- **Design polish**: premium typography/spacing, glass top/bottom bars,
  clean cards, story rings, rounded media, profile Posts/Reels tabs,
  explore badges, fast micro-animations, high-contrast dark + light themes.
- Tests: 15 integration tests (`npm test`), including video-post creation,
  oversized/invalid video rejection, multi-photo carousel, DM/group reply
  quotes and media Range responses.
