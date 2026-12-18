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
  res.setHeader('Content-Security-Policy', "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data: https:; media-src 'self' data: https: blob:; connect-src 'self'; frame-ancestors 'none'; object-src 'none'; base-uri 'self'; form-action 'self'");
  next();
});
// Simple in-memory rate limiter (per instance; blunts brute-force/spam bursts).
const rateBuckets = new Map();
function rateLimit({ windowMs, max, key }) {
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
app.use(express.static(path.join(__dirname, 'public')));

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
    { id: 'u_admin', name: 'Haris Khan', username: 'hariskhan', email: 'hariskhangamer4@gmail.com', password: adminPw, role: 'admin', bio: 'Founder of CIRCLE. Full Stack Developer building web apps, AI products and CodeWithHaris.', location: 'Quetta, Pakistan', website: 'https://github.com/hariskhan123786', avatarColor: '#e4572e', avatarUrl: img('photo-1507003211169-0a1dd7228f2d', 400), coverUrl: img('photo-1497366216548-37526070297c', 1600), verified: true, createdAt: hoursAgo(720) },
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
  return { users, posts, comments, likes, follows, stories, notifications, bookmarks: [], messages, calls: [], passwordResets: [] };
}

// ---------------- data layer (Postgres via DATABASE_URL, else JSON) ----------------
const COLLECTIONS = ['users', 'posts', 'comments', 'likes', 'follows', 'stories', 'notifications', 'bookmarks', 'messages', 'calls', 'passwordResets'];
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
        max: 3
      });
      for (const name of COLLECTIONS) {
        await pool.query(
          `CREATE TABLE IF NOT EXISTS social_${name} (id TEXT PRIMARY KEY, data JSONB NOT NULL)`
        );
      }
      await pool.query(
        'CREATE TABLE IF NOT EXISTS social_meta (key TEXT PRIMARY KEY, value TEXT)'
      );
      const counts = {};
      db = {};
      for (const name of COLLECTIONS) {
        const { rows } = await pool.query(`SELECT data FROM social_${name}`);
        db[name] = rows.map(r => r.data);
        counts[name] = rows.length;
      }
      dbMode = 'postgres';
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
function persist() { const run = persistQueue.then(() => persistNow(), () => persistNow()); persistQueue = run.catch(() => {}); return run; }
async function persistNow() {
  if (pool) {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      for (const name of COLLECTIONS) {
        await client.query(`DELETE FROM social_${name}`);
        if (db[name].length) {
          const ids = db[name].map(row => String(row.id || `${row.postId || row.followerId || 'row'}:${row.userId || row.followingId || Math.random()}`));
          const rows = db[name].map(row => JSON.stringify(row));
          await client.query(
            `INSERT INTO social_${name} (id, data) SELECT * FROM unnest($1::text[], $2::jsonb[]) ON CONFLICT (id) DO UPDATE SET data = EXCLUDED.data`,
            [ids, rows]
          );
        }
      }
      await client.query(
        "INSERT INTO social_meta (key, value) VALUES ('updated_at', $1) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value",
        [now()]
      );
      await client.query('COMMIT');
    } catch (err) {
      await client.query('ROLLBACK').catch(() => {});
      throw err;
    } finally {
      client.release();
    }
    return;
  }
  fs.mkdirSync(path.dirname(DB_FILE), { recursive: true });
  const tmp = DB_FILE + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(db, null, 2));
  fs.renameSync(tmp, DB_FILE);
}

const ready = initDb().then(async () => {
  if (!Array.isArray(db.messages)) db.messages = [];
  if (!Array.isArray(db.calls)) db.calls = [];
  if (!Array.isArray(db.passwordResets)) db.passwordResets = [];
  for (const u of db.users) ensureSettings(u);
  for (const st of db.stories) { if (!Array.isArray(st.views)) st.views = []; if (!Array.isArray(st.likes)) st.likes = []; }
  const adm = db.users.find(u => u.email && u.email.toLowerCase() === 'hariskhangamer4@gmail.com');
  if (adm && adm.role !== 'admin') { adm.role = 'admin'; await persist(); }
});
app.use('/api', async (req, res, next) => {
  try { await ready; next(); }
  catch (err) { console.error(err); res.status(500).json({ error: 'Server error. Please try again.' }); }
});

