/* CIRCLE — Social Media Platform
   CodeAlpha Full Stack Development Internship (Task 2)
   Developed by Haris Khan
   Stack: Node.js + Express. Data layer: Supabase/Postgres when DATABASE_URL
   is set (tables prefixed social_), otherwise a local JSON database. */
const express = require('express');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const app = express();
const PORT = process.env.PORT || 3002;
// Never fall back to a known secret: if JWT_SECRET is unset, use an ephemeral
// random one (sessions reset on restart) so tokens cannot be forged from source.
const SECRET = process.env.JWT_SECRET || crypto.randomBytes(32).toString('hex');
if (!process.env.JWT_SECRET) console.warn('CIRCLE: JWT_SECRET not set — using ephemeral secret; set JWT_SECRET in production env.');
const IS_VERCEL = !!process.env.VERCEL;
const DB_FILE = IS_VERCEL
  ? path.join('/tmp', 'circle-db.json')
  : path.join(__dirname, 'data', 'db.json');

app.disable('x-powered-by');
if (IS_VERCEL) app.set('trust proxy', 1); // real client IP for rate limiting behind Vercel
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(self), microphone=(self), geolocation=()');
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
  if (IS_VERCEL) res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  // Inline handlers are used by the SPA, so script-src needs 'unsafe-inline';
  // frame/object/base restrictions still block clickjacking + injection sinks.
  res.setHeader('Content-Security-Policy', "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data: https: blob:; media-src 'self' data: https: blob:; connect-src 'self'; frame-ancestors 'none'; object-src 'none'; base-uri 'self'; form-action 'self'");
  next();
});
// Simple in-memory rate limiter (per instance; blunts brute-force/spam bursts).
const rateBuckets = new Map();
function rateLimit({ windowMs, max, key }) {
  if (process.env.DISABLE_RATE_LIMIT === '1' && !IS_VERCEL) return (req, res, next) => next(); // local tests only
  return (req, res, next) => {
    const k = key(req); const nowMs = Date.now();
    let hits = (rateBuckets.get(k) || []).filter(t => nowMs - t < windowMs);
    if (hits.length >= max) {
      res.setHeader('Retry-After', String(Math.ceil(windowMs / 1000)));
      return res.status(429).json({ error: 'Too many requests. Please wait a moment and try again.' });
    }
    hits.push(nowMs); rateBuckets.set(k, hits);
    if (rateBuckets.size > 5000) for (const [kk, vv] of rateBuckets) if (!vv.length || nowMs - vv[vv.length-1] > windowMs) rateBuckets.delete(kk);
    next();
  };
}
const ipKey = (prefix) => (req) => prefix + ':' + (req.ip || 'unknown');
const userKey = (prefix) => (req) => prefix + ':' + (req.user ? req.user.id : (req.ip || 'unknown'));
app.use('/api', rateLimit({ windowMs: 10*60e3, max: 2000, key: ipKey('api') }));
app.use(express.json({ limit: '14mb' }));
// HTML + service worker must never be served stale (APK WebView kept running
// the old version); versioned JS/CSS (?v=13) can cache briefly.
// Final CIRCLE logo icons served from embedded PNG artwork (exact approved
// logo at every size; registered before static so no stale icon can win).
try {
  const LOGO_ICONS = require('./logo-icons');
  const iconRoutes = {
    '/logo.png': LOGO_ICONS.logo512, '/icon-512.png': LOGO_ICONS.logo512,
    '/icon-192.png': LOGO_ICONS.logo192, '/apple-touch-icon.png': LOGO_ICONS.apple180,
    '/favicon-32.png': LOGO_ICONS.favicon32, '/favicon.ico': LOGO_ICONS.favicon32,
    '/icon-maskable-512.png': LOGO_ICONS.maskable512,
    '/icon-maskable-192.png': LOGO_ICONS.maskable192
  };
  for (const [route, b64] of Object.entries(iconRoutes)) {
    const buf = Buffer.from(b64, 'base64');
    app.get(route, (req, res) => {
      res.setHeader('Content-Type', 'image/png');
      res.setHeader('Cache-Control', 'public, max-age=86400');
      res.send(buf);
    });
  }
} catch (e) { console.error('Logo icons unavailable:', e.message); }
app.use(express.static(path.join(__dirname, 'public'), {
  setHeaders(res, filePath) {
    if (filePath.endsWith('index.html') || filePath.endsWith('sw.js')) {
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
    } else if (/\.(js|css)$/.test(filePath)) {
      res.setHeader('Cache-Control', 'public, max-age=300');
    }
  }
}));

// ---------------- helpers ----------------
function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}
function verifyPassword(password, stored) {
  const [salt, hash] = String(stored || '').split(':');
  if (!salt || !hash) return false;
  const candidate = crypto.scryptSync(password, salt, 64);
  const storedBuf = Buffer.from(hash, 'hex');
  return storedBuf.length === candidate.length && crypto.timingSafeEqual(candidate, storedBuf);
}
const DUMMY_HASH = hashPassword(crypto.randomBytes(16).toString('hex'));
const uid = (p) => p + '_' + crypto.randomBytes(6).toString('hex');
const now = () => new Date().toISOString();
const hoursAgo = (h) => new Date(Date.now() - h * 3600e3).toISOString();
const img = (id, w = 1200) => `https://images.unsplash.com/${id}?q=80&w=${w}&auto=format&fit=crop`;

// ---------------- seed data ----------------
function seed() {
  // Seeded passwords come from env; otherwise random (unknown) so a fresh
  // install never ships with credentials readable in the public source.
  const demoPw = hashPassword(process.env.DEMO_PASSWORD || crypto.randomBytes(18).toString('base64url'));
  const adminPw = hashPassword(process.env.ADMIN_PASSWORD || crypto.randomBytes(18).toString('base64url'));
  const users = [
    { id: 'u_admin', name: 'Haris Khan', username: 'hariskhan', email: (process.env.ADMIN_EMAIL || 'admin@circle.local'), password: adminPw, role: 'admin', bio: 'Founder of CIRCLE. Full Stack Developer building web apps, AI products and CodeWithHaris.', location: 'Quetta, Pakistan', website: 'https://github.com/hariskhan123786', avatarColor: '#e4572e', avatarUrl: img('photo-1507003211169-0a1dd7228f2d', 400), coverUrl: img('photo-1497366216548-37526070297c', 1600), verified: true, createdAt: hoursAgo(720) },
    { id: 'u_haris', name: 'Haris Khan', username: 'haris', email: 'haris@demo.com', password: demoPw, role: 'user', bio: 'Full Stack Developer | Building web apps, AI products and CodeWithHaris. Learn coding for one minute a day.', location: 'Quetta, Pakistan', website: 'https://github.com/hariskhan123786', avatarColor: '#e4572e', avatarUrl: img('photo-1506794778202-cad84cf45f1d', 400), coverUrl: img('photo-1498050108023-c5249f4df085', 1600), verified: true, createdAt: hoursAgo(240) },
    { id: 'u_ayesha', name: 'Ayesha Malik', username: 'ayesha', email: 'ayesha@demo.com', password: demoPw, role: 'user', bio: 'UI/UX Designer. Clean interfaces, happy users. Design systems and typography nerd.', location: 'Lahore, Pakistan', website: '', avatarColor: '#0f766e', avatarUrl: img('photo-1494790108377-be9c29b29330', 400), coverUrl: img('photo-1561070791-2526d30994b5', 1600), verified: true, createdAt: hoursAgo(200) },
    { id: 'u_ali', name: 'Ali Raza', username: 'ali', email: 'ali@demo.com', password: demoPw, role: 'user', bio: 'Frontend developer. React, Tailwind and lots of chai.', location: 'Karachi, Pakistan', website: '', avatarColor: '#1d4ed8', avatarUrl: img('photo-1500648767791-00dcc994a43e', 400), coverUrl: img('photo-1519389950473-47ba0277781c', 1600), verified: false, createdAt: hoursAgo(180) },
    { id: 'u_sara', name: 'Sara Ahmed', username: 'sara', email: 'sara@demo.com', password: demoPw, role: 'user', bio: 'CS student. Learning full stack step by step, one project at a time.', location: 'Islamabad, Pakistan', website: '', avatarColor: '#b45309', avatarUrl: img('photo-1534528741775-53994a69daeb', 400), coverUrl: img('photo-1488190211105-8b0e65b80b4e', 1600), verified: false, createdAt: hoursAgo(150) },
    { id: 'u_zain', name: 'Zain Ul Abideen', username: 'zain', email: 'zain@demo.com', password: demoPw, role: 'user', bio: 'Flutter developer. Shipping apps from Multan to the world.', location: 'Multan, Pakistan', website: '', avatarColor: '#065f46', avatarUrl: img('photo-1539571696357-5a69c17a67c6', 400), coverUrl: img('photo-1512941937669-90a1b58e7e9c', 1600), verified: false, createdAt: hoursAgo(120) },
    { id: 'u_maham', name: 'Maham Fatima', username: 'maham', email: 'maham@demo.com', password: demoPw, role: 'user', bio: 'Photographer and storyteller. Chasing light in the northern areas.', location: 'Gilgit, Pakistan', website: '', avatarColor: '#9d174d', avatarUrl: img('photo-1517841905240-472988babdf9', 400), coverUrl: img('photo-1506905925346-21bda4d32df4', 1600), verified: true, createdAt: hoursAgo(96) },
    { id: 'u_usman', name: 'Usman Tariq', username: 'usman', email: 'usman@demo.com', password: demoPw, role: 'user', bio: 'Backend engineer. APIs, databases and clean architecture.', location: 'Faisalabad, Pakistan', website: '', avatarColor: '#374151', avatarUrl: img('photo-1472099645785-5658abf4ff4e', 400), coverUrl: img('photo-1558494949-ef010cbdcc31', 1600), verified: false, createdAt: hoursAgo(72) }
  ];
  const posts = [
    { id: 'p_1', authorId: 'u_haris', content: 'CIRCLE is live — a complete social media platform I built for my CodeAlpha Full Stack internship: Express backend, real database, likes, comments, follows, stories and notifications. Consistency is the real superpower. #CodeAlpha #FullStack #BuildInPublic', imageUrl: img('photo-1522071820081-009f0129c71c'), createdAt: hoursAgo(3) },
    { id: 'p_2', authorId: 'u_ayesha', content: 'Design tip: white space is not empty space. Give your UI room to breathe, pick one strong accent colour, and the whole interface starts feeling premium. #UIDesign #DesignTips', imageUrl: img('photo-1561070791-2526d30994b5'), createdAt: hoursAgo(6) },
    { id: 'p_3', authorId: 'u_maham', content: 'Sunrise over the Karakoram. Some mornings remind you why you picked up a camera in the first place. #Photography #Pakistan #Travel', imageUrl: img('photo-1506905925346-21bda4d32df4'), createdAt: hoursAgo(9) },
    { id: 'p_4', authorId: 'u_ali', content: 'React hooks finally clicked today. useEffect cleanup functions make so much more sense now. Small wins, every single day. #React #WebDev', imageUrl: img('photo-1633356122544-f134324a6cee'), createdAt: hoursAgo(14) },
    { id: 'p_5', authorId: 'u_sara', content: 'Day 30 of learning web development. HTML, CSS and JavaScript done — now starting backend with Node and Express. Any tips for beginners? #100DaysOfCode #Learning', imageUrl: img('photo-1495474472287-4d71bcdd2085'), createdAt: hoursAgo(22) },
    { id: 'p_6', authorId: 'u_haris', content: 'Learn coding for one minute a day — 365 concepts in a year. That is the whole idea behind CodeWithHaris. Follow along and grow with me. #CodeWithHaris #Coding', imageUrl: img('photo-1498050108023-c5249f4df085'), createdAt: hoursAgo(30) },
    { id: 'p_7', authorId: 'u_zain', content: 'Shipped my Flutter app update today: offline mode, faster startup, and a brand new home screen. Building in public keeps me honest. #Flutter #MobileDev', imageUrl: img('photo-1512941937669-90a1b58e7e9c'), createdAt: hoursAgo(40) },
    { id: 'p_8', authorId: 'u_usman', content: 'Unpopular opinion: a boring, well-indexed Postgres schema beats a clever NoSQL design for 90% of products. Model your data properly first. #Backend #Postgres', imageUrl: '', createdAt: hoursAgo(52) },
    { id: 'p_9', authorId: 'u_ayesha', content: 'Studio mornings, sketchbook first, Figma second. The best interfaces start on paper. #DesignProcess', imageUrl: img('photo-1497366811353-6870744d04b2'), createdAt: hoursAgo(70) }
  ];
  const comments = [
    { id: 'c_1', postId: 'p_1', authorId: 'u_ayesha', content: 'Best of luck Haris, the interface already looks clean and premium.', createdAt: hoursAgo(2.5) },
    { id: 'c_2', postId: 'p_1', authorId: 'u_ali', content: 'Express backend with a real database, solid stack choice.', createdAt: hoursAgo(2) },
    { id: 'c_3', postId: 'p_3', authorId: 'u_sara', content: 'This view is unreal. Adding Gilgit to my travel list.', createdAt: hoursAgo(8) },
    { id: 'c_4', postId: 'p_5', authorId: 'u_haris', content: 'Build projects, Sara. One small project teaches more than ten tutorials.', createdAt: hoursAgo(20) },
    { id: 'c_5', postId: 'p_8', authorId: 'u_haris', content: 'Completely agree. CIRCLE runs on Postgres in production for exactly this reason.', createdAt: hoursAgo(50) }
  ];
  const likes = [
    ['p_1','u_ayesha'],['p_1','u_ali'],['p_1','u_sara'],['p_1','u_zain'],['p_1','u_maham'],
    ['p_2','u_haris'],['p_2','u_sara'],['p_2','u_maham'],
    ['p_3','u_haris'],['p_3','u_ayesha'],['p_3','u_sara'],['p_3','u_ali'],
    ['p_4','u_haris'],['p_4','u_usman'],
    ['p_5','u_haris'],['p_5','u_ayesha'],['p_5','u_zain'],
    ['p_6','u_ali'],['p_6','u_sara'],['p_6','u_ayesha'],
    ['p_7','u_haris'],['p_7','u_ali'],
    ['p_8','u_haris'],['p_8','u_ali'],
    ['p_9','u_maham'],['p_9','u_sara']
  ].map(([postId, userId]) => ({ postId, userId }));
  const follows = [
    ['u_haris','u_ayesha'],['u_haris','u_ali'],['u_haris','u_maham'],['u_haris','u_zain'],
    ['u_ayesha','u_haris'],['u_ali','u_haris'],['u_sara','u_haris'],['u_sara','u_ayesha'],
    ['u_zain','u_haris'],['u_maham','u_haris'],['u_maham','u_ayesha'],['u_usman','u_haris'],['u_usman','u_ali']
  ].map(([followerId, followingId]) => ({ followerId, followingId }));
  const stories = [
    { id: 's_1', authorId: 'u_ayesha', imageUrl: img('photo-1497366216548-37526070297c', 800), caption: 'Studio day', createdAt: hoursAgo(1) },
    { id: 's_2', authorId: 'u_maham', imageUrl: img('photo-1469474968028-56623f02e42e', 800), caption: 'Golden hour', createdAt: hoursAgo(2) },
    { id: 's_3', authorId: 'u_ali', imageUrl: img('photo-1519389950473-47ba0277781c', 800), caption: 'Hack night', createdAt: hoursAgo(4) },
    { id: 's_4', authorId: 'u_zain', imageUrl: img('photo-1550745165-9bc0b252726f', 800), caption: 'Retro setup', createdAt: hoursAgo(5) },
    { id: 's_5', authorId: 'u_sara', imageUrl: img('photo-1522202176988-66273c2fd55f', 800), caption: 'Study group', createdAt: hoursAgo(7) }
  ];
  const notifications = [
    { id: 'n_1', userId: 'u_haris', actorId: 'u_ayesha', type: 'like', postId: 'p_1', text: 'liked your post', read: false, createdAt: hoursAgo(2.5) },
    { id: 'n_2', userId: 'u_haris', actorId: 'u_sara', type: 'follow', postId: '', text: 'started following you', read: false, createdAt: hoursAgo(10) },
    { id: 'n_3', userId: 'u_haris', actorId: 'u_maham', type: 'follow', postId: '', text: 'started following you', read: true, createdAt: hoursAgo(26) }
  ];
  posts.push(
    { id:'r_1', authorId:'u_maham', type:'reel', content:'Mountain mornings hit different. #Reels #Travel #Pakistan', imageUrl:img('photo-1506905925346-21bda4d32df4',800), videoUrl:'https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4', createdAt:hoursAgo(2) },
    { id:'r_2', authorId:'u_haris', type:'reel', content:'One minute of coding a day. The concept for today: consistency. #CodeWithHaris #Reels', imageUrl:img('photo-1498050108023-c5249f4df085',800), videoUrl:'https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.webm', createdAt:hoursAgo(5) },
    { id:'r_3', authorId:'u_ayesha', type:'reel', content:'Studio process, sketch to screen. #Design #Reels', imageUrl:img('photo-1561070791-2526d30994b5',800), videoUrl:'https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4', createdAt:hoursAgo(8) }
  );
  const messages=[
    {id:'m_1',fromId:'u_ayesha',toId:'u_haris',text:'Haris, the new CIRCLE look is so clean!',read:false,createdAt:hoursAgo(1.5)},
    {id:'m_2',fromId:'u_haris',toId:'u_ayesha',text:'Thank you, Ayesha! Stories and reels are in now too.',read:true,createdAt:hoursAgo(1.2)},
    {id:'m_3',fromId:'u_ali',toId:'u_haris',text:'Tested the post photo upload — it works smoothly.',read:false,createdAt:hoursAgo(0.6)}
  ];
  return { users, posts, comments, likes, follows, stories, notifications, bookmarks: [], messages, calls: [], passwordResets: [], followRequests: [], reports: [], commentLikes: [], groups: [], pushSubscriptions: [], auditLog: [], emailChanges: [], uploads: [], uploadchunks: [], sessions: [], appmeta: [], lives: [], products: [], orders: [], postviews: [], events: [], communities: [], ama: [] };
}

// ---------------- data layer (Postgres via DATABASE_URL, else JSON) ----------------
const COLLECTIONS = ['users', 'posts', 'comments', 'likes', 'follows', 'stories', 'notifications', 'bookmarks', 'messages', 'calls', 'passwordResets', 'followRequests', 'reports', 'commentLikes', 'groups', 'pushSubscriptions', 'auditLog', 'emailChanges', 'uploads', 'uploadchunks', 'sessions', 'appmeta', 'lives', 'products', 'orders', 'postviews', 'events', 'communities', 'ama'];
// Stable row id for every record (join rows have no id field of their own).
function rowId(name, row) {
  if (row.id) return String(row.id);
  if (name === 'likes' || name === 'bookmarks' || name === 'commentLikes') return `${row.postId || row.commentId}:${row.userId}`;
  if (name === 'follows') return `${row.followerId}:${row.followingId}`;
  return 'h_' + crypto.createHash('sha256').update(JSON.stringify(row)).digest('hex').slice(0, 24);
}
// Cheap row fingerprint for change detection. Long strings (base64 photo/video
// media, often MBs) are reduced to length + head/tail hash so snapshotOf does
// not copy the whole media library into strings on every single write — that
// made post/message saves crawl (upload stuck at 99%) as media accumulated.
function rowFingerprint(row) {
  return JSON.stringify(row, (k, v) => {
    if (typeof v === 'string' && v.length > 512) {
      return 'L' + v.length + ':' + crypto.createHash('sha256')
        .update(v.slice(0, 256)).update(v.slice(-256)).digest('hex').slice(0, 16);
    }
    return v;
  });
}
function snapshotOf(state) {
  const snap = {};
  for (const name of COLLECTIONS) {
    snap[name] = new Map();
    for (const row of state[name] || []) snap[name].set(rowId(name, row), rowFingerprint(row));
  }
  return snap;
}
let dbVersion = 0;          // optimistic-concurrency version stored in social_meta
let lastSnapshot = null;    // what this instance last loaded / wrote
let persistBusy = false;
let db = null;
let pool = null;
let dbMode = 'json';

async function initDb() {
  if (process.env.DATABASE_URL) {
    try {
      const { Pool } = require('pg');
      pool = new Pool({
        connectionString: process.env.DATABASE_URL,
        ssl: { rejectUnauthorized: false },
        max: 8
      });
      // Parallel DDL: sequential CREATEs made every cold start crawl.
      await Promise.all([
        ...COLLECTIONS.map(name => pool.query(
          `CREATE TABLE IF NOT EXISTS social_${name} (id TEXT PRIMARY KEY, data JSONB NOT NULL)`)),
        pool.query('CREATE TABLE IF NOT EXISTS social_meta (key TEXT PRIMARY KEY, value TEXT)')
      ]);
      // Additive indexes on the JSONB payload (safe, idempotent).
      await Promise.all([['posts','authorId'],['comments','postId'],['comments','authorId'],['notifications','userId'],['messages','fromId'],['messages','toId'],['follows','followerId'],['follows','followingId'],['likes','postId'],['stories','authorId'],['reports','status'],['followRequests','toId']]
        .map(([tbl, field]) => pool.query(`CREATE INDEX IF NOT EXISTS idx_social_${tbl}_${field} ON social_${tbl} ((data->>'${field}'))`).catch(() => {})));
      const ver = await pool.query("SELECT value FROM social_meta WHERE key = 'version'");
      dbVersion = ver.rows.length ? (parseInt(ver.rows[0].value, 10) || 0) : 0;
      const counts = {};
      db = {};
      await Promise.all(COLLECTIONS.map(async name => {
        const { rows } = await pool.query(`SELECT data FROM social_${name}`);
        db[name] = rows.map(r => r.data);
        counts[name] = rows.length;
      }));
      dbMode = 'postgres';
      for (const name of COLLECTIONS) if (!Array.isArray(db[name])) db[name] = [];
      lastSnapshot = snapshotOf(db);
      if (!counts.users) {
        db = seed();
        await persist();
        console.log('CIRCLE: seeded Postgres (social_* tables)');
      } else {
        console.log('CIRCLE: loaded from Postgres', counts);
      }
      return;
    } catch (err) {
      console.error('CIRCLE: Postgres unavailable, falling back to JSON:', err.message);
      pool = null;
      dbMode = 'json-fallback';
    }
  }
  try {
    db = JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
    if (!db.users || !db.posts) throw new Error('bad db');
    for (const name of COLLECTIONS) if (!Array.isArray(db[name])) db[name] = [];
  } catch {
    db = seed();
    await persist();
  }
}

