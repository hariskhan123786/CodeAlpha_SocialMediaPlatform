# CIRCLE — Social Media Platform

**Live demo:** https://circle-social-snowy.vercel.app

**CodeAlpha Full Stack Development Internship — Task 2**
Developed by **Haris Khan**

A complete Instagram-style social media platform in a clean dark theme: profiles,
photo upload posts, 24h stories with replies, reels, direct messages, likes,
comments, follows, bookmarks, explore grid, search, notifications and admin.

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