// ---------------- auth ----------------
function signToken(user) {
  const payload = Buffer.from(JSON.stringify({ sub: user.id, username: user.username, tv: user.tokenVersion || 0, exp: Date.now() + 7 * 24 * 3600e3 })).toString('base64url');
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
  if ((data.tv || 0) !== (req.user.tokenVersion || 0)) return res.status(401).json({ error: 'Session expired, login again' });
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
function cleanImage(v) {
  const x = String(v || '').trim();
  if (!x) return '';
  if (/^https?:\/\//i.test(x) && x.length <= 1000) return x;
  const im = x.match(/^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/);
  if (im && x.length <= 2200000 && dataUriMagicOk(x, im[1] === 'jpg' ? 'jpeg' : im[1])) return x;
  return null;
}
function cleanVideo(v) {
  const x = String(v || '').trim();
  if (!x) return '';
  if (/^https?:\/\/.+\.(mp4|webm|mov)(\?.*)?$/i.test(x) && x.length <= 1000) return x;
  const vm = x.match(/^data:video\/(mp4|webm|quicktime);base64,[A-Za-z0-9+/=]+$/);
  if (vm && x.length <= 5600000 && dataUriMagicOk(x, vm[1] === 'webm' ? 'webm' : 'mp4')) return x;
  return null;
}
function cleanAudio(v) {
  const x = String(v || '').trim();
  if (!x) return '';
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
function publicUser(u, viewer) {
  if (!u) return null;
  return {
    id: u.id, name: u.name, username: u.username, bio: u.bio || '', location: u.location || '',
    website: u.website || '', avatarColor: u.avatarColor || '#e4572e',
    avatarUrl: u.avatarUrl || '', coverUrl: u.coverUrl || '',
    verified: !!u.verified, role: u.role || 'user', createdAt: u.createdAt,
    email: viewer && viewer.id === u.id ? u.email : undefined,
    followersCount: db.follows.filter(f => f.followingId === u.id).length,
    followingCount: db.follows.filter(f => f.followerId === u.id).length,
    postsCount: db.posts.filter(p => p.authorId === u.id && isPublished(p)).length,
    highlights: Array.isArray(u.highlights) ? u.highlights : [],
    isFollowing: viewer ? db.follows.some(f => f.followerId === viewer.id && f.followingId === u.id) : false,
    isMe: viewer ? viewer.id === u.id : false,
    online: isOnline(u),
    privateAccount: !!(u.settings && u.settings.privateAccount),
    settings: viewer && viewer.id === u.id ? ensureSettings(u) : undefined
  };
}
function publicPost(p, viewer) {
  return {
    id: p.id, content: p.content, imageUrl: p.imageUrl || '', images: (Array.isArray(p.images) && p.images.length) ? p.images : (p.imageUrl ? [p.imageUrl] : []), type: p.type || 'post', videoUrl: p.videoUrl || '', location: p.location || '', status: isPublished(p) ? 'published' : (p.status || 'published'), scheduledAt: p.scheduledAt || null, createdAt: p.createdAt,
    author: publicUser(db.users.find(u => u.id === p.authorId), viewer),
    likesCount: db.likes.filter(l => l.postId === p.id).length,
    commentsCount: db.comments.filter(c => c.postId === p.id).length,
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
  db.notifications.unshift({ id: uid('n'), userId, actorId, type, postId: postId || '', text, read: false, createdAt: now() });
}
const DEFAULT_SETTINGS = () => ({
  privateAccount: false, showOnline: true, allowMessages: 'everyone',
  theme: 'dark', language: 'en',
  notifications: { like: true, comment: true, follow: true, message: true },
  blockedUserIds: []
});
function ensureSettings(u) {
  if (!u.settings || typeof u.settings !== 'object') u.settings = DEFAULT_SETTINGS();
  const d = DEFAULT_SETTINGS();
  for (const k of Object.keys(d)) if (u.settings[k] === undefined) u.settings[k] = d[k];
  if (!u.settings.notifications) u.settings.notifications = d.notifications;
  if (!Array.isArray(u.settings.blockedUserIds)) u.settings.blockedUserIds = [];
  return u.settings;
}
const presence = new Map(); // userId -> last heartbeat ms (live polling presence)
const typing = new Map();   // `${fromId}:${toId}` -> expiry ms
function isOnline(u) {
  if (!u) return false;
  ensureSettings(u);
  if (!u.settings.showOnline) return false;
  const t = presence.get(u.id);
  return !!t && (Date.now() - t < 20000);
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
    avatarUrl: '', coverUrl: img('photo-1497366216548-37526070297c', 1600), verified: false, settings: DEFAULT_SETTINGS(), createdAt: now()
  };
  db.users.push(user);
  await persist();
  res.status(201).json({ token: signToken(user), user: publicUser(user, user) });
}));

app.post('/api/auth/login', rateLimit({ windowMs: 15*60e3, max: 15, key: (req) => 'login:' + (req.ip || '') + ':' + String((req.body||{}).identifier||'').toLowerCase().slice(0,80) }), wrap(async (req, res) => {
  const { identifier, password } = req.body || {};
  const id = String(identifier || '').trim().toLowerCase();
  const user = db.users.find(u => u.email.toLowerCase() === id || u.username === id);
  if (!user) verifyPassword(String(password || ''), DUMMY_HASH); // equalise timing
  if (!user || !verifyPassword(String(password || ''), user.password)) {
    return res.status(401).json({ error: 'Invalid email/username or password' });
  }
  res.json({ token: signToken(user), user: publicUser(user, user) });
}));

// ---------------- forgot / reset password ----------------
// Secure token flow backed by the Supabase Postgres database (social_passwordResets).
// Email delivery uses Resend when RESEND_API_KEY + EMAIL_FROM are configured.
const resetAttempts = new Map();
function hashResetToken(token) { return crypto.createHash('sha256').update(String(token)).digest('hex'); }
async function sendResetEmail(to, resetUrl) {
  const key = process.env.RESEND_API_KEY, from = process.env.EMAIL_FROM;
  if (!key || !from) return false;
  const r = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from, to: [to], subject: 'Reset your CIRCLE password',
      html: `<p>We received a request to reset your CIRCLE password.</p><p><a href="${resetUrl}">Reset your password</a></p><p>This link expires in 30 minutes. If you did not request this, ignore this email.</p>` })
  });
  if (!r.ok) throw new Error('Email delivery failed');
  return true;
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
  const base = (process.env.APP_URL || (IS_VERCEL ? 'https://circle-social-snowy.vercel.app' : `${req.protocol}://${req.get('host')}`)).replace(/\/$/, ''); // never trust Host header for reset links in production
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
  if (b.privateAccount !== undefined) st.privateAccount = !!b.privateAccount;
  if (b.showOnline !== undefined) st.showOnline = !!b.showOnline;
  if (b.allowMessages !== undefined) {
    if (!['everyone','followers','nobody'].includes(b.allowMessages)) return res.status(400).json({ error: 'Invalid message setting' });
    st.allowMessages = b.allowMessages;
  }
  if (b.theme !== undefined) { if (!['dark','light'].includes(b.theme)) return res.status(400).json({ error: 'Invalid theme' }); st.theme = b.theme; }
  if (b.language !== undefined) st.language = String(b.language).slice(0, 10);
  if (b.notifications && typeof b.notifications === 'object') {
    for (const k of ['like','comment','follow','message']) if (b.notifications[k] !== undefined) st.notifications[k] = !!b.notifications[k];
  }
  if (b.username !== undefined) {
    const uname = String(b.username).trim().toLowerCase().replace(/[^a-z0-9_]/g, '');
    if (uname.length < 3) return res.status(400).json({ error: 'Username must be at least 3 characters' });
    if (db.users.some(u => u.id !== req.user.id && u.username === uname)) return res.status(409).json({ error: 'Username already taken' });
    req.user.username = uname;
  }
  if (b.email !== undefined) {
    const email = String(b.email).trim();
    if (!/^\S+@\S+\.\S+$/.test(email)) return res.status(400).json({ error: 'Enter a valid email address' });
    if (db.users.some(u => u.id !== req.user.id && u.email.toLowerCase() === email.toLowerCase())) return res.status(409).json({ error: 'Email already registered' });
    req.user.email = email;
  }
  await persist();
  res.json({ settings: st, user: publicUser(req.user, req.user) });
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
    db.follows = db.follows.filter(f => !(f.followerId === req.user.id && f.followingId === target.id) && !(f.followerId === target.id && f.followingId === req.user.id)); }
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
  await persist();
  res.json({ ok: true });
}));
// live presence + polling sync (real-time feel without websockets on serverless)
app.post('/api/presence', auth, (req, res) => { presence.set(req.user.id, Date.now()); res.json({ ok: true }); });
app.get('/api/live', auth, (req, res) => {
  presence.set(req.user.id, Date.now());
  const since = Number(req.query.since || 0);
  const threadId = String(req.query.thread || '');
  let threadMessages = [];
  let typingNow = false;
  if (threadId) {
    threadMessages = (db.messages || []).filter(m =>
      ((m.fromId === req.user.id && m.toId === threadId) || (m.fromId === threadId && m.toId === req.user.id)) &&
      new Date(m.createdAt).getTime() > since);
    const exp = typing.get(`${threadId}:${req.user.id}`);
    typingNow = !!exp && exp > Date.now();
  }
  const other = threadId ? db.users.find(u => u.id === threadId) : null;
  res.json({
    serverTime: Date.now(),
    unreadNotifications: db.notifications.filter(n => n.userId === req.user.id && !n.read).length,
    unreadMessages: (db.messages || []).filter(m => m.toId === req.user.id && !m.read).length,
    threadMessages, typing: typingNow, otherOnline: other ? isOnline(other) : false
  });
});
app.post('/api/messages/:userId/typing', auth, (req, res) => {
  typing.set(`${req.user.id}:${req.params.userId}`, Date.now() + 4000);
  presence.set(req.user.id, Date.now());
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
  const list = db.users.filter(u => u.id !== req.user.id && u.role !== 'admin' &&
    !db.follows.some(f => f.followerId === req.user.id && f.followingId === u.id));
  res.json({ users: list.slice(0, 5).map(u => publicUser(u, req.user)) });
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
  const posts = canSee ? sortedPosts(db.posts.filter(p => p.authorId === user.id && (isPublished(p) || (req.user && req.user.id === user.id)))).map(p => publicPost(p, req.user)) : [];
  const followers = db.follows.filter(f => f.followingId === user.id)
    .map(f => publicUser(db.users.find(u => u.id === f.followerId), req.user)).filter(Boolean);
  const following = db.follows.filter(f => f.followerId === user.id)
    .map(f => publicUser(db.users.find(u => u.id === f.followingId), req.user)).filter(Boolean);
  res.json({ user: publicUser(user, req.user), posts, followers, following, privateLocked: !canSee });
});