let persistQueue = Promise.resolve();
function persist() { persistBusy = true; const run = persistQueue.then(() => persistNow(), () => persistNow()); persistQueue = run.catch(() => {}); return run.finally(() => { persistBusy = false; }); }
async function persistNow() {
  if (pool) {
    persistBusy = true;
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      // Lock the version row: serializes writers across serverless instances.
      await client.query("INSERT INTO social_meta (key, value) VALUES ('version', '0') ON CONFLICT (key) DO NOTHING");
      const { rows: vrows } = await client.query("SELECT value FROM social_meta WHERE key = 'version' FOR UPDATE");
      const remoteVersion = parseInt(vrows[0].value, 10) || 0;
      let baseSnapshot = lastSnapshot;
      if (remoteVersion !== dbVersion) {
        // Another instance wrote since we loaded. Reload remote state and
        // re-apply ONLY this instance's row-level changes on top of it, so
        // concurrent likes/comments/posts from other users are never wiped
        // by a stale full-state overwrite (the old DELETE+re-INSERT bug).
        const remote = {};
        for (const name of COLLECTIONS) {
          const { rows } = await client.query(`SELECT data FROM social_${name}`);
          remote[name] = rows.map(r => r.data);
        }
        const localSnap = snapshotOf(db);
        for (const name of COLLECTIONS) {
          const remoteById = new Map(remote[name].map(r => [rowId(name, r), r]));
          // deletions made locally
          if (baseSnapshot) for (const id of baseSnapshot[name].keys()) {
            if (!localSnap[name].has(id)) remoteById.delete(id);
          }
          // inserts/updates made locally
          for (const row of db[name]) {
            const id = rowId(name, row);
            if (!baseSnapshot || baseSnapshot[name].get(id) !== localSnap[name].get(id)) remoteById.set(id, row);
          }
          remote[name] = [...remoteById.values()];
        }
        db = remote;
        baseSnapshot = snapshotOf(remote); // diff below is vs freshly loaded remote rows
        // Recompute: rows we are about to write are exactly the local changes;
        // mark base as remote-minus-local-changes by diffing against localSnap merge:
        // (simpler + safe: upsert local-changed rows, delete local-deleted ids)
        const upserts = {}, deletes = {};
        for (const name of COLLECTIONS) {
          upserts[name] = db[name].filter(row => {
            const id = rowId(name, row);
            return !lastSnapshot || lastSnapshot[name].get(id) !== rowFingerprint(row);
          });
          deletes[name] = lastSnapshot ? [...lastSnapshot[name].keys()].filter(id => !localSnap[name].has(id)) : [];
        }
        await writeDiff(client, upserts, deletes);
      } else {
        const currentSnap = snapshotOf(db);
        const upserts = {}, deletes = {};
        for (const name of COLLECTIONS) {
          upserts[name] = db[name].filter(row => !baseSnapshot || baseSnapshot[name].get(rowId(name, row)) !== rowFingerprint(row));
          deletes[name] = baseSnapshot ? [...baseSnapshot[name].keys()].filter(id => !currentSnap[name].has(id)) : [];
        }
        await writeDiff(client, upserts, deletes);
      }
      const newVersion = remoteVersion + 1;
      await client.query(
        "INSERT INTO social_meta (key, value) VALUES ('version', $1), ('updated_at', $2) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value",
        [String(newVersion), now()]
      );
      await client.query('COMMIT');
      dbVersion = newVersion;
      lastSnapshot = snapshotOf(db);
    } catch (err) {
      await client.query('ROLLBACK').catch(() => {});
      throw err;
    } finally {
      client.release();
      persistBusy = false;
    }
    return;
  }
  fs.mkdirSync(path.dirname(DB_FILE), { recursive: true });
  const tmp = DB_FILE + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(db, null, 2));
  fs.renameSync(tmp, DB_FILE);
  lastSnapshot = snapshotOf(db);
}
// Row-level writes only: upsert changed rows, delete removed ids. Never a
// full-table DELETE, so one like no longer rewrites the whole database.
async function writeDiff(client, upserts, deletes) {
  for (const name of COLLECTIONS) {
    if (deletes[name] && deletes[name].length) {
      await client.query(`DELETE FROM social_${name} WHERE id = ANY($1::text[])`, [deletes[name]]);
    }
    if (upserts[name] && upserts[name].length) {
      const ids = upserts[name].map(row => rowId(name, row));
      const rows = upserts[name].map(row => JSON.stringify(row));
      await client.query(
        `INSERT INTO social_${name} (id, data) SELECT * FROM unnest($1::text[], $2::jsonb[]) ON CONFLICT (id) DO UPDATE SET data = EXCLUDED.data`,
        [ids, rows]
      );
    }
  }
}
// Multi-instance freshness: if another instance bumped the version, reload
// (throttled, and never while a write from this instance is in flight).
let lastRefreshCheck = 0;
async function refreshIfStale() {
  if (!pool || persistBusy) return;
  const t = Date.now();
  if (t - lastRefreshCheck < 2000) return;
  lastRefreshCheck = t;
  try {
    const { rows } = await pool.query("SELECT value FROM social_meta WHERE key = 'version'");
    const v = rows.length ? (parseInt(rows[0].value, 10) || 0) : 0;
    if (v === dbVersion || persistBusy) return;
    const fresh = {};
    await Promise.all(COLLECTIONS.map(async name => {
      const r = await pool.query(`SELECT data FROM social_${name}`);
      fresh[name] = r.rows.map(x => x.data);
    }));
    if (persistBusy) return;
    // Merge: fresh remote state + this instance's unsaved local changes.
    // The old code REFUSED to refresh whenever local state differed from the
    // snapshot (settings normalisation / lastSeen made that almost always),
    // so an instance could serve a stale feed forever — new posts made via
    // another instance never showed up.
    if (lastSnapshot) {
      const cur = snapshotOf(db);
      for (const name of COLLECTIONS) {
        const byId = new Map(fresh[name].map(r => [rowId(name, r), r]));
        for (const id of lastSnapshot[name].keys()) {
          if (!cur[name].has(id)) byId.delete(id); // locally deleted
        }
        for (const row of db[name]) {
          const id = rowId(name, row);
          if (lastSnapshot[name].get(id) !== cur[name].get(id)) byId.set(id, row); // locally changed/new
        }
        fresh[name] = [...byId.values()];
      }
    }
    db = fresh;
    dbVersion = v;
    lastSnapshot = snapshotOf(db);
    for (const u of db.users) ensureSettings(u);
  } catch (e) { /* keep serving local state */ }
}

const ready = initDb().then(async () => {
  for (const name of COLLECTIONS) if (!Array.isArray(db[name])) db[name] = [];
  for (const u of db.users) ensureSettings(u);
  for (const st of db.stories) { if (!Array.isArray(st.views)) st.views = []; if (!Array.isArray(st.likes)) st.likes = []; }
  if (process.env.ADMIN_EMAIL) {
    const adm = db.users.find(u => u.email && u.email.toLowerCase() === process.env.ADMIN_EMAIL.toLowerCase());
    if (adm && adm.role !== 'admin') { adm.role = 'admin'; await persist(); }
  }
  lastSnapshot = snapshotOf(db);
});
app.use('/api', async (req, res, next) => {
  try { await ready; await refreshIfStale(); next(); }
  catch (err) { console.error(err); res.status(500).json({ error: 'Server error. Please try again.' }); }
});

// ---------------- auth ----------------
function signToken(user, sessionId) {
  const payload = Buffer.from(JSON.stringify({ sub: user.id, username: user.username, tv: user.tokenVersion || 0, sid: sessionId || undefined, exp: Date.now() + 7 * 24 * 3600e3 })).toString('base64url');
  const sig = crypto.createHmac('sha256', SECRET).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}
function auth(req, res, next) {
  const token = (req.headers.authorization || '').replace('Bearer ', '');
  const [payload, sig] = token.split('.');
  if (!payload || !sig) return res.status(401).json({ error: 'Login required' });
  const expected = crypto.createHmac('sha256', SECRET).update(payload).digest('base64url');
  if (sig.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) {
    return res.status(401).json({ error: 'Invalid token' });
  }
  let data;
  try { data = JSON.parse(Buffer.from(payload, 'base64url').toString()); }
  catch { return res.status(401).json({ error: 'Invalid token' }); }
  if (data.exp < Date.now()) return res.status(401).json({ error: 'Token expired, login again' });
  req.user = db.users.find(u => u.id === data.sub);
  if (!req.user) return res.status(401).json({ error: 'User not found' });
  if (data.purpose) return res.status(401).json({ error: 'Invalid token' });
  if ((data.tv || 0) !== (req.user.tokenVersion || 0)) return res.status(401).json({ error: 'Session expired, login again' });
  req.sessionId = data.sid || null;
  if (data.sid) {
    const sess = (db.sessions || []).find(x => x.id === data.sid && x.userId === req.user.id);
    if (!sess || sess.revokedAt) return res.status(401).json({ error: 'This device has been signed out. Please log in again.' });
    sess.lastSeenAt = now(); // in-memory; persisted on next write
  }
  if (req.user.suspended) return res.status(403).json({ error: 'This account has been suspended by the CIRCLE admin.' });
  next();
}
function optionalAuth(req, res, next) {
  if (req.headers.authorization) return auth(req, res, next);
  req.user = null; next();
}
function adminOnly(req, res, next) {
  if (!req.user || req.user.role !== 'admin') return res.status(403).json({ error: 'Admin access only' });
  next();
}
const wrap = (fn) => async (req, res) => {
  try { await fn(req, res); }
  catch (err) { console.error(err); if (!res.headersSent) res.status(500).json({ error: 'Server error. Please try again.' }); }
};

function dataUriMagicOk(x, kind) {
  const b64 = x.slice(x.indexOf(',') + 1, x.indexOf(',') + 25);
  let b; try { b = Buffer.from(b64, 'base64'); } catch { return false; }
  if (kind === 'jpeg') return b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff;
  if (kind === 'png') return b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47;
  if (kind === 'webp') return b.toString('ascii', 0, 4) === 'RIFF' && b.toString('ascii', 8, 12) === 'WEBP';
  if (kind === 'mp4') return b.toString('ascii', 4, 8) === 'ftyp';
  if (kind === 'webm') return b[0] === 0x1a && b[1] === 0x45 && b[2] === 0xdf && b[3] === 0xa3;
  return true;
}
function resolveMediaRef(x) {
  const m = String(x).match(/^\/api\/media\/(post|user|story|message)\/([A-Za-z0-9_-]+)\/([^?]+)(?:\?.*)?$/);
  if (!m || !db) return null;
  const [, kind, id, field] = m;
  if (kind === 'post') { const post = db.posts.find(q => q.id === id); if (!post) return null;
    if (field === 'video') return post.videoUrl || null;
    const imgs = (Array.isArray(post.images) && post.images.length) ? post.images : (post.imageUrl ? [post.imageUrl] : []);
    return imgs[parseInt(field, 10) || 0] || null; }
  if (kind === 'user') { const u = db.users.find(q => q.id === id); if (!u) return null;
    if (field === 'avatar') return u.avatarUrl || null;
    if (field === 'cover') return u.coverUrl || null;
    const hm = field.match(/^highlight\/(\d+)$/); if (hm && Array.isArray(u.highlights)) return (u.highlights[parseInt(hm[1],10)] || {}).coverUrl || null;
    return null; }
  if (kind === 'story') { const st = db.stories.find(q => q.id === id); return st ? (st.imageUrl || null) : null; }
  if (kind === 'message') { const msg = (db.messages || []).find(q => q.id === id); if (!msg) return null;
    return field === 'audio' ? (msg.audioUrl || null) : (msg.imageUrl || null); }
  return null;
}
function cleanImage(v) {
  const x = String(v || '').trim();
  if (!x) return '';
  if (x.startsWith('/api/media/')) return resolveMediaRef(x);
  if (/^https?:\/\//i.test(x) && x.length <= 1000) return x;
  const im = x.match(/^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/);
  if (im && x.length <= 2200000 && dataUriMagicOk(x, im[1] === 'jpg' ? 'jpeg' : im[1])) return x;
  return null;
}
function videoCodecIssue(v) {
  // Phone cameras often record HEVC (hvc1/hev1) inside MP4/MOV. Most Android
  // WebViews/browsers cannot decode it, so the post saved but never played.
  // Detect it from the MP4 sample-entry tags and reject with clear guidance
  // instead of storing an unplayable video. H.264 (avc1) is the safe codec.
  const x = String(v || '');
  const m = x.match(/^data:video\/(mp4|quicktime|x-m4v|3gpp);base64,([A-Za-z0-9+/=]+)$/);
  if (!m) return '';
  let head = '';
  try { head = Buffer.from(m[2].slice(0, 200000), 'base64').toString('latin1'); } catch { return ''; }
  const hasHevc = head.includes('hvc1') || head.includes('hev1');
  const hasAvc = head.includes('avc1');
  if (hasHevc && !hasAvc) return 'hevc';
  return '';
}
function cleanVideo(v) {
  const x = String(v || '').trim();
  if (!x) return '';
  if (x.startsWith('/api/media/')) return resolveMediaRef(x);
  if (/^https?:\/\/.+\.(mp4|webm|mov|m4v)(\?.*)?$/i.test(x) && x.length <= 1000) return x;
  const vm = x.match(/^data:video\/(mp4|webm|quicktime|x-m4v|3gpp);base64,[A-Za-z0-9+/=]+$/);
  // Cap keeps the base64 payload safely under the ~4.5MB serverless body limit
  // (a 3MB video file is ~4.0M base64 chars; larger uploads died silently live).
  if (vm && x.length <= 4700000 && dataUriMagicOk(x, vm[1] === 'webm' ? 'webm' : 'mp4')) return x;
  return null;
}
const POST_ASPECTS = ['original', '1:1', '4:5', '16:9'];
function cleanAspect(v) { return POST_ASPECTS.includes(v) ? v : 'original'; }
function cleanDimension(v) {
  const n = Math.round(Number(v) || 0);
  return n > 0 && n <= 20000 ? n : 0;
}
function cleanDuration(v) {
  const n = Number(v) || 0;
  return n > 0 && n <= 3600 ? Math.round(n * 10) / 10 : 0;
}
function cleanAudio(v) {
  const x = String(v || '').trim();
  if (!x) return '';
  if (x.startsWith('/api/media/')) return resolveMediaRef(x);
  if (/^data:audio\/[a-z0-9.+-]+;base64,[A-Za-z0-9+/=]+$/i.test(x) && x.length <= 2800000) return x;
  return null;
}
function cleanWebsite(v) {
  const x = String(v || '').trim().slice(0, 200);
  if (!x) return '';
  const withScheme = /^https?:\/\//i.test(x) ? x : 'https://' + x;
  try { const u = new URL(withScheme); if (!['http:', 'https:'].includes(u.protocol) || !u.hostname.includes('.')) return null; return u.href.slice(0, 200); }
  catch { return null; }
}
const STORY_FILTERS = ['none','vivid','warm','cool','mono','fade','sunset','noir'];
const STORY_STICKERS = ['','love','fire','wow','lol','star','party','coffee','music','travel'];
function cleanImages(arr, single) {
  const list = Array.isArray(arr) ? arr.slice(0, 10) : (single ? [single] : []);
  const out = [];
  for (const item of list) { const v = cleanImage(item); if (v === null) return null; if (v) out.push(v); }
  return out;
}
function isPublished(p) {
  if (!p.status || p.status === 'published') return true;
  if (p.status === 'scheduled' && p.scheduledAt && new Date(p.scheduledAt).getTime() <= Date.now()) return true;
  return false;
}
// ---------------- serializers ----------------
// Inline base64 media is served lazily via /api/media/... so feed/profile
// JSON stays small; external https URLs pass through unchanged.
const signMedia = (refPath) => crypto.createHmac('sha256', SECRET).update(refPath).digest('base64url').slice(0, 24);
const mediaRef = (value, refPath) => (value && String(value).startsWith('data:')) ? `${refPath}?t=${signMedia(refPath)}` : (value || '');
function publicUser(u, viewer) {
  if (!u) return null;
  return {
    id: u.id, name: u.name, username: u.username, bio: u.bio || '', location: u.location || '',
    website: u.website || '', avatarColor: u.avatarColor || '#e4572e',
    avatarUrl: mediaRef(u.avatarUrl, `/api/media/user/${u.id}/avatar`), coverUrl: mediaRef(u.coverUrl, `/api/media/user/${u.id}/cover`),
    verified: !!u.verified, role: u.role || 'user', createdAt: u.createdAt,
    email: viewer && viewer.id === u.id ? u.email : undefined,
    followersCount: db.follows.filter(f => f.followingId === u.id).length,
    followingCount: db.follows.filter(f => f.followerId === u.id).length,
    postsCount: db.posts.filter(p => p.authorId === u.id && isPublished(p)).length,
    highlights: (Array.isArray(u.highlights) ? u.highlights : []).map((h, i) => ({ ...h, coverUrl: mediaRef(h.coverUrl, `/api/media/user/${u.id}/highlight/${i}`) })),
    isFollowing: viewer ? db.follows.some(f => f.followerId === viewer.id && f.followingId === u.id) : false,
    followRequested: viewer ? (db.followRequests || []).some(r => r.fromId === viewer.id && r.toId === u.id) : false,
    interests: Array.isArray(u.interests) ? u.interests : [],
    onboarded: viewer && viewer.id === u.id ? u.onboarded !== false : undefined,
    emailVerified: viewer && viewer.id === u.id ? u.emailVerified !== false : undefined,
    twoFactorEnabled: viewer && viewer.id === u.id ? !!u.totpEnabled : undefined,
    birthday: (viewer && (viewer.id === u.id || u.showBirthday !== false)) ? (u.birthday || '') : '',
    supportUrl: u.supportUrl || '',
    mutualCount: viewer && viewer.id !== u.id ? db.follows.filter(f => f.followingId === u.id &&
      db.follows.some(g => g.followerId === viewer.id && g.followingId === f.followerId)).length : 0,
    suspended: viewer && (viewer.id === u.id || viewer.role === 'admin') ? !!u.suspended : undefined,
    isMe: viewer ? viewer.id === u.id : false,
    online: isOnline(u),
    privateAccount: !!(u.settings && u.settings.privateAccount),
    settings: viewer && viewer.id === u.id ? ensureSettings(u) : undefined
  };
}
function publicPost(p, viewer) {
  return {
    id: p.id, content: p.content,
    imageUrl: mediaRef(p.imageUrl, `/api/media/post/${p.id}/0`),
    images: ((Array.isArray(p.images) && p.images.length) ? p.images : (p.imageUrl ? [p.imageUrl] : [])).map((v, i) => mediaRef(v, `/api/media/post/${p.id}/${i}`)),
    type: p.type || 'post', videoUrl: mediaRef(p.videoUrl, `/api/media/post/${p.id}/video`), aspect: cleanAspect(p.aspect), mediaWidth: cleanDimension(p.mediaWidth), mediaHeight: cleanDimension(p.mediaHeight), duration: cleanDuration(p.duration), location: p.location || '', status: isPublished(p) ? 'published' : (p.status || 'published'), scheduledAt: p.scheduledAt || null, createdAt: p.createdAt,
    author: publicUser(db.users.find(u => u.id === p.authorId), viewer),
    likesCount: db.likes.filter(l => l.postId === p.id).length,
    commentsCount: db.comments.filter(c => c.postId === p.id).length,
    musicTone: p.musicTone || '', musicUrl: mediaRef(p.musicUrl, `/api/media/post/${p.id}/music`),
    coAuthor: p.collab && p.collab.status === 'accepted' ? publicUser(db.users.find(u => u.id === p.collab.userId), viewer) : null,
    collabStatus: p.collab ? p.collab.status : '',
    collabInviteForMe: !!(viewer && p.collab && p.collab.userId === viewer.id && p.collab.status === 'pending'),
    reelEdit: p.reelEdit || null,
    poll: p.poll ? { question: p.poll.question, options: p.poll.options,
      counts: p.poll.options.map((_, i) => Object.values(p.poll.votes || {}).filter(v => v === i).length),
      myVote: viewer && p.poll.votes ? (p.poll.votes[viewer.id] ?? null) : null,
      totalVotes: Object.keys(p.poll.votes || {}).length } : null,
    communityId: p.communityId || '',
    hideLikes: !!(p.hideLikes || (db.users.find(u => u.id === p.authorId)?.settings?.hideLikes)),
    viewsCount: (db.postviews || []).filter(v => v.postId === p.id).length,
    uniqueViewers: new Set((db.postviews || []).filter(v => v.postId === p.id).map(v => v.userId)).size,
    likedByMe: viewer ? db.likes.some(l => l.postId === p.id && l.userId === viewer.id) : false,
    bookmarkedByMe: viewer ? db.bookmarks.some(b => b.postId === p.id && b.userId === viewer.id) : false,
    isMine: viewer ? viewer.id === p.authorId : false
  };
}
const sortedPosts = (list) => [...list].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

function notify(userId, actorId, type, postId, text) {
  if (userId === actorId) return;
  const target = db.users.find(u => u.id === userId);
  const prefs = (target && target.settings && target.settings.notifications) || {};
  if (prefs[type] === false) return;
  const actor = db.users.find(u => u.id === actorId);
  db.notifications.unshift({ id: uid('n'), userId, actorId, type, postId: postId || '', text, read: false, createdAt: now() });
  sendPush(userId, { title: 'CIRCLE', body: `${actor ? actor.name : 'Someone'} ${text}`, url: '/' }).catch(() => {});
}
function notifyMentions(text, actor, postId) {
  const seen = new Set();
  for (const m of String(text || '').matchAll(/@([a-z0-9_]{3,30})/gi)) {
    const uname = m[1].toLowerCase();
    if (seen.has(uname)) continue; seen.add(uname);
    const target = db.users.find(u => u.username === uname);
    if (target && target.id !== actor.id) notify(target.id, actor.id, 'mention', postId, 'mentioned you');
  }
}
function audit(actorId, action, detail) {
  if (!Array.isArray(db.auditLog)) db.auditLog = [];
  db.auditLog.unshift({ id: uid('a'), actorId, action, detail: String(detail || '').slice(0, 300), createdAt: now() });
  db.auditLog = db.auditLog.slice(0, 500);
}
function paginate(list, req, defaultLimit = 20) {
  const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || defaultLimit));
  let start = 0;
  if (req.query.cursor) {
    const idx = list.findIndex(x => x.id === String(req.query.cursor));
    if (idx >= 0) start = idx + 1;
  } else if (req.query.offset) start = Math.max(0, parseInt(req.query.offset, 10) || 0);
  const items = list.slice(start, start + limit);
  const hasMore = start + limit < list.length;
  return { items, hasMore, nextCursor: hasMore && items.length ? items[items.length - 1].id : null, total: list.length };
}
function replySnapshot(replyToId, predicate) {
  if (!replyToId) return null;
  const target = (db.messages || []).find(m => m.id === String(replyToId) && predicate(m));
  if (!target) return null;
  const sender = db.users.find(u => u.id === target.fromId);
  const label = target.type === 'voice' ? 'Voice message'
    : (target.imageUrl && (!target.text || target.text === 'Photo')) ? 'Photo'
    : String(target.text || '').slice(0, 140);
  return { id: target.id, fromId: target.fromId, senderName: sender ? sender.name : 'Someone',
    senderUsername: sender ? sender.username : '', text: label, type: target.type || 'text' };
}
function publicMessage(m, viewer) {
  const sender = db.users.find(u => u.id === m.fromId);
  return { id: m.id, fromId: m.fromId, toId: m.toId || '', groupId: m.groupId || '', text: m.text || '',
    type: m.type || 'text', duration: m.duration || 0, read: !!m.read, editedAt: m.editedAt || null, deleted: !!m.deleted, expiresAt: m.expiresAt || null,
    readBy: Array.isArray(m.readBy) ? m.readBy : [],
    reactions: Array.isArray(m.reactions) ? m.reactions : [],
    replyTo: m.replyTo || null,
    imageUrl: mediaRef(m.imageUrl, `/api/media/message/${m.id}/image`),
    audioUrl: mediaRef(m.audioUrl, `/api/media/message/${m.id}/audio`),
    sender: sender ? { id: sender.id, name: sender.name, username: sender.username, avatarUrl: mediaRef(sender.avatarUrl, `/api/media/user/${sender.id}/avatar`), avatarColor: sender.avatarColor } : null,
    createdAt: m.createdAt };
}
function canViewStory(viewer, story) {
  const author = db.users.find(u => u.id === story.authorId);
  if (!author) return false;
  if (viewer && (viewer.id === author.id || viewer.role === 'admin')) return true;
  if (!canViewContent(viewer, author)) return false;
  if (story.audience === 'close') {
    ensureSettings(author);
    return !!viewer && author.settings.closeFriendIds.includes(viewer.id);
  }
  return true;
}
const DEFAULT_SETTINGS = () => ({
  privateAccount: false, showOnline: true, allowMessages: 'everyone',
  theme: 'dark', language: 'en', accent: 'coral',
  notifications: { like: true, comment: true, follow: true, message: true, mention: true, followRequest: true },
  blockedUserIds: [], closeFriendIds: [], pinnedChatIds: [], chatThemes: {}, pushEnabled: true, hideLikes: false
});
function ensureSettings(u) {
  if (!u.settings || typeof u.settings !== 'object') u.settings = DEFAULT_SETTINGS();
  const d = DEFAULT_SETTINGS();
  for (const k of Object.keys(d)) if (u.settings[k] === undefined) u.settings[k] = d[k];
  if (!u.settings.notifications) u.settings.notifications = d.notifications;
  if (!Array.isArray(u.settings.blockedUserIds)) u.settings.blockedUserIds = [];
  if (!Array.isArray(u.settings.closeFriendIds)) u.settings.closeFriendIds = [];
  if (!Array.isArray(u.settings.pinnedChatIds)) u.settings.pinnedChatIds = [];
  if (!u.settings.chatThemes || typeof u.settings.chatThemes !== 'object') u.settings.chatThemes = {};
  if (u.settings.pushEnabled === undefined) u.settings.pushEnabled = true;
  for (const k of ['mention','followRequest']) if (u.settings.notifications[k] === undefined) u.settings.notifications[k] = true;
  return u.settings;
}
const presence = new Map(); // userId -> last heartbeat ms (live polling presence)
const typing = new Map();   // `${fromId}:${toId}` -> expiry ms
function isOnline(u) {
  if (!u) return false;
  ensureSettings(u);
  if (!u.settings.showOnline) return false;
  const t = presence.get(u.id);
  if (t && Date.now() - t < 30000) return true;
  return !!u.lastSeenAt && (Date.now() - new Date(u.lastSeenAt).getTime() < 60000);
}
function heartbeat(user) {
  // Presence is in-memory only. Persisting lastSeenAt every minute bumped the
  // DB version constantly, forcing every other instance to reload the whole
  // database (base64 media included) and slowing every write down.
  presence.set(user.id, Date.now());
}
function isBlockedBetween(a, b) {
  if (!a || !b) return false;
  ensureSettings(a); ensureSettings(b);
  return a.settings.blockedUserIds.includes(b.id) || b.settings.blockedUserIds.includes(a.id);
}
function canViewContent(viewer, author) {
  if (!author) return false;
  if (!viewer) return !(author.settings && author.settings.privateAccount);
  if (viewer.id === author.id || viewer.role === 'admin') return true;
  if (isBlockedBetween(viewer, author)) return false;
  ensureSettings(author);
  if (!author.settings.privateAccount) return true;
  return db.follows.some(f => f.followerId === viewer.id && f.followingId === author.id);
}

