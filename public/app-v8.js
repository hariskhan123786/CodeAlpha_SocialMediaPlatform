/* CIRCLE v6.3 enhancement layer: chunked-upload UI helpers, filters, music,
   collab, poll posts, story poll/question, explore panels, chat tools,
   creator/shop/events/communities/live, account security, themes/language.
   Honest labels: smart suggestions are template+data logic (no vision model),
   live is small-audience WebRTC, shop orders are DM requests (no payments). */
const V8_TONES = {
  chime: [880, 1174.66, 1567.98], wave: [523.25, 659.25, 783.99, 659.25],
  beat: [261.63, 261.63, 392, 261.63, 329.63], calm: [392, 493.88, 587.33, 493.88]
};
let v8ToneCtx = null, v8ToneTimer = null;
function v8PlayTone(name) {
  v8StopTone();
  const notes = V8_TONES[name];
  if (!notes) return;
  try {
    v8ToneCtx = v8ToneCtx || new (window.AudioContext || window.webkitAudioContext)();
    let i = 0;
    const play = () => {
      if (!v8ToneCtx) return;
      const osc = v8ToneCtx.createOscillator(), gain = v8ToneCtx.createGain();
      osc.type = 'sine'; osc.frequency.value = notes[i % notes.length];
      gain.gain.setValueAtTime(0.0001, v8ToneCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.12, v8ToneCtx.currentTime + 0.05);
      gain.gain.exponentialRampToValueAtTime(0.0001, v8ToneCtx.currentTime + 0.55);
      osc.connect(gain); gain.connect(v8ToneCtx.destination);
      osc.start(); osc.stop(v8ToneCtx.currentTime + 0.6);
      i++;
    };
    play();
    v8ToneTimer = setInterval(play, 600);
    setTimeout(v8StopTone, 12000);
  } catch (e) { /* audio unsupported */ }
}
function v8StopTone() { if (v8ToneTimer) { clearInterval(v8ToneTimer); v8ToneTimer = null; } }

/* ---- api wrap: 2FA login step + saved accounts for switching ---- */
const _v8Api = api;
api = async function (path, opts) {
  const data = await _v8Api(path, opts);
  if (path === '/api/auth/login' && data && data.requires2fa) {
    const code = prompt('Two-factor authentication\nEnter the 6-digit code from your authenticator app (or a recovery code):');
    if (!code) throw new Error('Two-factor code is required to sign in.');
    const verified = await _v8Api('/api/auth/2fa/verify', { method: 'POST', body: { tempToken: data.tempToken, code: code.trim() } });
    v8SaveAccount(verified);
    return verified;
  }
  if ((path === '/api/auth/login' || path === '/api/auth/register') && data && data.token) v8SaveAccount(data);
  return data;
};
function v8Accounts() {
  try { return JSON.parse(localStorage.getItem('circle_accounts') || '[]'); } catch (e) { return []; }
}
function v8SaveAccount(data) {
  if (!data || !data.token || !data.user) return;
  const list = v8Accounts().filter(a => a.user && a.user.id !== data.user.id);
  list.unshift({ token: data.token, user: { id: data.user.id, name: data.user.name, username: data.user.username } });
  localStorage.setItem('circle_accounts', JSON.stringify(list.slice(0, 5)));
}
function v8SwitchAccount(userId) {
  const acc = v8Accounts().find(a => a.user.id === userId);
  if (!acc) return toast('That saved account is no longer available.');
  state.token = acc.token;
  localStorage.setItem('circle_token', acc.token);
  toast('Switching to @' + acc.user.username + '…');
  renderApp();
}
function v8ForgetAccount(userId) {
  localStorage.setItem('circle_accounts', JSON.stringify(v8Accounts().filter(a => a.user.id !== userId)));
  renderSettings();
}

/* ---- post card extras: music, collab, poll, views, hide-likes ---- */
const _v8PostCard = postCard;
postCard = function (p, i) {
  let html = _v8PostCard(p, i);
  const extras = [];
  if (p.coAuthor) extras.push(`<div class="v8-post-extra">🤝 With <button class="linklike" onclick="openProfile('${esc(p.coAuthor.username)}')">@${esc(p.coAuthor.username)}</button>${p.coAuthor.verified ? verifiedBadge : ''}</div>`);
  if (p.collabInviteForMe) extras.push(`<div class="v8-post-extra v8-collab-invite"><b>Collaboration invite</b><span>Accept to show this post on your profile too.</span>
    <span><button class="btn btn-accent btn-sm" onclick="v8Collab('${p.id}',true)">Accept</button>
    <button class="btn btn-ghost btn-sm" onclick="v8Collab('${p.id}',false)">Decline</button></span></div>`);
  if (p.musicUrl) extras.push(`<div class="v8-post-extra">🎵 <audio controls preload="none" src="${esc(p.musicUrl)}" style="height:34px;vertical-align:middle;max-width:230px"></audio> <small>Creator's own audio</small></div>`);
  else if (p.musicTone && p.musicTone !== 'none') extras.push(`<div class="v8-post-extra">🎵 <button class="btn btn-ghost btn-sm" onclick="v8PlayTone('${esc(p.musicTone)}')">Play ${esc(p.musicTone)} tone</button>
    <button class="btn btn-ghost btn-sm" onclick="v8StopTone()">Stop</button></div>`);
  if (p.poll) {
    const total = p.poll.totalVotes || 0;
    extras.push(`<div class="v8-poll"><b>${esc(p.poll.question)}</b>${p.poll.options.map((opt, idx) => {
      const pct = total ? Math.round(((p.poll.counts[idx] || 0) / total) * 100) : 0;
      return `<button type="button" class="v8-poll-opt ${p.poll.myVote === idx ? 'mine' : ''}" onclick="v8VotePost('${p.id}',${idx})">
        <span class="v8-poll-fill" style="width:${p.poll.myVote === null ? 0 : pct}%"></span>
        <span>${esc(opt)}</span><b>${p.poll.myVote === null ? '' : pct + '%'}</b></button>`;
    }).join('')}<small>${total} vote${total === 1 ? '' : 's'}${p.poll.myVote === null ? ' · tap to vote' : ''}</small></div>`);
  }
  if (typeof p.viewsCount === 'number') extras.push(`<div class="v8-post-extra v8-views">👁 ${p.viewsCount} view${p.viewsCount === 1 ? '' : 's'}${p.hideLikes ? ' · likes hidden by creator' : ''}</div>`);
  if (extras.length) html = html.replace(/<\/article>\s*$/, extras.join('') + '</article>');
  return html;
};
async function v8Collab(id, accept) {
  try { await api('/api/posts/' + id + '/collab', { method: 'POST', body: { accept } });
    toast(accept ? 'Collaboration accepted — it is on your profile too.' : 'Invite declined.');
    if (state.view === 'feed') renderFeed(); else if (state.view === 'profile') renderProfile(state.profileUser);
  } catch (e) { toast(e.message); }
}
async function v8VotePost(id, option) {
  try { await api('/api/posts/' + id + '/vote', { method: 'POST', body: { option } });
    if (state.view === 'feed') renderFeed();
    else if (state.view === 'explore') renderExplore();
    else if (state.view === 'profile') renderProfile(state.profileUser);
  } catch (e) { toast(e.message); }
}
/* Real view counting: once per post per session when it is actually seen. */
const v8Viewed = new Set();
const v8ViewObserver = ('IntersectionObserver' in window) ? new IntersectionObserver(entries => {
  for (const en of entries) {
    if (en.intersectionRatio < 0.5) continue;
    const id = (en.target.id || '').replace('post-', '');
    if (!id || v8Viewed.has(id) || !state.token) continue;
    v8Viewed.add(id);
    api('/api/posts/' + id + '/view', { method: 'POST' }).catch(() => {});
  }
}, { threshold: [0.5] }) : null;
function v8ObserveViews(root) {
  if (!v8ViewObserver) return;
  (root || document).querySelectorAll('article.post[id^="post-"], .reel-card[id^="post-"]').forEach(el => v8ViewObserver.observe(el));
}
setInterval(() => v8ObserveViews(document), 2500);

/* ---- photo filters + crop baking ---- */
window.v8Filter = { name: 'original', brightness: 100, contrast: 100 };
const V8_FILTER_CSS = {
  original: '', vivid: 'saturate(1.45) contrast(1.08)', mono: 'grayscale(1) contrast(1.05)',
  warm: 'sepia(.35) saturate(1.25) hue-rotate(-8deg)', cool: 'saturate(1.1) hue-rotate(12deg) brightness(1.03)',
  fade: 'contrast(.82) brightness(1.12) saturate(.75)'
};
function v8FilterCss() {
  const f = window.v8Filter;
  return ((V8_FILTER_CSS[f.name] || '') + ` brightness(${f.brightness}%) contrast(${f.contrast}%)`).trim();
}
function v8SetFilter(name, btn) {
  window.v8Filter.name = name;
  document.querySelectorAll('[data-v8filter]').forEach(b => b.classList.toggle('on', b.dataset.v8filter === name));
  v8ApplyFilterPreview();
}
function v8ApplyFilterPreview() {
  document.querySelectorAll('#create-preview img').forEach(img => { img.style.filter = v8FilterCss(); });
}
window.v8BakePhotos = async function (dataUrls, create) {
  const ratio = create && create.ratio;
  const needCrop = ratio && ratio !== 'original';
  const f = window.v8Filter;
  const needFilter = f.name !== 'original' || f.brightness !== 100 || f.contrast !== 100;
  if (!needCrop && !needFilter) return dataUrls;
  const ratios = { '1:1': 1, '4:5': 0.8, '16:9': 16 / 9 };
  const out = [];
  for (const src of dataUrls) {
    out.push(await new Promise(resolve => {
      const img = new Image();
      img.onload = () => {
        let sw = img.naturalWidth, sh = img.naturalHeight, sx = 0, sy = 0;
        if (needCrop && ratios[ratio]) {
          const target = ratios[ratio], current = sw / sh;
          if (current > target) { const w = Math.round(sh * target); sx = Math.round((sw - w) / 2); sw = w; }
          else { const h = Math.round(sw / target); sy = Math.round((sh - h) / 2); sh = h; }
        }
        const scale = Math.min(1, 1600 / Math.max(sw, sh));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(sw * scale));
        canvas.height = Math.max(1, Math.round(sh * scale));
        const ctx = canvas.getContext('2d');
        try { ctx.filter = v8FilterCss(); } catch (e) {}
        ctx.drawImage(img, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', 0.88));
      };
      img.onerror = () => resolve(src);
      img.src = src;
    }));
  }
  return out;
};
/* Basic background removal: makes near-corner-colour pixels transparent.
   Works best on plain backgrounds — labelled honestly in the UI. */
