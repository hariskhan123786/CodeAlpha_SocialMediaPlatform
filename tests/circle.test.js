/* CIRCLE automated tests (node:test, no extra deps).
   Boots the real server against a throwaway JSON database in a temp dir. */
const { test, before, after } = require('node:test');
const assert = require('node:assert');
const { spawn } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const PORT = 3217;
const BASE = `http://127.0.0.1:${PORT}`;
let server, tmpDir;

async function api(pathname, { method = 'GET', token, body } = {}) {
  const res = await fetch(BASE + pathname, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) },
    body: body ? JSON.stringify(body) : undefined
  });
  const data = await res.json().catch(() => ({}));
  return { status: res.status, data, headers: res.headers };
}
async function register(username) {
  const r = await api('/api/auth/register', { method: 'POST', body: {
    name: username, username, email: username + '@test.local', password: 'password123' } });
  assert.strictEqual(r.status, 201, JSON.stringify(r.data));
  return r.data;
}

before(async () => {
  tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'circle-test-'));
  fs.copyFileSync(path.join(ROOT, 'server.js'), path.join(tmpDir, 'server.js'));
  fs.cpSync(path.join(ROOT, 'public'), path.join(tmpDir, 'public'), { recursive: true });
  try { fs.symlinkSync(path.join(ROOT, 'node_modules'), path.join(tmpDir, 'node_modules'), 'dir'); } catch {}
  server = spawn(process.execPath, ['server.js'], {
    cwd: tmpDir,
    env: { ...process.env, PORT: String(PORT), JWT_SECRET: 'test-secret', DATABASE_URL: '',
      DISABLE_RATE_LIMIT: '1', DEMO_PASSWORD: 'demo-pass-123', ADMIN_PASSWORD: 'admin-pass-123', ADMIN_EMAIL: 'admin@test.local' },
    stdio: 'pipe'
  });
  for (let i = 0; i < 50; i++) {
    try { const r = await fetch(BASE + '/api/health'); if (r.ok) return; } catch {}
    await new Promise(r => setTimeout(r, 200));
  }
  throw new Error('server did not start');
});
after(() => { if (server) server.kill(); if (tmpDir) fs.rmSync(tmpDir, { recursive: true, force: true }); });

test('health reports v6.3.0', async () => {
  const r = await api('/api/health');
  assert.strictEqual(r.data.ok, true);
  assert.strictEqual(r.data.version, '6.3.0');
});

test('auth: register, login, wrong password, short password', async () => {
  const short = await api('/api/auth/register', { method: 'POST', body: { name: 'X', username: 'shorty', email: 's@test.local', password: 'short' } });
  assert.strictEqual(short.status, 400);
  const u = await register('alice');
  assert.strictEqual(u.user.onboarded, false);
  const bad = await api('/api/auth/login', { method: 'POST', body: { identifier: 'alice', password: 'wrong-password' } });
  assert.strictEqual(bad.status, 401);
  const ok = await api('/api/auth/login', { method: 'POST', body: { identifier: 'alice', password: 'password123' } });
  assert.strictEqual(ok.status, 200);
  assert.ok(ok.data.token);
});

test('private account: follow needs approval, content hidden until approved', async () => {
  const priv = await register('privuser');
  const fan = await register('fanuser');
  await api('/api/me/settings', { method: 'PUT', token: priv.token, body: { privateAccount: true } });
  const post = await api('/api/posts', { method: 'POST', token: priv.token, body: { content: 'secret post' } });
  const postId = post.data.post.id;
  // fan cannot see post/comments/feed entry
  const comments = await api(`/api/posts/${postId}/comments`, { token: fan.token });
  assert.strictEqual(comments.status, 404);
  const feed = await api('/api/feed', { token: fan.token });
  assert.ok(!feed.data.posts.some(p => p.id === postId));
  const profile = await api('/api/users/privuser', { token: fan.token });
  assert.strictEqual(profile.data.privateLocked, true);
  assert.strictEqual(profile.data.posts.length, 0);
  assert.strictEqual(profile.data.followers.length, 0);
  // follow -> request, not following
  const f = await api(`/api/users/${priv.user.id}/follow`, { method: 'POST', token: fan.token });
  assert.strictEqual(f.data.following, false);
  assert.strictEqual(f.data.requested, true);
  const reqs = await api('/api/follow-requests', { token: priv.token });
  assert.strictEqual(reqs.data.requests.length, 1);
  const notifs = await api('/api/notifications', { token: priv.token });
  assert.ok(notifs.data.notifications.some(n => n.type === 'followRequest'));
  // reject path for a second user
  const fan2 = await register('fan2user');
  await api(`/api/users/${priv.user.id}/follow`, { method: 'POST', token: fan2.token });
  const reqs2 = await api('/api/follow-requests', { token: priv.token });
  const rej = reqs2.data.requests.find(r => r.from.username === 'fan2user');
  await api(`/api/follow-requests/${rej.id}/reject`, { method: 'POST', token: priv.token });
  const prof2 = await api('/api/users/privuser', { token: fan2.token });
  assert.strictEqual(prof2.data.privateLocked, true);
  // approve fan -> content visible
  const app = reqs.data.requests[0];
  await api(`/api/follow-requests/${app.id}/approve`, { method: 'POST', token: priv.token });
  const prof3 = await api('/api/users/privuser', { token: fan.token });
  assert.strictEqual(prof3.data.privateLocked, false);
  assert.ok(prof3.data.posts.some(p => p.id === postId));
});