function canInteractWithPost(viewer, post) {
  if (!post) return false;
  if (viewer && (viewer.id === post.authorId || viewer.role === 'admin')) return true;
  if (!isPublished(post)) return false;
  return canViewContent(viewer, db.users.find(u => u.id === post.authorId));
}
// Basic spam guard: link floods, repeated identical text, obvious scam phrases.
const SPAM_PHRASES = ['free money', 'crypto giveaway', 'double your money', 'whatsapp me for loan', 'earn $1000 a day'];
function spamCheck(user, text) {
  const t = String(text || '').toLowerCase();
  if (!t) return null;
  const links = (t.match(/https?:\/\//g) || []).length;
  if (links >= 4) return 'Too many links in one message. Please slow down.';
  if (SPAM_PHRASES.some(p => t.includes(p))) return 'This looks like spam and was not sent.';
  const recentSame = (db.messages || []).filter(m => m.fromId === user.id && m.text &&
    m.text.toLowerCase() === t && Date.now() - new Date(m.createdAt).getTime() < 60000).length;
  if (recentSame >= 3) return 'You sent the same message several times. Please wait a moment.';
  return null;
}

// ---------------- sessions + TOTP two-factor ----------------
function deviceLabel(req) {
  const ua = String(req.headers['user-agent'] || '');
  if (/Android/i.test(ua)) return 'Android phone';
  if (/iPhone|iPad/i.test(ua)) return 'iPhone / iPad';
  if (/Windows/i.test(ua)) return 'Windows computer';
  if (/Macintosh/i.test(ua)) return 'Mac computer';
  if (/Linux/i.test(ua)) return 'Linux computer';
  return 'Browser';
}
async function createSession(req, user) {
  if (!Array.isArray(db.sessions)) db.sessions = [];
  const sess = { id: uid('sess'), userId: user.id, device: deviceLabel(req),
    userAgent: String(req.headers['user-agent'] || '').slice(0, 220),
    ipHash: crypto.createHash('sha256').update(String(req.ip || '')).digest('hex').slice(0, 16),
    createdAt: now(), lastSeenAt: now(), revokedAt: null };
  const hadSessions = db.sessions.some(x => x.userId === user.id && !x.revokedAt);
  const knownDevice = db.sessions.some(x => x.userId === user.id && x.device === sess.device && x.ipHash === sess.ipHash);
  db.sessions.push(sess);
  if (hadSessions && !knownDevice) {
    db.notifications.unshift({ id: uid('n'), userId: user.id, actorId: user.id, type: 'security', postId: '', text: 'New sign-in on ' + sess.device + '. If this was not you, sign out other devices in Settings.', read: false, createdAt: now() });
    sendEmail(user.email, 'New CIRCLE sign-in',
      `<p>Your CIRCLE account was just signed in on a new device (${sess.device}).</p><p>If this was not you, open CIRCLE Settings → Devices and sign out other devices, then change your password.</p>`).catch(() => {});
  }
  // Keep the list tidy: drop revoked/old sessions beyond the newest 20.
  const mine = db.sessions.filter(x => x.userId === user.id)
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  const drop = new Set(mine.slice(20).map(x => x.id));
  if (drop.size) db.sessions = db.sessions.filter(x => !drop.has(x.id));
  await persist();
  return sess;
}
const B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
function base32Encode(buf) {
  let bits = 0, val = 0, out = '';
  for (const b of buf) { val = (val << 8) | b; bits += 8; while (bits >= 5) { out += B32[(val >>> (bits - 5)) & 31]; bits -= 5; } }
  if (bits > 0) out += B32[(val << (5 - bits)) & 31];
  return out;
}
function base32Decode(str) {
  let bits = 0, val = 0; const out = [];
  for (const ch of String(str).toUpperCase().replace(/[^A-Z2-7]/g, '')) {
    val = (val << 5) | B32.indexOf(ch); bits += 5;
    if (bits >= 8) { out.push((val >>> (bits - 8)) & 255); bits -= 8; }
  }
  return Buffer.from(out);
}
function totpCode(secret, atMs) {
  const counter = Math.floor((atMs || Date.now()) / 30000);
  const msg = Buffer.alloc(8);
  msg.writeBigUInt64BE(BigInt(counter));
  const hash = crypto.createHmac('sha1', base32Decode(secret)).update(msg).digest();
  const off = hash[hash.length - 1] & 15;
  const code = ((hash.readUInt32BE(off) & 0x7fffffff) % 1000000).toString().padStart(6, '0');
  return code;
}
function verifyTotp(user, code) {
  const c = String(code || '').trim();
  if (!user.totpSecret || !/^\d{6}$/.test(c)) return false;
  for (const drift of [-30000, 0, 30000]) {
    if (crypto.timingSafeEqual(Buffer.from(totpCode(user.totpSecret, Date.now() + drift)), Buffer.from(c))) return true;
  }
  return false;
}
function signTempToken(user) {
  const payload = Buffer.from(JSON.stringify({ sub: user.id, purpose: '2fa', exp: Date.now() + 5 * 60e3 })).toString('base64url');
  const sig = crypto.createHmac('sha256', SECRET).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}
function readTempToken(token) {
  const [payload, sig] = String(token || '').split('.');
  if (!payload || !sig) return null;
  const expected = crypto.createHmac('sha256', SECRET).update(payload).digest('base64url');
  if (sig.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString());
    if (data.purpose !== '2fa' || data.exp < Date.now()) return null;
    return db.users.find(u => u.id === data.sub) || null;
  } catch { return null; }
}

// ---------------- auth routes ----------------
app.post('/api/auth/register', rateLimit({ windowMs: 3600e3, max: 20, key: ipKey('register') }), wrap(async (req, res) => {
  const { name, username, email, password } = req.body || {};
  if (!name || !username || !email || !password) return res.status(400).json({ error: 'All fields are required' });
  const uname = String(username).trim().toLowerCase().replace(/[^a-z0-9_]/g, '');
  if (uname.length < 3) return res.status(400).json({ error: 'Username must be at least 3 characters (letters, numbers, _)' });
  if (!/^\S+@\S+\.\S+$/.test(String(email))) return res.status(400).json({ error: 'Enter a valid email address' });
  if (String(password).length < 8) return res.status(400).json({ error: 'Password must be at least 8 characters' });
  if (db.users.some(u => u.username === uname)) return res.status(409).json({ error: 'Username already taken' });
  if (db.users.some(u => u.email.toLowerCase() === String(email).toLowerCase())) return res.status(409).json({ error: 'Email already registered' });
  const colors = ['#e4572e', '#0f766e', '#1d4ed8', '#9d174d', '#065f46', '#b45309'];
  const user = {
    id: uid('u'), name: String(name).trim().slice(0, 60), username: uname,
    email: String(email).trim(), password: hashPassword(password), role: 'user', // admin is never granted by self-registration
    bio: '', location: '', website: '', avatarColor: colors[db.users.length % colors.length],
    avatarUrl: '', coverUrl: img('photo-1497366216548-37526070297c', 1600), verified: false, settings: DEFAULT_SETTINGS(), onboarded: false, emailVerified: false, interests: [], createdAt: now()
  };
  db.users.push(user);
  const vToken = crypto.randomBytes(32).toString('base64url');
  db.emailChanges.push({ id: uid('ev'), userId: user.id, kind: 'verify', newEmail: user.email, tokenHash: hashResetToken(vToken), expiresAt: new Date(Date.now() + 24 * 3600e3).toISOString(), createdAt: now() });
  await persist();
  sendEmail(user.email, 'Verify your CIRCLE email',
    `<p>Welcome to CIRCLE, ${user.name}.</p><p><a href="${appBase(req)}/?verifyEmail=${vToken}">Verify your email address</a></p><p>This link expires in 24 hours.</p>`).catch(() => {});
  const sess = await createSession(req, user);
  res.status(201).json({ token: signToken(user, sess.id), user: publicUser(user, user), emailConfigured: emailConfigured() });
}));

app.post('/api/auth/login', rateLimit({ windowMs: 15*60e3, max: 15, key: (req) => 'login:' + (req.ip || '') + ':' + String((req.body||{}).identifier||'').toLowerCase().slice(0,80) }), wrap(async (req, res) => {
  const { identifier, password } = req.body || {};
  const id = String(identifier || '').trim().toLowerCase();
  const user = db.users.find(u => u.email.toLowerCase() === id || u.username === id);
  if (!user) verifyPassword(String(password || ''), DUMMY_HASH); // equalise timing
  if (!user || !verifyPassword(String(password || ''), user.password)) {
    return res.status(401).json({ error: 'Invalid email/username or password' });
  }
  if (user.suspended) return res.status(403).json({ error: 'This account has been suspended by the CIRCLE admin.' });
  if (user.totpEnabled && user.totpSecret) {
    return res.json({ requires2fa: true, tempToken: signTempToken(user),
      message: 'Enter the 6-digit code from your authenticator app.' });
  }
  const sess = await createSession(req, user);
  res.json({ token: signToken(user, sess.id), user: publicUser(user, user) });
}));

// ---------------- forgot / reset password ----------------
// Secure token flow backed by the Supabase Postgres database (social_passwordResets).
// Email delivery uses Resend when RESEND_API_KEY + EMAIL_FROM are configured.
const resetAttempts = new Map();
function hashResetToken(token) { return crypto.createHash('sha256').update(String(token)).digest('hex'); }
async function sendEmail(to, subject, html) {
  const key = process.env.RESEND_API_KEY, from = process.env.EMAIL_FROM;
  if (!key || !from) return false;
  const r = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from, to: [to], subject, html })
  });
  if (!r.ok) throw new Error('Email delivery failed');
  return true;
}
const emailConfigured = () => !!(process.env.RESEND_API_KEY && process.env.EMAIL_FROM);
const appBase = (req) => (process.env.APP_URL || (IS_VERCEL ? 'https://circle-social-snowy.vercel.app' : `${req.protocol}://${req.get('host')}`)).replace(/\/$/, '');
async function sendResetEmail(to, resetUrl) {
  return sendEmail(to, 'Reset your CIRCLE password',
    `<p>We received a request to reset your CIRCLE password.</p><p><a href="${resetUrl}">Reset your password</a></p><p>This link expires in 30 minutes. If you did not request this, ignore this email.</p>`);
}
app.post('/api/auth/forgot-password', wrap(async (req, res) => {
  const email = String((req.body || {}).email || '').trim().toLowerCase();
  if (!/^\S+@\S+\.\S+$/.test(email)) return res.status(400).json({ error: 'Enter a valid email address' });
  const ip = req.ip || 'unknown';
  const recent = (resetAttempts.get(ip) || []).filter(t => Date.now() - t < 3600e3);
  if (recent.length >= 5) return res.status(429).json({ error: 'Too many reset requests. Please try again later.' });
  recent.push(Date.now()); resetAttempts.set(ip, recent);
  const user = db.users.find(u => u.email.toLowerCase() === email);
  const generic = { ok: true, message: 'If an account exists for that email, a password reset link has been sent.' };
  if (!user) return res.json(generic);
  const token = crypto.randomBytes(32).toString('base64url');
  db.passwordResets = db.passwordResets.filter(r => r.userId !== user.id);
  db.passwordResets.push({ id: uid('pr'), userId: user.id, tokenHash: hashResetToken(token), expiresAt: new Date(Date.now() + 30 * 60e3).toISOString(), createdAt: now() });
  await persist();
  const base = appBase(req); // never trust Host header for reset links in production
  const resetUrl = `${base}/?reset=${token}`;
  let emailed = false;
  try { emailed = await sendResetEmail(user.email, resetUrl); } catch (e) { console.error('Reset email failed:', e.message); }
  const out = { ...generic, emailConfigured: !!(process.env.RESEND_API_KEY && process.env.EMAIL_FROM), emailed };
  if (!IS_VERCEL) out.devResetUrl = resetUrl; // local testing only, never in production
  res.json(out);
}));
app.post('/api/auth/reset-password', wrap(async (req, res) => {
  const { token, newPassword } = req.body || {};
  if (!token) return res.status(400).json({ error: 'Reset link is missing or invalid' });
  if (String(newPassword || '').length < 8) return res.status(400).json({ error: 'Password must be at least 8 characters' });
  const hash = hashResetToken(token);
  const rec = db.passwordResets.find(r => r.tokenHash === hash);
  if (!rec || new Date(rec.expiresAt).getTime() < Date.now()) return res.status(400).json({ error: 'This reset link is invalid or has expired. Please request a new one.' });
  const user = db.users.find(u => u.id === rec.userId);
  if (!user) return res.status(400).json({ error: 'This reset link is invalid or has expired. Please request a new one.' });
  user.password = hashPassword(String(newPassword));
  user.tokenVersion = (user.tokenVersion || 0) + 1; // revoke existing sessions
  db.passwordResets = db.passwordResets.filter(r => r.userId !== user.id);
  await persist();
  res.json({ ok: true, message: 'Your password has been reset. Please log in with your new password.' });
}));

app.get('/api/me', auth, (req, res) => res.json({ user: publicUser(req.user, req.user) }));