app.post('/api/users/:id/follow', auth, wrap(async (req, res) => {
  const target = db.users.find(u => u.id === req.params.id);
  if (!target) return res.status(404).json({ error: 'User not found' });
  if (target.id === req.user.id) return res.status(400).json({ error: 'You cannot follow yourself' });
  if (isBlockedBetween(req.user, target)) return res.status(403).json({ error: 'Unavailable with this user' });
  const idx = db.follows.findIndex(f => f.followerId === req.user.id && f.followingId === target.id);
  let following;
  if (idx >= 0) { db.follows.splice(idx, 1); following = false; }
  else {
    db.follows.push({ followerId: req.user.id, followingId: target.id });
    following = true;
    notify(target.id, req.user.id, 'follow', '', 'started following you');
  }
  await persist();
  res.json({ following, user: publicUser(target, req.user) });
}));

// ---------------- posts / likes / comments / bookmarks ----------------
app.get('/api/feed', optionalAuth, (req, res) => {
  let list = db.posts.filter(p => isPublished(p) && canViewContent(req.user, db.users.find(u => u.id === p.authorId)));
  if (req.query.scope === 'following') {
    if (!req.user) return res.status(401).json({ error: 'Login required' });
    const ids = db.follows.filter(f => f.followerId === req.user.id).map(f => f.followingId);
    list = list.filter(p => ids.includes(p.authorId) || p.authorId === req.user.id);
  }
  res.json({ posts: sortedPosts(list).map(p => publicPost(p, req.user)) });
});