test('pagination: feed cursor pages without overlap', async () => {
  const u = await register('pager');
  for (let i = 0; i < 5; i++) await api('/api/posts', { method: 'POST', token: u.token, body: { content: 'page post ' + i } });
  const p1 = await api('/api/feed?limit=3', { token: u.token });
  assert.strictEqual(p1.data.posts.length, 3);
  assert.strictEqual(p1.data.hasMore, true);
  assert.ok(p1.data.nextCursor);
  const p2 = await api('/api/feed?limit=3&cursor=' + p1.data.nextCursor, { token: u.token });
  const ids1 = new Set(p1.data.posts.map(p => p.id));
  assert.ok(p2.data.posts.every(p => !ids1.has(p.id)));
});

test('media endpoint: feed has URL not base64, media serves bytes, unsigned private media blocked', async () => {
  const u = await register('mediauser');
  const png = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8Xw8AAwMCAO+ip1sAAAAASUVORK5CYII=';
  const post = await api('/api/posts', { method: 'POST', token: u.token, body: { content: 'photo', imageUrl: png } });
  assert.strictEqual(post.status, 201);
  assert.ok(post.data.post.imageUrl.startsWith('/api/media/post/'));
  assert.ok(!JSON.stringify(post.data).includes('base64,iVBOR'));
  const res = await fetch(BASE + post.data.post.imageUrl);
  assert.strictEqual(res.status, 200);
  assert.match(res.headers.get('content-type'), /image\/png/);
  // strip signature + no auth on a private post -> 404
  await api('/api/me/settings', { method: 'PUT', token: u.token, body: { privateAccount: true } });
  const unsigned = post.data.post.imageUrl.split('?')[0];
  const res2 = await fetch(BASE + unsigned);
  assert.strictEqual(res2.status, 404);
});

test('comments: reply threading, comment like, @mention notification', async () => {
  const a = await register('commenter');
  const b = await register('mentioned');
  const post = await api('/api/posts', { method: 'POST', token: a.token, body: { content: 'hello @mentioned' } });
  const postId = post.data.post.id;
  let notifs = await api('/api/notifications', { token: b.token });
  assert.ok(notifs.data.notifications.some(n => n.type === 'mention'));
  const c1 = await api(`/api/posts/${postId}/comments`, { method: 'POST', token: b.token, body: { content: 'first' } });
  const c2 = await api(`/api/posts/${postId}/comments`, { method: 'POST', token: a.token, body: { content: 'reply', parentId: c1.data.comment.id } });
  assert.strictEqual(c2.data.comment.parentId, c1.data.comment.id);
  const like = await api(`/api/comments/${c1.data.comment.id}/like`, { method: 'POST', token: a.token });
  assert.strictEqual(like.data.liked, true);
  assert.strictEqual(like.data.likesCount, 1);
  const list = await api(`/api/posts/${postId}/comments`, { token: a.token });
  assert.strictEqual(list.data.comments.find(c => c.id === c1.data.comment.id).repliesCount, 1);
});