app.put('/api/me', auth, wrap(async (req, res) => {
  const { name, bio, location, website, avatarColor, avatarUrl, coverUrl } = req.body || {};
  if (name !== undefined) req.user.name = String(name).trim().slice(0, 60) || req.user.name;
  if (bio !== undefined) req.user.bio = String(bio).slice(0, 220);
  if (location !== undefined) req.user.location = String(location).slice(0, 80);
  if (website !== undefined) { const w = cleanWebsite(website); if (w === null) return res.status(400).json({ error: 'Enter a valid website (https://…)' }); req.user.website = w; }
  if (avatarColor !== undefined && /^#[0-9a-fA-F]{6}$/.test(avatarColor)) req.user.avatarColor = avatarColor;
  if (avatarUrl !== undefined) { const v = cleanImage(avatarUrl); if (v === null) return res.status(400).json({ error: 'Invalid avatar photo' }); req.user.avatarUrl = v; }
  if (coverUrl !== undefined) { const v = cleanImage(coverUrl); if (v === null) return res.status(400).json({ error: 'Invalid cover photo' }); req.user.coverUrl = v; }
  await persist();
  res.json({ user: publicUser(req.user, req.user) });
}));

// ---------------- settings / account ----------------
app.get('/api/me/settings', auth, (req, res) => res.json({ settings: ensureSettings(req.user), user: publicUser(req.user, req.user) }));
app.put('/api/me/settings', auth, wrap(async (req, res) => {
  const b = req.body || {}; const st = ensureSettings(req.user);
  if (b.privateAccount !== undefined) {
    const wasPrivate = st.privateAccount;
    st.privateAccount = !!b.privateAccount;
    if (wasPrivate && !st.privateAccount) {
      // Going public approves pending follow requests.
      const pending = (db.followRequests || []).filter(r => r.toId === req.user.id);
      for (const r of pending) {
        if (!db.follows.some(f => f.followerId === r.fromId && f.followingId === req.user.id)) {
          db.follows.push({ followerId: r.fromId, followingId: req.user.id, createdAt: now() });
          notify(r.fromId, req.user.id, 'follow', '', 'accepted your follow request');
        }
      }
      db.followRequests = db.followRequests.filter(r => r.toId !== req.user.id);
    }
  }
  if (b.showOnline !== undefined) st.showOnline = !!b.showOnline;
  if (b.allowMessages !== undefined) {
    if (!['everyone','followers','nobody'].includes(b.allowMessages)) return res.status(400).json({ error: 'Invalid message setting' });
    st.allowMessages = b.allowMessages;
  }
  if (b.theme !== undefined) { if (!['dark','light'].includes(b.theme)) return res.status(400).json({ error: 'Invalid theme' }); st.theme = b.theme; }
  if (b.language !== undefined) st.language = String(b.language).slice(0, 10);
  if (b.notifications && typeof b.notifications === 'object') {
    for (const k of ['like','comment','follow','message','mention','followRequest']) if (b.notifications[k] !== undefined) st.notifications[k] = !!b.notifications[k];
  }
  if (b.closeFriendIds !== undefined) {
    st.closeFriendIds = [...new Set((Array.isArray(b.closeFriendIds) ? b.closeFriendIds : [])
      .filter(id => db.users.some(u => u.id === id && u.id !== req.user.id)))].slice(0, 200);
  }
  if (b.pinnedChatIds !== undefined) {
    st.pinnedChatIds = [...new Set((Array.isArray(b.pinnedChatIds) ? b.pinnedChatIds : []).map(String))].slice(0, 100);
  }
  if (b.chatThemes && typeof b.chatThemes === 'object') {
    const allowed = ['coral','teal','blue','purple','pink','green','dark'];
    for (const [k, v] of Object.entries(b.chatThemes).slice(0, 100)) {
      if (allowed.includes(v)) st.chatThemes[String(k).slice(0, 80)] = v;
      else if (!v) delete st.chatThemes[String(k).slice(0, 80)];
    }
  }
  if (b.pushEnabled !== undefined) st.pushEnabled = !!b.pushEnabled;
  if (b.hideLikes !== undefined) st.hideLikes = !!b.hideLikes;
  if (b.birthday !== undefined) {
    const bd = String(b.birthday || '');
    if (bd && !/^(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(bd)) return res.status(400).json({ error: 'Birthday must be MM-DD' });
    req.user.birthday = bd;
  }
  if (b.showBirthday !== undefined) req.user.showBirthday = !!b.showBirthday;
  if (b.supportUrl !== undefined) {
    const w = b.supportUrl ? cleanWebsite(b.supportUrl) : '';
    if (w === null) return res.status(400).json({ error: 'Enter a valid support link (https://…)' });
    req.user.supportUrl = w;
  }
  if (b.accent !== undefined) {
    if (!['coral','ocean','sunset','forest','royal'].includes(b.accent)) return res.status(400).json({ error: 'Invalid colour theme' });
    st.accent = b.accent;
  }
  if (b.username !== undefined) {
    const uname = String(b.username).trim().toLowerCase().replace(/[^a-z0-9_]/g, '');
    if (uname.length < 3) return res.status(400).json({ error: 'Username must be at least 3 characters' });
    if (db.users.some(u => u.id !== req.user.id && u.username === uname)) return res.status(409).json({ error: 'Username already taken' });
    req.user.username = uname;
  }
  let pendingEmail = null, emailMsg = null;
  if (b.email !== undefined && String(b.email).trim().toLowerCase() !== req.user.email.toLowerCase()) {
    const email = String(b.email).trim();
    if (!/^\S+@\S+\.\S+$/.test(email)) return res.status(400).json({ error: 'Enter a valid email address' });
    if (db.users.some(u => u.id !== req.user.id && u.email.toLowerCase() === email.toLowerCase())) return res.status(409).json({ error: 'Email already registered' });
    // Email change needs the current password + a verification link sent to
    // the NEW address, so a stolen session cannot silently take the account.
    if (!verifyPassword(String(b.currentPassword || ''), req.user.password)) {
      return res.status(401).json({ error: 'Enter your current password to change your email' });
    }
    const token = crypto.randomBytes(32).toString('base64url');
    db.emailChanges = (db.emailChanges || []).filter(r => !(r.userId === req.user.id && r.kind === 'change'));
    db.emailChanges.push({ id: uid('ev'), userId: req.user.id, kind: 'change', newEmail: email, tokenHash: hashResetToken(token), expiresAt: new Date(Date.now() + 60 * 60e3).toISOString(), createdAt: now() });
    pendingEmail = email;
    let emailed = false;
    try { emailed = await sendEmail(email, 'Confirm your new CIRCLE email',
      `<p>Confirm this email address for your CIRCLE account.</p><p><a href="${appBase(req)}/?verifyEmail=${token}">Confirm new email</a></p><p>This link expires in 1 hour. If you did not request this, ignore this email.</p>`); } catch (e) { /* reported below */ }
    emailMsg = emailed
      ? `Verification link sent to ${email}. Your email changes only after you open it.`
      : 'Email delivery is not configured on the server yet, so the verification link could not be sent. Your email has not changed.';
  }
  await persist();
  res.json({ settings: st, user: publicUser(req.user, req.user), pendingEmail, emailConfigured: emailConfigured(), message: emailMsg });
}));
app.post('/api/me/password', auth, wrap(async (req, res) => {
  const { currentPassword, newPassword } = req.body || {};
  if (!verifyPassword(String(currentPassword || ''), req.user.password)) return res.status(401).json({ error: 'Current password is wrong' });
  if (String(newPassword || '').length < 8) return res.status(400).json({ error: 'New password must be at least 8 characters' });
  req.user.password = hashPassword(String(newPassword));
  req.user.tokenVersion = (req.user.tokenVersion || 0) + 1;
  await persist();
  res.json({ ok: true, token: signToken(req.user) });
}));
app.post('/api/users/:id/block', auth, wrap(async (req, res) => {
  const target = db.users.find(u => u.id === req.params.id);
  if (!target) return res.status(404).json({ error: 'User not found' });
  if (target.id === req.user.id) return res.status(400).json({ error: 'You cannot block yourself' });
  const st = ensureSettings(req.user);
  const idx = st.blockedUserIds.indexOf(target.id);
  let blocked;
  if (idx >= 0) { st.blockedUserIds.splice(idx, 1); blocked = false; }
  else { st.blockedUserIds.push(target.id); blocked = true;
    db.follows = db.follows.filter(f => !(f.followerId === req.user.id && f.followingId === target.id) && !(f.followerId === target.id && f.followingId === req.user.id));
    db.followRequests = (db.followRequests || []).filter(r => !((r.fromId === req.user.id && r.toId === target.id) || (r.fromId === target.id && r.toId === req.user.id))); }
  await persist();
  res.json({ blocked, settings: st });
}));
app.delete('/api/me', auth, wrap(async (req, res) => {
  if (req.user.role === 'admin') return res.status(400).json({ error: 'Admin account cannot be deleted here' });
  if (!verifyPassword(String(req.body?.password || ''), req.user.password)) return res.status(401).json({ error: 'Password is wrong' });
  const target = req.user;
  const postIds = db.posts.filter(p => p.authorId === target.id).map(p => p.id);
  db.users = db.users.filter(u => u.id !== target.id);
  db.posts = db.posts.filter(p => p.authorId !== target.id);
  db.comments = db.comments.filter(c => c.authorId !== target.id && !postIds.includes(c.postId));
  db.likes = db.likes.filter(l => l.userId !== target.id && !postIds.includes(l.postId));
  db.follows = db.follows.filter(f => f.followerId !== target.id && f.followingId !== target.id);
  db.stories = db.stories.filter(s => s.authorId !== target.id);
  db.notifications = db.notifications.filter(n => n.userId !== target.id && n.actorId !== target.id);
  db.bookmarks = db.bookmarks.filter(b => b.userId !== target.id);
  db.messages = (db.messages || []).filter(m => m.fromId !== target.id && m.toId !== target.id);
  db.followRequests = (db.followRequests || []).filter(r => r.fromId !== target.id && r.toId !== target.id);
  db.reports = (db.reports || []).filter(r => r.reporterId !== target.id && r.targetOwnerId !== target.id);
  db.commentLikes = (db.commentLikes || []).filter(l => l.userId !== target.id);
  db.pushSubscriptions = (db.pushSubscriptions || []).filter(x => x.userId !== target.id);
  db.emailChanges = (db.emailChanges || []).filter(x => x.userId !== target.id);
  db.groups = (db.groups || []).map(g => ({ ...g, memberIds: g.memberIds.filter(id => id !== target.id) })).filter(g => g.memberIds.length > 1);
  await persist();
  res.json({ ok: true });
}));
// live presence + polling sync (real-time feel without websockets on serverless)
app.post('/api/presence', auth, (req, res) => { heartbeat(req.user); res.json({ ok: true }); });
app.get('/api/live', auth, (req, res) => {
  heartbeat(req.user);
  const since = Number(req.query.since || 0);
  const threadId = String(req.query.thread || '');
  let threadMessages = [];
  let typingNow = false;
  if (threadId) {
    threadMessages = (db.messages || []).filter(m =>
      ((m.fromId === req.user.id && m.toId === threadId) || (m.fromId === threadId && m.toId === req.user.id)) &&
      new Date(m.createdAt).getTime() > since).map(m => publicMessage(m, req.user));
    const exp = typing.get(`${threadId}:${req.user.id}`);
    typingNow = !!exp && exp > Date.now();
  }
  const other = threadId ? db.users.find(u => u.id === threadId) : null;
  const payload = {
    serverTime: Date.now(),
    unreadNotifications: db.notifications.filter(n => n.userId === req.user.id && !n.read).length,
    unreadMessages: (db.messages || []).filter(m => m.toId === req.user.id && !m.read).length +
      (db.messages || []).filter(m => m.groupId && m.fromId !== req.user.id && !(m.readBy || []).includes(req.user.id) &&
        (db.groups || []).some(g => g.id === m.groupId && g.memberIds.includes(req.user.id))).length,
    followRequests: (db.followRequests || []).filter(r => r.toId === req.user.id).length,
    threadMessages, typing: typingNow, otherOnline: other ? isOnline(other) : false
  };
  // ETag so unchanged polls are cheap 304s instead of full JSON bodies.
  const etag = '"' + crypto.createHash('sha256').update(JSON.stringify({ ...payload, serverTime: 0 })).digest('hex').slice(0, 24) + '"';
  res.setHeader('ETag', etag);
  res.setHeader('Cache-Control', 'private, no-cache');
  if (!req.headers.range && req.headers['if-none-match'] === etag) return res.status(304).end();
  res.json(payload);
});
app.post('/api/messages/:userId/typing', auth, (req, res) => {
  typing.set(`${req.user.id}:${req.params.userId}`, Date.now() + 4000);
  heartbeat(req.user);
  res.json({ ok: true });
});

// ---------------- users / follow / search ----------------
app.get('/api/users', optionalAuth, (req, res) => {
  const q = String(req.query.search || '').toLowerCase();
  let list = db.users.filter(u => u.role !== 'admin');
  if (q) list = list.filter(u => u.name.toLowerCase().includes(q) || u.username.includes(q) || (u.bio || '').toLowerCase().includes(q));
  res.json({ users: list.map(u => publicUser(u, req.user)) });
});

app.get('/api/suggestions', auth, (req, res) => {
  const myFollowing = new Set(db.follows.filter(f => f.followerId === req.user.id).map(f => f.followingId));
  const myInterests = new Set(req.user.interests || []);
  const scored = db.users
    .filter(u => u.id !== req.user.id && u.role !== 'admin' && !u.suspended && !myFollowing.has(u.id) && !isBlockedBetween(req.user, u))
    .map(u => {
      const mutuals = db.follows.filter(f => f.followingId === u.id && myFollowing.has(f.followerId)).length;
      const shared = (u.interests || []).filter(i => myInterests.has(i));
      const followers = db.follows.filter(f => f.followingId === u.id).length;
      const score = mutuals * 10 + shared.length * 6 + Math.min(followers, 20) + (u.verified ? 3 : 0);
      const reason = mutuals ? `Followed by ${mutuals} ${mutuals === 1 ? 'person' : 'people'} you follow`
        : shared.length ? `Also into ${shared.slice(0, 2).join(' & ')}`
        : u.verified ? 'Verified creator' : 'New on CIRCLE';
      return { u, score, mutuals, shared, reason };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, 8);
  res.json({ users: scored.map(x => ({ ...publicUser(x.u, req.user), suggestionReason: x.reason, mutualCount: x.mutuals, sharedInterests: x.shared })) });
});

app.get('/api/search', optionalAuth, (req, res) => {
  const q = String(req.query.q || '').trim().toLowerCase().replace(/^#/, '');
  if (!q) return res.json({ users: [], posts: [] });
  const users = db.users.filter(u => u.role !== 'admin' &&
    (u.name.toLowerCase().includes(q) || u.username.includes(q) || (u.bio || '').toLowerCase().includes(q)))
    .slice(0, 10).map(u => publicUser(u, req.user));
  const posts = sortedPosts(db.posts.filter(p => isPublished(p) && p.content.toLowerCase().includes(q) && canViewContent(req.user, db.users.find(u => u.id === p.authorId))))
    .slice(0, 20).map(p => publicPost(p, req.user));
  res.json({ users, posts });
});

app.get('/api/trending', (req, res) => {
  const counts = {};
  for (const p of db.posts.filter(isPublished)) {
    for (const m of p.content.matchAll(/#(\w+)/g)) {
      const tag = m[1];
      counts[tag] = (counts[tag] || 0) + 1;
    }
  }
  const tags = Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, 6)
    .map(([tag, count]) => ({ tag, count }));
  res.json({ tags });
});

app.get('/api/users/:username', optionalAuth, (req, res) => {
  const user = db.users.find(u => u.username === req.params.username.toLowerCase());
  if (!user) return res.status(404).json({ error: 'User not found' });
  const canSee = canViewContent(req.user, user);
  const allPosts = canSee ? sortedPosts(db.posts.filter(p => (p.authorId === user.id || (p.collab && p.collab.userId === user.id && p.collab.status === 'accepted')) && (isPublished(p) || (req.user && req.user.id === user.id)))) : [];
  const page = paginate(allPosts, req, 24);
  const followers = canSee ? db.follows.filter(f => f.followingId === user.id)
    .map(f => publicUser(db.users.find(u => u.id === f.followerId), req.user)).filter(Boolean) : [];
  const following = canSee ? db.follows.filter(f => f.followerId === user.id)
    .map(f => publicUser(db.users.find(u => u.id === f.followingId), req.user)).filter(Boolean) : [];
  res.json({ user: publicUser(user, req.user), posts: page.items.map(p => publicPost(p, req.user)),
    nextCursor: page.nextCursor, hasMore: page.hasMore, totalPosts: page.total, followers, following, privateLocked: !canSee });
});

app.post('/api/users/:id/follow', auth, wrap(async (req, res) => {
  const target = db.users.find(u => u.id === req.params.id);
  if (!target) return res.status(404).json({ error: 'User not found' });
  if (target.id === req.user.id) return res.status(400).json({ error: 'You cannot follow yourself' });
  if (isBlockedBetween(req.user, target)) return res.status(403).json({ error: 'Unavailable with this user' });
  const idx = db.follows.findIndex(f => f.followerId === req.user.id && f.followingId === target.id);
  let following = false, requested = false;
  if (idx >= 0) { db.follows.splice(idx, 1); }
  else {
    ensureSettings(target);
    if (target.settings.privateAccount && req.user.role !== 'admin') {
      const rIdx = (db.followRequests || []).findIndex(r => r.fromId === req.user.id && r.toId === target.id);
      if (rIdx >= 0) db.followRequests.splice(rIdx, 1); // tap again = cancel request
      else {
        db.followRequests.push({ id: uid('fr'), fromId: req.user.id, toId: target.id, createdAt: now() });
        requested = true;
        notify(target.id, req.user.id, 'followRequest', '', 'requested to follow you');
      }
    } else {
      db.follows.push({ followerId: req.user.id, followingId: target.id });
      following = true;
      notify(target.id, req.user.id, 'follow', '', 'started following you');
    }
  }
  await persist();
  res.json({ following, requested, user: publicUser(target, req.user) });
}));

// ---------------- posts / likes / comments / bookmarks ----------------
app.get('/api/feed', optionalAuth, (req, res) => {
  let list = db.posts.filter(p => isPublished(p) && canViewContent(req.user, db.users.find(u => u.id === p.authorId)));
  if (req.query.scope === 'following') {
    if (!req.user) return res.status(401).json({ error: 'Login required' });
    const ids = db.follows.filter(f => f.followerId === req.user.id).map(f => f.followingId);
    list = list.filter(p => ids.includes(p.authorId) || p.authorId === req.user.id);
  }
  const page = paginate(sortedPosts(list), req, 20);
  res.json({ posts: page.items.map(p => publicPost(p, req.user)), nextCursor: page.nextCursor, hasMore: page.hasMore, total: page.total });
});

app.post('/api/posts', auth, rateLimit({ windowMs: 10*60e3, max: 60, key: userKey('create') }), wrap(async (req, res) => {
  const content = String(req.body?.content || '').trim();
  const images = cleanImages(req.body?.images, req.body?.imageUrl);
  const type = req.body?.type === 'reel' ? 'reel' : 'post';
  let videoUrl = cleanVideo(req.body?.videoUrl);
  let assembledUpload = null;
  if (req.body?.videoUploadId) {
    assembledUpload = assembleUpload(req.user, String(req.body.videoUploadId));
    if (!assembledUpload) return res.status(400).json({ error: 'That video upload did not finish. Please choose the video again.' });
    videoUrl = assembledUpload.dataUrl;
  }
  const status = ['draft','scheduled'].includes(req.body?.status) ? req.body.status : 'published';
  let scheduledAt = null;
  if (status === 'scheduled') {
    const t = new Date(req.body?.scheduledAt || '').getTime();
    if (!t || t <= Date.now()) return res.status(400).json({ error: 'Pick a future date/time to schedule this post' });
    scheduledAt = new Date(t).toISOString();
  }
  if (images === null) return res.status(400).json({ error: 'A photo is invalid or too large. Try smaller photos, or JPG/PNG/WebP format.' });
  if (videoUrl === null) return res.status(400).json({ error: 'Video is invalid or too large for a single upload. Gallery videos up to 25 MB upload in pieces from the app; or paste a direct video link.' });
  if (videoUrl && videoCodecIssue(videoUrl) === 'hevc') return res.status(400).json({ error: 'This video uses the HEVC/H.265 codec, which most browsers cannot play. In your phone camera settings choose “Most compatible” / H.264, or convert the video to MP4 (H.264), then upload again.' });
  const payloadChars = images.reduce((n, v) => n + String(v).length, 0) + (assembledUpload ? 0 : String(videoUrl || '').length);
  if (payloadChars > 4350000) return res.status(400).json({ error: 'This post is too large to upload together. Remove a photo or use a shorter video (under 25 MB), then try again.' });
  if (type === 'reel' && !videoUrl && status === 'published') return res.status(400).json({ error: 'Add a video from your gallery or a video link for your reel' });
  if (!content && !images.length && !videoUrl) return res.status(400).json({ error: 'Write something or add a photo' });
  if (content.length > 1000) return res.status(400).json({ error: 'Post is too long (max 1000 characters)' });
  const postImages = videoUrl ? images.slice(0, 1) : images; // video post: first image is the cover frame
  // Idempotency: a retry after a slow/timed-out upload returns the post that
  // was already created instead of posting a duplicate.
  const clientId = String(req.body?.clientId || '').slice(0, 64);
  if (clientId) {
    const existing = db.posts.find(p => p.authorId === req.user.id && p.clientId === clientId);
    if (existing) return res.status(200).json({ post: publicPost(existing, req.user), duplicate: true });
  }
  const musicTone = ['none','chime','wave','beat','calm'].includes(req.body?.musicTone) ? req.body.musicTone : '';
  const musicUrl = cleanAudio(req.body?.musicUrl);
  if (musicUrl === null) return res.status(400).json({ error: 'That audio file is invalid or too large. Use a short MP3/M4A under 2 MB.' });
  let collab = null;
  if (req.body?.collabUsername) {
    const co = db.users.find(u => u.username === String(req.body.collabUsername).toLowerCase().replace(/^@/, ''));
    if (!co || co.id === req.user.id) return res.status(400).json({ error: 'Co-author not found. Check the username.' });
    collab = { userId: co.id, status: 'pending' };
  }
  const spam = spamCheck(req.user, content);
  if (spam) return res.status(429).json({ error: spam });
  let postPoll = null;
  if (req.body?.poll && String(req.body.poll.question || '').trim()) {
    const options = (Array.isArray(req.body.poll.options) ? req.body.poll.options : [])
      .map(o => String(o || '').trim().slice(0, 60)).filter(Boolean).slice(0, 4);
    if (options.length >= 2) postPoll = { question: String(req.body.poll.question).trim().slice(0, 160), options, votes: {} };
  }
  let communityId = '';
  if (req.body?.communityId) {
    const comm = (db.communities || []).find(c => c.id === String(req.body.communityId));
    if (!comm || !comm.memberIds.includes(req.user.id)) return res.status(403).json({ error: 'Join that community before posting in it.' });
    communityId = comm.id;
  }
  const reelEdit = type === 'reel' && req.body?.reelEdit ? {
    trimStart: Math.max(0, Math.min(3600, Number(req.body.reelEdit.trimStart) || 0)),
    trimEnd: Math.max(0, Math.min(3600, Number(req.body.reelEdit.trimEnd) || 0)),
    speed: [0.5, 1, 2].includes(Number(req.body.reelEdit.speed)) ? Number(req.body.reelEdit.speed) : 1,
    text: String(req.body.reelEdit.text || '').slice(0, 60),
    sticker: String(req.body.reelEdit.sticker || '').slice(0, 8)
  } : null;
  const post = { id: uid(type === 'reel' ? 'r' : 'p'), reelEdit, musicTone, musicUrl: musicUrl || '', collab, poll: postPoll, communityId, hideLikes: !!req.body?.hideLikes, authorId: req.user.id, content, imageUrl: postImages[0] || '', images: postImages, type, videoUrl, aspect: type === 'reel' ? 'original' : cleanAspect(req.body?.aspect), mediaWidth: cleanDimension(req.body?.mediaWidth), mediaHeight: cleanDimension(req.body?.mediaHeight), duration: cleanDuration(req.body?.duration), status, scheduledAt, location: String(req.body?.location || '').trim().slice(0, 80), createdAt: now(), ...(clientId ? { clientId } : {}) };
  db.posts.push(post);
  if (collab) notify(collab.userId, req.user.id, 'collab', post.id, 'invited you to collaborate on a post');
  if (assembledUpload) discardUpload(assembledUpload.id);
  if (status === 'published') notifyMentions(content, req.user, post.id);
  await persist();
  res.status(201).json({ post: publicPost(post, req.user) });
}));
app.get('/api/me/drafts', auth, (req, res) => {
  const posts = sortedPosts(db.posts.filter(p => p.authorId === req.user.id && !isPublished(p))).map(p => publicPost(p, req.user));
  res.json({ posts });
});
app.post('/api/posts/:id/publish', auth, wrap(async (req, res) => {
  const post = db.posts.find(p => p.id === req.params.id);
  if (!post) return res.status(404).json({ error: 'Post not found' });
  if (post.authorId !== req.user.id && req.user.role !== 'admin') return res.status(403).json({ error: 'Not allowed' });
  if (post.type === 'reel' && !post.videoUrl) return res.status(400).json({ error: 'Add a video before publishing this reel' });
  post.status = 'published'; post.scheduledAt = null; post.createdAt = now();
  await persist();
  res.json({ post: publicPost(post, req.user) });
}));
app.get('/api/hashtags/:tag', optionalAuth, (req, res) => {
  const tag = String(req.params.tag || '').toLowerCase().replace(/^#/, '').replace(/[^a-z0-9_]/g, '');
  if (!tag) return res.status(400).json({ error: 'Invalid hashtag' });
  const re = new RegExp('#' + tag + '\\b', 'i');
  const all = sortedPosts(db.posts.filter(p => isPublished(p) && re.test(p.content) && canViewContent(req.user, db.users.find(u => u.id === p.authorId))));
  const page = paginate(all, req, 24);
  res.json({ tag, count: all.length, posts: page.items.map(p => publicPost(p, req.user)), nextCursor: page.nextCursor, hasMore: page.hasMore });
});
app.put('/api/me/highlights', auth, wrap(async (req, res) => {
  const list = Array.isArray(req.body?.highlights) ? req.body.highlights.slice(0, 12) : null;
  if (!list) return res.status(400).json({ error: 'Highlights must be a list' });
  const out = [];
  for (const h of list) {
    const coverUrl = cleanImage(h && h.coverUrl);
    if (coverUrl === null) return res.status(400).json({ error: 'A highlight cover photo is invalid or too large' });
    const title = String((h && h.title) || '').trim().slice(0, 24);
    if (!title || !coverUrl) return res.status(400).json({ error: 'Each highlight needs a title and a cover photo' });
    out.push({ id: String((h && h.id) || uid('hl')).slice(0, 40), title, coverUrl });
  }
  req.user.highlights = out;
  await persist();
  res.json({ user: publicUser(req.user, req.user), highlights: out });
}));

app.get('/api/reels', optionalAuth, (req, res) => {
  const page = paginate(sortedPosts(db.posts.filter(p => p.type === 'reel' && isPublished(p) && canViewContent(req.user, db.users.find(u => u.id === p.authorId)))), req, 10);
  res.json({ posts: page.items.map(p => publicPost(p, req.user)), nextCursor: page.nextCursor, hasMore: page.hasMore, total: page.total });
});
app.put('/api/posts/:id', auth, wrap(async (req, res) => {
  const post = db.posts.find(p => p.id === req.params.id);
  if (!post) return res.status(404).json({ error: 'Post not found' });
  if (post.authorId !== req.user.id && req.user.role !== 'admin') return res.status(403).json({ error: 'You can only edit your own posts' });
  if (req.body?.content !== undefined) {
    const content = String(req.body.content).trim();
    if (content.length > 1000) return res.status(400).json({ error: 'Post is too long (max 1000 characters)' });
    post.content = content;
  }
  if (req.body?.location !== undefined) post.location = String(req.body.location).trim().slice(0, 80);
  if (req.body?.images !== undefined) { const imgs = cleanImages(req.body.images); if (imgs === null) return res.status(400).json({ error: 'A photo is invalid or too large' }); post.images = imgs; post.imageUrl = imgs[0] || ''; }
  if (req.body?.status !== undefined) {
    if (!['draft','scheduled','published'].includes(req.body.status)) return res.status(400).json({ error: 'Invalid status' });
    if (req.body.status === 'scheduled') { const t = new Date(req.body.scheduledAt || '').getTime(); if (!t || t <= Date.now()) return res.status(400).json({ error: 'Pick a future date/time' }); post.scheduledAt = new Date(t).toISOString(); }
    if (req.body.status === 'published') post.scheduledAt = null;
    post.status = req.body.status;
  }
  await persist();
  res.json({ post: publicPost(post, req.user) });
}));
app.delete('/api/posts/:id', auth, wrap(async (req, res) => {
  const post = db.posts.find(p => p.id === req.params.id);
  if (!post) return res.status(404).json({ error: 'Post not found' });
  if (post.authorId !== req.user.id && req.user.role !== 'admin') {
    return res.status(403).json({ error: 'You can only delete your own posts' });
  }
  db.posts = db.posts.filter(p => p.id !== post.id);
  db.comments = db.comments.filter(c => c.postId !== post.id);
  db.likes = db.likes.filter(l => l.postId !== post.id);
  db.bookmarks = db.bookmarks.filter(b => b.postId !== post.id);
  await persist();
  res.json({ ok: true });
}));

app.post('/api/posts/:id/like', auth, wrap(async (req, res) => {
  const post = db.posts.find(p => p.id === req.params.id);
  if (!post || !canInteractWithPost(req.user, post)) return res.status(404).json({ error: 'Post not found' });
  const idx = db.likes.findIndex(l => l.postId === post.id && l.userId === req.user.id);
  let liked;
  if (idx >= 0) { db.likes.splice(idx, 1); liked = false; }
  else {
    db.likes.push({ postId: post.id, userId: req.user.id });
    liked = true;
    notify(post.authorId, req.user.id, 'like', post.id, 'liked your post');
  }
  await persist();
  res.json({ liked, likesCount: db.likes.filter(l => l.postId === post.id).length });
}));

app.post('/api/posts/:id/bookmark', auth, wrap(async (req, res) => {
  const post = db.posts.find(p => p.id === req.params.id);
  if (!post || !canInteractWithPost(req.user, post)) return res.status(404).json({ error: 'Post not found' });
  const idx = db.bookmarks.findIndex(b => b.postId === post.id && b.userId === req.user.id);
  let bookmarked;
  if (idx >= 0) { db.bookmarks.splice(idx, 1); bookmarked = false; }
  else { db.bookmarks.push({ postId: post.id, userId: req.user.id, createdAt: now() }); bookmarked = true; }
  await persist();
  res.json({ bookmarked });
}));

app.get('/api/bookmarks', auth, (req, res) => {
  const ids = db.bookmarks.filter(b => b.userId === req.user.id).map(b => b.postId);
  const page = paginate(sortedPosts(db.posts.filter(p => ids.includes(p.id) && canInteractWithPost(req.user, p))), req, 24);
  res.json({ posts: page.items.map(p => publicPost(p, req.user)), nextCursor: page.nextCursor, hasMore: page.hasMore });
});

app.get('/api/posts/:id/comments', optionalAuth, (req, res) => {
  const post = db.posts.find(p => p.id === req.params.id);
  if (!post || !canInteractWithPost(req.user, post)) return res.status(404).json({ error: 'Post not found' });
  const all = db.comments.filter(c => c.postId === post.id)
    .sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
  const page = paginate(all, req, 100);
  const comments = page.items.map(c => publicComment(c, req.user));
  res.json({ comments, nextCursor: page.nextCursor, hasMore: page.hasMore, total: page.total });
});

app.post('/api/posts/:id/comments', auth, rateLimit({ windowMs: 10*60e3, max: 120, key: userKey('comment') }), wrap(async (req, res) => {
  const post = db.posts.find(p => p.id === req.params.id);
  if (!post || !canInteractWithPost(req.user, post)) return res.status(404).json({ error: 'Post not found' });
  const content = String(req.body?.content || '').trim();
  if (!content) return res.status(400).json({ error: 'Comment is required' });
  if (content.length > 500) return res.status(400).json({ error: 'Comment is too long (max 500 characters)' });
  let parentId = '';
  if (req.body?.parentId) {
    const parent = db.comments.find(c => c.id === req.body.parentId && c.postId === post.id);
    if (!parent) return res.status(400).json({ error: 'Reply target not found' });
    parentId = parent.parentId || parent.id; // one reply level, like Instagram
  }
  const comment = { id: uid('c'), postId: post.id, authorId: req.user.id, content, parentId, createdAt: now() };
  db.comments.push(comment);
  notify(post.authorId, req.user.id, 'comment', post.id, parentId ? 'replied to a comment on your post' : 'commented on your post');
  if (parentId) {
    const parent = db.comments.find(c => c.id === parentId);
    if (parent) notify(parent.authorId, req.user.id, 'comment', post.id, 'replied to your comment');
  }
  notifyMentions(content, req.user, post.id);
  await persist();
  res.status(201).json({
    comment: publicComment(comment, req.user),
    commentsCount: db.comments.filter(c => c.postId === post.id).length
  });
}));

app.delete('/api/comments/:id', auth, wrap(async (req, res) => {
  const comment = db.comments.find(c => c.id === req.params.id);
  if (!comment) return res.status(404).json({ error: 'Comment not found' });
  const post = db.posts.find(p => p.id === comment.postId);
  if (comment.authorId !== req.user.id && post?.authorId !== req.user.id && req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Not allowed' });
  }
  const removedIds = [comment.id, ...db.comments.filter(c => c.parentId === comment.id).map(c => c.id)];
  db.comments = db.comments.filter(c => !removedIds.includes(c.id));
  db.commentLikes = (db.commentLikes || []).filter(l => !removedIds.includes(l.commentId));
  await persist();
  res.json({ ok: true });
}));
function publicComment(c, viewer) {
  return { id: c.id, postId: c.postId, parentId: c.parentId || '', content: c.content, createdAt: c.createdAt,
    author: publicUser(db.users.find(u => u.id === c.authorId), viewer),
    likesCount: (db.commentLikes || []).filter(l => l.commentId === c.id).length,
    likedByMe: viewer ? (db.commentLikes || []).some(l => l.commentId === c.id && l.userId === viewer.id) : false,
    repliesCount: db.comments.filter(x => x.parentId === c.id).length,
    isMine: viewer ? viewer.id === c.authorId : false };
}


app.get('/api/stories', optionalAuth, (req, res) => {
  const dayAgo = Date.now() - 24 * 3600e3;
  const fresh = db.stories.filter(s => new Date(s.publishAt || s.createdAt).getTime() > dayAgo && new Date(s.publishAt || s.createdAt).getTime() <= Date.now() && canViewStory(req.user, s));
  const groups = {};
  for (const s of fresh) {
    if (!groups[s.authorId]) groups[s.authorId] = [];
    groups[s.authorId].push(s);
  }
  const stories = Object.entries(groups).map(([authorId, items]) => ({
    author: publicUser(db.users.find(u => u.id === authorId), req.user),
    items: items.sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt))
      .map(s => ({ id: s.id, imageUrl: mediaRef(s.imageUrl, `/api/media/story/${s.id}/image`), caption: s.caption || '', audience: s.audience || 'everyone', filter: s.filter || 'none', sticker: s.sticker || '', stickerText: s.stickerText || '', poll: s.poll ? { question: s.poll.question, options: s.poll.options, votes: Object.values(s.poll.votes || {}), myVote: req.user && s.poll.votes ? (s.poll.votes[req.user.id] ?? null) : null, totalVotes: Object.keys(s.poll.votes || {}).length } : null, question: s.question || null, tone: s.tone || '', createdAt: s.createdAt, viewsCount: (s.views||[]).length, likesCount: (s.likes||[]).length, viewedByMe: req.user ? (s.views||[]).includes(req.user.id) : false, likedByMe: req.user ? (s.likes||[]).includes(req.user.id) : false }))
  })).filter(g => g.author);
  res.json({ stories });
});

app.post('/api/stories', auth, rateLimit({ windowMs: 10*60e3, max: 60, key: userKey('create') }), wrap(async (req, res) => {
  const imageUrl = cleanImage(req.body?.imageUrl); if (imageUrl === null) return res.status(400).json({ error: 'Photo is invalid or too large. Try a smaller photo.' });
  const caption = String(req.body?.caption || '').trim().slice(0, 80);
  if (!imageUrl) return res.status(400).json({ error: 'Choose a photo for your story' });
  const filter = STORY_FILTERS.includes(req.body?.filter) ? req.body.filter : 'none';
  const sticker = STORY_STICKERS.includes(req.body?.sticker) ? req.body.sticker : '';
  const stickerText = String(req.body?.stickerText || '').trim().slice(0, 40);
  const audience = req.body?.audience === 'close' ? 'close' : 'everyone';
  let poll = null;
  if (req.body?.poll && String(req.body.poll.question || '').trim()) {
    const options = (Array.isArray(req.body.poll.options) ? req.body.poll.options : [])
      .map(o => String(o || '').trim().slice(0, 40)).filter(Boolean).slice(0, 4);
    if (options.length >= 2) poll = { question: String(req.body.poll.question).trim().slice(0, 120), options, votes: {} };
  }
  const question = req.body?.question && String(req.body.question.prompt || '').trim()
    ? { prompt: String(req.body.question.prompt).trim().slice(0, 120) } : null;
  const tone = ['none','chime','wave','beat','calm'].includes(req.body?.tone) ? req.body.tone : '';
  let publishAt = now();
  if (req.body?.publishAt) {
    const t = new Date(req.body.publishAt).getTime();
    if (!t || t <= Date.now() || t > Date.now() + 7 * 24 * 3600e3) return res.status(400).json({ error: 'Pick a story time within the next 7 days.' });
    publishAt = new Date(t).toISOString();
  }
  const story = { id: uid('s'), authorId: req.user.id, imageUrl, caption, filter, sticker, stickerText, audience, poll, question, tone, publishAt, views: [], likes: [], createdAt: now() };
  db.stories.push(story);
  await persist();
  res.status(201).json({ story: { ...story, imageUrl: mediaRef(story.imageUrl, `/api/media/story/${story.id}/image`) } });
}));

app.post('/api/stories/:id/view', auth, wrap(async (req, res) => {
  const story = db.stories.find(s => s.id === req.params.id);
  if (!story || !canViewStory(req.user, story)) return res.status(404).json({ error: 'Story not found' });
  if (!Array.isArray(story.views)) story.views = [];
  if (story.authorId !== req.user.id && !story.views.includes(req.user.id)) { story.views.push(req.user.id); await persist(); }
  res.json({ viewsCount: story.views.length });
}));
app.post('/api/stories/:id/like', auth, wrap(async (req, res) => {
  const story = db.stories.find(s => s.id === req.params.id);
  if (!story || !canViewStory(req.user, story)) return res.status(404).json({ error: 'Story not found' });
  if (!Array.isArray(story.likes)) story.likes = [];
  const idx = story.likes.indexOf(req.user.id);
  let liked;
  if (idx >= 0) { story.likes.splice(idx, 1); liked = false; } else { story.likes.push(req.user.id); liked = true; }
  await persist();
  res.json({ liked, likesCount: story.likes.length });
}));
app.delete('/api/stories/:id', auth, wrap(async (req, res) => {
  const story = db.stories.find(s => s.id === req.params.id);
  if (!story) return res.status(404).json({ error: 'Story not found' });
  if (story.authorId !== req.user.id && req.user.role !== 'admin') return res.status(403).json({ error: 'Not allowed' });
  db.stories = db.stories.filter(s => s.id !== story.id);
  await persist();
  res.json({ ok: true });
}));

// ---------------- messages / DM ----------------
app.get('/api/messages', auth, (req, res) => {
  const mine = (db.messages || []).filter(m => m.fromId === req.user.id || m.toId === req.user.id);
  const byUser = {};
  for (const m of mine) {
    const otherId = m.fromId === req.user.id ? m.toId : m.fromId;
    if (!byUser[otherId] || new Date(m.createdAt) > new Date(byUser[otherId].last.createdAt)) {
      byUser[otherId] = { user: publicUser(db.users.find(u => u.id === otherId), req.user), last: m, unread: 0 };
    }
    if (m.toId === req.user.id && !m.read) byUser[otherId].unread++;
  }
  const conversations = Object.values(byUser).filter(c => c.user)
    .map(c => ({ ...c, last: publicMessage(c.last, req.user) }))
    .sort((a,b) => new Date(b.last.createdAt) - new Date(a.last.createdAt));
  const groups = (db.groups || []).filter(g => g.memberIds.includes(req.user.id)).map(g => {
    const gmsgs = (db.messages || []).filter(m => m.groupId === g.id).sort((a,b) => new Date(b.createdAt) - new Date(a.createdAt));
    return { id: g.id, name: g.name, memberIds: g.memberIds,
      members: g.memberIds.map(id => publicUser(db.users.find(u => u.id === id), req.user)).filter(Boolean),
      last: gmsgs[0] ? publicMessage(gmsgs[0], req.user) : null,
      unread: gmsgs.filter(m => m.fromId !== req.user.id && !(m.readBy || []).includes(req.user.id)).length,
      createdAt: g.createdAt };
  }).sort((a,b) => new Date((b.last||b).createdAt) - new Date((a.last||a).createdAt));
  const groupUnread = groups.reduce((n, g) => n + g.unread, 0);
  res.json({ conversations, groups, unread: mine.filter(m => m.toId === req.user.id && !m.read).length + groupUnread });
});
app.get('/api/messages/:userId', auth, wrap(async (req, res) => {
  const before = (db.messages || []).length;
  db.messages = (db.messages || []).filter(m => !m.expiresAt || new Date(m.expiresAt).getTime() > Date.now());
  if (db.messages.length !== before) await persist();
  const other = db.users.find(u => u.id === req.params.userId);
  if (!other) return res.status(404).json({ error: 'User not found' });
  let changed = false;
  for (const m of db.messages) if (m.fromId === other.id && m.toId === req.user.id && !m.read) { m.read = true; changed = true; }
  if (changed) await persist();
  const messages = db.messages.filter(m =>
    (m.fromId === req.user.id && m.toId === other.id) || (m.fromId === other.id && m.toId === req.user.id))
    .sort((a,b) => new Date(a.createdAt) - new Date(b.createdAt));
  res.json({ user: publicUser(other, req.user), messages: messages.map(m => publicMessage(m, req.user)) });
}));
app.post('/api/messages/:userId', auth, rateLimit({ windowMs: 10*60e3, max: 200, key: userKey('dm') }), wrap(async (req, res) => {
  const other = db.users.find(u => u.id === req.params.userId);
  if (!other) return res.status(404).json({ error: 'User not found' });
  if (other.id === req.user.id) return res.status(400).json({ error: 'You cannot message yourself' });
  if (isBlockedBetween(req.user, other)) return res.status(403).json({ error: 'Messaging is unavailable with this user' });
  ensureSettings(other);
  if (other.settings.allowMessages === 'nobody' && other.role !== 'admin') return res.status(403).json({ error: 'This user is not accepting messages' });
  if (other.settings.allowMessages === 'followers' && !db.follows.some(f => f.followerId === other.id && f.followingId === req.user.id) && req.user.role !== 'admin') {
    return res.status(403).json({ error: 'This user only accepts messages from people they follow' });
  }
  const text = String(req.body?.text || '').trim().slice(0, 1000);
  const audioUrl = cleanAudio(req.body?.audioUrl);
  if (audioUrl === null) return res.status(400).json({ error: 'Voice message is invalid or too large' });
  const imageUrl = cleanImage(req.body?.imageUrl);
  if (imageUrl === null) return res.status(400).json({ error: 'Photo is invalid or too large. Try a smaller photo.' });
  if (!text && !audioUrl && !imageUrl) return res.status(400).json({ error: 'Write a message first' });
  const duration = Math.min(300, Math.max(0, Number(req.body?.duration) || 0));
  const replyTo = replySnapshot(req.body?.replyToId, m =>
    (m.fromId === req.user.id && m.toId === other.id) || (m.fromId === other.id && m.toId === req.user.id));
  const spam = spamCheck(req.user, text);
  if (spam) return res.status(429).json({ error: spam });
  const disappear = [0, 3600, 86400, 604800].includes(Number(req.body?.disappearSeconds)) ? Number(req.body.disappearSeconds) : 0;
  const message = { id: uid('m'), fromId: req.user.id, toId: other.id, expiresAt: disappear ? new Date(Date.now() + disappear * 1000).toISOString() : null, text: text || (imageUrl ? 'Photo' : 'Voice message'),
    type: audioUrl ? 'voice' : (imageUrl ? 'photo' : 'text'), audioUrl: audioUrl || '', imageUrl: imageUrl || '', duration, reactions: [], replyTo, read: false, createdAt: now() };
  db.messages.push(message);
  notify(other.id, req.user.id, 'message', '', imageUrl ? 'sent you a photo' : 'sent you a message');
  await persist();
  res.status(201).json({ message: publicMessage(message, req.user) });
}));

// ---------------- video calls (WebRTC signaling via polling) ----------------
function publicCall(c, viewer) {
  const otherId = c.fromId === viewer.id ? c.toId : c.fromId;
  return { id: c.id, fromId: c.fromId, toId: c.toId, status: c.status, offer: c.offer || null, answer: c.answer || null,
    iceFrom: c.iceFrom || [], iceTo: c.iceTo || [], createdAt: c.createdAt,
    other: publicUser(db.users.find(u => u.id === otherId), viewer) };
}
app.post('/api/calls/:userId', auth, rateLimit({ windowMs: 10*60e3, max: 30, key: userKey('call') }), wrap(async (req, res) => {
  const other = db.users.find(u => u.id === req.params.userId);
  if (!other) return res.status(404).json({ error: 'User not found' });
  if (other.id === req.user.id) return res.status(400).json({ error: 'You cannot call yourself' });
  if (isBlockedBetween(req.user, other)) return res.status(403).json({ error: 'Calling is unavailable with this user' });
  if (!req.body?.offer || !req.body.offer.sdp || String(req.body.offer.sdp).length > 60000) return res.status(400).json({ error: 'Call offer is missing or too large' });
  db.calls = (db.calls || []).filter(c => !(c.fromId === req.user.id && c.toId === other.id && c.status === 'ringing'));
  const call = { id: uid('call'), fromId: req.user.id, toId: other.id, status: 'ringing', offer: req.body.offer, answer: null, iceFrom: [], iceTo: [], createdAt: now() };
  db.calls.push(call);
  notify(other.id, req.user.id, 'message', '', 'is video calling you');
  await persist();
  res.status(201).json({ call: publicCall(call, req.user) });
}));
app.get('/api/calls/incoming', auth, (req, res) => {
  const fresh = (db.calls || []).filter(c => c.toId === req.user.id && c.status === 'ringing' && Date.now() - new Date(c.createdAt).getTime() < 60000);
  res.json({ calls: fresh.map(c => publicCall(c, req.user)) });
});
app.get('/api/calls/:id', auth, (req, res) => {
  const call = (db.calls || []).find(c => c.id === req.params.id);
  if (!call || (call.fromId !== req.user.id && call.toId !== req.user.id)) return res.status(404).json({ error: 'Call not found' });
  res.json({ call: publicCall(call, req.user) });
});
app.post('/api/calls/:id/answer', auth, wrap(async (req, res) => {
  const call = (db.calls || []).find(c => c.id === req.params.id);
  if (!call || call.toId !== req.user.id) return res.status(404).json({ error: 'Call not found' });
  if (!req.body?.answer || !req.body.answer.sdp || String(req.body.answer.sdp).length > 60000) return res.status(400).json({ error: 'Call answer is missing or too large' });
  call.answer = req.body.answer; call.status = 'active';
  await persist();
  res.json({ call: publicCall(call, req.user) });
}));
app.post('/api/calls/:id/ice', auth, wrap(async (req, res) => {
  const call = (db.calls || []).find(c => c.id === req.params.id);
  if (!call || (call.fromId !== req.user.id && call.toId !== req.user.id)) return res.status(404).json({ error: 'Call not found' });
  const cand = req.body?.candidate;
  if (cand && cand.candidate && String(cand.candidate).length <= 1000) {
    const list = call.fromId === req.user.id ? call.iceFrom : call.iceTo;
    if (list.length < 60) list.push(cand);
    await persist();
  }
  res.json({ ok: true });
}));
app.post('/api/calls/:id/end', auth, wrap(async (req, res) => {
  const call = (db.calls || []).find(c => c.id === req.params.id);
  if (!call || (call.fromId !== req.user.id && call.toId !== req.user.id)) return res.status(404).json({ error: 'Call not found' });
  call.status = req.body?.declined ? 'declined' : 'ended';
  await persist();
  res.json({ call: publicCall(call, req.user) });
}));

// ---------------- notifications ----------------
app.get('/api/notifications', auth, (req, res) => {
  const all = db.notifications.filter(n => n.userId === req.user.id)
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  const page = paginate(all, req, 50);
  const list = page.items.map(n => ({
      id: n.id, type: n.type, text: n.text, postId: n.postId, read: n.read, createdAt: n.createdAt,
      actor: publicUser(db.users.find(u => u.id === n.actorId), req.user)
    }));
  res.json({ notifications: list, unread: all.filter(n => !n.read).length, nextCursor: page.nextCursor, hasMore: page.hasMore });
});

app.post('/api/notifications/read', auth, wrap(async (req, res) => {
  db.notifications.forEach(n => { if (n.userId === req.user.id) n.read = true; });
  await persist();
  res.json({ ok: true });
}));

// ---------------- media (lazy base64 serving) ----------------
function sendDataUri(req, res, value) {
  const m = String(value || '').match(/^data:([^;,]+);base64,([A-Za-z0-9+/=]+)$/);
  if (!m) return res.status(404).json({ error: 'Media not found' });
  const buf = Buffer.from(m[2], 'base64');
  const etag = '"' + crypto.createHash('sha256').update(buf).digest('hex').slice(0, 24) + '"';
  res.setHeader('Content-Type', m[1]);
  res.setHeader('Content-Disposition', 'inline');
  res.setHeader('ETag', etag);
  res.setHeader('Cache-Control', 'private, max-age=86400');
  res.setHeader('Accept-Ranges', 'bytes');
  if (!req.headers.range && req.headers['if-none-match'] === etag) return res.status(304).end();
  const range = /^bytes=(\d*)-(\d*)$/.exec(String(req.headers.range || ''));
  if (range && (range[1] || range[2])) {
    let start = range[1] ? parseInt(range[1], 10) : 0;
    let end = range[2] ? parseInt(range[2], 10) : buf.length - 1;
    if (!range[1] && range[2]) { start = Math.max(0, buf.length - parseInt(range[2], 10)); end = buf.length - 1; }
    if (start > end || start >= buf.length) {
      res.setHeader('Content-Range', `bytes */${buf.length}`);
      return res.status(416).end();
    }
    end = Math.min(end, buf.length - 1);
    res.status(206);
    res.setHeader('Content-Range', `bytes ${start}-${end}/${buf.length}`);
    res.setHeader('Content-Length', String(end - start + 1));
    return res.send(buf.subarray(start, end + 1));
  }
  res.setHeader('Content-Length', String(buf.length));
  res.send(buf);
}
app.get('/api/media/:kind/:id/:field', optionalAuth, (req, res) => {
  const { kind, id, field } = req.params;
  const refPath = `/api/media/${kind}/${id}/${field}`;
  const signed = req.query.t && String(req.query.t).length === signMedia(refPath).length &&
    crypto.timingSafeEqual(Buffer.from(String(req.query.t)), Buffer.from(signMedia(refPath)));
  let value = null, allowed = !!signed;
  if (kind === 'post') {
    const post = db.posts.find(p => p.id === id);
    if (!post) return res.status(404).json({ error: 'Media not found' });
    if (!allowed) allowed = canInteractWithPost(req.user, post);
    if (field === 'video') value = post.videoUrl;
    else if (field === 'music') value = post.musicUrl;
    else { const imgs = (Array.isArray(post.images) && post.images.length) ? post.images : (post.imageUrl ? [post.imageUrl] : []);
      value = imgs[parseInt(field, 10) || 0]; }
  } else if (kind === 'user') {
    const u = db.users.find(x => x.id === id);
    if (!u) return res.status(404).json({ error: 'Media not found' });
    allowed = true; // avatars/covers are profile-public
    value = field === 'avatar' ? u.avatarUrl : field === 'cover' ? u.coverUrl : null;
  } else if (kind === 'story') {
    const story = db.stories.find(x => x.id === id);
    if (!story) return res.status(404).json({ error: 'Media not found' });
    if (!allowed) allowed = canViewStory(req.user, story);
    value = story.imageUrl;
  } else if (kind === 'product') {
    const prod = (db.products || []).find(x => x.id === id);
    if (!prod) return res.status(404).json({ error: 'Media not found' });
    allowed = true;
    value = prod.imageUrl;
  } else if (kind === 'message') {
    const msg = (db.messages || []).find(x => x.id === id);
    if (!msg) return res.status(404).json({ error: 'Media not found' });
    if (!allowed && req.user) {
      allowed = msg.fromId === req.user.id || msg.toId === req.user.id ||
        (msg.groupId && (db.groups || []).some(g => g.id === msg.groupId && g.memberIds.includes(req.user.id)));
    }
    value = field === 'audio' ? msg.audioUrl : msg.imageUrl;
  } else return res.status(404).json({ error: 'Media not found' });
  if (!allowed) return res.status(404).json({ error: 'Media not found' });
  if (!value || !String(value).startsWith('data:')) return res.status(404).json({ error: 'Media not found' });
  sendDataUri(req, res, value);
});
app.get('/api/media/user/:id/highlight/:idx', optionalAuth, (req, res) => {
  const u = db.users.find(x => x.id === req.params.id);
  const h = u && Array.isArray(u.highlights) ? u.highlights[parseInt(req.params.idx, 10) || 0] : null;
  if (!h || !String(h.coverUrl || '').startsWith('data:')) return res.status(404).json({ error: 'Media not found' });
  sendDataUri(req, res, h.coverUrl);
});

// ---------------- follow requests (private accounts) ----------------
app.get('/api/follow-requests', auth, (req, res) => {
  const requests = (db.followRequests || []).filter(r => r.toId === req.user.id)
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
    .map(r => ({ id: r.id, createdAt: r.createdAt, from: publicUser(db.users.find(u => u.id === r.fromId), req.user) }))
    .filter(r => r.from);
  res.json({ requests });
});
app.post('/api/follow-requests/:id/approve', auth, wrap(async (req, res) => {
  const r = (db.followRequests || []).find(x => x.id === req.params.id && x.toId === req.user.id);
  if (!r) return res.status(404).json({ error: 'Follow request not found' });
  db.followRequests = db.followRequests.filter(x => x.id !== r.id);
  if (!db.follows.some(f => f.followerId === r.fromId && f.followingId === req.user.id)) {
    db.follows.push({ followerId: r.fromId, followingId: req.user.id, createdAt: now() });
  }
  notify(r.fromId, req.user.id, 'follow', '', 'accepted your follow request');
  await persist();
  res.json({ ok: true });
}));
app.post('/api/follow-requests/:id/reject', auth, wrap(async (req, res) => {
  const r = (db.followRequests || []).find(x => x.id === req.params.id && x.toId === req.user.id);
  if (!r) return res.status(404).json({ error: 'Follow request not found' });
  db.followRequests = db.followRequests.filter(x => x.id !== r.id);
  await persist();
  res.json({ ok: true });
}));

// ---------------- reports & moderation ----------------
const REPORT_REASONS = ['spam', 'harassment', 'hate', 'violence', 'nudity', 'scam', 'other'];
app.post('/api/reports', auth, rateLimit({ windowMs: 3600e3, max: 30, key: userKey('report') }), wrap(async (req, res) => {
  const targetType = String(req.body?.targetType || '');
  const targetId = String(req.body?.targetId || '');
  const reason = REPORT_REASONS.includes(req.body?.reason) ? req.body.reason : 'other';
  const detail = String(req.body?.detail || '').trim().slice(0, 500);
  let ownerId = null, snapshot = '';
  if (targetType === 'post') {
    const post = db.posts.find(p => p.id === targetId);
    if (!post || !canInteractWithPost(req.user, post)) return res.status(404).json({ error: 'Post not found' });
    ownerId = post.authorId; snapshot = String(post.content || '').slice(0, 200);
  } else if (targetType === 'comment') {
    const comment = db.comments.find(c => c.id === targetId);
    if (!comment) return res.status(404).json({ error: 'Comment not found' });
    const post = db.posts.find(p => p.id === comment.postId);
    if (!post || !canInteractWithPost(req.user, post)) return res.status(404).json({ error: 'Comment not found' });
    ownerId = comment.authorId; snapshot = String(comment.content || '').slice(0, 200);
  } else if (targetType === 'user') {
    const target = db.users.find(u => u.id === targetId);
    if (!target) return res.status(404).json({ error: 'User not found' });
    ownerId = target.id; snapshot = '@' + target.username;
  } else return res.status(400).json({ error: 'Invalid report target' });
  if (ownerId === req.user.id) return res.status(400).json({ error: 'You cannot report your own content' });
  const existing = (db.reports || []).find(r => r.reporterId === req.user.id && r.targetType === targetType && r.targetId === targetId && r.status === 'open');
  if (existing) return res.json({ ok: true, alreadyReported: true, message: 'You already reported this. The admin will review it.' });
  db.reports.push({ id: uid('rep'), reporterId: req.user.id, targetType, targetId, targetOwnerId: ownerId, reason, detail, snapshot, status: 'open', createdAt: now() });
  await persist();
  res.status(201).json({ ok: true, message: 'Report sent. The CIRCLE admin will review it.' });
}));
app.get('/api/admin/reports', auth, adminOnly, (req, res) => {
  const status = req.query.status === 'all' ? null : 'open';
  const reports = (db.reports || [])
    .filter(r => !status || r.status === status)
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
    .map(r => ({ ...r,
      reporter: publicUser(db.users.find(u => u.id === r.reporterId), req.user),
      targetOwner: publicUser(db.users.find(u => u.id === r.targetOwnerId), req.user) }));
  res.json({ reports });
});
app.post('/api/admin/reports/:id/resolve', auth, adminOnly, wrap(async (req, res) => {
  const report = (db.reports || []).find(r => r.id === req.params.id);
  if (!report) return res.status(404).json({ error: 'Report not found' });
  const action = String(req.body?.action || 'dismiss');
  if (action === 'delete-content') {
    if (report.targetType === 'post') {
      db.posts = db.posts.filter(p => p.id !== report.targetId);
      db.comments = db.comments.filter(c => c.postId !== report.targetId);
      db.likes = db.likes.filter(l => l.postId !== report.targetId);
      db.bookmarks = db.bookmarks.filter(b => b.postId !== report.targetId);
    } else if (report.targetType === 'comment') {
      const removed = [report.targetId, ...db.comments.filter(c => c.parentId === report.targetId).map(c => c.id)];
      db.comments = db.comments.filter(c => !removed.includes(c.id));
      db.commentLikes = (db.commentLikes || []).filter(l => !removed.includes(l.commentId));
    }
  } else if (action === 'suspend-user') {
    const target = db.users.find(u => u.id === report.targetOwnerId);
    if (target && target.role !== 'admin') {
      target.suspended = true; target.suspendedAt = now();
      target.tokenVersion = (target.tokenVersion || 0) + 1;
    }
  } else if (action !== 'dismiss') return res.status(400).json({ error: 'Invalid action' });
  report.status = 'resolved'; report.resolution = action; report.resolvedAt = now(); report.resolvedBy = req.user.id;
  audit(req.user.id, 'report:' + action, `${report.targetType} ${report.targetId} (${report.reason})`);
  await persist();
  res.json({ ok: true });
}));
app.post('/api/admin/users/:id/suspend', auth, adminOnly, wrap(async (req, res) => {
  const target = db.users.find(u => u.id === req.params.id);
  if (!target) return res.status(404).json({ error: 'User not found' });
  if (target.role === 'admin' || target.id === req.user.id) return res.status(400).json({ error: 'Admin account cannot be suspended' });
  const suspend = req.body?.suspended !== false;
  target.suspended = suspend;
  target.suspendedAt = suspend ? now() : null;
  if (suspend) target.tokenVersion = (target.tokenVersion || 0) + 1; // kick live sessions
  audit(req.user.id, suspend ? 'user:suspend' : 'user:unsuspend', '@' + target.username);
  await persist();
  res.json({ ok: true, suspended: suspend, user: publicUser(target, req.user) });
}));
app.get('/api/admin/audit', auth, adminOnly, (req, res) => {
  const page = paginate([...(db.auditLog || [])], req, 50);
  res.json({ entries: page.items.map(e => ({ ...e, actor: publicUser(db.users.find(u => u.id === e.actorId), req.user) })),
    nextCursor: page.nextCursor, hasMore: page.hasMore });
});

// ---------------- comment likes ----------------
app.post('/api/comments/:id/like', auth, wrap(async (req, res) => {
  const comment = db.comments.find(c => c.id === req.params.id);
  if (!comment) return res.status(404).json({ error: 'Comment not found' });
  const post = db.posts.find(p => p.id === comment.postId);
  if (!post || !canInteractWithPost(req.user, post)) return res.status(404).json({ error: 'Comment not found' });
  if (!Array.isArray(db.commentLikes)) db.commentLikes = [];
  const idx = db.commentLikes.findIndex(l => l.commentId === comment.id && l.userId === req.user.id);
  let liked;
  if (idx >= 0) { db.commentLikes.splice(idx, 1); liked = false; }
  else { db.commentLikes.push({ commentId: comment.id, userId: req.user.id }); liked = true;
    notify(comment.authorId, req.user.id, 'like', post.id, 'liked your comment'); }
  await persist();
  res.json({ liked, likesCount: db.commentLikes.filter(l => l.commentId === comment.id).length });
}));

// ---------------- onboarding + close friends ----------------
const INTERESTS = ['Coding', 'Design', 'Photography', 'Travel', 'Music', 'Gaming', 'Fitness', 'Food', 'Tech', 'AI', 'Business', 'Study'];
app.get('/api/interests', (req, res) => res.json({ interests: INTERESTS }));
app.post('/api/me/onboarding', auth, wrap(async (req, res) => {
  const interests = (Array.isArray(req.body?.interests) ? req.body.interests : [])
    .filter(i => INTERESTS.includes(i)).slice(0, 8);
  req.user.interests = interests;
  const followIds = (Array.isArray(req.body?.followIds) ? req.body.followIds : []).slice(0, 20);
  for (const id of followIds) {
    const target = db.users.find(u => u.id === id);
    if (!target || target.id === req.user.id || isBlockedBetween(req.user, target)) continue;
    if (db.follows.some(f => f.followerId === req.user.id && f.followingId === target.id)) continue;
    ensureSettings(target);
    if (target.settings.privateAccount) {
      if (!(db.followRequests || []).some(r => r.fromId === req.user.id && r.toId === target.id)) {
        db.followRequests.push({ id: uid('fr'), fromId: req.user.id, toId: target.id, createdAt: now() });
        notify(target.id, req.user.id, 'followRequest', '', 'requested to follow you');
      }
    } else {
      db.follows.push({ followerId: req.user.id, followingId: target.id });
      notify(target.id, req.user.id, 'follow', '', 'started following you');
    }
  }
  req.user.onboarded = true;
  await persist();
  res.json({ ok: true, user: publicUser(req.user, req.user) });
}));
app.get('/api/me/close-friends', auth, (req, res) => {
  const st = ensureSettings(req.user);
  const following = db.follows.filter(f => f.followerId === req.user.id)
    .map(f => publicUser(db.users.find(u => u.id === f.followingId), req.user)).filter(Boolean);
  res.json({ closeFriendIds: st.closeFriendIds, following });
});
app.put('/api/me/close-friends', auth, wrap(async (req, res) => {
  const ids = (Array.isArray(req.body?.userIds) ? req.body.userIds : [])
    .filter(id => db.users.some(u => u.id === id && u.id !== req.user.id)).slice(0, 200);
  ensureSettings(req.user).closeFriendIds = [...new Set(ids)];
  await persist();
  res.json({ ok: true, closeFriendIds: req.user.settings.closeFriendIds });
}));

// ---------------- email verification / change / sessions ----------------
app.post('/api/auth/verify-email', wrap(async (req, res) => {
  const token = String(req.body?.token || '');
  if (!token) return res.status(400).json({ error: 'Verification link is missing or invalid' });
  const rec = (db.emailChanges || []).find(r => r.tokenHash === hashResetToken(token));
  if (!rec || new Date(rec.expiresAt).getTime() < Date.now()) {
    return res.status(400).json({ error: 'This verification link is invalid or has expired.' });
  }
  const user = db.users.find(u => u.id === rec.userId);
  if (!user) return res.status(400).json({ error: 'This verification link is invalid or has expired.' });
  if (rec.kind === 'change') {
    if (db.users.some(u => u.id !== user.id && u.email.toLowerCase() === rec.newEmail.toLowerCase())) {
      return res.status(409).json({ error: 'That email is already registered to another account.' });
    }
    user.email = rec.newEmail;
    user.tokenVersion = (user.tokenVersion || 0) + 1; // re-login with new email
  }
  user.emailVerified = true;
  db.emailChanges = db.emailChanges.filter(r => r.id !== rec.id);
  await persist();
  res.json({ ok: true, kind: rec.kind, message: rec.kind === 'change'
    ? 'Your email has been changed. Please log in again.' : 'Your email is verified. Welcome to CIRCLE.' });
}));
app.post('/api/me/resend-verification', auth, rateLimit({ windowMs: 3600e3, max: 5, key: userKey('verify') }), wrap(async (req, res) => {
  if (req.user.emailVerified) return res.json({ ok: true, message: 'Your email is already verified.' });
  const token = crypto.randomBytes(32).toString('base64url');
  db.emailChanges = (db.emailChanges || []).filter(r => !(r.userId === req.user.id && r.kind === 'verify'));
  db.emailChanges.push({ id: uid('ev'), userId: req.user.id, kind: 'verify', newEmail: req.user.email, tokenHash: hashResetToken(token), expiresAt: new Date(Date.now() + 24 * 3600e3).toISOString(), createdAt: now() });
  await persist();
  let emailed = false;
  try { emailed = await sendEmail(req.user.email, 'Verify your CIRCLE email',
    `<p><a href="${appBase(req)}/?verifyEmail=${token}">Verify your email address</a></p><p>This link expires in 24 hours.</p>`); } catch (e) { /* below */ }
  res.json({ ok: true, emailed, emailConfigured: emailConfigured(),
    message: emailed ? 'Verification email sent.' : 'Email delivery is not configured on the server yet, so the link could not be sent.' });
}));
app.post('/api/me/logout-all', auth, wrap(async (req, res) => {
  req.user.tokenVersion = (req.user.tokenVersion || 0) + 1;
  (db.sessions || []).forEach(x => { if (x.userId === req.user.id && x.id !== req.sessionId) x.revokedAt = now(); });
  const sess = await createSession(req, req.user);
  await persist();
  res.json({ ok: true, token: signToken(req.user, sess.id), message: 'All other sessions have been signed out.' });
}));

// ---------------- push notifications (Web Push) ----------------
// Keys come from VAPID_* env vars when set. Otherwise the server generates
// its own VAPID key pair once and stores it server-side (appmeta collection);
// only the public key is ever sent to browsers. No keys are hardcoded and
// none are ever returned by any endpoint except the public key.
let pushKeysCache = null;
async function ensurePushKeys() {
  if (process.env.VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY) {
    return { publicKey: process.env.VAPID_PUBLIC_KEY, privateKey: process.env.VAPID_PRIVATE_KEY,
      subject: process.env.VAPID_SUBJECT || 'mailto:admin@circle.local', source: 'env' };
  }
  if (pushKeysCache) return pushKeysCache;
  if (!db) return null;
  if (!Array.isArray(db.appmeta)) db.appmeta = [];
  let rec = db.appmeta.find(x => x.id === 'vapid');
  if (!rec) {
    try {
      const wp = require('web-push');
      const keys = wp.generateVAPIDKeys();
      rec = { id: 'vapid', publicKey: keys.publicKey, privateKey: keys.privateKey,
        subject: process.env.VAPID_SUBJECT || 'mailto:admin@circle.local', createdAt: now() };
      db.appmeta.push(rec);
      await persist();
    } catch (e) { console.error('VAPID generation failed:', e.message); return null; }
  }
  pushKeysCache = { publicKey: rec.publicKey, privateKey: rec.privateKey, subject: rec.subject, source: 'generated' };
  return pushKeysCache;
}
function pushConfigured() {
  return !!(process.env.VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY) ||
    !!pushKeysCache || !!((db && db.appmeta) || []).find(x => x.id === 'vapid');
}
let webpushLib = null, webpushKeyId = '';
async function getWebPush() {
  const keys = await ensurePushKeys();
  if (!keys) return null;
  const keyId = keys.publicKey.slice(0, 16);
  if (!webpushLib || webpushKeyId !== keyId) {
    try {
      webpushLib = require('web-push');
      webpushLib.setVapidDetails(keys.subject, keys.publicKey, keys.privateKey);
      webpushKeyId = keyId;
    } catch (e) { console.error('Web push unavailable:', e.message); webpushLib = null; }
  }
  return webpushLib;
}
async function sendPush(userId, payload) {
  const target = db && db.users.find(u => u.id === userId);
  if (target) { ensureSettings(target); if (target.settings.pushEnabled === false) return; }
  const wp = await getWebPush();
  if (!wp || !db) return;
  const subs = (db.pushSubscriptions || []).filter(x => x.userId === userId);
  let pruned = false;
  for (const sub of subs) {
    try { await wp.sendNotification(sub.subscription, JSON.stringify(payload)); }
    catch (e) {
      if (e.statusCode === 404 || e.statusCode === 410) {
        db.pushSubscriptions = db.pushSubscriptions.filter(x => x.id !== sub.id);
        pruned = true;
      }
    }
  }
  if (pruned) persist().catch(() => {});
}
app.get('/api/push/config', wrap(async (req, res) => {
  const keys = await ensurePushKeys();
  res.json({ enabled: !!keys, publicKey: keys ? keys.publicKey : null });
}));
app.post('/api/push/subscribe', auth, wrap(async (req, res) => {
  const keys = await ensurePushKeys();
  if (!keys) return res.status(503).json({ error: 'Push notifications are not available on the server yet.' });
  const subscription = req.body?.subscription;
  if (!subscription || !subscription.endpoint || !subscription.keys) return res.status(400).json({ error: 'Invalid push subscription' });
  db.pushSubscriptions = (db.pushSubscriptions || []).filter(x => !(x.userId === req.user.id && x.subscription.endpoint === subscription.endpoint));
  db.pushSubscriptions.push({ id: uid('push'), userId: req.user.id, subscription, createdAt: now() });
  ensureSettings(req.user).pushEnabled = true;
  await persist();
  res.json({ ok: true });
}));
app.delete('/api/push/subscribe', auth, wrap(async (req, res) => {
  const endpoint = String(req.body?.endpoint || '');
  db.pushSubscriptions = (db.pushSubscriptions || []).filter(x => !(x.userId === req.user.id && x.subscription.endpoint === endpoint));
  await persist();
  res.json({ ok: true });
}));
app.post('/api/push/test', auth, wrap(async (req, res) => {
  const subs = (db.pushSubscriptions || []).filter(x => x.userId === req.user.id);
  if (!subs.length) return res.status(400).json({ error: 'No push subscription on this account yet. Turn push on first.' });
  await sendPush(req.user.id, { title: 'CIRCLE', body: 'Push notifications are working.', url: '/' });
  res.json({ ok: true, devices: subs.length });
}));

// ---------------- DM reactions + group chats ----------------
app.post('/api/message-items/:id/react', auth, wrap(async (req, res) => {
  const msg = (db.messages || []).find(m => m.id === req.params.id);
  if (!msg) return res.status(404).json({ error: 'Message not found' });
  const participant = msg.fromId === req.user.id || msg.toId === req.user.id ||
    (msg.groupId && (db.groups || []).some(g => g.id === msg.groupId && g.memberIds.includes(req.user.id)));
  if (!participant) return res.status(404).json({ error: 'Message not found' });
  const emoji = String(req.body?.emoji || '').slice(0, 8);
  if (!['❤️','😂','😮','😢','👍','🔥'].includes(emoji)) return res.status(400).json({ error: 'Pick a reaction' });
  if (!Array.isArray(msg.reactions)) msg.reactions = [];
  const idx = msg.reactions.findIndex(r => r.userId === req.user.id);
  if (idx >= 0 && msg.reactions[idx].emoji === emoji) msg.reactions.splice(idx, 1);
  else if (idx >= 0) msg.reactions[idx].emoji = emoji;
  else msg.reactions.push({ userId: req.user.id, emoji });
  await persist();
  res.json({ message: publicMessage(msg, req.user) });
}));
app.post('/api/groups', auth, rateLimit({ windowMs: 3600e3, max: 30, key: userKey('group') }), wrap(async (req, res) => {
  const name = String(req.body?.name || '').trim().slice(0, 60);
  if (!name) return res.status(400).json({ error: 'Give your group a name' });
  const memberIds = [...new Set((Array.isArray(req.body?.memberIds) ? req.body.memberIds : [])
    .filter(id => id !== req.user.id && db.users.some(u => u.id === id && !u.suspended)))].slice(0, 50);
  if (!memberIds.length) return res.status(400).json({ error: 'Add at least one person to the group' });
  const group = { id: uid('g'), name, memberIds: [req.user.id, ...memberIds], createdBy: req.user.id, createdAt: now() };
  db.groups.push(group);
  for (const id of memberIds) notify(id, req.user.id, 'message', '', `added you to the group "${name}"`);
  await persist();
  res.status(201).json({ group: { id: group.id, name: group.name, memberIds: group.memberIds,
    members: group.memberIds.map(id => publicUser(db.users.find(u => u.id === id), req.user)).filter(Boolean) } });
}));
app.get('/api/groups/:id/messages', auth, wrap(async (req, res) => {
  const group = (db.groups || []).find(g => g.id === req.params.id);
  if (!group || !group.memberIds.includes(req.user.id)) return res.status(404).json({ error: 'Group not found' });
  let changed = false;
  for (const m of db.messages) {
    if (m.groupId === group.id && m.fromId !== req.user.id && !(m.readBy || []).includes(req.user.id)) {
      m.readBy = [...(m.readBy || []), req.user.id]; changed = true;
    }
  }
  if (changed) await persist();
  const messages = (db.messages || []).filter(m => m.groupId === group.id)
    .sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt))
    .map(m => publicMessage(m, req.user));
  res.json({ group: { id: group.id, name: group.name, memberIds: group.memberIds,
    members: group.memberIds.map(id => publicUser(db.users.find(u => u.id === id), req.user)).filter(Boolean) }, messages });
}));
app.post('/api/groups/:id/messages', auth, rateLimit({ windowMs: 10*60e3, max: 200, key: userKey('dm') }), wrap(async (req, res) => {
  const group = (db.groups || []).find(g => g.id === req.params.id);
  if (!group || !group.memberIds.includes(req.user.id)) return res.status(404).json({ error: 'Group not found' });
  const text = String(req.body?.text || '').trim().slice(0, 1000);
  const imageUrl = cleanImage(req.body?.imageUrl);
  if (imageUrl === null) return res.status(400).json({ error: 'Photo is invalid or too large. Try a smaller photo.' });
  if (!text && !imageUrl) return res.status(400).json({ error: 'Write a message first' });
  const replyTo = replySnapshot(req.body?.replyToId, m => m.groupId === group.id);
  const message = { id: uid('m'), fromId: req.user.id, toId: '', groupId: group.id,
    text: text || 'Photo', type: imageUrl ? 'photo' : 'text', imageUrl: imageUrl || '', audioUrl: '',
    duration: 0, reactions: [], replyTo, readBy: [req.user.id], read: false, createdAt: now() };
  db.messages.push(message);
  await persist();
  res.status(201).json({ message: publicMessage(message, req.user) });
}));


// ---------------- admin ----------------
app.get('/api/admin/stats', auth, adminOnly, (req, res) => {
  const dayAgo = Date.now() - 24 * 3600e3;
  res.json({
    stats: {
      users: db.users.length,
      posts: db.posts.length,
      comments: db.comments.length,
      likes: db.likes.length,
      follows: db.follows.length,
      stories: db.stories.length,
      newUsers24h: db.users.filter(u => new Date(u.createdAt).getTime() > dayAgo).length,
      newPosts24h: db.posts.filter(p => new Date(p.createdAt).getTime() > dayAgo).length,
      openReports: (db.reports || []).filter(r => r.status === 'open').length,
      suspendedUsers: db.users.filter(u => u.suspended).length,
      groups: (db.groups || []).length,
      pushEnabled: pushConfigured(),
      dbMode,
      permanent: dbMode === 'postgres'
    }
  });
});

app.get('/api/admin/users', auth, adminOnly, (req, res) => {
  const users = [...db.users].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
    .map(u => ({ ...publicUser(u, req.user), email: u.email }));
  res.json({ users });
});

app.get('/api/admin/posts', auth, adminOnly, (req, res) => {
  const page = paginate(sortedPosts(db.posts), req, 50);
  res.json({ posts: page.items.map(p => publicPost(p, req.user)), nextCursor: page.nextCursor, hasMore: page.hasMore, total: page.total });
});

app.delete('/api/admin/users/:id', auth, adminOnly, wrap(async (req, res) => {
  const target = db.users.find(u => u.id === req.params.id);
  if (!target) return res.status(404).json({ error: 'User not found' });
  if (target.role === 'admin') return res.status(400).json({ error: 'Admin account cannot be deleted' });
  const postIds = db.posts.filter(p => p.authorId === target.id).map(p => p.id);
  db.users = db.users.filter(u => u.id !== target.id);
  db.posts = db.posts.filter(p => p.authorId !== target.id);
  db.comments = db.comments.filter(c => c.authorId !== target.id && !postIds.includes(c.postId));
  db.likes = db.likes.filter(l => l.userId !== target.id && !postIds.includes(l.postId));
  db.follows = db.follows.filter(f => f.followerId !== target.id && f.followingId !== target.id);
  db.stories = db.stories.filter(s => s.authorId !== target.id);
  db.notifications = db.notifications.filter(n => n.userId !== target.id && n.actorId !== target.id);
  db.bookmarks = db.bookmarks.filter(b => b.userId !== target.id);
  db.messages = (db.messages || []).filter(m => m.fromId !== target.id && m.toId !== target.id);
  db.followRequests = (db.followRequests || []).filter(r => r.fromId !== target.id && r.toId !== target.id);
  db.reports = (db.reports || []).filter(r => r.reporterId !== target.id && r.targetOwnerId !== target.id);
  db.commentLikes = (db.commentLikes || []).filter(l => l.userId !== target.id);
  db.pushSubscriptions = (db.pushSubscriptions || []).filter(x => x.userId !== target.id);
  db.emailChanges = (db.emailChanges || []).filter(x => x.userId !== target.id);
  db.groups = (db.groups || []).map(g => ({ ...g, memberIds: g.memberIds.filter(id => id !== target.id) })).filter(g => g.memberIds.length > 1);
  await persist();
  res.json({ ok: true });
}));

// ---------------- chunked video upload (bigger videos, real progress) ----------------
// A single request body dies at the serverless ~4.5MB limit, which capped
// gallery videos at 3MB. Chunked upload sends the file in ~1.5MB pieces and
// assembles it server-side, so videos up to 25MB upload reliably with honest
// per-chunk progress. Media still lives in the database (no external storage
// keys are configured); that limit is stated in the UI/report.
const UPLOAD_MAX = 25 * 1024 * 1024;
const UPLOAD_CHUNK = 1536000; // bytes per chunk (base64 stays ~2MB per request)
function discardUpload(uploadId) {
  db.uploads = (db.uploads || []).filter(u => u.id !== uploadId);
  db.uploadchunks = (db.uploadchunks || []).filter(c => c.uploadId !== uploadId);
}
function assembleUpload(user, uploadId) {
  const up = (db.uploads || []).find(u => u.id === uploadId && u.userId === user.id);
  if (!up) return null;
  const chunks = (db.uploadchunks || []).filter(c => c.uploadId === uploadId)
    .sort((a, b) => a.index - b.index);
  if (chunks.length !== up.totalChunks) return null;
  const parts = [];
  for (let i = 0; i < up.totalChunks; i++) {
    if (!chunks[i] || chunks[i].index !== i) return null;
    parts.push(Buffer.from(chunks[i].data, 'base64'));
  }
  const buf = Buffer.concat(parts);
  if (buf.length !== up.size) return null;
  const kind = up.mime === 'video/webm' ? 'webm' : 'mp4';
  const head = 'data:' + up.mime + ';base64,' + buf.subarray(0, 64).toString('base64');
  if (!dataUriMagicOk(head, kind)) return null;
  return { id: up.id, dataUrl: 'data:' + up.mime + ';base64,' + buf.toString('base64') };
}
app.post('/api/uploads/init', auth, rateLimit({ windowMs: 10*60e3, max: 30, key: userKey('upload') }), wrap(async (req, res) => {
  const size = Math.round(Number(req.body?.size) || 0);
  const mime = String(req.body?.mime || '').toLowerCase();
  if (!['video/mp4','video/webm','video/quicktime','video/x-m4v','video/3gpp'].includes(mime)) {
    return res.status(400).json({ error: 'Only MP4, MOV or WebM videos can be uploaded.' });
  }
  if (!size || size > UPLOAD_MAX) return res.status(400).json({ error: 'Videos must be under 25 MB. Trim the video or lower its quality, then try again.' });
  // Drop this user's stale unfinished uploads (older than 2 hours).
  const stale = (db.uploads || []).filter(u => u.userId === req.user.id && Date.now() - new Date(u.createdAt).getTime() > 2 * 3600e3);
  stale.forEach(u => discardUpload(u.id));
  const totalChunks = Math.ceil(size / UPLOAD_CHUNK);
  const up = { id: uid('up'), userId: req.user.id, name: String(req.body?.name || 'Video').slice(0, 120),
    mime, size, totalChunks, createdAt: now() };
  if (!Array.isArray(db.uploads)) db.uploads = [];
  db.uploads.push(up);
  await persist();
  res.status(201).json({ uploadId: up.id, chunkSize: UPLOAD_CHUNK, totalChunks, maxBytes: UPLOAD_MAX });
}));
app.post('/api/uploads/:id/chunk', auth, rateLimit({ windowMs: 10*60e3, max: 600, key: userKey('chunk') }), wrap(async (req, res) => {
  const up = (db.uploads || []).find(u => u.id === req.params.id && u.userId === req.user.id);
  if (!up) return res.status(404).json({ error: 'Upload not found. Please choose the video again.' });
  const index = Math.round(Number(req.body?.index));
  const data = String(req.body?.data || '');
  if (!(index >= 0 && index < up.totalChunks)) return res.status(400).json({ error: 'Invalid upload chunk.' });
  if (!/^[A-Za-z0-9+/=]+$/.test(data) || data.length > 2200000) return res.status(400).json({ error: 'Invalid upload chunk.' });
  if (!Array.isArray(db.uploadchunks)) db.uploadchunks = [];
  db.uploadchunks = db.uploadchunks.filter(c => !(c.uploadId === up.id && c.index === index));
  db.uploadchunks.push({ id: up.id + ':' + index, uploadId: up.id, userId: req.user.id, index, data, createdAt: now() });
  await persist();
  const received = db.uploadchunks.filter(c => c.uploadId === up.id).length;
  res.json({ ok: true, received, totalChunks: up.totalChunks });
}));
app.delete('/api/uploads/:id', auth, wrap(async (req, res) => {
  const up = (db.uploads || []).find(u => u.id === req.params.id && u.userId === req.user.id);
  if (up) { discardUpload(up.id); await persist(); }
  res.json({ ok: true });
}));

// ---------------- story poll / question ----------------
app.post('/api/stories/:id/vote', auth, wrap(async (req, res) => {
  const story = db.stories.find(x => x.id === req.params.id);
  if (!story || !story.poll || !canViewStory(req.user, story)) return res.status(404).json({ error: 'Story poll not found' });
  const idx = Math.round(Number(req.body?.option));
  if (!(idx >= 0 && idx < story.poll.options.length)) return res.status(400).json({ error: 'Pick an option' });
  if (!story.poll.votes || typeof story.poll.votes !== 'object') story.poll.votes = {};
  story.poll.votes[req.user.id] = idx;
  await persist();
  const counts = story.poll.options.map((_, i) => Object.values(story.poll.votes).filter(v => v === i).length);
  res.json({ ok: true, counts, myVote: idx, totalVotes: Object.keys(story.poll.votes).length });
}));
app.post('/api/stories/:id/answer', auth, rateLimit({ windowMs: 10*60e3, max: 60, key: userKey('dm') }), wrap(async (req, res) => {
  const story = db.stories.find(x => x.id === req.params.id);
  if (!story || !story.question || !canViewStory(req.user, story)) return res.status(404).json({ error: 'Story question not found' });
  if (story.authorId === req.user.id) return res.status(400).json({ error: 'This is your own story question' });
  const answer = String(req.body?.answer || '').trim().slice(0, 500);
  if (!answer) return res.status(400).json({ error: 'Write an answer first' });
  const message = { id: uid('m'), fromId: req.user.id, toId: story.authorId,
    text: 'Story question: “' + story.question.prompt + '”\nAnswer: ' + answer,
    type: 'text', audioUrl: '', imageUrl: '', duration: 0, reactions: [], replyTo: null, read: false, createdAt: now() };
  db.messages.push(message);
  notify(story.authorId, req.user.id, 'message', '', 'answered your story question');
  await persist();
  res.status(201).json({ ok: true, message: publicMessage(message, req.user) });
}));

// ---------------- chat edit / delete / pin ----------------
function findOwnMessage(req) {
  const msg = (db.messages || []).find(m => m.id === req.params.id);
  if (!msg || msg.fromId !== req.user.id) return null;
  return msg;
}
app.put('/api/message-items/:id', auth, wrap(async (req, res) => {
  const msg = findOwnMessage(req);
  if (!msg) return res.status(404).json({ error: 'Message not found' });
  if (msg.deleted) return res.status(400).json({ error: 'Deleted messages cannot be edited' });
  if (msg.type !== 'text') return res.status(400).json({ error: 'Only text messages can be edited' });
  if (Date.now() - new Date(msg.createdAt).getTime() > 15 * 60e3) {
    return res.status(400).json({ error: 'Messages can only be edited within 15 minutes.' });
  }
  const text = String(req.body?.text || '').trim().slice(0, 1000);
  if (!text) return res.status(400).json({ error: 'Write a message first' });
  msg.text = text; msg.editedAt = now();
  await persist();
  res.json({ message: publicMessage(msg, req.user) });
}));
app.delete('/api/message-items/:id', auth, wrap(async (req, res) => {
  const msg = findOwnMessage(req);
  if (!msg) return res.status(404).json({ error: 'Message not found' });
  msg.deleted = true; msg.text = ''; msg.imageUrl = ''; msg.audioUrl = ''; msg.type = 'text';
  await persist();
  res.json({ message: publicMessage(msg, req.user) });
}));

// ---------------- account: 2FA, sessions, data export ----------------
app.post('/api/auth/2fa/verify', rateLimit({ windowMs: 15*60e3, max: 15, key: ipKey('2fa') }), wrap(async (req, res) => {
  const user = readTempToken(req.body?.tempToken);
  if (!user) return res.status(401).json({ error: 'That sign-in step expired. Please log in again.' });
  if (user.suspended) return res.status(403).json({ error: 'This account has been suspended by the CIRCLE admin.' });
  const code = String(req.body?.code || '').trim();
  let ok = verifyTotp(user, code);
  if (!ok && Array.isArray(user.recoveryCodeHashes)) {
    const hash = hashResetToken(code.toUpperCase().replace(/[^A-Z0-9]/g, ''));
    const idx = user.recoveryCodeHashes.indexOf(hash);
    if (idx >= 0) { user.recoveryCodeHashes.splice(idx, 1); ok = true; }
  }
  if (!ok) return res.status(401).json({ error: 'That code is not correct. Try the next code from your authenticator app.' });
  const sess = await createSession(req, user);
  await persist();
  res.json({ token: signToken(user, sess.id), user: publicUser(user, user) });
}));
app.post('/api/me/2fa/setup', auth, wrap(async (req, res) => {
  if (!verifyPassword(String(req.body?.password || ''), req.user.password)) {
    return res.status(401).json({ error: 'Enter your current password to set up two-factor authentication.' });
  }
  if (req.user.totpEnabled) return res.status(400).json({ error: 'Two-factor authentication is already on. Turn it off first to set it up again.' });
  const secret = base32Encode(crypto.randomBytes(20));
  req.user.totpPendingSecret = secret;
  await persist();
  const label = encodeURIComponent('CIRCLE:' + req.user.username);
  res.json({ secret, otpauthUrl: `otpauth://totp/${label}?secret=${secret}&issuer=CIRCLE&digits=6&period=30`,
    message: 'Add this setup key in your authenticator app, then enter the 6-digit code to turn it on.' });
}));
app.post('/api/me/2fa/enable', auth, wrap(async (req, res) => {
  const secret = req.user.totpPendingSecret;
  if (!secret) return res.status(400).json({ error: 'Start two-factor setup first.' });
  const probe = { totpSecret: secret };
  if (!verifyTotp(probe, req.body?.code)) return res.status(401).json({ error: 'That code is not correct. Check your authenticator app and try again.' });
  req.user.totpSecret = secret;
  req.user.totpPendingSecret = '';
  req.user.totpEnabled = true;
  const recoveryCodes = Array.from({ length: 8 }, () =>
    crypto.randomBytes(5).toString('hex').toUpperCase().replace(/(.{5})/, '$1-'));
  req.user.recoveryCodeHashes = recoveryCodes.map(c => hashResetToken(c.replace(/[^A-Z0-9]/g, '')));
  await persist();
  res.json({ ok: true, recoveryCodes,
    message: 'Two-factor authentication is on. Save these recovery codes somewhere safe — each works once.' });
}));
app.post('/api/me/2fa/disable', auth, wrap(async (req, res) => {
  if (!verifyPassword(String(req.body?.password || ''), req.user.password)) {
    return res.status(401).json({ error: 'Enter your current password to turn off two-factor authentication.' });
  }
  if (req.user.totpEnabled && !verifyTotp(req.user, req.body?.code)) {
    return res.status(401).json({ error: 'Enter a current authenticator code to turn it off.' });
  }
  req.user.totpEnabled = false; req.user.totpSecret = ''; req.user.totpPendingSecret = '';
  req.user.recoveryCodeHashes = [];
  await persist();
  res.json({ ok: true });
}));
app.get('/api/me/sessions', auth, (req, res) => {
  const sessions = (db.sessions || []).filter(x => x.userId === req.user.id && !x.revokedAt)
    .sort((a, b) => new Date(b.lastSeenAt || b.createdAt) - new Date(a.lastSeenAt || a.createdAt))
    .map(x => ({ id: x.id, device: x.device, createdAt: x.createdAt, lastSeenAt: x.lastSeenAt,
      current: x.id === req.sessionId }));
  res.json({ sessions });
});
app.delete('/api/me/sessions/:id', auth, wrap(async (req, res) => {
  const sess = (db.sessions || []).find(x => x.id === req.params.id && x.userId === req.user.id);
  if (!sess) return res.status(404).json({ error: 'Session not found' });
  sess.revokedAt = now();
  await persist();
  res.json({ ok: true, current: sess.id === req.sessionId });
}));
app.get('/api/me/export', auth, (req, res) => {
  const u = req.user;
  const data = {
    exportedAt: now(), app: 'CIRCLE',
    profile: { id: u.id, name: u.name, username: u.username, email: u.email, bio: u.bio || '',
      location: u.location || '', website: u.website || '', createdAt: u.createdAt,
      emailVerified: !!u.emailVerified, twoFactorEnabled: !!u.totpEnabled },
    settings: ensureSettings(u),
    posts: sortedPosts(db.posts.filter(p => p.authorId === u.id)).map(p => publicPost(p, u)),
    stories: db.stories.filter(s => s.authorId === u.id)
      .map(s => ({ id: s.id, caption: s.caption || '', audience: s.audience, createdAt: s.createdAt })),
    messages: (db.messages || []).filter(m => m.fromId === u.id || m.toId === u.id ||
      (m.groupId && (db.groups || []).some(g => g.id === m.groupId && g.memberIds.includes(u.id))))
      .map(m => publicMessage(m, u)),
    notifications: db.notifications.filter(n => n.userId === u.id),
    followers: db.follows.filter(f => f.followingId === u.id).map(f => f.followerId),
    following: db.follows.filter(f => f.followerId === u.id).map(f => f.followingId),
    bookmarks: db.bookmarks.filter(b => b.userId === u.id).map(b => b.postId),
    sessions: (db.sessions || []).filter(x => x.userId === u.id)
      .map(x => ({ device: x.device, createdAt: x.createdAt, lastSeenAt: x.lastSeenAt, revokedAt: x.revokedAt }))
  };
  res.setHeader('Content-Disposition', 'attachment; filename="circle-my-data.json"');
  res.json(data);
});

// ---------------- v6.3 enhancements: collab, views, creator, shop, live,
// events, communities, AMA, birthdays, memories, suggestions ----------------
app.post('/api/posts/:id/collab', auth, wrap(async (req, res) => {
  const post = db.posts.find(p => p.id === req.params.id);
  if (!post || !post.collab || post.collab.userId !== req.user.id) return res.status(404).json({ error: 'Collaboration invite not found' });
  post.collab.status = req.body?.accept ? 'accepted' : 'declined';
  if (req.body?.accept) notify(post.authorId, req.user.id, 'collab', post.id, 'accepted your collaboration invite');
  await persist();
  res.json({ post: publicPost(post, req.user) });
}));
app.post('/api/posts/:id/vote', auth, wrap(async (req, res) => {
  const post = db.posts.find(p => p.id === req.params.id);
  if (!post || !post.poll || !canInteractWithPost(req.user, post)) return res.status(404).json({ error: 'Poll not found' });
  const idx = Math.round(Number(req.body?.option));
  if (!(idx >= 0 && idx < post.poll.options.length)) return res.status(400).json({ error: 'Pick an option' });
  if (!post.poll.votes || typeof post.poll.votes !== 'object') post.poll.votes = {};
  post.poll.votes[req.user.id] = idx;
  await persist();
  res.json({ post: publicPost(post, req.user) });
}));
app.post('/api/posts/:id/view', auth, wrap(async (req, res) => {
  const post = db.posts.find(p => p.id === req.params.id);
  if (!post || !canInteractWithPost(req.user, post)) return res.status(404).json({ error: 'Post not found' });
  if (post.authorId === req.user.id) return res.json({ ok: true, counted: false });
  if (!Array.isArray(db.postviews)) db.postviews = [];
  // One counted view per person per post per day — real reach, not refresh spam.
  const day = new Date().toISOString().slice(0, 10);
  const exists = db.postviews.some(v => v.postId === post.id && v.userId === req.user.id && v.day === day);
  if (!exists) { db.postviews.push({ id: uid('pv'), postId: post.id, userId: req.user.id, day, createdAt: now() }); await persist(); }
  res.json({ ok: true, counted: !exists,
    viewsCount: db.postviews.filter(v => v.postId === post.id).length });
}));
app.get('/api/me/creator', auth, (req, res) => {
  const mine = db.posts.filter(p => p.authorId === req.user.id && isPublished(p));
  const myIds = new Set(mine.map(p => p.id));
  const views = (db.postviews || []).filter(v => myIds.has(v.postId));
  const days = [];
  for (let i = 13; i >= 0; i--) {
    const d = new Date(Date.now() - i * 86400e3);
    const key = d.toISOString().slice(0, 10);
    days.push({ day: key,
      views: views.filter(v => v.day === key).length,
      posts: mine.filter(p => String(p.createdAt).slice(0, 10) === key).length,
      followers: db.follows.filter(f => f.followingId === req.user.id && f.createdAt && String(f.createdAt).slice(0, 10) === key).length });
  }
  res.json({
    posts: mine.length,
    totalViews: views.length,
    uniqueViewers: new Set(views.map(v => v.userId)).size,
    likes: db.likes.filter(l => myIds.has(l.postId)).length,
    comments: db.comments.filter(c => myIds.has(c.postId)).length,
    followers: db.follows.filter(f => f.followingId === req.user.id).length,
    following: db.follows.filter(f => f.followerId === req.user.id).length,
    topPosts: [...mine].map(p => ({ id: p.id, content: (p.content || '').slice(0, 80),
        views: views.filter(v => v.postId === p.id).length,
        likes: db.likes.filter(l => l.postId === p.id).length,
        comments: db.comments.filter(c => c.postId === p.id).length }))
      .sort((a, b) => b.views - a.views).slice(0, 5),
    days
  });
});
app.get('/api/me/memories', auth, (req, res) => {
  const today = new Date();
  const mmdd = String(today.getMonth() + 1).padStart(2, '0') + '-' + String(today.getDate()).padStart(2, '0');
  const memories = sortedPosts(db.posts.filter(p => p.authorId === req.user.id && isPublished(p) &&
    String(p.createdAt).slice(5, 10) === mmdd &&
    new Date(p.createdAt).getFullYear() < today.getFullYear()))
    .map(p => publicPost(p, req.user));
  res.json({ memories });
});
app.get('/api/me/birthdays', auth, (req, res) => {
  const followingIds = new Set(db.follows.filter(f => f.followerId === req.user.id).map(f => f.followingId));
  const fmt = d => String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const today = fmt(new Date()), tomorrow = fmt(new Date(Date.now() + 86400e3));
  const list = db.users.filter(u => followingIds.has(u.id) && u.birthday && u.showBirthday !== false &&
    (u.birthday === today || u.birthday === tomorrow))
    .map(u => ({ user: publicUser(u, req.user), when: u.birthday === today ? 'today' : 'tomorrow' }));
  res.json({ birthdays: list });
});
app.get('/api/me/scheduled-stories', auth, (req, res) => {
  const stories = db.stories.filter(s => s.authorId === req.user.id && s.publishAt && new Date(s.publishAt).getTime() > Date.now())
    .map(s => ({ id: s.id, caption: s.caption || '', publishAt: s.publishAt, audience: s.audience }));
  res.json({ stories });
});
app.post('/api/admin/users/:id/verified', auth, adminOnly, wrap(async (req, res) => {
  const target = db.users.find(u => u.id === req.params.id);
  if (!target) return res.status(404).json({ error: 'User not found' });
  target.verified = !!req.body?.verified;
  await persist();
  res.json({ user: publicUser(target, req.user) });
}));
// Smart caption / reply suggestions: template + real trending-hashtag data.
// Honest label — no vision model runs here.
app.post('/api/suggest/caption', auth, (req, res) => {
  const hint = String(req.body?.hint || '').toLowerCase();
  const counts = {};
  for (const p of db.posts.filter(isPublished)) {
    for (const m of p.content.matchAll(/#(\w+)/g)) counts[m[1]] = (counts[m[1]] || 0) + 1;
  }
  const trending = Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([t]) => '#' + t);
  const mood = req.body?.mood || '';
  const templates = {
    bright: ['Sunshine, good vibes and a brand new day.', 'Bright days, brighter plans.'],
    calm: ['Slow moments, clear mind.', 'Peace looks good on today.'],
    bold: ['New energy. Same circle, bigger dreams.', 'Stepping out with confidence today.'],
    nature: ['Nature always knows how to reset the mind.', 'Fresh air and open skies.'],
    food: ['Good food, good people, good day.', 'Today tasted amazing.'],
    work: ['Building, learning, shipping — one day at a time.', 'Work in progress, progress in work.']
  };
  const pool = templates[mood] || ['A moment worth sharing with my circle.', 'New post, same circle — tell me what you think.'];
  const keywordTags = hint.split(/[^a-z0-9]+/).filter(w => w.length > 3).slice(0, 3).map(w => '#' + w);
  const tags = [...new Set([...keywordTags, ...trending])].slice(0, 6).join(' ');
  res.json({ suggestions: pool.map(t => (t + ' ' + tags).trim()), trending });
});
app.post('/api/suggest/replies', auth, (req, res) => {
  const text = String(req.body?.text || '').toLowerCase();
  let replies = ['Thank you so much!', 'Really appreciate that.', 'Glad you liked it!'];
  if (text.includes('?')) replies = ['Great question — let me share more soon.', 'Yes, exactly!', 'Good point, thanks for asking.'];
  else if (/nice|great|awesome|love|beautiful|amazing/.test(text)) replies = ['Thank you! Means a lot.', 'So glad you liked it!', 'You made my day, thank you.'];
  else if (/how|tutorial|teach|learn/.test(text)) replies = ['I will make a detailed post on this soon.', 'Start small and stay consistent — happy to help.'];
  res.json({ replies });
});
// Shop: product posts + order requests (DM to seller; no payment processing).
function publicProduct(prod, viewer) {
  const seller = db.users.find(u => u.id === prod.sellerId);
  return { id: prod.id, title: prod.title, description: prod.description || '', price: prod.price,
    currency: prod.currency || 'PKR', imageUrl: mediaRef(prod.imageUrl, `/api/media/product/${prod.id}/image`),
    seller: seller ? publicUser(seller, viewer) : null, createdAt: prod.createdAt, isMine: !!(viewer && viewer.id === prod.sellerId) };
}
app.get('/api/shop', optionalAuth, (req, res) => {
  const products = [...(db.products || [])].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
    .slice(0, 60).map(p => publicProduct(p, req.user)).filter(p => p.seller);
  res.json({ products });
});
app.post('/api/shop', auth, rateLimit({ windowMs: 3600e3, max: 30, key: userKey('shop') }), wrap(async (req, res) => {
  const title = String(req.body?.title || '').trim().slice(0, 90);
  const price = Math.round(Number(req.body?.price) || 0);
  if (!title) return res.status(400).json({ error: 'Give your product a title' });
  if (!price || price < 1 || price > 100000000) return res.status(400).json({ error: 'Enter a valid price' });
  const imageUrl = cleanImage(req.body?.imageUrl);
  if (imageUrl === null) return res.status(400).json({ error: 'Product photo is invalid or too large' });
  const prod = { id: uid('prod'), sellerId: req.user.id, title,
    description: String(req.body?.description || '').trim().slice(0, 500), price,
    currency: ['PKR','USD','EUR','GBP'].includes(req.body?.currency) ? req.body.currency : 'PKR',
    imageUrl: imageUrl || '', createdAt: now() };
  if (!Array.isArray(db.products)) db.products = [];
  db.products.push(prod);
  await persist();
  res.status(201).json({ product: publicProduct(prod, req.user) });
}));
app.delete('/api/shop/:id', auth, wrap(async (req, res) => {
  const prod = (db.products || []).find(p => p.id === req.params.id);
  if (!prod) return res.status(404).json({ error: 'Product not found' });
  if (prod.sellerId !== req.user.id && req.user.role !== 'admin') return res.status(403).json({ error: 'Not allowed' });
  db.products = db.products.filter(p => p.id !== prod.id);
  await persist();
  res.json({ ok: true });
}));
app.post('/api/shop/:id/order', auth, rateLimit({ windowMs: 3600e3, max: 30, key: userKey('order') }), wrap(async (req, res) => {
  const prod = (db.products || []).find(p => p.id === req.params.id);
  if (!prod) return res.status(404).json({ error: 'Product not found' });
  if (prod.sellerId === req.user.id) return res.status(400).json({ error: 'This is your own product' });
  const note = String(req.body?.note || '').trim().slice(0, 300);
  const order = { id: uid('ord'), productId: prod.id, buyerId: req.user.id, sellerId: prod.sellerId,
    note, status: 'requested', createdAt: now() };
  if (!Array.isArray(db.orders)) db.orders = [];
  db.orders.push(order);
  db.messages.push({ id: uid('m'), fromId: req.user.id, toId: prod.sellerId,
    text: 'Order request: ' + prod.title + ' (' + prod.currency + ' ' + prod.price.toLocaleString() + ')' + (note ? '\n' + note : ''),
    type: 'text', audioUrl: '', imageUrl: '', duration: 0, reactions: [], replyTo: null, read: false, createdAt: now() });
  notify(prod.sellerId, req.user.id, 'message', '', 'sent an order request for ' + prod.title);
  await persist();
  res.status(201).json({ ok: true, order });
}));
// Events with RSVP.
function publicEvent(ev, viewer) {
  const host = db.users.find(u => u.id === ev.hostId);
  return { id: ev.id, title: ev.title, description: ev.description || '', place: ev.place || '',
    startsAt: ev.startsAt, host: host ? publicUser(host, viewer) : null,
    yesCount: Object.values(ev.rsvps || {}).filter(v => v === 'yes').length,
    noCount: Object.values(ev.rsvps || {}).filter(v => v === 'no').length,
    myRsvp: viewer && ev.rsvps ? (ev.rsvps[viewer.id] || null) : null, createdAt: ev.createdAt };
}
app.get('/api/events', optionalAuth, (req, res) => {
  const events = [...(db.events || [])].filter(e => new Date(e.startsAt).getTime() > Date.now() - 86400e3)
    .sort((a, b) => new Date(a.startsAt) - new Date(b.startsAt)).slice(0, 50)
    .map(e => publicEvent(e, req.user)).filter(e => e.host);
  res.json({ events });
});
app.post('/api/events', auth, rateLimit({ windowMs: 3600e3, max: 20, key: userKey('event') }), wrap(async (req, res) => {
  const title = String(req.body?.title || '').trim().slice(0, 100);
  const t = new Date(req.body?.startsAt || '').getTime();
  if (!title) return res.status(400).json({ error: 'Give your event a title' });
  if (!t || t <= Date.now()) return res.status(400).json({ error: 'Pick a future date and time' });
  const ev = { id: uid('ev'), hostId: req.user.id, title,
    description: String(req.body?.description || '').trim().slice(0, 500),
    place: String(req.body?.place || '').trim().slice(0, 120),
    startsAt: new Date(t).toISOString(), rsvps: { [req.user.id]: 'yes' }, createdAt: now() };
  if (!Array.isArray(db.events)) db.events = [];
  db.events.push(ev);
  await persist();
  res.status(201).json({ event: publicEvent(ev, req.user) });
}));
app.post('/api/events/:id/rsvp', auth, wrap(async (req, res) => {
  const ev = (db.events || []).find(e => e.id === req.params.id);
  if (!ev) return res.status(404).json({ error: 'Event not found' });
  const answer = ['yes','no'].includes(req.body?.answer) ? req.body.answer : null;
  if (!answer) return res.status(400).json({ error: 'Choose yes or no' });
  if (!ev.rsvps || typeof ev.rsvps !== 'object') ev.rsvps = {};
  ev.rsvps[req.user.id] = answer;
  await persist();
  res.json({ event: publicEvent(ev, req.user) });
}));
// Communities (topic groups with their own posts).
function publicCommunity(c, viewer) {
  return { id: c.id, name: c.name, topic: c.topic || '', description: c.description || '',
    membersCount: c.memberIds.length, isMember: !!(viewer && c.memberIds.includes(viewer.id)),
    createdBy: c.createdBy, createdAt: c.createdAt,
    postsCount: db.posts.filter(p => p.communityId === c.id && isPublished(p)).length };
}
app.get('/api/communities', optionalAuth, (req, res) => {
  res.json({ communities: (db.communities || []).map(c => publicCommunity(c, req.user)) });
});
app.post('/api/communities', auth, rateLimit({ windowMs: 3600e3, max: 10, key: userKey('community') }), wrap(async (req, res) => {
  const name = String(req.body?.name || '').trim().slice(0, 70);
  if (!name) return res.status(400).json({ error: 'Give your community a name' });
  const comm = { id: uid('comm'), name, topic: String(req.body?.topic || '').trim().slice(0, 50),
    description: String(req.body?.description || '').trim().slice(0, 300),
    memberIds: [req.user.id], createdBy: req.user.id, createdAt: now() };
  if (!Array.isArray(db.communities)) db.communities = [];
  db.communities.push(comm);
  await persist();
  res.status(201).json({ community: publicCommunity(comm, req.user) });
}));
app.post('/api/communities/:id/join', auth, wrap(async (req, res) => {
  const comm = (db.communities || []).find(c => c.id === req.params.id);
  if (!comm) return res.status(404).json({ error: 'Community not found' });
  const idx = comm.memberIds.indexOf(req.user.id);
  if (idx >= 0) comm.memberIds.splice(idx, 1); else comm.memberIds.push(req.user.id);
  await persist();
  res.json({ community: publicCommunity(comm, req.user) });
}));
app.get('/api/communities/:id/posts', optionalAuth, (req, res) => {
  const comm = (db.communities || []).find(c => c.id === req.params.id);
  if (!comm) return res.status(404).json({ error: 'Community not found' });
  const posts = sortedPosts(db.posts.filter(p => p.communityId === comm.id && isPublished(p) &&
    canViewContent(req.user, db.users.find(u => u.id === p.authorId)))).slice(0, 50)
    .map(p => publicPost(p, req.user));
  res.json({ community: publicCommunity(comm, req.user), posts });
});
// AMA / question sessions.
app.get('/api/ama/:username', optionalAuth, (req, res) => {
  const host = db.users.find(u => u.username === String(req.params.username).toLowerCase());
  if (!host) return res.status(404).json({ error: 'User not found' });
  const questions = [...(db.ama || [])].filter(q => q.hostId === host.id)
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)).slice(0, 50)
    .map(q => ({ id: q.id, question: q.question, answer: q.answer || '',
      asker: publicUser(db.users.find(u => u.id === q.askerId), req.user), createdAt: q.createdAt }));
  res.json({ host: publicUser(host, req.user), questions });
});
app.post('/api/ama/:username', auth, rateLimit({ windowMs: 3600e3, max: 30, key: userKey('ama') }), wrap(async (req, res) => {
  const host = db.users.find(u => u.username === String(req.params.username).toLowerCase());
  if (!host) return res.status(404).json({ error: 'User not found' });
  if (host.id === req.user.id) return res.status(400).json({ error: 'You cannot ask yourself' });
  const question = String(req.body?.question || '').trim().slice(0, 300);
  if (!question) return res.status(400).json({ error: 'Write a question first' });
  const q = { id: uid('ama'), hostId: host.id, askerId: req.user.id, question, answer: '', createdAt: now() };
  if (!Array.isArray(db.ama)) db.ama = [];
  db.ama.push(q);
  notify(host.id, req.user.id, 'mention', '', 'asked you a question');
  await persist();
  res.status(201).json({ ok: true, question: q });
}));
app.post('/api/ama/questions/:id/answer', auth, wrap(async (req, res) => {
  const q = (db.ama || []).find(x => x.id === req.params.id);
  if (!q || q.hostId !== req.user.id) return res.status(404).json({ error: 'Question not found' });
  const answer = String(req.body?.answer || '').trim().slice(0, 1000);
  if (!answer) return res.status(400).json({ error: 'Write an answer first' });
  q.answer = answer;
  // The answer also becomes a feed post so followers see it.
  const post = { id: uid('p'), authorId: req.user.id,
    content: 'Q: ' + q.question + '\nA: ' + answer, imageUrl: '', images: [], type: 'post',
    videoUrl: '', aspect: 'original', status: 'published', scheduledAt: null, location: '', createdAt: now() };
  db.posts.push(post);
  notify(q.askerId, req.user.id, 'mention', post.id, 'answered your question');
  await persist();
  res.json({ ok: true, post: publicPost(post, req.user) });
}));
// Live rooms: WebRTC 1-to-many via polling signaling (small audiences).
// Honest limit: serverless polling + direct peer connections suit a handful
// of viewers, not a broadcast platform. Comments/presence are real.
function publicLive(live, viewer) {
  const host = db.users.find(u => u.id === live.hostId);
  return { id: live.id, title: live.title, status: live.status, startedAt: live.startedAt,
    endedAt: live.endedAt || null, host: host ? publicUser(host, viewer) : null,
    viewersCount: (live.viewers || []).filter(v => Date.now() - new Date(v.lastSeenAt).getTime() < 30000).length,
    comments: (live.comments || []).slice(-60).map(c => ({ id: c.id, text: c.text, createdAt: c.createdAt,
      author: publicUser(db.users.find(u => u.id === c.authorId), viewer) })),
    isHost: !!(viewer && viewer.id === live.hostId) };
}
app.get('/api/live-rooms', optionalAuth, (req, res) => {
  const rooms = (db.lives || []).filter(l => l.status === 'live' &&
    Date.now() - new Date(l.startedAt).getTime() < 4 * 3600e3)
    .map(l => publicLive(l, req.user)).filter(r => r.host);
  res.json({ rooms });
});
app.post('/api/live-rooms', auth, rateLimit({ windowMs: 3600e3, max: 10, key: userKey('live') }), wrap(async (req, res) => {
  const title = String(req.body?.title || '').trim().slice(0, 100) || 'Live on CIRCLE';
  (db.lives || []).forEach(l => { if (l.hostId === req.user.id && l.status === 'live') { l.status = 'ended'; l.endedAt = now(); } });
  const live = { id: uid('live'), hostId: req.user.id, title, status: 'live',
    startedAt: now(), endedAt: null, viewers: [], comments: [], signals: {} };
  if (!Array.isArray(db.lives)) db.lives = [];
  db.lives.push(live);
  db.follows.filter(f => f.followingId === req.user.id).slice(0, 100)
    .forEach(f => notify(f.followerId, req.user.id, 'live', '', 'is live now: ' + title));
  await persist();
  res.status(201).json({ room: publicLive(live, req.user) });
}));
app.get('/api/live-rooms/:id', auth, (req, res) => {
  const live = (db.lives || []).find(l => l.id === req.params.id);
  if (!live) return res.status(404).json({ error: 'Live room not found' });
  if (live.hostId !== req.user.id && live.status === 'live') {
    if (!Array.isArray(live.viewers)) live.viewers = [];
    const v = live.viewers.find(x => x.userId === req.user.id);
    if (v) v.lastSeenAt = now(); else live.viewers.push({ userId: req.user.id, lastSeenAt: now() });
  }
  const signal = (live.signals || {})[req.user.id] || null;
  res.json({ room: publicLive(live, req.user), signal,
    pendingViewers: live.hostId === req.user.id
      ? Object.entries(live.signals || {}).filter(([, s]) => s.wantsJoin && !s.offer).map(([userId]) => userId)
      : [],
    hostSignals: live.hostId === req.user.id ? (live.signals || {}) : null });
});
app.post('/api/live-rooms/:id/signal', auth, wrap(async (req, res) => {
  const live = (db.lives || []).find(l => l.id === req.params.id);
  if (!live || live.status !== 'live') return res.status(404).json({ error: 'Live room not found' });
  if (!live.signals || typeof live.signals !== 'object') live.signals = {};
  const kind = String(req.body?.kind || '');
  if (req.user.id === live.hostId) {
    const viewerId = String(req.body?.viewerId || '');
    if (!viewerId) return res.status(400).json({ error: 'Viewer missing' });
    const sig = live.signals[viewerId] || (live.signals[viewerId] = {});
    if (kind === 'offer') sig.offer = req.body.offer;
    if (kind === 'ice' && req.body.candidate) { sig.hostIce = sig.hostIce || []; sig.hostIce.push(req.body.candidate); }
  } else {
    const sig = live.signals[req.user.id] || (live.signals[req.user.id] = {});
    if (kind === 'join') sig.wantsJoin = true;
    if (kind === 'answer') sig.answer = req.body.answer;
    if (kind === 'ice' && req.body.candidate) { sig.viewerIce = sig.viewerIce || []; sig.viewerIce.push(req.body.candidate); }
  }
  await persist();
  res.json({ ok: true });
}));
app.post('/api/live-rooms/:id/comment', auth, rateLimit({ windowMs: 60e3, max: 60, key: userKey('livecomment') }), wrap(async (req, res) => {
  const live = (db.lives || []).find(l => l.id === req.params.id);
  if (!live) return res.status(404).json({ error: 'Live room not found' });
  const text = String(req.body?.text || '').trim().slice(0, 300);
  if (!text) return res.status(400).json({ error: 'Write a comment first' });
  if (!Array.isArray(live.comments)) live.comments = [];
  live.comments.push({ id: uid('lc'), authorId: req.user.id, text, createdAt: now() });
  await persist();
  res.status(201).json({ room: publicLive(live, req.user) });
}));
app.post('/api/live-rooms/:id/end', auth, wrap(async (req, res) => {
  const live = (db.lives || []).find(l => l.id === req.params.id);
  if (!live || live.hostId !== req.user.id) return res.status(404).json({ error: 'Live room not found' });
  live.status = 'ended'; live.endedAt = now(); live.signals = {};
  await persist();
  res.json({ ok: true });
}));


app.get('/api/health', (req, res) => res.json({ ok: true, app: 'CIRCLE', version: '6.3.0', database: dbMode }));

app.use((err, req, res, next) => {
  if (err && err.type === 'entity.too.large') return res.status(413).json({ error: 'Upload is too large' });
  if (err instanceof SyntaxError) return res.status(400).json({ error: 'Invalid request data' });
  console.error(err); return res.status(500).json({ error: 'Server error. Please try again.' });
});
app.get('*', (req, res) => {
  if (req.path.startsWith('/api/')) return res.status(404).json({ error: 'API route not found' });
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

if (require.main === module) {
  ready.then(() => app.listen(PORT, () =>
    console.log(`CIRCLE running at http://localhost:${PORT} (db: ${dbMode})`)));
}
module.exports = app;