app.post('/api/posts', auth, rateLimit({ windowMs: 10*60e3, max: 60, key: userKey('create') }), wrap(async (req, res) => {
  const content = String(req.body?.content || '').trim();
  const images = cleanImages(req.body?.images, req.body?.imageUrl);
  const type = req.body?.type === 'reel' ? 'reel' : 'post';
  const videoUrl = cleanVideo(req.body?.videoUrl);
  const status = ['draft','scheduled'].includes(req.body?.status) ? req.body.status : 'published';
  let scheduledAt = null;
  if (status === 'scheduled') {
    const t = new Date(req.body?.scheduledAt || '').getTime();
    if (!t || t <= Date.now()) return res.status(400).json({ error: 'Pick a future date/time to schedule this post' });
    scheduledAt = new Date(t).toISOString();
  }
  if (images === null) return res.status(400).json({ error: 'A photo is invalid or too large. Try smaller photos.' });
  if (videoUrl === null) return res.status(400).json({ error: 'Video is invalid or too large (max about 4MB from gallery, or a direct MP4/WebM link)' });
  if (type === 'reel' && !videoUrl && status === 'published') return res.status(400).json({ error: 'Add a video from your gallery or a video link for your reel' });
  if (!content && !images.length && !videoUrl) return res.status(400).json({ error: 'Write something or add a photo' });
  if (content.length > 1000) return res.status(400).json({ error: 'Post is too long (max 1000 characters)' });
  const post = { id: uid(type === 'reel' ? 'r' : 'p'), authorId: req.user.id, content, imageUrl: images[0] || '', images, type, videoUrl, status, scheduledAt, location: String(req.body?.location || '').trim().slice(0, 80), createdAt: now() };
  db.posts.push(post);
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
  const posts = sortedPosts(db.posts.filter(p => isPublished(p) && re.test(p.content) && canViewContent(req.user, db.users.find(u => u.id === p.authorId)))).map(p => publicPost(p, req.user));
  res.json({ tag, count: posts.length, posts });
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
  res.json({ posts: sortedPosts(db.posts.filter(p => p.type === 'reel' && isPublished(p) && canViewContent(req.user, db.users.find(u => u.id === p.authorId)))).map(p => publicPost(p, req.user)) });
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
  const posts = sortedPosts(db.posts.filter(p => ids.includes(p.id) && canInteractWithPost(req.user, p))).map(p => publicPost(p, req.user));
  res.json({ posts });
});

app.get('/api/posts/:id/comments', optionalAuth, (req, res) => {
  const post = db.posts.find(p => p.id === req.params.id);
  if (!post || !canInteractWithPost(req.user, post)) return res.status(404).json({ error: 'Post not found' });
  const comments = db.comments.filter(c => c.postId === post.id)
    .sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt))
    .map(c => ({
      id: c.id, content: c.content, createdAt: c.createdAt,
      author: publicUser(db.users.find(u => u.id === c.authorId), req.user),
      isMine: req.user ? req.user.id === c.authorId : false
    }));
  res.json({ comments });
});

