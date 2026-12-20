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

test('health reports v6.2.2', async () => {
  const r = await api('/api/health');
  assert.strictEqual(r.data.ok, true);
  assert.strictEqual(r.data.version, '6.2.2');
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

test('email change requires current password; push disabled without VAPID', async () => {
  const u = await register('emailuser');
  const noPw = await api('/api/me/settings', { method: 'PUT', token: u.token, body: { email: 'new@test.local' } });
  assert.strictEqual(noPw.status, 401);
  const withPw = await api('/api/me/settings', { method: 'PUT', token: u.token, body: { email: 'new@test.local', currentPassword: 'password123' } });
  assert.strictEqual(withPw.status, 200);
  assert.strictEqual(withPw.data.pendingEmail, 'new@test.local');
  assert.strictEqual(withPw.data.user.email, 'emailuser@test.local'); // unchanged until verified
  const cfg = await api('/api/push/config');
  assert.strictEqual(cfg.data.enabled, false);
  const sub = await api('/api/push/subscribe', { method: 'POST', token: u.token, body: { subscription: { endpoint: 'https://x', keys: {} } } });
  assert.strictEqual(sub.status, 503);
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
  assert.match(tooBig.data.error, /3 MB/);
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