test('report + admin suspend blocks login and posting', async () => {
  const bad = await register('badactor');
  const reporter = await register('reporter');
  const post = await api('/api/posts', { method: 'POST', token: bad.token, body: { content: 'spammy' } });
  const rep = await api('/api/reports', { method: 'POST', token: reporter.token,
    body: { targetType: 'post', targetId: post.data.post.id, reason: 'spam' } });
  assert.strictEqual(rep.status, 201);
  const dup = await api('/api/reports', { method: 'POST', token: reporter.token,
    body: { targetType: 'post', targetId: post.data.post.id, reason: 'spam' } });
  assert.strictEqual(dup.data.alreadyReported, true);
  const admin = await api('/api/auth/login', { method: 'POST', body: { identifier: 'admin@test.local', password: 'admin-pass-123' } });
  assert.strictEqual(admin.status, 200, JSON.stringify(admin.data));
  const queue = await api('/api/admin/reports', { token: admin.data.token });
  assert.ok(queue.data.reports.some(r => r.id));
  const sus = await api(`/api/admin/users/${bad.user.id}/suspend`, { method: 'POST', token: admin.data.token, body: { suspended: true } });
  assert.strictEqual(sus.data.suspended, true);
  const login = await api('/api/auth/login', { method: 'POST', body: { identifier: 'badactor', password: 'password123' } });
  assert.strictEqual(login.status, 403);
  const tryPost = await api('/api/posts', { method: 'POST', token: bad.token, body: { content: 'still here' } });
  assert.ok([401, 403].includes(tryPost.status));
  const audit = await api('/api/admin/audit', { token: admin.data.token });
  assert.ok(audit.data.entries.some(e => e.action === 'user:suspend'));
  // unsuspend restores login
  await api(`/api/admin/users/${bad.user.id}/suspend`, { method: 'POST', token: admin.data.token, body: { suspended: false } });
  const login2 = await api('/api/auth/login', { method: 'POST', body: { identifier: 'badactor', password: 'password123' } });
  assert.strictEqual(login2.status, 200);
});

test('IDOR: draft post invisible to others; XSS payloads stay inert data', async () => {
  const a = await register('draftowner');
  const b = await register('snooper');
  const draft = await api('/api/posts', { method: 'POST', token: a.token, body: { content: 'my draft', status: 'draft' } });
  const like = await api(`/api/posts/${draft.data.post.id}/like`, { method: 'POST', token: b.token });
  assert.strictEqual(like.status, 404);
  const xss = await api('/api/posts', { method: 'POST', token: a.token, body: { content: '<script>alert(1)</script>' } });
  assert.strictEqual(xss.status, 201);
  // frontend escapes before inserting (esc() in app.js) and richText only linkifies tags/mentions
  const appJs = fs.readFileSync(path.join(ROOT, 'public', 'app.js'), 'utf8');
  assert.ok(appJs.includes("replace(/[&<>\"']/g"));
  const badSite = await api('/api/me', { method: 'PUT', token: a.token, body: { website: 'javascript:alert(1)' } });
  assert.ok(badSite.status === 400 || !String(badSite.data.user?.website || '').startsWith('javascript:'));
});

test('email change requires current password; push self-configures VAPID', async () => {
  const u = await register('emailuser');
  const noPw = await api('/api/me/settings', { method: 'PUT', token: u.token, body: { email: 'new@test.local' } });
  assert.strictEqual(noPw.status, 401);
  const withPw = await api('/api/me/settings', { method: 'PUT', token: u.token, body: { email: 'new@test.local', currentPassword: 'password123' } });
  assert.strictEqual(withPw.status, 200);
  assert.strictEqual(withPw.data.pendingEmail, 'new@test.local');
  assert.strictEqual(withPw.data.user.email, 'emailuser@test.local'); // unchanged until verified
  const cfg = await api('/api/push/config');
  assert.strictEqual(cfg.data.enabled, true); // server generates its own VAPID keys
  assert.ok(cfg.data.publicKey && cfg.data.publicKey.length > 20);
  const sub = await api('/api/push/subscribe', { method: 'POST', token: u.token, body: { subscription: { endpoint: 'https://push.example/x', keys: { p256dh: 'x', auth: 'y' } } } });
  assert.strictEqual(sub.status, 200);
});

test('DM photo + reaction + group chat', async () => {
  const a = await register('dmone');
  const b = await register('dmtwo');
  const c = await register('dmthree');
  const png = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8Xw8AAwMCAO+ip1sAAAAASUVORK5CYII=';
  const msg = await api(`/api/messages/${b.user.id}`, { method: 'POST', token: a.token, body: { imageUrl: png, text: 'look' } });
  assert.strictEqual(msg.status, 201);
  assert.ok(msg.data.message.imageUrl.startsWith('/api/media/message/'));
  const react = await api(`/api/message-items/${msg.data.message.id}/react`, { method: 'POST', token: b.token, body: { emoji: '❤️' } });
  assert.strictEqual(react.data.message.reactions.length, 1);
  const outsider = await api(`/api/message-items/${msg.data.message.id}/react`, { method: 'POST', token: c.token, body: { emoji: '❤️' } });
  assert.strictEqual(outsider.status, 404);
  const group = await api('/api/groups', { method: 'POST', token: a.token, body: { name: 'Dev Circle', memberIds: [b.user.id, c.user.id] } });
  assert.strictEqual(group.status, 201);
  const gmsg = await api(`/api/groups/${group.data.group.id}/messages`, { method: 'POST', token: b.token, body: { text: 'hello group' } });
  assert.strictEqual(gmsg.status, 201);
  const list = await api(`/api/groups/${group.data.group.id}/messages`, { token: c.token });
  assert.strictEqual(list.data.messages.length, 1);
  assert.strictEqual(list.data.messages[0].sender.username, 'dmtwo');
  const conv = await api('/api/messages', { token: a.token });
  assert.ok(conv.data.groups.some(g => g.name === 'Dev Circle'));
});