app.post('/api/posts/:id/comments', auth, rateLimit({ windowMs: 10*60e3, max: 120, key: userKey('comment') }), wrap(async (req, res) => {
  const post = db.posts.find(p => p.id === req.params.id);
  if (!post || !canInteractWithPost(req.user, post)) return res.status(404).json({ error: 'Post not found' });
  const content = String(req.body?.content || '').trim();
  if (!content) return res.status(400).json({ error: 'Comment is required' });
  if (content.length > 500) return res.status(400).json({ error: 'Comment is too long (max 500 characters)' });
  const comment = { id: uid('c'), postId: post.id, authorId: req.user.id, content, createdAt: now() };
  db.comments.push(comment);
  notify(post.authorId, req.user.id, 'comment', post.id, 'commented on your post');
  await persist();
  res.status(201).json({
    comment: { id: comment.id, content, createdAt: comment.createdAt, author: publicUser(req.user, req.user), isMine: true },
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
  db.comments = db.comments.filter(c => c.id !== comment.id);
  await persist();
  res.json({ ok: true });
}));

// ---------------- stories ----------------
app.get('/api/stories', optionalAuth, (req, res) => {
  const dayAgo = Date.now() - 24 * 3600e3;
  const fresh = db.stories.filter(s => new Date(s.createdAt).getTime() > dayAgo && canViewContent(req.user, db.users.find(u => u.id === s.authorId)));
  const groups = {};
  for (const s of fresh) {
    if (!groups[s.authorId]) groups[s.authorId] = [];
    groups[s.authorId].push(s);
  }
  const stories = Object.entries(groups).map(([authorId, items]) => ({
    author: publicUser(db.users.find(u => u.id === authorId), req.user),
    items: items.sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt))
      .map(s => ({ id: s.id, imageUrl: s.imageUrl, caption: s.caption || '', filter: s.filter || 'none', sticker: s.sticker || '', stickerText: s.stickerText || '', createdAt: s.createdAt, viewsCount: (s.views||[]).length, likesCount: (s.likes||[]).length, viewedByMe: req.user ? (s.views||[]).includes(req.user.id) : false, likedByMe: req.user ? (s.likes||[]).includes(req.user.id) : false }))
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
  const story = { id: uid('s'), authorId: req.user.id, imageUrl, caption, filter, sticker, stickerText, views: [], likes: [], createdAt: now() };
  db.stories.push(story);
  await persist();
  res.status(201).json({ story });
}));

app.post('/api/stories/:id/view', auth, wrap(async (req, res) => {
  const story = db.stories.find(s => s.id === req.params.id);
  if (!story || !canViewContent(req.user, db.users.find(u => u.id === story.authorId))) return res.status(404).json({ error: 'Story not found' });
  if (!Array.isArray(story.views)) story.views = [];
  if (story.authorId !== req.user.id && !story.views.includes(req.user.id)) { story.views.push(req.user.id); await persist(); }
  res.json({ viewsCount: story.views.length });
}));
app.post('/api/stories/:id/like', auth, wrap(async (req, res) => {
  const story = db.stories.find(s => s.id === req.params.id);
  if (!story || !canViewContent(req.user, db.users.find(u => u.id === story.authorId))) return res.status(404).json({ error: 'Story not found' });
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
    .sort((a,b) => new Date(b.last.createdAt) - new Date(a.last.createdAt));
  res.json({ conversations, unread: mine.filter(m => m.toId === req.user.id && !m.read).length });
});
app.get('/api/messages/:userId', auth, wrap(async (req, res) => {
  const other = db.users.find(u => u.id === req.params.userId);
  if (!other) return res.status(404).json({ error: 'User not found' });
  let changed = false;
  for (const m of db.messages) if (m.fromId === other.id && m.toId === req.user.id && !m.read) { m.read = true; changed = true; }
  if (changed) await persist();
  const messages = db.messages.filter(m =>
    (m.fromId === req.user.id && m.toId === other.id) || (m.fromId === other.id && m.toId === req.user.id))
    .sort((a,b) => new Date(a.createdAt) - new Date(b.createdAt));
  res.json({ user: publicUser(other, req.user), messages });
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
  if (!text && !audioUrl) return res.status(400).json({ error: 'Write a message first' });
  const duration = Math.min(300, Math.max(0, Number(req.body?.duration) || 0));
  const message = { id: uid('m'), fromId: req.user.id, toId: other.id, text: text || 'Voice message', type: audioUrl ? 'voice' : 'text', audioUrl: audioUrl || '', duration, read: false, createdAt: now() };
  db.messages.push(message);
  notify(other.id, req.user.id, 'message', '', 'sent you a message');
  await persist();
  res.status(201).json({ message });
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
  const list = db.notifications.filter(n => n.userId === req.user.id)
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)).slice(0, 50)
    .map(n => ({
      id: n.id, type: n.type, text: n.text, postId: n.postId, read: n.read, createdAt: n.createdAt,
      actor: publicUser(db.users.find(u => u.id === n.actorId), req.user)
    }));
  res.json({ notifications: list, unread: list.filter(n => !n.read).length });
});

app.post('/api/notifications/read', auth, wrap(async (req, res) => {
  db.notifications.forEach(n => { if (n.userId === req.user.id) n.read = true; });
  await persist();
  res.json({ ok: true });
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
  res.json({ posts: sortedPosts(db.posts).map(p => publicPost(p, req.user)) });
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
  await persist();
  res.json({ ok: true });
}));

app.get('/api/health', (req, res) => res.json({ ok: true, app: 'CIRCLE', version: '5.1.0' }));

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