async function v8RemoveBackground(input) {
  const file = input.files && input.files[0];
  input.value = '';
  if (!file) return;
  const url = URL.createObjectURL(file);
  const img = new Image();
  img.onload = () => {
    const scale = Math.min(1, 1200 / Math.max(img.naturalWidth, img.naturalHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(img.naturalWidth * scale);
    canvas.height = Math.round(img.naturalHeight * scale);
    const ctx = canvas.getContext('2d');
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    const data = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const px = data.data;
    const corners = [[0, 0], [canvas.width - 1, 0], [0, canvas.height - 1], [canvas.width - 1, canvas.height - 1]]
      .map(([x, y]) => { const i = (y * canvas.width + x) * 4; return [px[i], px[i + 1], px[i + 2]]; });
    const bg = [0, 1, 2].map(c => corners.reduce((n, x) => n + x[c], 0) / 4);
    for (let i = 0; i < px.length; i += 4) {
      const dist = Math.hypot(px[i] - bg[0], px[i + 1] - bg[1], px[i + 2] - bg[2]);
      if (dist < 42) px[i + 3] = 0;
      else if (dist < 80) px[i + 3] = Math.round(((dist - 42) / 38) * 255);
    }
    ctx.putImageData(data, 0, 0);
    const out = canvas.toDataURL('image/png');
    URL.revokeObjectURL(url);
    openOverlay(`<div class="modal"><h3>Background removed (basic)</h3>
      <p class="sub">This browser-side tool works best on plain backgrounds. Busy backgrounds may keep some edges.</p>
      <div class="v8-checker"><img src="${out}" alt="Cut-out photo" style="max-width:100%;border-radius:14px"></div>
      <div style="display:flex;gap:10px;margin-top:14px;flex-wrap:wrap">
        <a class="btn btn-accent" href="${out}" download="circle-cutout.png">Download PNG</a>
        <button class="btn btn-ghost" onclick="closeOverlay()">Close</button></div></div>`);
  };
  img.onerror = () => toast('That photo could not be opened.');
  img.src = url;
}

/* ---- create/story extra panels injected into the existing modals ---- */
function v8InjectCreateExtras() {
  const cap = document.getElementById('create-caption');
  if (!cap || document.getElementById('v8-create-extras')) return;
  window._v8MusicDataUrl = '';
  const panel = document.createElement('div');
  panel.id = 'v8-create-extras';
  panel.innerHTML = `
    <div class="field"><label>Photo filter</label><div class="chip-row">
      ${Object.keys(V8_FILTER_CSS).map(f => `<button type="button" class="chip ${f === 'original' ? 'on' : ''}" data-v8filter="${f}" onclick="v8SetFilter('${f}',this)">${f[0].toUpperCase() + f.slice(1)}</button>`).join('')}
    </div>
    <label class="v8-slider">Brightness <input type="range" min="60" max="140" value="100" oninput="window.v8Filter.brightness=+this.value;v8ApplyFilterPreview()"></label>
    <label class="v8-slider">Contrast <input type="range" min="60" max="140" value="100" oninput="window.v8Filter.contrast=+this.value;v8ApplyFilterPreview()"></label></div>
    <div class="field"><button type="button" class="btn btn-ghost btn-sm" onclick="v8SuggestCaption()">✨ Smart caption suggest</button>
      <span class="create-hint">Template + real trending hashtags (not a vision AI).</span>
      <div id="v8-caption-suggestions"></div></div>
    <div class="field"><label>Music (your own audio or a tone)</label>
      <select id="create-music-tone" class="select-input" onchange="if(this.value&&this.value!=='none')v8PlayTone(this.value);else v8StopTone()">
        <option value="">No music</option><option value="chime">Chime tone</option>
        <option value="wave">Wave tone</option><option value="beat">Beat tone</option><option value="calm">Calm tone</option>
      </select>
      <label class="btn btn-ghost btn-sm" style="cursor:pointer;margin-top:8px">Upload my audio (MP3/M4A, under 2 MB)
        <input type="file" accept="audio/*" class="file-input" onchange="v8MusicFile(this)"></label>
      <span id="v8-music-name" class="create-hint"></span></div>
    <div class="field"><label>Collaborator (optional username)</label>
      <input id="create-collab" placeholder="@username — they accept before it shows on their profile"></div>
    <div class="field"><label>Poll (optional)</label>
      <input id="create-poll-q" placeholder="Poll question" maxlength="160">
      <div class="v8-two"><input id="create-poll-a" placeholder="Option 1" maxlength="60">
      <input id="create-poll-b" placeholder="Option 2" maxlength="60"></div>
      <input id="create-poll-c" placeholder="Option 3 (optional)" maxlength="60"></div>
    <label class="v8-check"><input type="checkbox" id="create-hide-likes"> Hide like counts on this post</label>
    <div class="field"><label>Background remove (basic, plain backgrounds)</label>
      <label class="btn btn-ghost btn-sm" style="cursor:pointer">Choose photo to cut out
        <input type="file" accept="image/*" class="file-input" onchange="v8RemoveBackground(this)"></label></div>`;
  (cap.closest('.caption-row') || cap.closest('.field') || cap).after(panel);
  v8ApplyFilterPreview();
}
async function v8MusicFile(input) {
  const file = input.files && input.files[0];
  input.value = '';
  if (!file) return;
  if (file.size > 2000000) return toast('Audio must be under 2 MB. Use a short clip.');
  window._v8MusicDataUrl = await v7ReadAsDataUrl(file);
  const el = document.getElementById('v8-music-name');
  if (el) el.textContent = 'Ready: ' + file.name;
  toast('Your audio is attached to this post.');
}
async function v8SuggestCaption() {
  const cap = document.getElementById('create-caption');
  const box = document.getElementById('v8-caption-suggestions');
  // Colour signal from the preview photo picks a mood template.
  let mood = '';
  const img = document.querySelector('#create-preview img');
  if (img && img.complete && img.naturalWidth) {
    try {
      const c = document.createElement('canvas'); c.width = c.height = 24;
      const ctx = c.getContext('2d'); ctx.drawImage(img, 0, 0, 24, 24);
      const d = ctx.getImageData(0, 0, 24, 24).data;
      let r = 0, g = 0, b = 0, n = 0;
      for (let i = 0; i < d.length; i += 16) { r += d[i]; g += d[i + 1]; b += d[i + 2]; n++; }
      r /= n; g /= n; b /= n;
      mood = g > r && g > b ? 'nature' : (r + g + b) / 3 > 170 ? 'bright' : b > r ? 'calm' : 'bold';
    } catch (e) {}
  }
  try {
    const data = await api('/api/suggest/caption', { method: 'POST', body: { hint: cap ? cap.value : '', mood } });
    if (box) box.innerHTML = data.suggestions.map(s =>
      `<button type="button" class="v8-suggestion" onclick="document.getElementById('create-caption').value=this.textContent.trim()">${esc(s)}</button>`).join('');
  } catch (e) { toast(e.message); }
}
function v8InjectStoryExtras() {
  const cap = document.getElementById('story-caption');
  if (!cap || document.getElementById('v8-story-extras')) return;
  const panel = document.createElement('div');
  panel.id = 'v8-story-extras';
  panel.innerHTML = `
    <div class="field"><label>Poll sticker (optional)</label>
      <input id="story-poll-q" placeholder="Ask something…" maxlength="120">
      <div class="v8-two"><input id="story-poll-a" placeholder="Yes" maxlength="40">
      <input id="story-poll-b" placeholder="No" maxlength="40"></div></div>
    <div class="field"><label>Question sticker (answers arrive in your DMs)</label>
      <input id="story-question" placeholder="e.g. Ask me anything" maxlength="120"></div>
    <div class="field"><label>Music tone</label>
      <select id="story-tone" class="select-input" onchange="if(this.value)v8PlayTone(this.value);else v8StopTone()">
        <option value="">No tone</option><option value="chime">Chime</option><option value="wave">Wave</option>
        <option value="beat">Beat</option><option value="calm">Calm</option></select></div>
    <div class="field"><label>Schedule story (optional, within 7 days)</label>
      <input id="story-schedule" type="datetime-local"></div>`;
  (cap.closest('.field') || cap).after(panel);
}
function v8InjectReelEditor() {
  const cap = document.getElementById('reel-caption');
  if (!cap || document.getElementById('v8-reel-editor')) return;
  window.v8ReelEdit = { trimStart: 0, trimEnd: 0, speed: 1, text: '', sticker: '' };
  const panel = document.createElement('div');
  panel.id = 'v8-reel-editor';
  panel.innerHTML = `
    <div class="field"><label>Reel editor (basic)</label>
      <label class="v8-slider">Trim start (seconds) <input type="number" min="0" step="0.5" value="0" id="reel-trim-start" onchange="v8ReelEditPreview()"></label>
      <label class="v8-slider">Trim end (seconds, 0 = full) <input type="number" min="0" step="0.5" value="0" id="reel-trim-end" onchange="v8ReelEditPreview()"></label>
      <div class="chip-row">${[0.5, 1, 2].map(s => `<button type="button" class="chip ${s === 1 ? 'on' : ''}" data-reelspeed="${s}" onclick="window.v8ReelEdit.speed=${s};document.querySelectorAll('[data-reelspeed]').forEach(b=>b.classList.toggle('on',+b.dataset.reelspeed===${s}));v8ReelEditPreview()">${s}x speed</button>`).join('')}</div>
      <input id="reel-overlay-text" placeholder="Text overlay" maxlength="60" oninput="v8ReelEditPreview()" style="margin-top:8px">
      <div class="chip-row" style="margin-top:8px">${['', '🔥', '❤️', '⭐', '😂', '🎉'].map(s =>
        `<button type="button" class="chip" onclick="window.v8ReelEdit.sticker='${s}';v8ReelEditPreview()">${s || 'No sticker'}</button>`).join('')}</div>
      <p class="create-hint">Trim/speed/text save with the reel and apply during playback.</p></div>`;
  (cap.closest('.field') || cap).before(panel);
}
function v8ReelEditPreview() {
  const v = document.querySelector('#reel-preview video');
  const start = Number((document.getElementById('reel-trim-start') || {}).value) || 0;
  const end = Number((document.getElementById('reel-trim-end') || {}).value) || 0;
  window.v8ReelEdit.trimStart = start; window.v8ReelEdit.trimEnd = end;
  window.v8ReelEdit.text = (document.getElementById('reel-overlay-text') || {}).value || '';
  if (v) {
    v.playbackRate = window.v8ReelEdit.speed || 1;
    if (start && v.currentTime < start) v.currentTime = start;
  }
  let overlay = document.getElementById('reel-edit-overlay');
  const preview = document.getElementById('reel-preview');
  if (preview && !overlay) {
    overlay = document.createElement('div');
    overlay.id = 'reel-edit-overlay'; overlay.className = 'v8-reel-overlay';
    preview.appendChild(overlay);
  }
  if (overlay) overlay.textContent = (window.v8ReelEdit.sticker + ' ' + window.v8ReelEdit.text).trim();
}
const v8DomObserver = new MutationObserver(() => {
  v8InjectCreateExtras(); v8InjectStoryExtras(); v8InjectReelEditor();
  v8ApplyFilterPreview(); v8EnhanceVideos(); v8Translate();
});
document.addEventListener('DOMContentLoaded', () => {
  v8DomObserver.observe(document.body, { childList: true, subtree: true });
  v8ApplyAccent(); v8Translate();
});

/* ---- explore extras: trending, suggested, live, shop, events, communities ---- */
const _v8RenderExplore = renderExplore;
renderExplore = async function () {
  await _v8RenderExplore();
  const body = document.getElementById('explore-body');
  if (!body || document.getElementById('v8-explore-panels')) return;
  const panels = document.createElement('div');
  panels.id = 'v8-explore-panels';
  panels.innerHTML = '<div class="panel"><h3>Discover more</h3><p style="color:var(--ink2)">Loading trending, live rooms, shop, events and communities…</p></div>';
  body.prepend(panels);
  try {
    const [trending, suggestions, lives, shop, events, communities] = await Promise.all([
      api('/api/trending').catch(() => ({ tags: [] })),
      state.token ? api('/api/suggestions').catch(() => ({ users: [] })) : Promise.resolve({ users: [] }),
      api('/api/live-rooms').catch(() => ({ rooms: [] })),
      api('/api/shop').catch(() => ({ products: [] })),
      api('/api/events').catch(() => ({ events: [] })),
      api('/api/communities').catch(() => ({ communities: [] }))
    ]);
    panels.innerHTML = `
      ${lives.rooms.length ? `<div class="panel"><h3>🔴 Live now</h3>${lives.rooms.map(r =>
        `<div class="v8-row"><span><b>${esc(r.title)}</b><br><small>@${esc(r.host.username)} · ${r.viewersCount} watching</small></span>
        <button class="btn btn-accent btn-sm" onclick="v8JoinLive('${r.id}')">Watch</button></div>`).join('')}</div>` : ''}
      <div class="panel"><h3>Trending hashtags</h3><div class="chip-row">
        ${trending.tags.length ? trending.tags.map(t =>
          `<button class="chip" onclick="doSearch('#${esc(t.tag)}')">#${esc(t.tag)} · ${t.count}</button>`).join('')
          : '<span style="color:var(--ink2)">No hashtags yet — start one in your next post.</span>'}</div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:12px">
          <button class="btn btn-ghost btn-sm" onclick="v8GoLive()">🔴 Go live</button>
          <button class="btn btn-ghost btn-sm" onclick="v8Shop()">🛍 Shop</button>
          <button class="btn btn-ghost btn-sm" onclick="v8Events()">📅 Events</button>
          <button class="btn btn-ghost btn-sm" onclick="v8Communities()">👥 Communities</button>
          <button class="btn btn-ghost btn-sm" onclick="v8Creator()">📊 Creator dashboard</button>
        </div></div>
      ${suggestions.users.length ? `<div class="panel"><h3>Suggested people</h3>${suggestions.users.slice(0, 5).map(u =>
        `<div>${personRow(u)}<small class="v8-reason">${esc(u.suggestionReason || '')}</small></div>`).join('')}</div>` : ''}
      ${shop.products.length ? `<div class="panel"><h3>Shop</h3><div class="v8-shop-grid">${shop.products.slice(0, 4).map(v8ProductCard).join('')}</div></div>` : ''}
      ${events.events.length ? `<div class="panel"><h3>Upcoming events</h3>${events.events.slice(0, 3).map(v8EventRow).join('')}</div>` : ''}
      ${communities.communities.length ? `<div class="panel"><h3>Communities</h3>${communities.communities.slice(0, 4).map(v8CommunityRow).join('')}</div>` : ''}`;
  } catch (e) { panels.innerHTML = ''; }
};
function v8ProductCard(prod) {
  return `<div class="v8-product">
    ${prod.imageUrl ? `<img src="${esc(prod.imageUrl)}" alt="${esc(prod.title)}" loading="lazy">` : '<div class="v8-product-empty">🛍</div>'}
    <b>${esc(prod.title)}</b><span>${esc(prod.currency)} ${Number(prod.price).toLocaleString()}</span>
    <small>by @${esc(prod.seller ? prod.seller.username : '')}</small>
    ${prod.isMine ? `<button class="btn btn-ghost btn-sm" onclick="v8DeleteProduct('${prod.id}')">Remove</button>`
      : `<button class="btn btn-accent btn-sm" onclick="v8OrderProduct('${prod.id}','${esc(prod.title).replace(/'/g, '')}')">Order request</button>`}
  </div>`;
}
function v8EventRow(ev) {
  return `<div class="v8-row"><span><b>${esc(ev.title)}</b><br><small>${new Date(ev.startsAt).toLocaleString()}${ev.place ? ' · ' + esc(ev.place) : ''} · ${ev.yesCount} going</small></span>
    <span><button class="btn ${ev.myRsvp === 'yes' ? 'btn-accent' : 'btn-ghost'} btn-sm" onclick="v8Rsvp('${ev.id}','yes')">Going</button>
    <button class="btn ${ev.myRsvp === 'no' ? 'btn-accent' : 'btn-ghost'} btn-sm" onclick="v8Rsvp('${ev.id}','no')">No</button></span></div>`;
}
function v8CommunityRow(c) {
  return `<div class="v8-row"><span><b>${esc(c.name)}</b><br><small>${esc(c.topic || 'Community')} · ${c.membersCount} members · ${c.postsCount} posts</small></span>
    <span><button class="btn btn-ghost btn-sm" onclick="v8OpenCommunity('${c.id}')">Open</button>
    <button class="btn ${c.isMember ? 'btn-ghost' : 'btn-accent'} btn-sm" onclick="v8JoinCommunity('${c.id}')">${c.isMember ? 'Leave' : 'Join'}</button></span></div>`;
}
async function v8Shop() {
  const { products } = await api('/api/shop');
  openOverlay(`<div class="modal wide"><h3>Shop</h3>
    <p class="sub">Order requests go to the seller as a DM. CIRCLE does not process payments — agree payment/delivery with the seller directly.</p>
    <div class="v8-shop-grid">${products.length ? products.map(v8ProductCard).join('') : '<p>No products yet. Add the first one.</p>'}</div>
    <h4 style="margin-top:18px">Sell something</h4>
    <div class="field"><label>Title</label><input id="shop-title" maxlength="90"></div>
    <div class="v8-two"><div class="field"><label>Price</label><input id="shop-price" type="number" min="1"></div>
    <div class="field"><label>Currency</label><select id="shop-currency" class="select-input"><option>PKR</option><option>USD</option><option>EUR</option><option>GBP</option></select></div></div>
    <div class="field"><label>Description</label><textarea id="shop-desc" rows="2" maxlength="500"></textarea></div>
    <label class="btn btn-ghost btn-sm" style="cursor:pointer">Product photo
      <input type="file" accept="image/*" class="file-input" onchange="handleUpload(this,d=>{window._v8ShopPhoto=d;toast('Photo ready.')},1000)"></label>
    <div style="margin-top:14px"><button class="btn btn-accent" onclick="v8CreateProduct()">Add product</button></div></div>`);
}
async function v8CreateProduct() {
  try {
    await api('/api/shop', { method: 'POST', body: {
      title: document.getElementById('shop-title').value,
      price: Number(document.getElementById('shop-price').value),
      currency: document.getElementById('shop-currency').value,
      description: document.getElementById('shop-desc').value,
      imageUrl: window._v8ShopPhoto || '' } });
    window._v8ShopPhoto = '';
    toast('Product added to the shop.');
    v8Shop();
  } catch (e) { toast(e.message); }
}
async function v8DeleteProduct(id) {
  if (!confirm('Remove this product?')) return;
  try { await api('/api/shop/' + id, { method: 'DELETE' }); toast('Product removed.'); v8Shop(); }
  catch (e) { toast(e.message); }
}
async function v8OrderProduct(id, title) {
  const note = prompt('Order request for "' + title + '"\nAdd a note for the seller (size, city, quantity):', '');
  if (note === null) return;
  try {
    await api('/api/shop/' + id + '/order', { method: 'POST', body: { note } });
    toast('Order request sent to the seller in DMs.');
  } catch (e) { toast(e.message); }
}
async function v8Events() {
  const { events } = await api('/api/events');
  openOverlay(`<div class="modal wide"><h3>Events</h3>
    ${events.length ? events.map(v8EventRow).join('') : '<p>No upcoming events yet.</p>'}
    <h4 style="margin-top:18px">Create event</h4>
    <div class="field"><label>Title</label><input id="event-title" maxlength="100"></div>
    <div class="field"><label>Date & time</label><input id="event-when" type="datetime-local"></div>
    <div class="field"><label>Place / link</label><input id="event-place" maxlength="120"></div>
    <div class="field"><label>Description</label><textarea id="event-desc" rows="2" maxlength="500"></textarea></div>
    <button class="btn btn-accent" onclick="v8CreateEvent()">Create event</button></div>`);
}
async function v8CreateEvent() {
  try {
    await api('/api/events', { method: 'POST', body: {
      title: document.getElementById('event-title').value,
      startsAt: new Date(document.getElementById('event-when').value).toISOString(),
      place: document.getElementById('event-place').value,
      description: document.getElementById('event-desc').value } });
    toast('Event created. Followers can RSVP from Explore.');
    v8Events();
  } catch (e) { toast(e.message); }
}
async function v8Rsvp(id, answer) {
  try { await api('/api/events/' + id + '/rsvp', { method: 'POST', body: { answer } });
    toast(answer === 'yes' ? 'You are going. See you there!' : 'RSVP saved.');
    if (document.querySelector('.modal')) v8Events(); else if (state.view === 'explore') renderExplore();
  } catch (e) { toast(e.message); }
}
async function v8Communities() {
  const { communities } = await api('/api/communities');
  openOverlay(`<div class="modal wide"><h3>Communities</h3>
    ${communities.length ? communities.map(v8CommunityRow).join('') : '<p>No communities yet. Create the first one.</p>'}
    <h4 style="margin-top:18px">Create community</h4>
    <div class="field"><label>Name</label><input id="comm-name" maxlength="70"></div>
    <div class="field"><label>Topic</label><input id="comm-topic" maxlength="50" placeholder="e.g. Coding, Photography"></div>
    <div class="field"><label>Description</label><textarea id="comm-desc" rows="2" maxlength="300"></textarea></div>
    <button class="btn btn-accent" onclick="v8CreateCommunity()">Create community</button></div>`);
}
async function v8CreateCommunity() {
  try {
    const d = await api('/api/communities', { method: 'POST', body: {
      name: document.getElementById('comm-name').value,
      topic: document.getElementById('comm-topic').value,
      description: document.getElementById('comm-desc').value } });
    toast('Community created.');
    v8OpenCommunity(d.community.id);
  } catch (e) { toast(e.message); }
}
async function v8JoinCommunity(id) {
  try { const d = await api('/api/communities/' + id + '/join', { method: 'POST' });
    toast(d.community.isMember ? 'Joined ' + d.community.name : 'Left ' + d.community.name);
    if (document.querySelector('.modal')) v8Communities();
  } catch (e) { toast(e.message); }
}
async function v8OpenCommunity(id) {
  try {
    const d = await api('/api/communities/' + id + '/posts');
    openOverlay(`<div class="modal wide"><h3>${esc(d.community.name)}</h3>
      <p class="sub">${esc(d.community.description || d.community.topic || '')} · ${d.community.membersCount} members</p>
      ${d.community.isMember ? `<div class="field"><label>Post in this community</label>
        <textarea id="comm-post-text" rows="2" maxlength="1000" placeholder="Share with the community…"></textarea></div>
        <button class="btn btn-accent btn-sm" onclick="v8CommunityPost('${id}')">Post</button>`
        : `<button class="btn btn-accent btn-sm" onclick="v8JoinCommunity('${id}')">Join to post</button>`}
      <div style="margin-top:16px">${d.posts.length ? d.posts.map(p => postCard(p)).join('') : '<p>No posts yet.</p>'}</div></div>`);
    v7ObserveVideos(document.querySelector('.modal'));
  } catch (e) { toast(e.message); }
}
async function v8CommunityPost(id) {
  const text = document.getElementById('comm-post-text').value.trim();
  if (!text) return toast('Write something first.');
  try {
    await api('/api/posts', { method: 'POST', body: { content: text, communityId: id } });
    toast('Posted to the community.');
    v8OpenCommunity(id);
  } catch (e) { toast(e.message); }
}
async function v8Creator() {
  try {
    const d = await api('/api/me/creator');
    const maxViews = Math.max(1, ...d.days.map(x => x.views));
    openOverlay(`<div class="modal wide"><h3>Creator dashboard</h3>
      <p class="sub">Real counts from your posts — views count once per person per day when a post is actually seen.</p>
      <div class="v8-stat-grid">
        <div><b>${d.totalViews}</b><span>Total views</span></div>
        <div><b>${d.uniqueViewers}</b><span>Unique viewers</span></div>
        <div><b>${d.followers}</b><span>Followers</span></div>
        <div><b>${d.posts}</b><span>Posts</span></div>
        <div><b>${d.likes}</b><span>Likes</span></div>
        <div><b>${d.comments}</b><span>Comments</span></div>
      </div>
      <h4>Views — last 14 days</h4>
      <div class="v8-graph">${d.days.map(x =>
        `<span title="${x.day}: ${x.views} views, ${x.followers} new followers" style="height:${Math.max(4, Math.round((x.views / maxViews) * 100))}%"></span>`).join('')}</div>
      <h4>Top posts by views</h4>
      ${d.topPosts.length ? d.topPosts.map(p =>
        `<div class="v8-row"><span>${esc(p.content || '(media post)')}</span><small>👁 ${p.views} · ♥ ${p.likes} · 💬 ${p.comments}</small></div>`).join('')
        : '<p>No posts yet.</p>'}
    </div>`);
  } catch (e) { toast(e.message); }
}
async function v8Ama(username) {
  try {
    const d = await api('/api/ama/' + encodeURIComponent(username));
    const mine = state.me && d.host.id === state.me.id;
    openOverlay(`<div class="modal wide"><h3>Ask @${esc(d.host.username)} anything</h3>
      ${mine ? '<p class="sub">Answer questions below — answers also post to your feed.</p>'
        : `<div class="field"><label>Your question</label><input id="ama-q" maxlength="300" placeholder="Ask something…"></div>
           <button class="btn btn-accent btn-sm" onclick="v8AskAma('${esc(d.host.username)}')">Send question</button>`}
      <div style="margin-top:16px">${d.questions.length ? d.questions.map(q => `
        <div class="v8-ama"><b>Q:</b> ${esc(q.question)} <small>— @${esc(q.asker ? q.asker.username : '')}</small>
        ${q.answer ? `<div><b>A:</b> ${esc(q.answer)}</div>`
          : mine ? `<div class="v8-two" style="margin-top:8px"><input id="ama-a-${q.id}" placeholder="Your answer" maxlength="1000">
            <button class="btn btn-accent btn-sm" onclick="v8AnswerAma('${q.id}','${esc(d.host.username)}')">Answer</button></div>`
          : '<div><small>Waiting for answer…</small></div>'}</div>`).join('')
        : '<p>No questions yet.</p>'}</div></div>`);
  } catch (e) { toast(e.message); }
}
async function v8AskAma(username) {
  try {
    await api('/api/ama/' + encodeURIComponent(username), { method: 'POST',
      body: { question: document.getElementById('ama-q').value } });
    toast('Question sent.');
    v8Ama(username);
  } catch (e) { toast(e.message); }
}
async function v8AnswerAma(id, username) {
  try {
    await api('/api/ama/questions/' + id + '/answer', { method: 'POST',
      body: { answer: document.getElementById('ama-a-' + id).value } });
    toast('Answered — also posted to your feed.');
    v8Ama(username);
  } catch (e) { toast(e.message); }
}

/* ---- live rooms (small-audience WebRTC, polling signaling) ---- */
let v8Live = null;
async function v8GoLive() {
  const title = prompt('Live title:', 'Live on CIRCLE');
  if (title === null) return;
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia)
    return toast('Camera is not available in this browser.');
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
    const { room } = await api('/api/live-rooms', { method: 'POST', body: { title } });
    v8Live = { id: room.id, host: true, stream, peers: {}, timer: null };
    v8LiveUi(room, true);
    const video = document.getElementById('v8-live-video');
    if (video) { video.srcObject = stream; video.muted = true; video.play().catch(() => {}); }
    v8Live.timer = setInterval(v8LiveHostPoll, 2500);
    toast('You are live. Followers were notified.');
  } catch (e) { toast(e.message || 'Could not start live. Allow camera/microphone.'); }
}
async function v8JoinLive(id) {
  try {
    await api('/api/live-rooms/' + id + '/signal', { method: 'POST', body: { kind: 'join' } });
    const { room } = await api('/api/live-rooms/' + id);
    v8Live = { id, host: false, pc: null, timer: null, answered: false };
    v8LiveUi(room, false);
    v8Live.timer = setInterval(v8LiveViewerPoll, 2500);
    v8LiveViewerPoll();
  } catch (e) { toast(e.message); }
}
function v8LiveUi(room, isHost) {
  openOverlay(`<div class="modal wide v8-live-modal">
    <div class="v8-live-head"><span class="v8-live-badge">🔴 LIVE</span><b>${esc(room.title)}</b>
      <small id="v8-live-count">${room.viewersCount} watching</small></div>
    <video id="v8-live-video" playsinline autoplay ${isHost ? 'muted' : ''} class="v8-live-video"></video>
    <p class="create-hint">${isHost ? 'You are broadcasting from this device. Small-audience live: works best with a handful of viewers.'
      : 'Connecting to the live stream… if video does not start, the host connection may be limited on this network.'}</p>
    <div id="v8-live-comments" class="v8-live-comments">${v8LiveCommentsHtml(room)}</div>
    <div class="v8-two"><input id="v8-live-input" placeholder="Say something…" maxlength="300"
      onkeydown="if(event.key==='Enter')v8LiveComment()">
      <button class="btn btn-accent btn-sm" onclick="v8LiveComment()">Send</button></div>
    <div style="margin-top:12px;display:flex;gap:8px;flex-wrap:wrap">
      ${isHost ? `<button class="btn btn-sm" style="background:#FF3B5C;color:#fff" onclick="v8EndLive()">End live</button>` : ''}
      <button class="btn btn-ghost btn-sm" onclick="v8LeaveLive()">Leave</button>
      <button class="btn btn-ghost btn-sm" onclick="v8ShareScreen()">Share screen</button>
    </div></div>`);
}
function v8LiveCommentsHtml(room) {
  return (room.comments || []).map(c =>
    `<div><b>@${esc(c.author ? c.author.username : '')}</b> ${esc(c.text)}</div>`).join('') || '<small>No comments yet.</small>';
}
async function v8LiveComment() {
  const input = document.getElementById('v8-live-input');
  if (!input || !input.value.trim() || !v8Live) return;
  try {
    const { room } = await api('/api/live-rooms/' + v8Live.id + '/comment', { method: 'POST', body: { text: input.value.trim() } });
    input.value = '';
    const box = document.getElementById('v8-live-comments');
    if (box) { box.innerHTML = v8LiveCommentsHtml(room); box.scrollTop = box.scrollHeight; }
  } catch (e) { toast(e.message); }
}
const V8_ICE = [{ urls: 'stun:stun.l.google.com:19302' }];
async function v8LiveHostPoll() {
  if (!v8Live || !v8Live.host) return;
  try {
    const d = await api('/api/live-rooms/' + v8Live.id);
    const count = document.getElementById('v8-live-count');
    if (count) count.textContent = d.room.viewersCount + ' watching';
    const box = document.getElementById('v8-live-comments');
    if (box) box.innerHTML = v8LiveCommentsHtml(d.room);
    for (const viewerId of d.pendingViewers || []) {
      if (v8Live.peers[viewerId]) continue;
      const pc = new RTCPeerConnection({ iceServers: V8_ICE });
      v8Live.peers[viewerId] = pc;
      v8Live.stream.getTracks().forEach(t => pc.addTrack(t, v8Live.stream));
      pc.onicecandidate = e => {
        if (e.candidate) api('/api/live-rooms/' + v8Live.id + '/signal',
          { method: 'POST', body: { kind: 'ice', viewerId, candidate: e.candidate.toJSON() } }).catch(() => {});
      };
      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      await api('/api/live-rooms/' + v8Live.id + '/signal',
        { method: 'POST', body: { kind: 'offer', viewerId, offer: pc.localDescription.toJSON() } });
    }
    // Apply answers/ICE for connected viewers.
    for (const [viewerId, pc] of Object.entries(v8Live.peers)) {
      const sig = (d.hostSignals || {})[viewerId];
      if (!sig) continue;
      if (sig.answer && !pc.currentRemoteDescription) {
        try { await pc.setRemoteDescription(sig.answer); } catch (e) {}
      }
      if (Array.isArray(sig.viewerIce)) {
        for (const c of sig.viewerIce.splice(0)) {
          try { await pc.addIceCandidate(c); } catch (e) {}
        }
      }
    }
  } catch (e) {}
}
async function v8LiveViewerPoll() {
  if (!v8Live || v8Live.host) return;
  try {
    const d = await api('/api/live-rooms/' + v8Live.id);
    const count = document.getElementById('v8-live-count');
    if (count) count.textContent = d.room.viewersCount + ' watching';
    const box = document.getElementById('v8-live-comments');
    if (box) box.innerHTML = v8LiveCommentsHtml(d.room);
    if (d.room.status !== 'live') { toast('This live has ended.'); v8LeaveLive(); return; }
    const sig = d.signal;
    if (sig && sig.offer && !v8Live.answered) {
      v8Live.answered = true;
      const pc = new RTCPeerConnection({ iceServers: V8_ICE });
      v8Live.pc = pc;
      pc.ontrack = e => {
        const video = document.getElementById('v8-live-video');
        if (video && e.streams[0]) { video.srcObject = e.streams[0]; video.play().catch(() => {}); }
      };
      pc.onicecandidate = e => {
        if (e.candidate) api('/api/live-rooms/' + v8Live.id + '/signal',
          { method: 'POST', body: { kind: 'ice', candidate: e.candidate.toJSON() } }).catch(() => {});
      };
      await pc.setRemoteDescription(sig.offer);
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);
      await api('/api/live-rooms/' + v8Live.id + '/signal',
        { method: 'POST', body: { kind: 'answer', answer: pc.localDescription.toJSON() } });
    }
    if (v8Live.pc && sig && Array.isArray(sig.hostIce)) {
      for (const c of sig.hostIce.splice(0)) {
        try { await v8Live.pc.addIceCandidate(c); } catch (e) {}
      }
    }
  } catch (e) {}
}
async function v8EndLive() {
  if (!v8Live) return;
  try { await api('/api/live-rooms/' + v8Live.id + '/end', { method: 'POST' }); } catch (e) {}
  v8LeaveLive();
  toast('Live ended.');
}
function v8LeaveLive() {
  if (v8Live) {
    clearInterval(v8Live.timer);
    if (v8Live.stream) v8Live.stream.getTracks().forEach(t => t.stop());
    Object.values(v8Live.peers || {}).forEach(pc => { try { pc.close(); } catch (e) {} });
    if (v8Live.pc) try { v8Live.pc.close(); } catch (e) {}
    v8Live = null;
  }
  closeOverlay();
}
async function v8ShareScreen() {
  if (!navigator.mediaDevices || !navigator.mediaDevices.getDisplayMedia)
    return toast('Screen share is not supported in this browser.');
  try {
    const screen = await navigator.mediaDevices.getDisplayMedia({ video: true });
    const video = document.getElementById('v8-live-video');
    if (v8Live && v8Live.host && v8Live.stream) {
      const track = screen.getVideoTracks()[0];
      Object.values(v8Live.peers || {}).forEach(pc => {
        const sender = pc.getSenders().find(s => s.track && s.track.kind === 'video');
        if (sender) sender.replaceTrack(track);
      });
      if (video) video.srcObject = screen;
      track.onended = () => { if (video && v8Live) video.srcObject = v8Live.stream; };
      toast('Sharing your screen to live viewers.');
    } else if (video) {
      video.srcObject = screen;
      toast('Screen preview on. Start a live or call to share it with others.');
    }
  } catch (e) { toast('Screen share cancelled or blocked.'); }
}

/* ---- chat extras: edit/delete, voice speed, search, pin, theme, disappearing ---- */
const _v8MsgBubble = msgBubble;
msgBubble = function (m) {
  if (m.deleted) {
    const mine = m.fromId === state.me.id;
    return `<div class="msg-row ${mine ? 'me' : ''}" data-mid="${m.id}">
      <div class="bubble-msg ${mine ? 'me' : ''} v8-deleted"><span class="msg-text">This message was deleted</span>
      <small>${v7Clock(m.createdAt)}</small></div></div>`;
  }
  let html = _v8MsgBubble(m);
  const mine = m.fromId === state.me.id;
  const tools = [];
  if (mine && m.type === 'text') tools.push(`<button type="button" title="Edit (15 min)" aria-label="Edit message" onclick="v8EditMessage('${m.id}')">${icon('pen', 14)}</button>`);
  if (mine) tools.push(`<button type="button" title="Delete" aria-label="Delete message" onclick="v8DeleteMessage('${m.id}')">${icon('trash', 14)}</button>`);
  if (m.type === 'voice') tools.push(`<button type="button" title="Voice speed" aria-label="Voice speed" onclick="v8VoiceSpeed(this)">1x</button>`);
  if (tools.length) html = html.replace('</span>\n  </div>', tools.join('') + '</span>\n  </div>');
  if (m.editedAt) html = html.replace('<small>', '<small>edited · ');
  if (m.expiresAt) html = html.replace('<small>', '<small>⏳ disappearing · ');
  return html;
};
async function v8EditMessage(id) {
  const row = document.querySelector(`[data-mid="${id}"] .msg-text`);
  const current = row ? row.textContent : '';
  const text = prompt('Edit message:', current);
  if (text === null || !text.trim()) return;
  try {
    const { message } = await api('/api/message-items/' + id, { method: 'PUT', body: { text: text.trim() } });
    const el = document.querySelector(`[data-mid="${id}"]`);
    if (el) el.outerHTML = msgBubble(message);
    toast('Message edited.');
  } catch (e) { toast(e.message); }
}
async function v8DeleteMessage(id) {
  if (!confirm('Delete this message for everyone?')) return;
  try {
    const { message } = await api('/api/message-items/' + id, { method: 'DELETE' });
    const el = document.querySelector(`[data-mid="${id}"]`);
    if (el) el.outerHTML = msgBubble(message);
    toast('Message deleted.');
  } catch (e) { toast(e.message); }
}
function v8VoiceSpeed(btn) {
  const row = btn.closest('.msg-row');
  const audio = row ? row.querySelector('audio') : null;
  if (!audio) return;
  const speeds = [1, 1.5, 2];
  const next = speeds[(speeds.indexOf(audio.playbackRate) + 1) % speeds.length] || 1;
  audio.playbackRate = next;
  btn.textContent = next + 'x';
  toast('Voice speed ' + next + 'x');
}
function v8ChatThemeColor(name) {
  return { coral: '#E4572E', teal: '#0F766E', blue: '#1D4ED8', purple: '#7C3AED',
    pink: '#DB2777', green: '#16A34A', dark: '#334155' }[name] || '';
}
async function v8SetChatTheme(userId, name) {
  try {
    const d = await api('/api/me/settings', { method: 'PUT', body: { chatThemes: { [userId]: name } } });
    window._settings = d.settings;
    v8ApplyChatTheme(userId);
    toast(name ? 'Chat theme saved.' : 'Chat theme cleared.');
  } catch (e) { toast(e.message); }
}
function v8ApplyChatTheme(userId) {
  const themes = (window._settings && window._settings.chatThemes) || {};
  const color = v8ChatThemeColor(themes[userId]);
  document.querySelectorAll('.bubble-msg.me').forEach(b => {
    if (color) b.style.background = color; else b.style.background = '';
  });
}
async function v8TogglePinChat(userId) {
  const pinned = new Set((window._settings && window._settings.pinnedChatIds) || []);
  if (pinned.has(userId)) pinned.delete(userId); else pinned.add(userId);
  try {
    const d = await api('/api/me/settings', { method: 'PUT', body: { pinnedChatIds: [...pinned] } });
    window._settings = d.settings;
    toast(pinned.has(userId) ? 'Chat pinned to top.' : 'Chat unpinned.');
    if (state.view === 'messages') renderMessages();
  } catch (e) { toast(e.message); }
}
function v8InjectThreadTools() {
  const head = document.querySelector('.thread-head, .chat-head');
  const userId = state.threadUser;
  if (!head || !userId || document.getElementById('v8-thread-tools')) return;
  const bar = document.createElement('div');
  bar.id = 'v8-thread-tools';
  bar.className = 'v8-thread-tools';
  bar.innerHTML = `
    <input id="v8-msg-search" placeholder="Search in chat…" aria-label="Search messages"
      oninput="v8SearchThread(this.value)">
    <select aria-label="Chat theme" onchange="v8SetChatTheme('${userId}',this.value)">
      <option value="">Theme</option>${['coral','teal','blue','purple','pink','green','dark']
        .map(c => `<option value="${c}">${c[0].toUpperCase() + c.slice(1)}</option>`).join('')}
    </select>
    <select id="v8-disappear" aria-label="Disappearing messages">
      <option value="0">Disappearing: off</option><option value="3600">1 hour</option>
      <option value="86400">24 hours</option><option value="604800">7 days</option>
    </select>
    <button type="button" class="btn btn-ghost btn-sm" onclick="v8TogglePinChat('${userId}')">📌 Pin</button>
    <button type="button" class="btn btn-ghost btn-sm" onclick="v8Dictate()">🎤 Dictate</button>
    <button type="button" class="btn btn-ghost btn-sm" onclick="v8SmartReplies()">💬 Smart replies</button>`;
  head.after(bar);
  v8ApplyChatTheme(userId);
}
function v8SearchThread(q) {
  const needle = String(q || '').toLowerCase();
  document.querySelectorAll('.msg-row').forEach(row => {
    row.style.display = !needle || row.textContent.toLowerCase().includes(needle) ? '' : 'none';
  });
}
function v8Dictate() {
  const Rec = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!Rec) return toast('Voice transcription is not supported in this browser. Try Chrome.');
  const rec = new Rec();
  rec.lang = 'en-US';
  rec.interimResults = false;
  rec.onresult = e => {
    const text = e.results[0][0].transcript;
    const input = document.querySelector('#thread-input, .composer input, .composer textarea');
    if (input) { input.value = (input.value + ' ' + text).trim(); input.focus(); }
    toast('Transcribed into the message box.');
  };
  rec.onerror = () => toast('Could not transcribe. Check microphone permission.');
  rec.start();
  toast('Listening… speak now.');
}
async function v8SmartReplies() {
  const rows = [...document.querySelectorAll('.msg-row:not(.me) .msg-text')];
  const last = rows.length ? rows[rows.length - 1].textContent : '';
  try {
    const { replies } = await api('/api/suggest/replies', { method: 'POST', body: { text: last } });
    let box = document.getElementById('v8-smart-replies');
    if (!box) {
      box = document.createElement('div');
      box.id = 'v8-smart-replies'; box.className = 'chip-row';
      const tools = document.getElementById('v8-thread-tools');
      if (tools) tools.after(box);
    }
    box.innerHTML = replies.map(r =>
      `<button type="button" class="chip" onclick="v8UseReply(this.textContent)">${esc(r)}</button>`).join('');
  } catch (e) { toast(e.message); }
}
function v8UseReply(text) {
  const input = document.querySelector('#thread-input, .composer input, .composer textarea');
  if (input) { input.value = text.trim(); input.focus(); }
}
/* Disappearing timer rides along with the next sent message. */
const _apiForDisappear = api;
api = async function (path, opts) {
  if (opts && opts.method === 'POST' && /^\/api\/messages\/[^/]+$/.test(path) && opts.body && opts.body.text) {
    const sel = document.getElementById('v8-disappear');
    if (sel && Number(sel.value)) opts = { ...opts, body: { ...opts.body, disappearSeconds: Number(sel.value) } };
  }
  return _apiForDisappear(path, opts);
};

/* ---- story viewer extras: poll vote, question answer, tone ---- */
function v8InjectStoryViewer() {
  const viewer = document.querySelector('.story-viewer');
  if (!viewer || viewer.dataset.v8Done) return;
  const items = window._stories || [];
  // Find the currently shown story item by image src match.
  const img = viewer.querySelector('img');
  let item = null;
  for (const g of items) for (const it of g.items || []) {
    if (img && it.imageUrl && img.src.includes(it.imageUrl.split('?')[0].split('/').slice(-3).join('/'))) item = it;
  }
  if (!item) return;
  viewer.dataset.v8Done = '1';
  if (item.tone) v8PlayTone(item.tone);
  const panel = document.createElement('div');
  panel.className = 'v8-story-panel';
  let html = '';
  if (item.poll) {
    const total = item.poll.totalVotes || 0;
    html += `<div class="v8-poll story-poll"><b>${esc(item.poll.question)}</b>${item.poll.options.map((opt, idx) => {
      const count = (item.poll.votes || []).filter(v => v === idx).length;
      const pct = total ? Math.round((count / total) * 100) : 0;
      return `<button type="button" class="v8-poll-opt ${item.poll.myVote === idx ? 'mine' : ''}" onclick="v8VoteStory('${item.id}',${idx},this)">
        <span class="v8-poll-fill" style="width:${item.poll.myVote === null ? 0 : pct}%"></span>
        <span>${esc(opt)}</span><b>${item.poll.myVote === null ? '' : pct + '%'}</b></button>`;
    }).join('')}<small>${total} votes</small></div>`;
  }
  if (item.question) {
    html += `<div class="v8-story-question"><b>${esc(item.question.prompt)}</b>
      <div class="v8-two"><input id="v8-story-answer" placeholder="Your answer…" maxlength="500">
      <button class="btn btn-accent btn-sm" onclick="v8AnswerStory('${item.id}')">Send</button></div>
      <small>Your answer goes to their DMs.</small></div>`;
  }
  if (html) { panel.innerHTML = html; viewer.appendChild(panel); }
}
async function v8VoteStory(id, option, btn) {
  try {
    const d = await api('/api/stories/' + id + '/vote', { method: 'POST', body: { option } });
    toast('Vote saved.');
    const poll = btn.closest('.v8-poll');
    if (poll) poll.querySelectorAll('.v8-poll-opt').forEach((el, idx) => {
      const pct = d.totalVotes ? Math.round(((d.counts[idx] || 0) / d.totalVotes) * 100) : 0;
      el.classList.toggle('mine', idx === option);
      const fill = el.querySelector('.v8-poll-fill'); if (fill) fill.style.width = pct + '%';
      const b = el.querySelector('b'); if (b) b.textContent = pct + '%';
    });
  } catch (e) { toast(e.message); }
}
async function v8AnswerStory(id) {
  const input = document.getElementById('v8-story-answer');
  if (!input || !input.value.trim()) return toast('Write an answer first.');
  try {
    await api('/api/stories/' + id + '/answer', { method: 'POST', body: { answer: input.value.trim() } });
    input.value = '';
    toast('Answer sent to their DMs.');
  } catch (e) { toast(e.message); }
}
/* Screenshot heads-up: the web cannot reliably detect screenshots. We only
   note when the story tab loses visibility and tell the viewer honestly. */
document.addEventListener('visibilitychange', () => {
  if (document.hidden && document.querySelector('.story-viewer')) {
    window._v8StoryHidden = true;
  }
});
setInterval(() => {
  v8InjectThreadTools();
  v8InjectStoryViewer();
}, 1200);

/* ---- settings extras ---- */
const _v8RenderSettings = renderSettings;
renderSettings = async function () {
  await _v8RenderSettings();
  const body = document.getElementById('settings-body');
  if (!body || document.getElementById('v8-settings')) return;
  const me = state.me || {};
  const wrap = document.createElement('div');
  wrap.id = 'v8-settings';
  wrap.innerHTML = `
  <div class="settings-card"><h3>Push notifications</h3>
    <p class="sub2">Likes, comments, follows and messages on this device. In the Android app (WebView) push may be limited by the system — in-app alerts always work.</p>
    <div style="display:flex;gap:8px;flex-wrap:wrap">
      <button class="btn btn-accent btn-sm" onclick="v8EnablePush()">Turn on push</button>
      <button class="btn btn-ghost btn-sm" onclick="v8DisablePush()">Turn off</button>
      <button class="btn btn-ghost btn-sm" onclick="v8TestPush()">Send test</button>
    </div><p class="create-hint" id="v8-push-status"></p></div>
  <div class="settings-card"><h3>Two-factor authentication</h3>
    <p class="sub2">${me.twoFactorEnabled ? 'Two-factor is ON. Login needs your authenticator code.' : 'Add an authenticator app code on top of your password.'}</p>
    <div id="v8-2fa-box">
      ${me.twoFactorEnabled
        ? `<div class="field"><label>Current password</label><input id="v8-2fa-pass" type="password"></div>
           <div class="field"><label>Authenticator code</label><input id="v8-2fa-code" inputmode="numeric" maxlength="6"></div>
           <button class="btn btn-ghost btn-sm" onclick="v8Disable2fa()">Turn off two-factor</button>`
        : `<div class="field"><label>Current password</label><input id="v8-2fa-pass" type="password"></div>
           <button class="btn btn-accent btn-sm" onclick="v8Setup2fa()">Set up two-factor</button>
           <div id="v8-2fa-setup"></div>`}
    </div></div>
  <div class="settings-card"><h3>Devices & sessions</h3>
    <p class="sub2">Every signed-in device. Sign out anything you do not recognise.</p>
    <div id="v8-sessions">Loading…</div>
    <button class="btn btn-ghost btn-sm" onclick="v8LogoutAll()">Sign out all other devices</button></div>
  <div class="settings-card"><h3>Close friends</h3>
    <p class="sub2">Close-friends stories are visible only to people on this list.</p>
    <div id="v8-close-friends">Loading…</div></div>
  <div class="settings-card"><h3>Creator & shop</h3>
    <div style="display:flex;gap:8px;flex-wrap:wrap">
      <button class="btn btn-ghost btn-sm" onclick="v8Creator()">Creator dashboard</button>
      <button class="btn btn-ghost btn-sm" onclick="v8Shop()">Shop</button>
      <button class="btn btn-ghost btn-sm" onclick="v8Events()">Events</button>
      <button class="btn btn-ghost btn-sm" onclick="v8Communities()">Communities</button>
      <button class="btn btn-ghost btn-sm" onclick="v8GoLive()">Go live</button>
      <button class="btn btn-ghost btn-sm" onclick="v8Ama('${esc(me.username || '')}')">My AMA questions</button>
    </div>
    <div class="field" style="margin-top:12px"><label>Support / tip link (your own link, shown on your profile)</label>
      <input id="v8-support" placeholder="https://…" value="${esc(me.supportUrl || '')}"></div>
    <button class="btn btn-accent btn-sm" onclick="v8SaveSupport()">Save support link</button></div>
  <div class="settings-card"><h3>Birthday & reminders</h3>
    <div class="field"><label>Birthday (MM-DD)</label><input id="v8-birthday" placeholder="e.g. 08-14" maxlength="5" value="${esc(me.birthday || '')}"></div>
    <button class="btn btn-accent btn-sm" onclick="v8SaveBirthday()">Save birthday</button>
    <div id="v8-birthdays" style="margin-top:10px"></div></div>
  <div class="settings-card"><h3>Appearance & language</h3>
    <div class="set-row"><div><b>Colour theme</b><span>Accent colour across CIRCLE</span></div>
      <div class="seg">${['coral','ocean','sunset','forest','royal'].map(a =>
        `<button class="${(localStorage.getItem('circle_accent') || 'coral') === a ? 'on' : ''}" onclick="v8SetAccent('${a}')">${a[0].toUpperCase() + a.slice(1)}</button>`).join('')}</div></div>
    <div class="set-row"><div><b>Language</b><span>English is default; Roman Urdu translates main labels</span></div>
      <div class="seg">
        <button class="${(localStorage.getItem('circle_lang') || 'en') === 'en' ? 'on' : ''}" onclick="v8SetLang('en')">English</button>
        <button class="${localStorage.getItem('circle_lang') === 'ur' ? 'on' : ''}" onclick="v8SetLang('ur')">Roman Urdu</button>
      </div></div>
    <div class="set-row"><div><b>Data saver</b><span>Videos load only when you tap play</span></div>
      <button class="switch ${localStorage.getItem('circle_datasaver') === '1' ? 'on' : ''}" onclick="v8ToggleDataSaver(this)" aria-label="Data saver"></button></div>
    <div class="set-row"><div><b>Hide like counts</b><span>Hide likes on all your posts</span></div>
      <button class="switch ${(window._settings && window._settings.hideLikes) ? 'on' : ''}" onclick="saveSetting('hideLikes',${!(window._settings && window._settings.hideLikes)},this)" aria-label="Hide likes"></button></div>
  </div>
  <div class="settings-card"><h3>Accounts on this device</h3>
    <div id="v8-accounts">${v8AccountsHtml()}</div></div>
  <div class="settings-card"><h3>Your data</h3>
    <p class="sub2">Download your profile, posts, messages and settings as JSON. Chat backup exports your conversations; restore opens a readable copy (messages from other people cannot be recreated on the server).</p>
    <div style="display:flex;gap:8px;flex-wrap:wrap">
      <button class="btn btn-accent btn-sm" onclick="v8ExportData()">Download my data</button>
      <button class="btn btn-ghost btn-sm" onclick="v8BackupChats()">Backup chats</button>
      <label class="btn btn-ghost btn-sm" style="cursor:pointer">Restore chat backup
        <input type="file" accept="application/json" class="file-input" onchange="v8RestoreChats(this)"></label>
    </div>
    <p class="create-hint">CIRCLE v6.3.0 · Add CIRCLE to your home screen from the browser menu for app shortcuts (Create, Messages, Explore).</p></div>`;
  body.appendChild(wrap);
  v8LoadSessions(); v8LoadCloseFriends(); v8LoadBirthdays(); v8PushStatus();
};
function v8AccountsHtml() {
  const list = v8Accounts();
  if (!list.length) return '<p style="color:var(--ink2)">No saved accounts yet. Sign in once and the account appears here for quick switching.</p>';
  return list.map(a => `<div class="v8-row"><span><b>${esc(a.user.name)}</b><br><small>@${esc(a.user.username)}${state.me && a.user.id === state.me.id ? ' · current' : ''}</small></span>
    <span>${state.me && a.user.id === state.me.id ? '' : `<button class="btn btn-accent btn-sm" onclick="v8SwitchAccount('${a.user.id}')">Switch</button>`}
    <button class="btn btn-ghost btn-sm" onclick="v8ForgetAccount('${a.user.id}')">Remove</button></span></div>`).join('');
}
async function v8LoadSessions() {
  const el = document.getElementById('v8-sessions');
  if (!el) return;
  try {
    const { sessions } = await api('/api/me/sessions');
    el.innerHTML = sessions.length ? sessions.map(s => `<div class="v8-row">
      <span><b>${esc(s.device)}</b>${s.current ? ' · this device' : ''}<br>
      <small>Signed in ${timeAgo(s.createdAt)} · last active ${timeAgo(s.lastSeenAt || s.createdAt)}</small></span>
      <button class="btn btn-ghost btn-sm" onclick="v8RevokeSession('${s.id}',${s.current})">Sign out</button></div>`).join('')
      : '<p>No active sessions recorded yet.</p>';
  } catch (e) { el.innerHTML = '<p>' + esc(e.message) + '</p>'; }
}
async function v8RevokeSession(id, current) {
  try {
    await api('/api/me/sessions/' + id, { method: 'DELETE' });
    if (current) { toast('This device signed out.'); logout(); return; }
    toast('Device signed out.');
    v8LoadSessions();
  } catch (e) { toast(e.message); }
}
async function v8LogoutAll() {
  try {
    const d = await api('/api/me/logout-all', { method: 'POST' });
    if (d.token) { state.token = d.token; localStorage.setItem('circle_token', d.token); }
    toast(d.message || 'Other devices signed out.');
    v8LoadSessions();
  } catch (e) { toast(e.message); }
}
async function v8LoadCloseFriends() {
  const el = document.getElementById('v8-close-friends');
  if (!el) return;
  try {
    const d = await api('/api/me/close-friends');
    window._v8CloseIds = new Set(d.closeFriendIds || []);
    el.innerHTML = d.following.length ? d.following.map(u => `<div class="v8-row">
      <span><b>${esc(u.name)}</b><br><small>@${esc(u.username)}</small></span>
      <button class="btn ${window._v8CloseIds.has(u.id) ? 'btn-accent' : 'btn-ghost'} btn-sm"
        onclick="v8ToggleCloseFriend('${u.id}',this)">${window._v8CloseIds.has(u.id) ? 'Close friend ✓' : 'Add'}</button></div>`).join('')
      : '<p>Follow people first, then add them as close friends.</p>';
  } catch (e) { el.innerHTML = '<p>' + esc(e.message) + '</p>'; }
}
async function v8ToggleCloseFriend(id, btn) {
  const set = window._v8CloseIds || new Set();
  if (set.has(id)) set.delete(id); else set.add(id);
  try {
    await api('/api/me/close-friends', { method: 'PUT', body: { userIds: [...set] } });
    window._v8CloseIds = set;
    btn.textContent = set.has(id) ? 'Close friend ✓' : 'Add';
    btn.classList.toggle('btn-accent', set.has(id));
    btn.classList.toggle('btn-ghost', !set.has(id));
  } catch (e) { toast(e.message); }
}
async function v8LoadBirthdays() {
  const el = document.getElementById('v8-birthdays');
  if (!el) return;
  try {
    const { birthdays } = await api('/api/me/birthdays');
    el.innerHTML = birthdays.length ? birthdays.map(b =>
      `<div class="v8-row"><span>🎂 <b>${esc(b.user.name)}</b> — birthday ${b.when}</span>
       <button class="btn btn-ghost btn-sm" onclick="openThread('${b.user.id}')">Wish them</button></div>`).join('')
      : '<small style="color:var(--ink2)">No birthdays today or tomorrow among people you follow.</small>';
  } catch (e) {}
}
async function v8SaveBirthday() {
  try {
    const d = await api('/api/me/settings', { method: 'PUT', body: { birthday: document.getElementById('v8-birthday').value.trim() } });
    state.me = d.user;
    toast('Birthday saved.');
  } catch (e) { toast(e.message); }
}
async function v8SaveSupport() {
  try {
    const d = await api('/api/me/settings', { method: 'PUT', body: { supportUrl: document.getElementById('v8-support').value.trim() } });
    state.me = d.user;
    toast('Support link saved on your profile.');
  } catch (e) { toast(e.message); }
}
async function v8Setup2fa() {
  try {
    const d = await api('/api/me/2fa/setup', { method: 'POST',
      body: { password: document.getElementById('v8-2fa-pass').value } });
    document.getElementById('v8-2fa-setup').innerHTML = `
      <p class="sub2" style="margin-top:12px">In your authenticator app (Google Authenticator, Authy…), add an account with this setup key:</p>
      <div class="v8-secret">${esc(d.secret)}</div>
      <p class="create-hint">Or open this link on the phone with the authenticator app:<br>
      <a href="${esc(d.otpauthUrl)}">${esc(d.otpauthUrl)}</a></p>
      <div class="field"><label>6-digit code from the app</label><input id="v8-2fa-enable-code" inputmode="numeric" maxlength="6"></div>
      <button class="btn btn-accent btn-sm" onclick="v8Enable2fa()">Turn on two-factor</button>`;
  } catch (e) { toast(e.message); }
}
async function v8Enable2fa() {
  try {
    const d = await api('/api/me/2fa/enable', { method: 'POST',
      body: { code: document.getElementById('v8-2fa-enable-code').value.trim() } });
    openOverlay(`<div class="modal"><h3>Two-factor is on</h3>
      <p class="sub">Save these recovery codes somewhere safe. Each works once if you lose your authenticator.</p>
      <div class="v8-secret">${d.recoveryCodes.map(esc).join('<br>')}</div>
      <button class="btn btn-accent" style="margin-top:14px" onclick="closeOverlay();renderSettings()">Done</button></div>`);
    if (state.me) state.me.twoFactorEnabled = true;
  } catch (e) { toast(e.message); }
}
async function v8Disable2fa() {
  try {
    await api('/api/me/2fa/disable', { method: 'POST', body: {
      password: document.getElementById('v8-2fa-pass').value,
      code: document.getElementById('v8-2fa-code').value.trim() } });
    if (state.me) state.me.twoFactorEnabled = false;
    toast('Two-factor turned off.');
    renderSettings();
  } catch (e) { toast(e.message); }
}
function v8DownloadJson(name, data) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
async function v8ExportData() {
  try { v8DownloadJson('circle-my-data.json', await api('/api/me/export')); toast('Your data download started.'); }
  catch (e) { toast(e.message); }
}
async function v8BackupChats() {
  try {
    const data = await api('/api/me/export');
    v8DownloadJson('circle-chat-backup.json', { exportedAt: data.exportedAt, messages: data.messages });
    toast('Chat backup downloaded.');
  } catch (e) { toast(e.message); }
}
async function v8RestoreChats(input) {
  const file = input.files && input.files[0];
  input.value = '';
  if (!file) return;
  try {
    const data = JSON.parse(await file.text());
    const messages = data.messages || [];
    openOverlay(`<div class="modal wide"><h3>Chat backup</h3>
      <p class="sub">${messages.length} messages in this backup. This is a readable restore copy — original messages from other people cannot be recreated on the server.</p>
      <div class="v8-backup-list">${messages.slice(-200).map(m =>
        `<div><small>${new Date(m.createdAt).toLocaleString()}</small> <b>${esc(m.sender ? m.sender.name : '')}:</b> ${esc(m.text || '')}</div>`).join('')}</div>
      <button class="btn btn-ghost" style="margin-top:12px" onclick="closeOverlay()">Close</button></div>`);
  } catch (e) { toast('That backup file could not be read.'); }
}
/* Push */
function v8UrlB64ToUint8(base64) {
  const padding = '='.repeat((4 - base64.length % 4) % 4);
  const raw = atob((base64 + padding).replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from([...raw].map(c => c.charCodeAt(0)));
}
async function v8PushStatus() {
  const el = document.getElementById('v8-push-status');
  if (!el) return;
  if (!('serviceWorker' in navigator) || !('PushManager' in window)) {
    el.textContent = 'Push is not supported in this browser/app view. In-app notifications still work.';
    return;
  }
  try {
    const reg = await navigator.serviceWorker.ready;
    const sub = await reg.pushManager.getSubscription();
    el.textContent = sub ? 'Push is ON for this device.' : 'Push is off for this device.';
  } catch (e) { el.textContent = ''; }
}
async function v8EnablePush() {
  if (!('serviceWorker' in navigator) || !('PushManager' in window))
    return toast('Push is not supported here. In-app notifications still work.');
  try {
    const permission = await Notification.requestPermission();
    if (permission !== 'granted') return toast('Notification permission was not granted.');
    const config = await api('/api/push/config');
    if (!config.enabled || !config.publicKey) return toast('Push is not available on the server yet.');
    const reg = await navigator.serviceWorker.ready;
    const sub = await reg.pushManager.subscribe({
      userVisibleOnly: true, applicationServerKey: v8UrlB64ToUint8(config.publicKey) });
    await api('/api/push/subscribe', { method: 'POST', body: { subscription: sub.toJSON() } });
    toast('Push notifications are on for this device.');
    v8PushStatus();
  } catch (e) { toast(e.message || 'Could not enable push.'); }
}
async function v8DisablePush() {
  try {
    const reg = await navigator.serviceWorker.ready;
    const sub = await reg.pushManager.getSubscription();
    if (sub) {
      await api('/api/push/subscribe', { method: 'DELETE', body: { endpoint: sub.endpoint } });
      await sub.unsubscribe();
    }
    await api('/api/me/settings', { method: 'PUT', body: { pushEnabled: false } });
    toast('Push turned off.');
    v8PushStatus();
  } catch (e) { toast(e.message); }
}
async function v8TestPush() {
  try {
    const d = await api('/api/push/test', { method: 'POST' });
    toast('Test push sent to ' + d.devices + ' device(s).');
  } catch (e) { toast(e.message); }
}

/* ---- themes, language, data saver, PiP ---- */
function v8ApplyAccent() {
  const accent = localStorage.getItem('circle_accent') || 'coral';
  document.body.dataset.accent = accent;
}
async function v8SetAccent(accent) {
  localStorage.setItem('circle_accent', accent);
  v8ApplyAccent();
  try { await api('/api/me/settings', { method: 'PUT', body: { accent } }); } catch (e) {}
  renderSettings();
}
const V8_URDU = {
  'Home': 'Ghar', 'Explore': 'Dhoondo', 'Reels': 'Reels', 'Messages': 'Paigham',
  'Alerts': 'Alerts', 'Saved': 'Mehfooz', 'Profile': 'Profile', 'Settings': 'Settings',
  'Create': 'Banao', 'Create post': 'Post banao', 'New reel': 'Nayi reel',
  'Add to your story': 'Story lagao', 'Share': 'Share karo', 'Cancel': 'Cancel',
  'Publish reel': 'Reel publish karo', 'Publish story': 'Story publish karo',
  'Search people, posts, #tags': 'Log, posts, #tags dhoondo',
  'Suggested people': 'Tajweez karda log', 'Trending hashtags': 'Trending hashtags',
  'Notifications': 'Notifications', 'Followers': 'Followers', 'Following': 'Following',
  'Posts': 'Posts', 'Edit profile': 'Profile edit karo', 'Log out': 'Log out',
  'Creator dashboard': 'Creator dashboard', 'Shop': 'Dukan', 'Events': 'Events',
  'Communities': 'Communities', 'Go live': 'Live jao'
};
let v8Translating = false;
function v8Translate() {
  if (localStorage.getItem('circle_lang') !== 'ur' || v8Translating) return;
  v8Translating = true;
  try {
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    const nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    for (const node of nodes) {
      const key = node.textContent.trim();
      if (V8_URDU[key]) node.textContent = node.textContent.replace(key, V8_URDU[key]);
    }
    document.querySelectorAll('input[placeholder]').forEach(input => {
      if (V8_URDU[input.placeholder]) input.placeholder = V8_URDU[input.placeholder];
    });
  } catch (e) {}
  v8Translating = false;
}
async function v8SetLang(lang) {
  localStorage.setItem('circle_lang', lang);
  try { await api('/api/me/settings', { method: 'PUT', body: { language: lang } }); } catch (e) {}
  toast(lang === 'ur' ? 'Roman Urdu labels on. Kuch labels English rahenge.' : 'English labels on.');
  renderApp();
}
function v8ToggleDataSaver(btn) {
  const on = localStorage.getItem('circle_datasaver') !== '1';
  localStorage.setItem('circle_datasaver', on ? '1' : '0');
  if (btn) btn.classList.toggle('on', on);
  toast(on ? 'Data saver on — videos load on tap.' : 'Data saver off.');
  v8EnhanceVideos();
}
function v8EnhanceVideos() {
  const saver = localStorage.getItem('circle_datasaver') === '1';
  document.querySelectorAll('video.feed-video, .reel-card video').forEach(v => {
    if (saver && v.preload !== 'none' && v.paused) v.preload = 'none';
    const wrap = v.closest('.post-video, .reel-card');
    if (wrap && document.pictureInPictureEnabled && !wrap.querySelector('.v8-pip')) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'vc-btn v8-pip';
      btn.title = 'Picture in picture';
      btn.setAttribute('aria-label', 'Picture in picture');
      btn.textContent = '⧉';
      btn.onclick = async e => {
        e.stopPropagation();
        try {
          if (document.pictureInPictureElement) await document.exitPictureInPicture();
          else await v.requestPictureInPicture();
        } catch (err) { toast('Picture-in-picture is not available for this video.'); }
      };
      const controls = wrap.querySelector('.video-controls, .reel-controls');
      if (controls) controls.appendChild(btn);
    }
  });
  // Reel editor playback settings (trim/speed/overlay).
  document.querySelectorAll('.reel-card').forEach(card => {
    const id = (card.id || '').replace('post-', '');
    const post = (window._v8ReelEdits || {})[id];
    const v = card.querySelector('video');
    if (!v || !post) return;
    v.playbackRate = post.speed || 1;
    if (!card.querySelector('.v8-reel-overlay') && (post.text || post.sticker)) {
      const overlay = document.createElement('div');
      overlay.className = 'v8-reel-overlay';
      overlay.textContent = ((post.sticker || '') + ' ' + (post.text || '')).trim();
      card.appendChild(overlay);
    }
    if (!v.dataset.v8Trim) {
      v.dataset.v8Trim = '1';
      v.addEventListener('timeupdate', () => {
        if (post.trimEnd && v.currentTime >= post.trimEnd) v.currentTime = post.trimStart || 0;
        if (post.trimStart && v.currentTime < post.trimStart && !v.paused) v.currentTime = post.trimStart;
      });
    }
  });
}

/* ---- feed banners: birthdays + memories; reel edit map ---- */
const _v8RenderFeed = renderFeed;
renderFeed = async function () {
  await _v8RenderFeed();
  try {
    const feedData = await api('/api/feed?scope=all&limit=60').catch(() => ({ posts: [] }));
    window._v8ReelEdits = {};
    (feedData.posts || []).forEach(p => { if (p.reelEdit) window._v8ReelEdits[p.id] = p.reelEdit; });
  } catch (e) {}
  const view = document.getElementById('view');
  if (!view || document.getElementById('v8-feed-banners') || !state.token) return;
  const banners = document.createElement('div');
  banners.id = 'v8-feed-banners';
  const head = view.querySelector('.page-head');
  if (head) head.after(banners); else view.prepend(banners);
  try {
    const [{ birthdays }, { memories }, { rooms }] = await Promise.all([
      api('/api/me/birthdays').catch(() => ({ birthdays: [] })),
      api('/api/me/memories').catch(() => ({ memories: [] })),
      api('/api/live-rooms').catch(() => ({ rooms: [] }))
    ]);
    banners.innerHTML = `
      ${rooms.map(r => `<div class="v8-banner">🔴 <b>@${esc(r.host.username)}</b> is live: ${esc(r.title)}
        <button class="btn btn-accent btn-sm" onclick="v8JoinLive('${r.id}')">Watch</button></div>`).join('')}
      ${birthdays.map(b => `<div class="v8-banner">🎂 <b>${esc(b.user.name)}</b>'s birthday is ${b.when}.
        <button class="btn btn-ghost btn-sm" onclick="openThread('${b.user.id}')">Wish them</button></div>`).join('')}
      ${memories.length ? `<div class="v8-banner">🕰 On this day: you shared ${memories.length} post${memories.length === 1 ? '' : 's'} in past years.
        <button class="btn btn-ghost btn-sm" onclick="v8ShowMemories()">View memories</button></div>` : ''}`;
    window._v8Memories = memories;
  } catch (e) {}
  v8ObserveViews(view);
};
function v8ShowMemories() {
  const memories = window._v8Memories || [];
  openOverlay(`<div class="modal wide"><h3>Memories — on this day</h3>
    ${memories.length ? memories.map(p => postCard(p)).join('') : '<p>No memories for today.</p>'}</div>`);
  v7ObserveVideos(document.querySelector('.modal'));
}

/* ---- profile extras: mutuals, support, AMA, followers/following lists ---- */
const _v8RenderProfile = renderProfile;
renderProfile = async function (username) {
  await _v8RenderProfile(username);
  try {
    const d = await api('/api/users/' + encodeURIComponent(username) + '?limit=60');
    const u = d.user;
    const view = document.getElementById('view');
    if (!view || document.getElementById('v8-profile-extras')) return;
    const extras = document.createElement('div');
    extras.id = 'v8-profile-extras';
    extras.className = 'v8-profile-extras';
    extras.innerHTML = `
      ${u.mutualCount ? `<span>👥 ${u.mutualCount} mutual follower${u.mutualCount === 1 ? '' : 's'}</span>` : ''}
      ${u.birthday ? `<span>🎂 Birthday ${esc(u.birthday)}</span>` : ''}
      ${u.supportUrl ? `<a class="btn btn-accent btn-sm" href="${esc(u.supportUrl)}" target="_blank" rel="noopener noreferrer">💛 Support / tip</a>` : ''}
      <button class="btn btn-ghost btn-sm" onclick="v8Ama('${esc(u.username)}')">❓ Ask me anything</button>
      <button class="btn btn-ghost btn-sm" onclick="v8PeopleList('${esc(u.username)}','followers')">Followers (${(d.followers || []).length})</button>
      <button class="btn btn-ghost btn-sm" onclick="v8PeopleList('${esc(u.username)}','following')">Following (${(d.following || []).length})</button>
      ${state.me && state.me.role === 'admin' && u.id !== state.me.id
        ? `<button class="btn btn-ghost btn-sm" onclick="v8AdminVerified('${u.id}',${!u.verified})">${u.verified ? 'Remove verified badge' : 'Give verified badge'}</button>` : ''}`;
    const anchor = view.querySelector('.profile-actions, .profile-head, .page-head');
    if (anchor) anchor.after(extras); else view.prepend(extras);
    window._v8ProfilePeople = d;
  } catch (e) {}
};
function v8PeopleList(username, kind) {
  const d = window._v8ProfilePeople || {};
  const list = kind === 'followers' ? (d.followers || []) : (d.following || []);
  openOverlay(`<div class="modal"><h3>${kind === 'followers' ? 'Followers' : 'Following'} of @${esc(username)}</h3>
    ${list.length ? list.map(u => personRow(u)).join('') : '<p>Nobody here yet.</p>'}</div>`);
}
async function v8AdminVerified(userId, verified) {
  try {
    await api('/api/admin/users/' + userId + '/verified', { method: 'POST', body: { verified } });
    toast(verified ? 'Verified badge given.' : 'Verified badge removed.');
    if (state.profileUser) renderProfile(state.profileUser);
  } catch (e) { toast(e.message); }
}

/* ---- messages list: pinned chats first ---- */
const _v8RenderMessages = renderMessages;
renderMessages = async function () {
  await _v8RenderMessages();
  try {
    if (!window._settings) {
      const d = await api('/api/me/settings').catch(() => null);
      if (d) window._settings = d.settings;
    }
    const pinned = new Set((window._settings && window._settings.pinnedChatIds) || []);
    if (!pinned.size) return;
    document.querySelectorAll('[onclick*="openThread"]').forEach(el => {
      const m = String(el.getAttribute('onclick')).match(/openThread\('([^']+)'\)/);
      if (m && pinned.has(m[1]) && !el.dataset.v8Pinned) {
        el.dataset.v8Pinned = '1';
        el.insertAdjacentHTML('afterbegin', '<span class="v8-pin-badge">📌 Pinned</span>');
        el.parentElement.prepend(el);
      }
    });
  } catch (e) {}
};