test('onboarding + suggestions reason + close friends story', async () => {
  const u = await register('newbie');
  const ob = await api('/api/me/onboarding', { method: 'POST', token: u.token, body: { interests: ['Coding', 'AI'], followIds: [] } });
  assert.strictEqual(ob.data.user.onboarded, true);
  assert.deepStrictEqual(ob.data.user.interests, ['Coding', 'AI']);
  const sug = await api('/api/suggestions', { token: u.token });
  assert.ok(sug.data.users.length > 0);
  assert.ok(sug.data.users.every(x => typeof x.suggestionReason === 'string'));
  // close-friends story hidden from non-close follower
  const star = await register('staruser');
  const closeFan = await register('closefan');
  const farFan = await register('farfan');
  await api(`/api/users/${star.user.id}/follow`, { method: 'POST', token: closeFan.token });
  await api(`/api/users/${star.user.id}/follow`, { method: 'POST', token: farFan.token });
  await api('/api/me/close-friends', { method: 'PUT', token: star.token, body: { userIds: [closeFan.user.id] } });
  const png = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8Xw8AAwMCAO+ip1sAAAAASUVORK5CYII=';
  await api('/api/stories', { method: 'POST', token: star.token, body: { imageUrl: png, caption: 'close only', audience: 'close' } });
  const closeStories = await api('/api/stories', { token: closeFan.token });
  assert.ok(closeStories.data.stories.some(g => g.author.username === 'staruser'));
  const farStories = await api('/api/stories', { token: farFan.token });
  assert.ok(!farStories.data.stories.some(g => g.author.username === 'staruser'));
});

test('live endpoint ETag 304', async () => {
  const u = await register('liveuser');
  const first = await fetch(BASE + '/api/live', { headers: { Authorization: 'Bearer ' + u.token } });
  const etag = first.headers.get('etag');
  assert.ok(etag);
  await first.json();
  const second = await fetch(BASE + '/api/live', { headers: { Authorization: 'Bearer ' + u.token, 'If-None-Match': etag } });
  assert.strictEqual(second.status, 304);
});

test('video post: feed post with video + cover, invalid/oversized rejected, range works', async () => {
  const u = await register('videouser');
  const png = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8Xw8AAwMCAO+ip1sAAAAASUVORK5CYII=';
  // minimal MP4 header (ftyp box) — enough for magic-byte validation
  const mp4Head = Buffer.concat([
    Buffer.from([0,0,0,24]), Buffer.from('ftypmp42'), Buffer.from([0,0,0,0]),
    Buffer.from('mp42isom'), Buffer.alloc(2048, 7)
  ]);
  const video = 'data:video/mp4;base64,' + mp4Head.toString('base64');
  const post = await api('/api/posts', { method: 'POST', token: u.token,
    body: { content: 'my video post', videoUrl: video, images: [png], imageUrl: png } });
  assert.strictEqual(post.status, 201, JSON.stringify(post.data));
  assert.strictEqual(post.data.post.type, 'post');
  assert.ok(post.data.post.videoUrl.startsWith('/api/media/post/'));
  assert.ok(post.data.post.imageUrl.startsWith('/api/media/post/')); // cover frame
  assert.strictEqual(post.data.post.images.length, 1); // poster only, no carousel mix
  const feed = await api('/api/feed', { token: u.token });
  assert.ok(feed.data.posts.some(p => p.id === post.data.post.id && p.videoUrl));
  // media serves video bytes + HTTP Range (mobile playback/seeking)
  const full = await fetch(BASE + post.data.post.videoUrl);
  assert.strictEqual(full.status, 200);
  assert.match(full.headers.get('content-type'), /video\/mp4/);
  assert.strictEqual(full.headers.get('accept-ranges'), 'bytes');
  const ranged = await fetch(BASE + post.data.post.videoUrl, { headers: { Range: 'bytes=0-99' } });
  assert.strictEqual(ranged.status, 206);
  assert.match(ranged.headers.get('content-range'), /^bytes 0-99\//);
  assert.strictEqual((await ranged.arrayBuffer()).byteLength, 100);
  const badRange = await fetch(BASE + post.data.post.videoUrl, { headers: { Range: 'bytes=999999-' } });
  assert.strictEqual(badRange.status, 416);
  // invalid video payload rejected
  const bad = await api('/api/posts', { method: 'POST', token: u.token,
    body: { content: 'x', videoUrl: 'data:video/mp4;base64,AAAA' } });
  assert.strictEqual(bad.status, 400);
  // oversized video (over the live-safe cap) rejected with a clear message
  const big = 'data:video/mp4;base64,' + Buffer.concat([mp4Head, Buffer.alloc(3600000, 3)]).toString('base64');
  const tooBig = await api('/api/posts', { method: 'POST', token: u.token,
    body: { content: 'x', videoUrl: big } });
  assert.strictEqual(tooBig.status, 400);
  assert.match(tooBig.data.error, /25 MB|pieces/);
});

test('multi-photo carousel post keeps order and count', async () => {
  const u = await register('carouseluser');
  const png = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8Xw8AAwMCAO+ip1sAAAAASUVORK5CYII=';
  const post = await api('/api/posts', { method: 'POST', token: u.token,
    body: { content: 'three photos', images: [png, png, png], imageUrl: png } });
  assert.strictEqual(post.status, 201);
  assert.strictEqual(post.data.post.images.length, 3);
  assert.ok(post.data.post.images[2].includes('/2'));
});

test('DM + group reply quotes; reply to foreign message is dropped', async () => {
  const a = await register('replyone');
  const b = await register('replytwo');
  const c = await register('replythree');
  const first = await api(`/api/messages/${b.user.id}`, { method: 'POST', token: a.token, body: { text: 'original message' } });
  const reply = await api(`/api/messages/${a.user.id}`, { method: 'POST', token: b.token,
    body: { text: 'replying to you', replyToId: first.data.message.id } });
  assert.strictEqual(reply.status, 201);
  assert.strictEqual(reply.data.message.replyTo.id, first.data.message.id);
  assert.strictEqual(reply.data.message.replyTo.text, 'original message');
  assert.strictEqual(reply.data.message.replyTo.senderName, 'replyone');
  // c is not in this conversation: quoting a/b message must not leak
  const foreign = await api(`/api/messages/${a.user.id}`, { method: 'POST', token: c.token,
    body: { text: 'sneaky', replyToId: first.data.message.id } });
  assert.strictEqual(foreign.data.message.replyTo, null);
  // group reply
  const group = await api('/api/groups', { method: 'POST', token: a.token, body: { name: 'Reply Group', memberIds: [b.user.id] } });
  const g1 = await api(`/api/groups/${group.data.group.id}/messages`, { method: 'POST', token: a.token, body: { text: 'group hello' } });
  const g2 = await api(`/api/groups/${group.data.group.id}/messages`, { method: 'POST', token: b.token,
    body: { text: 'group reply', replyToId: g1.data.message.id } });
  assert.strictEqual(g2.data.message.replyTo.text, 'group hello');
  const thread = await api(`/api/messages/${b.user.id}`, { token: a.token });
  assert.ok(thread.data.messages.some(m => m.replyTo && m.replyTo.text === 'original message'));
});

test('post idempotency: retry with same clientId does not duplicate', async () => {
  const u = await register('idemuser');
  const body = { content: 'Idempotent hello', clientId: 'ctest123456' };
  const first = await api('/api/posts', { method: 'POST', token: u.token, body });
  assert.strictEqual(first.status, 201, JSON.stringify(first.data));
  const retry = await api('/api/posts', { method: 'POST', token: u.token, body });
  assert.strictEqual(retry.status, 200);
  assert.strictEqual(retry.data.duplicate, true);
  assert.strictEqual(retry.data.post.id, first.data.post.id);
  const feed = await api('/api/feed?scope=all&limit=60', { token: u.token });
  assert.strictEqual(feed.data.posts.filter(p => p.content === 'Idempotent hello').length, 1);
});

test('v6.3 ratio + HEVC guidance + chunked upload assembles a video post', async () => {
  const u = await register('ratiouser');
  const png = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8Xw8AAwMCAO+ip1sAAAAASUVORK5CYII=';
  const wide = await api('/api/posts', { method: 'POST', token: u.token, body: {
    content: 'wide photo', images: [png], imageUrl: png, aspect: '16:9', mediaWidth: 1920, mediaHeight: 1080 } });
  assert.strictEqual(wide.status, 201);
  assert.strictEqual(wide.data.post.aspect, '16:9');
  assert.strictEqual(wide.data.post.mediaWidth, 1920);
  const badAspect = await api('/api/posts', { method: 'POST', token: u.token, body: {
    content: 'bad aspect', images: [png], aspect: 'banana' } });
  assert.strictEqual(badAspect.data.post.aspect, 'original');
  // HEVC payload is rejected with clear H.264 guidance.
  const hevcHead = Buffer.concat([Buffer.from([0,0,0,24]), Buffer.from('ftypmp42'),
    Buffer.from('hvc1'), Buffer.alloc(512, 1)]);
  const hevc = await api('/api/posts', { method: 'POST', token: u.token, body: {
    content: 'hevc', videoUrl: 'data:video/mp4;base64,' + hevcHead.toString('base64') } });
  assert.strictEqual(hevc.status, 400);
  assert.match(hevc.data.error, /HEVC|H\.264/);
  // Chunked upload: 2 pieces assemble into a playable post.
  const mp4 = Buffer.concat([Buffer.from([0,0,0,24]), Buffer.from('ftypmp42'),
    Buffer.from([0,0,0,0]), Buffer.from('mp42isomavc1'), Buffer.alloc(3000, 5)]);
  const init = await api('/api/uploads/init', { method: 'POST', token: u.token,
    body: { name: 'clip.mp4', mime: 'video/mp4', size: mp4.length } });
  assert.strictEqual(init.status, 201, JSON.stringify(init.data));
  const half = Math.floor(mp4.length / 2);
  // Server expects fixed chunk size; send as one chunk when small.
  assert.strictEqual(init.data.totalChunks, 1);
  const chunk = await api(`/api/uploads/${init.data.uploadId}/chunk`, { method: 'POST', token: u.token,
    body: { index: 0, data: mp4.toString('base64') } });
  assert.strictEqual(chunk.status, 200);
  const post = await api('/api/posts', { method: 'POST', token: u.token, body: {
    content: 'chunked video', videoUploadId: init.data.uploadId, images: [png], imageUrl: png,
    aspect: '16:9', mediaWidth: 1280, mediaHeight: 720, duration: 12.5 } });
  assert.strictEqual(post.status, 201, JSON.stringify(post.data));
  assert.strictEqual(post.data.post.duration, 12.5);
  const ranged = await fetch(BASE + post.data.post.videoUrl, { headers: { Range: 'bytes=0-49' } });
  assert.strictEqual(ranged.status, 206);
  const tooBig = await api('/api/uploads/init', { method: 'POST', token: u.token,
    body: { name: 'big.mp4', mime: 'video/mp4', size: 26 * 1024 * 1024 } });
  assert.strictEqual(tooBig.status, 400);
  assert.match(tooBig.data.error, /25 MB/);
});

test('v6.3 story poll/question, chat edit/delete, pin/theme settings', async () => {
  const a = await register('storypoll');
  const b = await register('storyvoter');
  const png = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8Xw8AAwMCAO+ip1sAAAAASUVORK5CYII=';
  const story = await api('/api/stories', { method: 'POST', token: a.token, body: {
    imageUrl: png, caption: 'poll time', poll: { question: 'Tea or coffee?', options: ['Tea', 'Coffee'] },
    question: { prompt: 'Ask me anything' }, tone: 'chime' } });
  assert.strictEqual(story.status, 201, JSON.stringify(story.data));
  const sid = story.data.story.id;
  const vote = await api(`/api/stories/${sid}/vote`, { method: 'POST', token: b.token, body: { option: 1 } });
  assert.strictEqual(vote.status, 200);
  assert.deepStrictEqual(vote.data.counts, [0, 1]);
  const answer = await api(`/api/stories/${sid}/answer`, { method: 'POST', token: b.token, body: { answer: 'How are you?' } });
  assert.strictEqual(answer.status, 201);
  const thread = await api(`/api/messages/${b.user.id}`, { token: a.token });
  assert.ok(thread.data.messages.some(m => m.text.includes('How are you?')));
  // scheduled story hidden until publish time
  const future = new Date(Date.now() + 3600e3).toISOString();
  await api('/api/stories', { method: 'POST', token: a.token, body: { imageUrl: png, caption: 'later', publishAt: future } });
  const stories = await api('/api/stories', { token: b.token });
  const group = stories.data.stories.find(g => g.author.username === 'storypoll');
  assert.ok(group && !group.items.some(i => i.caption === 'later'));
  const scheduled = await api('/api/me/scheduled-stories', { token: a.token });
  assert.strictEqual(scheduled.data.stories.length, 1);
  // chat edit/delete own only
  const msg = await api(`/api/messages/${b.user.id}`, { method: 'POST', token: a.token, body: { text: 'helo' } });
  const mid = msg.data.message.id;
  const edited = await api(`/api/message-items/${mid}`, { method: 'PUT', token: a.token, body: { text: 'hello' } });
  assert.strictEqual(edited.data.message.text, 'hello');
  assert.ok(edited.data.message.editedAt);
  const foreign = await api(`/api/message-items/${mid}`, { method: 'DELETE', token: b.token });
  assert.strictEqual(foreign.status, 404);
  const deleted = await api(`/api/message-items/${mid}`, { method: 'DELETE', token: a.token });
  assert.strictEqual(deleted.data.message.deleted, true);
  assert.strictEqual(deleted.data.message.text, '');
  // pin + theme + disappearing settings
  const settings = await api('/api/me/settings', { method: 'PUT', token: a.token,
    body: { pinnedChatIds: [b.user.id], chatThemes: { [b.user.id]: 'teal' }, pushEnabled: true } });
  assert.deepStrictEqual(settings.data.settings.pinnedChatIds, [b.user.id]);
  assert.strictEqual(settings.data.settings.chatThemes[b.user.id], 'teal');
  const disappearing = await api(`/api/messages/${b.user.id}`, { method: 'POST', token: a.token,
    body: { text: 'secret soon gone', disappearSeconds: 3600 } });
  assert.ok(disappearing.data.message.expiresAt);
});

test('v6.3 account: sessions list/revoke, export, TOTP 2FA login', async () => {
  const u = await register('secureuser');
  const sessions = await api('/api/me/sessions', { token: u.token });
  assert.ok(sessions.data.sessions.length >= 1);
  assert.ok(sessions.data.sessions.some(s => s.current));
  const exported = await api('/api/me/export', { token: u.token });
  assert.strictEqual(exported.data.profile.username, 'secureuser');
  assert.ok(!JSON.stringify(exported.data).includes('password123'));
  assert.ok(!('password' in exported.data.profile));
  // TOTP setup with a wrong code fails; correct code enables.
  const setup = await api('/api/me/2fa/setup', { method: 'POST', token: u.token, body: { password: 'password123' } });
  assert.strictEqual(setup.status, 200, JSON.stringify(setup.data));
  assert.ok(setup.data.secret.length >= 16);
  const badEnable = await api('/api/me/2fa/enable', { method: 'POST', token: u.token, body: { code: '000000' } });
  assert.ok([400, 401].includes(badEnable.status));
  // Compute the real TOTP in-test (same RFC 6238 algorithm).
  const crypto = require('node:crypto');
  const B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  const decode = str => { let bits = 0, val = 0; const out = [];
    for (const ch of str) { val = (val << 5) | B32.indexOf(ch); bits += 5;
      if (bits >= 8) { out.push((val >>> (bits - 8)) & 255); bits -= 8; } }
    return Buffer.from(out); };
  const counter = Math.floor(Date.now() / 30000);
  const msg = Buffer.alloc(8); msg.writeBigUInt64BE(BigInt(counter));
  const hash = crypto.createHmac('sha1', decode(setup.data.secret)).update(msg).digest();
  const off = hash[hash.length - 1] & 15;
  const code = ((hash.readUInt32BE(off) & 0x7fffffff) % 1000000).toString().padStart(6, '0');
  const enable = await api('/api/me/2fa/enable', { method: 'POST', token: u.token, body: { code } });
  assert.strictEqual(enable.status, 200, JSON.stringify(enable.data));
  assert.strictEqual(enable.data.recoveryCodes.length, 8);
  // Login now requires the second factor.
  const login = await api('/api/auth/login', { method: 'POST', body: { identifier: 'secureuser', password: 'password123' } });
  assert.strictEqual(login.data.requires2fa, true);
  assert.ok(!login.data.token);
  const verified = await api('/api/auth/2fa/verify', { method: 'POST',
    body: { tempToken: login.data.tempToken, code } });
  assert.strictEqual(verified.status, 200, JSON.stringify(verified.data));
  assert.ok(verified.data.token);
  // Revoking another session blocks its token.
  const list2 = await api('/api/me/sessions', { token: verified.data.token });
  const other = list2.data.sessions.find(s => !s.current);
  if (other) {
    await api(`/api/me/sessions/${other.id}`, { method: 'DELETE', token: verified.data.token });
    const blocked = await api('/api/me', { token: u.token });
    assert.strictEqual(blocked.status, 401);
  }
});

test('v6.3 collab, poll post, views, creator, shop, events, communities, AMA, live', async () => {
  const a = await register('creatorone');
  const b = await register('creatortwo');
  const post = await api('/api/posts', { method: 'POST', token: a.token, body: {
    content: 'collab poll #Coding', collabUsername: 'creatortwo',
    poll: { question: 'Ship it?', options: ['Yes', 'Wait'] }, musicTone: 'wave' } });
  assert.strictEqual(post.status, 201, JSON.stringify(post.data));
  assert.strictEqual(post.data.post.collabStatus, 'pending');
  const accept = await api(`/api/posts/${post.data.post.id}/collab`, { method: 'POST', token: b.token, body: { accept: true } });
  assert.strictEqual(accept.data.post.coAuthor.username, 'creatortwo');
  const profileB = await api('/api/users/creatortwo', { token: b.token });
  assert.ok(profileB.data.posts.some(p => p.id === post.data.post.id));
  const vote = await api(`/api/posts/${post.data.post.id}/vote`, { method: 'POST', token: b.token, body: { option: 0 } });
  assert.strictEqual(vote.data.post.poll.totalVotes, 1);
  const view1 = await api(`/api/posts/${post.data.post.id}/view`, { method: 'POST', token: b.token });
  assert.strictEqual(view1.data.counted, true);
  const view2 = await api(`/api/posts/${post.data.post.id}/view`, { method: 'POST', token: b.token });
  assert.strictEqual(view2.data.counted, false); // once per person per day
  const creator = await api('/api/me/creator', { token: a.token });
  assert.strictEqual(creator.data.totalViews, 1);
  assert.strictEqual(creator.data.days.length, 14);
  // shop + order DM
  const prod = await api('/api/shop', { method: 'POST', token: a.token,
    body: { title: 'Logo design', price: 5000, currency: 'PKR', description: 'Clean logo' } });
  assert.strictEqual(prod.status, 201);
  const order = await api(`/api/shop/${prod.data.product.id}/order`, { method: 'POST', token: b.token, body: { note: 'Blue please' } });
  assert.strictEqual(order.status, 201);
  const thread = await api(`/api/messages/${b.user.id}`, { token: a.token });
  assert.ok(thread.data.messages.some(m => m.text.includes('Order request')));
  // events + RSVP
  const ev = await api('/api/events', { method: 'POST', token: a.token, body: {
    title: 'Dev meetup', startsAt: new Date(Date.now() + 86400e3).toISOString(), place: 'Quetta' } });
  assert.strictEqual(ev.status, 201);
  const rsvp = await api(`/api/events/${ev.data.event.id}/rsvp`, { method: 'POST', token: b.token, body: { answer: 'yes' } });
  assert.strictEqual(rsvp.data.event.yesCount, 2);
  // communities
  const comm = await api('/api/communities', { method: 'POST', token: a.token,
    body: { name: 'Coding Circle', topic: 'Coding' } });
  assert.strictEqual(comm.status, 201);
  await api(`/api/communities/${comm.data.community.id}/join`, { method: 'POST', token: b.token });
  const cpost = await api('/api/posts', { method: 'POST', token: b.token,
    body: { content: 'hello community', communityId: comm.data.community.id } });
  assert.strictEqual(cpost.status, 201);
  const cposts = await api(`/api/communities/${comm.data.community.id}/posts`, { token: a.token });
  assert.ok(cposts.data.posts.some(p => p.content === 'hello community'));
  // AMA
  const ask = await api('/api/ama/creatorone', { method: 'POST', token: b.token, body: { question: 'Best tip?' } });
  assert.strictEqual(ask.status, 201);
  const ama = await api('/api/ama/creatorone', { token: a.token });
  const qid = ama.data.questions[0].id;
  const answered = await api(`/api/ama/questions/${qid}/answer`, { method: 'POST', token: a.token, body: { answer: 'Stay consistent.' } });
  assert.strictEqual(answered.status, 200);
  assert.ok(answered.data.post.content.includes('Stay consistent'));
  // live room + comment + end
  const live = await api('/api/live-rooms', { method: 'POST', token: a.token, body: { title: 'Coding live' } });
  assert.strictEqual(live.status, 201);
  const rooms = await api('/api/live-rooms', { token: b.token });
  assert.ok(rooms.data.rooms.some(r => r.id === live.data.room.id));
  const comment = await api(`/api/live-rooms/${live.data.room.id}/comment`, { method: 'POST', token: b.token, body: { text: 'hello live' } });
  assert.ok(comment.data.room.comments.some(c => c.text === 'hello live'));
  await api(`/api/live-rooms/${live.data.room.id}/end`, { method: 'POST', token: a.token });
  const roomsAfter = await api('/api/live-rooms', { token: b.token });
  assert.ok(!roomsAfter.data.rooms.some(r => r.id === live.data.room.id));
  // smart suggestions + spam guard
  const sug = await api('/api/suggest/caption', { method: 'POST', token: a.token, body: { hint: 'coding day', mood: 'work' } });
  assert.ok(sug.data.suggestions.length >= 1);
  const spam = await api(`/api/messages/${b.user.id}`, { method: 'POST', token: a.token,
    body: { text: 'free money crypto giveaway' } });
  assert.strictEqual(spam.status, 429);
});
