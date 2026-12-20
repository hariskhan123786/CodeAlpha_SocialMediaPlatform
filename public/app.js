
const $ = (s, el=document) => el.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const ICONS = {
  home:'<path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M9 22V12h6v10"/>',
  compass:'<circle cx="12" cy="12" r="10"/><polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76"/>',
  bell:'<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>',
  bookmark:'<path d="m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16z"/>',
  user:'<path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
  shield:'<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/>',
  search:'<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
  heart:'<path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/>',
  comment:'<path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z"/>',
  share:'<path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"/><path d="m16 6-4-4-4 4"/><path d="M12 2v13"/>',
  image:'<rect width="18" height="18" x="3" y="3" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"/>',
  trash:'<path d="M3 6h18"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>',
  logout:'<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="m16 17 5-5-5-5"/><path d="M21 12H9"/>',
  plus:'<path d="M5 12h14"/><path d="M12 5v14"/>',
  x:'<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
  pin:'<path d="M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0"/><circle cx="12" cy="10" r="3"/>',
  link:'<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>',
  calendar:'<path d="M8 2v4"/><path d="M16 2v4"/><rect width="18" height="18" x="3" y="4" rx="2"/><path d="M3 10h18"/>',
  check:'<path d="M20 6 9 17l-5-5"/>',
  send:'<path d="m22 2-7 20-4-9-9-4Z"/><path d="M22 2 11 13"/>',
  pen:'<path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/>',
  users:'<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
  trending:'<path d="M16 7h6v6"/><path d="m22 7-8.5 8.5-5-5L2 17"/>',
  play:'<polygon points="6 3 20 12 6 21 6 3"/>',
  message:'<path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z"/>',
  upload:'<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m17 8-5-5-5 5"/><path d="M12 3v12"/>',
  film:'<rect width="18" height="18" x="3" y="3" rx="2"/><path d="M7 3v18"/><path d="M3 7.5h4"/><path d="M3 12h18"/><path d="M3 16.5h4"/><path d="M17 3v18"/><path d="M17 7.5h4"/><path d="M17 16.5h4"/>'
};
const icon = (name, size) => `<svg ${size?`width="${size}" height="${size}"`:''} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${ICONS[name]||''}</svg>`;
const verifiedBadge = `<svg class="verified" viewBox="0 0 24 24" fill="currentColor"><path d="M12 1.7 14.5 4l3.3-.3 1 3.2 3 1.5-1.3 3.1 1.3 3.1-3 1.5-1 3.2-3.3-.3L12 22.3 9.5 20l-3.3.3-1-3.2-3-1.5L3.5 12.5 2.2 9.4l3-1.5 1-3.2L9.5 4z"/><path d="m9 12.2 2.1 2.1L15.4 10" stroke="#fff" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const logoMark = `<svg class="logo-mark" viewBox="0 0 96 96" aria-label="CIRCLE logo"><defs><linearGradient id="lgring" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="#FF5A3C"/><stop offset=".52" stop-color="#FFB020"/><stop offset="1" stop-color="#2DD4BF"/></linearGradient></defs><rect x="4" y="4" width="88" height="88" rx="26" fill="#0B0F14"/><rect x="4" y="4" width="88" height="88" rx="26" fill="none" stroke="#26313D" stroke-width="2"/><circle cx="48" cy="48" r="27" fill="none" stroke="url(#lgring)" stroke-width="9" stroke-linecap="round" stroke-dasharray="148 22" transform="rotate(-42 48 48)"/><circle cx="48" cy="48" r="11.5" fill="none" stroke="#F4F7FA" stroke-width="6"/><circle cx="48" cy="48" r="4" fill="#2DD4BF"/><circle cx="72" cy="24" r="6" fill="#FF5A3C" stroke="#0B0F14" stroke-width="3"/></svg>`;
const PHOTOS = [
  'photo-1498050108023-c5249f4df085','photo-1522071820081-009f0129c71c','photo-1506905925346-21bda4d32df4',
  'photo-1495474472287-4d71bcdd2085','photo-1519389950473-47ba0277781c','photo-1469474968028-56623f02e42e',
  'photo-1497366216548-37526070297c','photo-1550745165-9bc0b252726f','photo-1522202176988-66273c2fd55f'
].map(id => `https://images.unsplash.com/${id}?q=80&w=1200&auto=format&fit=crop`);

let state = {
  token: localStorage.getItem('circle_token') || '',
  me: null, view: 'feed', feedScope: 'all', unread: 0,
  composerPhoto: '', profileUser: null, searchQ: '', msgUnread: 0, threadUser: null
};

async function api(path, opts = {}) {
  const res = await fetch(path, {
    method: opts.method || 'GET',
    headers: { 'Content-Type': 'application/json', ...(state.token ? { Authorization: 'Bearer ' + state.token } : {}) },
    body: opts.body ? JSON.stringify(opts.body) : undefined
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Something went wrong');
  return data;
}
let toastTimer;
function toast(msg) {
  const t = $('#toast'); t.textContent = msg; t.classList.add('show');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 3200);
}
function timeAgo(iso) {
  const s = (Date.now() - new Date(iso)) / 1000;
  if (s < 60) return 'just now';
  if (s < 3600) return Math.floor(s/60) + 'm ago';
  if (s < 86400) return Math.floor(s/3600) + 'h ago';
  if (s < 86400*7) return Math.floor(s/86400) + 'd ago';
  return new Date(iso).toLocaleDateString('en-GB', { day:'numeric', month:'short', year:'numeric' });
}
function avatar(u, size = 46) {
  if (!u) return `<div class="av-fallback" style="width:${size}px;height:${size}px;background:#999;font-size:${size*0.38}px">?</div>`;
  // Never interpolate user data into an inline event handler (entity decoding
  // would re-enable quote breakout / stored XSS). Fallback uses a data attr.
  if (u.avatarUrl) return `<img class="av" src="${esc(u.avatarUrl)}" alt="${esc(u.name)}" data-fb-name="${esc(u.name)}" data-fb-color="${esc(u.avatarColor||'#E4572E')}" data-fb-size="${size}" style="width:${size}px;height:${size}px" loading="lazy" onerror="this.outerHTML=avatarFallback(this.dataset.fbName,this.dataset.fbColor,Number(this.dataset.fbSize))">`;
  return avatarFallback(u.name, u.avatarColor, size);
}
function avatarFallback(name, color, size) {
  const initials = String(name||'?').split(' ').map(w => w[0]).slice(0,2).join('').toUpperCase();
  return `<div class="av-fallback" style="width:${size}px;height:${size}px;background:${esc(color||'#E4572E')};font-size:${size*0.36}px">${esc(initials)}</div>`;
}
function richText(text) {
  return esc(text).replace(/#(\w+)/g, '<span class="tag" onclick="doSearch(\'#$1\')">#$1</span>');
}
function compressImageFile(file, maxDim = 1280) {
  return new Promise((resolve, reject) => {
    if (!file || !file.type.startsWith('image/')) return reject(new Error('Please choose an image file'));
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(img.width * scale));
      canvas.height = Math.max(1, Math.round(img.height * scale));
      canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
      resolve(canvas.toDataURL('image/jpeg', 0.84));
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Could not read that photo')); };
    img.src = url;
  });
}
async function handleUpload(input, cb, maxDim) {
  const file = input.files && input.files[0];
  if (!file) return;
  toast('Preparing photo…');
  try { cb(await compressImageFile(file, maxDim)); }
  catch (e) { toast(e.message); }
  input.value = '';
}

;

/* ---------------- AUTH VIEW ---------------- */
function renderAuth(mode = 'login') {
  $('#app').innerHTML = `
  <div class="auth-wrap">
    <section class="auth-hero">
      <img class="bg" src="https://images.unsplash.com/photo-1522202176988-66273c2fd55f?q=80&w=1800&auto=format&fit=crop" alt="People connecting on CIRCLE">
      <div class="shade"></div>
      <div class="logo">${logoMark}<span class="logo-word">CIRCLE<small>SOCIAL, DONE RIGHT</small></span></div>
      <div class="hero-copy">
        <span class="hero-eyebrow">CodeAlpha Full Stack Project</span>
        <h1>Your people.<br>Your <em>circle.</em></h1>
        <p>Share moments, follow creators, join the conversation. A complete social platform with stories, notifications and a real database behind it — built end to end by Haris Khan.</p>
        <div class="hero-faces">
          <div class="stack">
            ${['photo-1494790108377-be9c29b29330','photo-1507003211169-0a1dd7228f2d','photo-1534528741775-53994a69daeb','photo-1500648767791-00dcc994a43e','photo-1517841905240-472988babdf9'].map(id=>`<img src="https://images.unsplash.com/${id}?q=80&w=100&auto=format&fit=crop" alt="CIRCLE member">`).join('')}
          </div>
          <span>Designers, developers and creators<br>already inside the circle</span>
        </div>
        <div class="hero-stats">
          <div><b>Posts</b><span>&amp; stories</span></div>
          <div><b>Follow</b><span>&amp; discover</span></div>
          <div><b>Live</b><span>notifications</span></div>
        </div>
      </div>
    </section>
    <section class="auth-panel">
      <div class="auth-card">
        <h2>${mode === 'login' ? 'Welcome back' : mode === 'register' ? 'Join the circle' : mode === 'forgot' ? 'Forgot password' : 'Set a new password'}</h2>
        <p class="sub">${mode === 'login' ? 'Login to see what your circle is sharing today.' : mode === 'register' ? 'Create your free account in under a minute. No spam, just your people.' : mode === 'forgot' ? 'Enter your account email and we will send you a secure reset link.' : 'Choose a new password for your CIRCLE account.'}</p>
        ${(mode==='login'||mode==='register') ? `<div class="tabs">
          <button class="${mode==='login'?'on':''}" onclick="renderAuth('login')">Login</button>
          <button class="${mode==='register'?'on':''}" onclick="renderAuth('register')">Create account</button>
        </div>` : ''}
        <div class="form-err" id="auth-err"></div>
        <form id="auth-form">
          ${mode === 'register' ? `
          <div class="field"><label>Full name</label><input id="f-name" placeholder="e.g. Haris Khan" required></div>
          <div class="field"><label>Username</label><input id="f-username" placeholder="e.g. haris" required></div>
          <div class="field"><label>Email</label><input id="f-email" type="email" placeholder="you@example.com" required></div>
          <div class="field"><label>Password</label><input id="f-pass" type="password" placeholder="Your password" required></div>`
          : mode === 'forgot' ? `
          <div class="field"><label>Email</label><input id="f-email" type="email" placeholder="you@example.com" required></div>`
          : mode === 'reset' ? `
          <div class="field"><label>New password</label><input id="f-pass" type="password" placeholder="At least 6 characters" required></div>
          <div class="field"><label>Confirm new password</label><input id="f-pass2" type="password" placeholder="Repeat your new password" required></div>`
          : `
          <div class="field"><label>Email or username</label><input id="f-id" placeholder="you@example.com" required></div>
          <div class="field"><label>Password</label><input id="f-pass" type="password" placeholder="Your password" required></div>
          <p style="text-align:right;margin:-6px 0 14px"><a href="#" onclick="event.preventDefault();renderAuth('forgot')" style="color:var(--accent,#E4572E);font-weight:600;font-size:14px">Forgot password?</a></p>`}
          <button class="btn btn-primary" type="submit" id="auth-btn">${mode === 'login' ? 'Login to CIRCLE' : mode === 'register' ? 'Create my account' : mode === 'forgot' ? 'Send reset link' : 'Reset password'}</button>
          ${(mode==='forgot'||mode==='reset') ? `<p style="text-align:center;margin-top:16px"><a href="#" onclick="event.preventDefault();renderAuth('login')" style="color:var(--accent,#E4572E);font-weight:600;font-size:14px">Back to login</a></p>` : ''}
        </form>
        <div class="form-err" id="auth-ok" style="background:#E6F7EE;color:#166534;border-color:#A7E8C3"></div>
        <p class="auth-foot">CIRCLE — Social Media Platform<br>Developed by <b>Haris Khan</b> · CodeAlpha Full Stack Internship</p>
      </div>
    </section>
  </div>`;
  $('#auth-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const err = $('#auth-err'); err.style.display = 'none';
    const btn = $('#auth-btn'); btn.textContent = 'Please wait…'; btn.disabled = true;
    try {
      if (mode === 'forgot') {
        const data = await api('/api/auth/forgot-password', { method: 'POST', body: { email: $('#f-email').value } });
        const ok = $('#auth-ok'); ok.textContent = data.message + (data.emailConfigured ? '' : ' Note: email delivery is not configured yet, so please contact the admin if the email does not arrive.');
        ok.style.display = 'block'; btn.textContent = 'Send reset link'; btn.disabled = false;
        return;
      }
      if (mode === 'reset') {
        if ($('#f-pass').value !== $('#f-pass2').value) throw new Error('Passwords do not match');
        const token = new URLSearchParams(location.search).get('reset') || '';
        const data = await api('/api/auth/reset-password', { method: 'POST', body: { token, newPassword: $('#f-pass').value } });
        history.replaceState({}, '', location.pathname);
        toast(data.message); renderAuth('login');
        return;
      }
      let data;
      if (mode === 'register') {
        data = await api('/api/auth/register', { method: 'POST', body: {
          name: $('#f-name').value, username: $('#f-username').value,
          email: $('#f-email').value, password: $('#f-pass').value } });
      } else {
        data = await api('/api/auth/login', { method: 'POST', body: {
          identifier: $('#f-id').value, password: $('#f-pass').value } });
      }
      state.token = data.token; state.me = data.user;
      localStorage.setItem('circle_token', data.token);
      toast(mode === 'register' ? 'Welcome to CIRCLE, ' + data.user.name.split(' ')[0] : 'Welcome back, ' + data.user.name.split(' ')[0]);
      renderApp();
    } catch (ex) {
      err.textContent = ex.message; err.style.display = 'block';
      btn.textContent = mode === 'login' ? 'Login to CIRCLE' : mode === 'register' ? 'Create my account' : mode === 'forgot' ? 'Send reset link' : 'Reset password'; btn.disabled = false;
    }
  });
}
async function demoLogin(identifier, password) {
  try {
    const data = await api('/api/auth/login', { method: 'POST', body: { identifier, password } });
    state.token = data.token; state.me = data.user;
    localStorage.setItem('circle_token', data.token);
    toast('Welcome, ' + data.user.name.split(' ')[0]);
    renderApp();
  } catch (ex) { toast(ex.message); }
}
function logout() {
  state.token = ''; state.me = null; state.view = 'feed';
  localStorage.removeItem('circle_token');
  renderAuth('login');
  toast('Logged out. See you soon.');
}

;

/* ---------------- APP SHELL ---------------- */
const NAV = [
  ['feed','home','Home'], ['explore','compass','Explore'], ['reels','film','Reels'],
  ['messages','message','Messages'], ['notifications','bell','Alerts'],
  ['bookmarks','bookmark','Saved'], ['profile','user','Profile']
];
function navButtons(cls) {
  let items = [...NAV];
  if (state.me && state.me.role === 'admin') items.push(['admin','shield','Admin']);
  return items.map(([view, ic, label]) => `
    <button data-view="${view}" class="${state.view===view?'on':''}" onclick="go('${view}')">
      ${icon(ic)}<span>${label}</span>
      ${view==='notifications' && state.unread ? `<span class="badge">${state.unread}</span>` : ''}${view==='messages' && state.msgUnread ? `<span class="badge">${state.msgUnread}</span>` : ''}
    </button>`).join('');
}
async function renderApp() {
  $('#app').innerHTML = `
  <div class="shell">
    <aside class="side">
      <div class="logo">${logoMark}<span class="logo-word">CIRCLE<small>SOCIAL, DONE RIGHT</small></span></div>
      <nav class="nav" id="side-nav">${navButtons()}</nav>
      <button class="btn btn-accent" style="margin:20px 4px 0" onclick="createMenu()">${icon('plus',18)} Create</button>
      <div class="side-user">
        ${avatar(state.me, 44)}
        <div class="meta"><b>${esc(state.me.name)}</b><span>@${esc(state.me.username)}${state.me.role==='admin'?' · Admin':''}</span></div>
        <button class="icon-btn" title="Logout" onclick="logout()">${icon('logout')}</button>
      </div>
    </aside>
    <main class="main">
      <div class="mobile-top">
        <div class="logo" style="font-size:17px">${logoMark}<span>CIRCLE</span></div>
        <button class="icon-btn" title="Logout" onclick="logout()">${icon('logout')}</button>
      </div>
      <div id="view"></div>
    </main>
    <aside class="right">
      <div class="searchbox">${icon('search')}<input id="global-search" placeholder="Search people, posts, #tags" onkeydown="if(event.key==='Enter')doSearch(this.value)"></div>
      <div class="panel"><h3>Trending in CIRCLE</h3><div id="trending"><p style="color:var(--ink2);font-size:14px">Loading…</p></div></div>
      <div class="panel"><h3>People you may know</h3><div id="suggestions"><p style="color:var(--ink2);font-size:14px">Loading…</p></div></div>
      <p class="foot-note"><b>CIRCLE</b> — Social Media Platform<br>Developed by Haris Khan<br>CodeAlpha Full Stack Internship · Task 2</p>
    </aside>
  </div>
  <nav class="bottom-nav" id="bottom-nav">${navButtons()}</nav>`;
  loadSidebar();
  refreshUnread();
  go(state.view === 'profile' && state.profileUser ? 'profile' : state.view, true);
}
async function loadSidebar() {
  try {
    const [{ tags }, { users }] = await Promise.all([api('/api/trending'), api('/api/suggestions')]);
    const t = $('#trending'); if (t) t.innerHTML = tags.length ? tags.map(x =>
      `<button class="trend" onclick="doSearch('#${esc(x.tag)}')"><b>#${esc(x.tag)}</b><span>${x.count} post${x.count>1?'s':''}</span></button>`).join('')
      : '<p style="color:var(--ink2);font-size:14px">No trends yet.</p>';
    const s = $('#suggestions'); if (s) s.innerHTML = users.length ? users.map(u => personRow(u)).join('')
      : '<p style="color:var(--ink2);font-size:14px">You follow everyone. Nice circle.</p>';
  } catch (e) { /* sidebar is optional */ }
}
async function refreshUnread() {
  try {
    const [{ unread }, msg] = await Promise.all([api('/api/notifications'), api('/api/messages')]);
    state.unread = unread; state.msgUnread = msg.unread || 0;
    const sn = $('#side-nav'); if (sn) sn.innerHTML = navButtons();
    const bn = $('#bottom-nav'); if (bn) bn.innerHTML = navButtons();
  } catch (e) {}
}
function personRow(u) {
  return `<div class="person">
    <button onclick="openProfile('${esc(u.username)}')">${avatar(u, 44)}</button>
    <div class="meta">
      <b><button onclick="openProfile('${esc(u.username)}')" style="font:inherit;text-align:left">${esc(u.name)}</button>${u.verified?verifiedBadge:''}</b>
      <span>@${esc(u.username)} · ${u.followersCount} followers</span>
    </div>
    ${u.isMe ? '' : `<button class="follow-btn ${u.isFollowing?'following':''}" onclick="toggleFollow('${u.id}', this)">${u.isFollowing?'Following':'Follow'}</button>`}
  </div>`;
}
async function toggleFollow(id, btn) {
  try {
    const { following } = await api(`/api/users/${id}/follow`, { method: 'POST' });
    if (btn) { btn.textContent = following ? 'Following' : 'Follow'; btn.classList.toggle('following', following); }
    toast(following ? 'Following. Their posts will appear in your Following feed.' : 'Unfollowed.');
    loadSidebar();
    if (state.view === 'profile') renderProfile(state.profileUser);
  } catch (e) { toast(e.message); }
}
function go(view, keep) {
  state.view = view;
  const sn = $('#side-nav'); if (sn) sn.innerHTML = navButtons();
  const bn = $('#bottom-nav'); if (bn) bn.innerHTML = navButtons();
  window.scrollTo({ top: 0 });
  if (view === 'feed') renderFeed();
  else if (view === 'explore') renderExplore();
  else if (view === 'notifications') renderNotifications();
  else if (view === 'bookmarks') renderBookmarks();
  else if (view === 'profile') renderProfile(state.profileUser || state.me.username);
  else if (view === 'admin') renderAdmin();
  else if (view === 'search') renderSearch();
  else if (view === 'reels') renderReels();
  else if (view === 'messages') renderMessages();
  else if (view === 'thread') renderThread(state.threadUser);
}
function openProfile(username) { state.profileUser = username; go('profile'); }
function doSearch(q) { state.searchQ = String(q || '').trim(); if (!state.searchQ) return; go('search'); }
function createMenu() {
  openOverlay(`<div class="modal"><h3>Create</h3><p class="sub">Share something with your circle.</p>
    <div class="create-grid">
      <button onclick="closeOverlay();focusComposer()">${icon('image')}Post</button>
      <button onclick="addStory()">${icon('plus')}Story</button>
      <button onclick="addReel()">${icon('film')}Reel</button>
    </div>
    <button class="btn btn-ghost" style="width:100%;margin-top:16px" onclick="closeOverlay()">Cancel</button></div>`);
}
function focusComposer() {
  if (state.view !== 'feed') { go('feed'); setTimeout(() => { const t = $('#composer-text'); if (t) t.focus(); }, 350); }
  else { const t = $('#composer-text'); if (t) { t.focus(); t.scrollIntoView({ behavior:'smooth', block:'center' }); } }
}

;

/* ---------------- FEED ---------------- */
async function renderFeed() {
  const v = $('#view');
  v.innerHTML = `
    <div class="page-head"><div><h2>Home</h2><p>What your circle is sharing today</p></div></div>
    <div class="stories" id="stories"></div>
    <div class="composer rise">
      <div class="row">${avatar(state.me, 46)}
        <textarea id="composer-text" maxlength="1000" placeholder="Share something with your circle, ${esc(state.me.name.split(' ')[0])}…" oninput="$('#char-count').textContent = this.value.length + ' / 1000'"></textarea>
      </div>
      <div id="composer-preview"></div>
      <div class="bar">
        <button class="tool" onclick="pickPhoto()">${icon('image')} Photo</button>
        <button class="tool" onclick="addStory()">${icon('plus')} Story</button>
        <span class="char-count" id="char-count">0 / 1000</span>
        <button class="btn btn-accent btn-sm" id="post-btn" onclick="submitPost()">Post</button>
      </div>
    </div>
    <div class="feed-tabs">
      <button class="${state.feedScope==='all'?'on':''}" onclick="state.feedScope='all';renderFeed()">For you</button>
      <button class="${state.feedScope==='following'?'on':''}" onclick="state.feedScope='following';renderFeed()">Following</button>
    </div>
    <div id="feed-list"><p style="color:var(--ink2)">Loading posts…</p></div>`;
  loadStories();
  try {
    const { posts } = await api('/api/feed?scope=' + state.feedScope);
    $('#feed-list').innerHTML = posts.length ? posts.map((p,i) => postCard(p, i)).join('')
      : `<div class="empty"><h3>Nothing here yet</h3><p>${state.feedScope==='following' ? 'Follow some people from Explore and their posts will land here.' : 'Be the first to post something.'}</p></div>`;
  } catch (e) { $('#feed-list').innerHTML = `<div class="empty"><h3>Could not load feed</h3><p>${esc(e.message)}</p></div>`; }
}
async function loadStories() {
  try {
    const { stories } = await api('/api/stories');
    const el = $('#stories'); if (!el) return;
    window._stories = stories;
    el.innerHTML = `
      <button class="story add" onclick="addStory()">
        <div class="ring">${avatar(state.me, 62)}<span class="plus">${icon('plus')}</span></div>
        <span>Your story</span>
      </button>` + stories.map((g, i) => `
      <button class="story" onclick="viewStory(${i}, 0)">
        <div class="ring">${avatar(g.author, 62)}</div>
        <span>${esc(g.author.name.split(' ')[0])}</span>
      </button>`).join('');
  } catch (e) {}
}
function postCard(p, i = 0) {
  const a = p.author || {};
  return `<article class="post rise" style="animation-delay:${Math.min(i*60,360)}ms" id="post-${p.id}">
    <div class="post-head">
      <button onclick="openProfile('${esc(a.username||'')}')">${avatar(a, 48)}</button>
      <div class="meta">
        <b><button onclick="openProfile('${esc(a.username||'')}')" style="font:inherit;text-align:left">${esc(a.name||'Unknown')}</button>${a.verified?verifiedBadge:''}</b>
        <span>@${esc(a.username||'')} · ${timeAgo(p.createdAt)}</span>
      </div>
      ${p.isMine || state.me.role==='admin' ? `<button class="icon-btn" title="Delete post" onclick="deletePost('${p.id}')">${icon('trash')}</button>` : ''}
    </div>
    ${p.content ? `<p class="post-body">${richText(p.content)}</p>` : ''}
    ${p.videoUrl ? `<div class="post-img"><video src="${esc(p.videoUrl)}" poster="${esc(p.imageUrl||'')}" controls playsinline preload="metadata" style="width:100%;max-height:520px;background:#000"></video></div>`
      : p.imageUrl ? `<div class="post-img"><img src="${esc(p.imageUrl)}" alt="Post photo" loading="lazy" ondblclick="doubleLike('${p.id}',this)"></div>` : ''}
    <div class="post-actions">
      <button class="act ${p.likedByMe?'liked':''}" onclick="toggleLike('${p.id}', this)">${icon('heart')}<span>${p.likesCount}</span></button>
      <button class="act" onclick="toggleComments('${p.id}')">${icon('comment')}<span id="cc-${p.id}">${p.commentsCount}</span></button>
      <button class="act" onclick="sharePost('${p.id}')">${icon('share')}<span>Share</span></button>
      <button class="act right-act ${p.bookmarkedByMe?'saved':''}" title="Save" onclick="toggleBookmark('${p.id}', this)">${icon('bookmark')}</button>
    </div>
    <div class="comments" id="comments-${p.id}"></div>
  </article>`;
}
function doubleLike(id, img) {
  const card = img.closest('.post'); const btn = card && card.querySelector('.act');
  if (btn && !btn.classList.contains('liked')) toggleLike(id, btn);
  toast('Liked');
}
async function toggleLike(id, btn) {
  try {
    const { liked, likesCount } = await api(`/api/posts/${id}/like`, { method: 'POST' });
    btn.classList.toggle('liked', liked);
    btn.querySelector('span').textContent = likesCount;
  } catch (e) { toast(e.message); }
}
async function toggleBookmark(id, btn) {
  try {
    const { bookmarked } = await api(`/api/posts/${id}/bookmark`, { method: 'POST' });
    btn.classList.toggle('saved', bookmarked);
    toast(bookmarked ? 'Saved to your collection.' : 'Removed from saved.');
    if (state.view === 'bookmarks') renderBookmarks();
  } catch (e) { toast(e.message); }
}
function sharePost(id) {
  const url = location.origin + '/#post-' + id;
  if (navigator.share) navigator.share({ title: 'CIRCLE', url }).catch(() => {});
  else if (navigator.clipboard) navigator.clipboard.writeText(url).then(() => toast('Post link copied.'));
  else toast(url);
}
async function deletePost(id) {
  if (!confirm('Delete this post permanently?')) return;
  try {
    await api(`/api/posts/${id}`, { method: 'DELETE' });
    const el = $('#post-' + id); if (el) el.remove();
    toast('Post deleted.');
    if (state.view === 'admin') renderAdmin();
  } catch (e) { toast(e.message); }
}
async function toggleComments(id) {
  const box = $('#comments-' + id);
  if (box.classList.contains('open')) { box.classList.remove('open'); return; }
  box.classList.add('open');
  box.innerHTML = '<p style="color:var(--ink2);font-size:14px">Loading comments…</p>';
  try {
    const { comments } = await api(`/api/posts/${id}/comments`);
    box.innerHTML = (comments.length ? comments.map(c => commentRow(c, id)).join('')
      : '<p style="color:var(--ink2);font-size:14px;padding:6px 0">No comments yet. Start the conversation.</p>') + `
      <form class="comment-form" onsubmit="submitComment(event,'${id}')">
        ${avatar(state.me, 36)}
        <input id="comment-input-${id}" placeholder="Write a comment…" maxlength="500" required>
        <button class="btn btn-accent btn-sm" type="submit">Reply</button>
      </form>`;
  } catch (e) { box.innerHTML = `<p style="color:#B3261E;font-size:14px">${esc(e.message)}</p>`; }
}
function commentRow(c, postId) {
  return `<div class="comment" id="comment-${c.id}">
    <button onclick="openProfile('${esc(c.author?.username||'')}')">${avatar(c.author, 36)}</button>
    <div class="bubble">
      <b>${esc(c.author?.name||'Unknown')}</b> <span style="color:var(--ink2);font-size:12.5px">@${esc(c.author?.username||'')}</span>
      <p>${richText(c.content)}</p>
      <div class="when">${timeAgo(c.createdAt)}${c.isMine ? ` · <button style="color:#B3261E;font-weight:700;font-size:11.5px" onclick="deleteComment('${c.id}','${postId}')">Delete</button>` : ''}</div>
    </div>
  </div>`;
}
async function submitComment(e, postId) {
  e.preventDefault();
  const input = $('#comment-input-' + postId);
  try {
    const { comment, commentsCount } = await api(`/api/posts/${postId}/comments`, { method: 'POST', body: { content: input.value } });
    const cc = $('#cc-' + postId); if (cc) cc.textContent = commentsCount;
    const box = $('#comments-' + postId);
    const form = box.querySelector('.comment-form');
    const empty = box.querySelector('p'); if (empty && empty.textContent.includes('No comments')) empty.remove();
    form.insertAdjacentHTML('beforebegin', commentRow(comment, postId));
    input.value = '';
  } catch (ex) { toast(ex.message); }
}
async function deleteComment(id, postId) {
  try {
    await api(`/api/comments/${id}`, { method: 'DELETE' });
    const el = $('#comment-' + id); if (el) el.remove();
    const cc = $('#cc-' + postId); if (cc) cc.textContent = Math.max(0, parseInt(cc.textContent) - 1);
    toast('Comment deleted.');
  } catch (e) { toast(e.message); }
}
async function submitPost() {
  const text = $('#composer-text').value.trim();
  if (!text && !state.composerPhoto) return toast('Write something or add a photo first.');
  const btn = $('#post-btn'); btn.textContent = 'Posting…'; btn.disabled = true;
  try {
    const { post } = await api('/api/posts', { method: 'POST', body: { content: text, imageUrl: state.composerPhoto } });
    state.composerPhoto = '';
    toast('Posted to your circle.');
    if (state.feedScope !== 'all') state.feedScope = 'all';
    renderFeed();
  } catch (e) { toast(e.message); btn.textContent = 'Post'; btn.disabled = false; }
}

;

/* ---------------- PHOTO PICKER / STORIES / MODALS ---------------- */
function openOverlay(html) {
  $('#overlay-root').innerHTML = `<div class="overlay" onclick="if(event.target===this)closeOverlay()">${html}</div>`;
}
function closeOverlay() { $('#overlay-root').innerHTML = ''; }
let pickedPhoto = '';
function pickPhoto() {
  pickedPhoto = state.composerPhoto || '';
  openOverlay(`<div class="modal">
    <h3>Add a photo</h3><p class="sub">Upload from your phone/computer, pick a sample, or paste an image URL.</p>
    <label class="upload-drop">${icon('upload')}<b>Upload photo</b><span>Gallery / camera — auto resized for fast posting</span>
      <input type="file" accept="image/*" class="file-input" onchange="handleUpload(this, d => { pickedPhoto=d; document.querySelectorAll('.photo-grid button').forEach(b=>b.classList.remove('sel')); toast('Photo ready. Tap Use photo.'); })">
    </label><div style="height:16px"></div>
    <div class="photo-grid">${PHOTOS.map(url => `<button class="${pickedPhoto===url?'sel':''}" onclick="pickedPhoto='${url}';document.querySelectorAll('.photo-grid button').forEach(b=>b.classList.remove('sel'));this.classList.add('sel')"><img src="${url}" alt="Photo option" loading="lazy"></button>`).join('')}</div>
    <div class="field"><label>Or image URL</label><input id="photo-url" placeholder="https://…" value="${pickedPhoto && !PHOTOS.includes(pickedPhoto) ? esc(pickedPhoto) : ''}"></div>
    <div style="display:flex;gap:10px">
      <button class="btn btn-ghost" style="flex:1" onclick="closeOverlay()">Cancel</button>
      <button class="btn btn-accent" style="flex:1" onclick="confirmPhoto()">Use photo</button>
    </div>
  </div>`);
}
function confirmPhoto() {
  const url = $('#photo-url').value.trim();
  state.composerPhoto = url || pickedPhoto;
  closeOverlay();
  const prev = $('#composer-preview');
  if (prev) prev.innerHTML = state.composerPhoto
    ? `<div class="preview"><img src="${esc(state.composerPhoto)}" alt="Selected photo"><button onclick="state.composerPhoto='';$('#composer-preview').innerHTML=''">${icon('x',16)}</button></div>` : '';
}
function addStory() {
  pickedPhoto = '';
  openOverlay(`<div class="modal">
    <h3>Add to your story</h3><p class="sub">Upload from your phone/computer. Stories stay on CIRCLE for 24 hours.</p>
    <label class="upload-drop">${icon('upload')}<b>Upload story photo</b><span>Gallery / camera — auto resized</span>
      <input type="file" accept="image/*" class="file-input" onchange="handleUpload(this, d => { pickedPhoto=d; document.querySelectorAll('.photo-grid button').forEach(b=>b.classList.remove('sel')); toast('Story photo ready. Tap Publish story.'); }, 1080)">
    </label><div style="height:16px"></div>
    <div class="photo-grid">${PHOTOS.map(url => `<button onclick="pickedPhoto='${url}';document.querySelectorAll('.photo-grid button').forEach(b=>b.classList.remove('sel'));this.classList.add('sel')"><img src="${url}" alt="Story photo option" loading="lazy"></button>`).join('')}</div>
    <div class="field"><label>Caption (optional)</label><input id="story-caption" maxlength="80" placeholder="e.g. Studio day"></div>
    <div class="field"><label>Or image URL</label><input id="story-url" placeholder="https://…"></div>
    <div style="display:flex;gap:10px">
      <button class="btn btn-ghost" style="flex:1" onclick="closeOverlay()">Cancel</button>
      <button class="btn btn-accent" style="flex:1" onclick="submitStory()">Publish story</button>
    </div>
  </div>`);
}
async function submitStory() {
  const imageUrl = $('#story-url').value.trim() || pickedPhoto;
  if (!imageUrl) return toast('Pick a photo for your story.');
  try {
    await api('/api/stories', { method: 'POST', body: { imageUrl, caption: $('#story-caption').value } });
    closeOverlay(); toast('Story published for 24 hours.');
    if (state.view === 'feed') loadStories();
  } catch (e) { toast(e.message); }
}
async function replyStory(e, userId) {
  e.preventDefault();
  const input = $('#story-reply-input'); const text = input.value.trim();
  if (!text) return;
  try { await api('/api/messages/' + userId, { method:'POST', body:{ text:'Story reply: ' + text } });
    input.value=''; toast('Reply sent in Messages.'); refreshUnread();
  } catch (ex) { toast(ex.message); }
}
let storyTimer;
function viewStory(groupIdx, itemIdx) {
  const groups = window._stories || [];
  const group = groups[groupIdx];
  if (!group) return;
  const item = group.items[itemIdx];
  if (!item) {
    if (itemIdx < 0) {
      if (groupIdx > 0) return viewStory(groupIdx - 1, groups[groupIdx-1].items.length - 1);
      return viewStory(0, 0);
    }
    if (groupIdx + 1 < groups.length) return viewStory(groupIdx + 1, 0);
    return closeOverlay();
  }
  openOverlay(`<div class="story-viewer">
    <img src="${esc(item.imageUrl)}" alt="Story by ${esc(group.author.name)}">
    <div class="shade"></div>
    <div class="top">
      <div class="story-bars">${group.items.map((_, i) => `<i class="${i < itemIdx ? 'done' : i === itemIdx ? 'active' : ''}"></i>`).join('')}</div>
      <div class="who">${avatar(group.author, 38)}<span>${esc(group.author.name)}<br><small style="font-weight:500;opacity:.85">${timeAgo(item.createdAt)}</small></span>
      <button class="icon-btn" style="margin-left:auto;color:#fff" onclick="clearTimeout(storyTimer);closeOverlay()">${icon('x')}</button></div>
    </div>
    ${item.caption ? `<div class="caption" style="bottom:74px">${esc(item.caption)}</div>` : ''}
    ${group.author.id !== state.me.id ? `<form class="story-reply" onsubmit="replyStory(event,'${group.author.id}')">
      <input id="story-reply-input" placeholder="Reply to ${esc(group.author.name.split(' ')[0])}…" maxlength="500">
      <button class="btn btn-accent btn-sm" type="submit">${icon('send',16)}</button></form>` : ''}
    <button class="story-nav" style="left:0" onclick="clearTimeout(storyTimer);viewStory(${groupIdx},${itemIdx - 1})" aria-label="Previous story"></button>
    <button class="story-nav" style="right:0" onclick="clearTimeout(storyTimer);viewStory(${groupIdx},${itemIdx + 1})" aria-label="Next story"></button>
  </div>`);
  clearTimeout(storyTimer);
  storyTimer = setTimeout(() => viewStory(groupIdx, itemIdx + 1), 4500);
}

/* ---------------- EXPLORE / SEARCH / SAVED ---------------- */
async function renderExplore() {
  const v = $('#view');
  v.innerHTML = `<div class="page-head"><div><h2>Explore</h2><p>Discover people and posts across CIRCLE</p></div></div>
    <div class="searchbox" style="margin-bottom:20px">${icon('search')}<input placeholder="Search people, posts, #tags" oninput="clearTimeout(window._st);window._st=setTimeout(()=>{if(this.value.trim())doSearch(this.value)},650)" onkeydown="if(event.key==='Enter')doSearch(this.value)"></div>
    <div id="explore-body"><p style="color:var(--ink2)">Loading…</p></div>`;
  try {
    const [{ users }, { posts }] = await Promise.all([api('/api/users'), api('/api/feed?scope=all')]);
    $('#explore-body').innerHTML = `
      <div class="panel"><h3>People on CIRCLE</h3>${users.map(u => personRow(u)).join('')}</div>
      <h3 style="font-family:'Fraunces',serif;font-size:22px;margin:24px 0 14px">Explore grid</h3>
      <div class="explore-grid">${posts.filter(p=>p.imageUrl||p.videoUrl).map(p=>`<button onclick="openExplorePost('${p.id}')"><img src="${esc(p.imageUrl||PHOTOS[0])}" alt="Explore post" loading="lazy"><span class="cap">${p.type==='reel'?'▶ Reel · ':''}@${esc(p.author?.username||'')} · ♥ ${p.likesCount}</span></button>`).join('')}</div>
      <div id="explore-post" style="margin-top:20px"></div>
      <h3 style="font-family:'Fraunces',serif;font-size:22px;margin:24px 0 14px">Latest posts</h3>
      ${posts.map((p,i) => postCard(p,i)).join('')}`;
    window._explorePosts = posts;
  } catch (e) { $('#explore-body').innerHTML = `<div class="empty"><h3>Could not load</h3><p>${esc(e.message)}</p></div>`; }
}
function openExplorePost(id) {
  const p = (window._explorePosts || []).find(x => x.id === id);
  const box = $('#explore-post');
  if (p && box) { box.innerHTML = postCard(p); box.scrollIntoView({behavior:'smooth'}); }
}
async function renderSearch() {
  const v = $('#view');
  v.innerHTML = `<div class="page-head"><div><h2>Search</h2><p>Results for “${esc(state.searchQ)}”</p></div></div>
    <div class="searchbox" style="margin-bottom:20px">${icon('search')}<input value="${esc(state.searchQ)}" onkeydown="if(event.key==='Enter')doSearch(this.value)"></div>
    <div id="search-body"><p style="color:var(--ink2)">Searching…</p></div>`;
  try {
    const { users, posts } = await api('/api/search?q=' + encodeURIComponent(state.searchQ));
    $('#search-body').innerHTML =
      (users.length ? `<div class="panel"><h3>People</h3>${users.map(u => personRow(u)).join('')}</div>` : '') +
      (posts.length ? posts.map((p,i) => postCard(p,i)).join('') : '') +
      (!users.length && !posts.length ? `<div class="empty"><h3>No results</h3><p>Try a name, a username, or a hashtag like #CodeAlpha.</p></div>` : '');
  } catch (e) { $('#search-body').innerHTML = `<div class="empty"><h3>Search failed</h3><p>${esc(e.message)}</p></div>`; }
}
async function renderBookmarks() {
  const v = $('#view');
  v.innerHTML = `<div class="page-head"><div><h2>Saved</h2><p>Posts you bookmarked for later</p></div></div><div id="saved-list"><p style="color:var(--ink2)">Loading…</p></div>`;
  try {
    const { posts } = await api('/api/bookmarks');
    $('#saved-list').innerHTML = posts.length ? posts.map((p,i) => postCard(p,i)).join('')
      : `<div class="empty"><h3>No saved posts yet</h3><p>Tap the bookmark icon on any post and it will wait for you here.</p></div>`;
  } catch (e) { $('#saved-list').innerHTML = `<div class="empty"><h3>Could not load</h3><p>${esc(e.message)}</p></div>`; }
}

/* ---------------- NOTIFICATIONS ---------------- */
async function renderNotifications() {
  const v = $('#view');
  v.innerHTML = `<div class="page-head"><div><h2>Notifications</h2><p>Likes, comments and new followers</p></div>
    <button class="btn btn-ghost btn-sm" onclick="markAllRead()">Mark all read</button></div>
    <div id="notif-list"><p style="color:var(--ink2)">Loading…</p></div>`;
  try {
    const { notifications } = await api('/api/notifications');
    const icons = { like:'heart', comment:'comment', follow:'users' };
    $('#notif-list').innerHTML = notifications.length ? notifications.map(n => `
      <div class="notif ${n.read ? '' : 'unread'}">
        <button onclick="openProfile('${esc(n.actor?.username||'')}')">${avatar(n.actor, 46)}</button>
        <p><b>${esc(n.actor?.name||'Someone')}</b> ${esc(n.text)} <span style="color:var(--accent);display:inline-flex;vertical-align:-3px">${icon(icons[n.type]||'bell',16)}</span></p>
        <span class="when">${timeAgo(n.createdAt)}</span>
        ${n.read ? '' : '<span class="dot"></span>'}
      </div>`).join('')
      : `<div class="empty"><h3>All quiet</h3><p>When people like, comment or follow you, it shows up here.</p></div>`;
  } catch (e) { $('#notif-list').innerHTML = `<div class="empty"><h3>Could not load</h3><p>${esc(e.message)}</p></div>`; }
}
async function markAllRead() {
  try { await api('/api/notifications/read', { method: 'POST' }); state.unread = 0; renderNotifications(); refreshUnread(); }
  catch (e) { toast(e.message); }
}

;

/* ---------------- PROFILE ---------------- */
async function renderProfile(username) {
  const v = $('#view');
  v.innerHTML = '<p style="color:var(--ink2)">Loading profile…</p>';
  try {
    const { user: u, posts, followers, following } = await api('/api/users/' + encodeURIComponent(username));
    state.profileUser = u.username;
    window._profileLists = { followers, following };
    const joined = new Date(u.createdAt).toLocaleDateString('en-GB', { month:'long', year:'numeric' });
    v.innerHTML = `
    <div class="profile-card rise">
      <div class="cover"><img src="${esc(u.coverUrl || PHOTOS[6])}" alt="${esc(u.name)} cover photo"></div>
      <div class="profile-body">
        <div class="profile-top">
          ${avatar(u, 104)}
          ${u.isMe
            ? `<button class="btn btn-ghost btn-sm" onclick="editProfile()">${icon('pen',15)} Edit profile</button>`
            : `<div style="display:flex;gap:9px"><button class="btn btn-ghost btn-sm" onclick="openThread('${u.id}')">${icon('message',15)} Message</button><button class="follow-btn ${u.isFollowing?'following':''}" style="padding:11px 24px;font-size:14px" onclick="toggleFollow('${u.id}', this)">${u.isFollowing?'Following':'Follow'}</button></div>`}
        </div>
        <h2>${esc(u.name)}${u.verified?verifiedBadge:''}${u.role==='admin'?' <span class="pill admin">Admin</span>':''}</h2>
        <p class="handle">@${esc(u.username)}</p>
        ${u.bio ? `<p class="bio">${esc(u.bio)}</p>` : ''}
        <div class="profile-meta">
          ${u.location ? `<span>${icon('pin')}${esc(u.location)}</span>` : ''}
          ${u.website ? `<span>${icon('link')}<a href="${esc(u.website)}" target="_blank" rel="noopener">${esc(u.website.replace(/^https?:\/\//,''))}</a></span>` : ''}
          <span>${icon('calendar')}Joined ${joined}</span>
        </div>
        <div class="profile-stats">
          <button><b>${u.postsCount}</b> Posts</button>
          <button onclick="showPeople('followers')"><b>${u.followersCount}</b> Followers</button>
          <button onclick="showPeople('following')"><b>${u.followingCount}</b> Following</button>
        </div>
      </div>
    </div>
    <h3 style="font-family:'Fraunces',serif;font-size:22px;margin:6px 0 14px">${u.isMe ? 'Your posts' : 'Posts by ' + esc(u.name.split(' ')[0])}</h3>
    ${posts.some(p=>p.imageUrl) ? `<div class="explore-grid" style="margin-bottom:20px">${posts.filter(p=>p.imageUrl).map(p=>`<button onclick="document.getElementById('post-${p.id}')?.scrollIntoView({behavior:'smooth'})"><img src="${esc(p.imageUrl)}" alt="Profile post" loading="lazy"><span class="cap">${p.type==='reel'?'▶ Reel · ':''}♥ ${p.likesCount}</span></button>`).join('')}</div>` : ''}
    ${posts.length ? posts.map((p,i) => postCard(p,i)).join('')
      : `<div class="empty"><h3>No posts yet</h3><p>${u.isMe ? 'Share your first post from the Home feed.' : esc(u.name.split(' ')[0]) + ' has not posted yet.'}</p></div>`}`;
  } catch (e) {
    v.innerHTML = `<div class="empty"><h3>Profile not found</h3><p>${esc(e.message)}</p></div>`;
  }
}
function showPeople(kind) {
  const list = (window._profileLists || {})[kind] || [];
  openOverlay(`<div class="modal">
    <h3 style="text-transform:capitalize">${kind}</h3>
    <p class="sub">${list.length} ${list.length === 1 ? 'person' : 'people'}</p>
    ${list.length ? list.map(u => personRow(u)).join('') : '<p style="color:var(--ink2)">Nobody here yet.</p>'}
    <button class="btn btn-ghost" style="width:100%;margin-top:16px" onclick="closeOverlay()">Close</button>
  </div>`);
}
function editProfile() {
  const u = state.me;
  openOverlay(`<div class="modal">
    <h3>Edit profile</h3><p class="sub">This is how your circle sees you.</p>
    <form id="edit-form">
      <div class="field"><label>Name</label><input id="e-name" value="${esc(u.name)}" maxlength="60"></div>
      <div class="field"><label>Bio</label><textarea id="e-bio" rows="3" maxlength="220">${esc(u.bio||'')}</textarea></div>
      <div class="field"><label>Location</label><input id="e-location" value="${esc(u.location||'')}" maxlength="80"></div>
      <div class="field"><label>Website</label><input id="e-website" value="${esc(u.website||'')}" placeholder="https://…"></div>
      <div class="field"><label>Profile photo</label>
        <label class="upload-drop" style="padding:16px">${icon('upload')}<b>Upload profile photo</b><span>From gallery / camera</span>
        <input type="file" accept="image/*" class="file-input" onchange="handleUpload(this,d=>{window._editAvatar=d;toast('Profile photo ready. Save changes.')},600)"></label>
        <input id="e-avatar" style="margin-top:10px" value="${u.avatarUrl && !u.avatarUrl.startsWith('data:') ? esc(u.avatarUrl) : ''}" placeholder="…or paste photo URL"></div>
      <div class="field"><label>Cover photo</label>
        <label class="upload-drop" style="padding:16px">${icon('upload')}<b>Upload cover photo</b><span>From gallery / camera</span>
        <input type="file" accept="image/*" class="file-input" onchange="handleUpload(this,d=>{window._editCover=d;toast('Cover photo ready. Save changes.')},1400)"></label>
        <input id="e-cover" style="margin-top:10px" value="${u.coverUrl && !u.coverUrl.startsWith('data:') ? esc(u.coverUrl) : ''}" placeholder="…or paste cover URL"></div>
      <div style="display:flex;gap:10px;margin-top:6px">
        <button type="button" class="btn btn-ghost" style="flex:1" onclick="closeOverlay()">Cancel</button>
        <button type="submit" class="btn btn-accent" style="flex:1">Save changes</button>
      </div>
    </form>
  </div>`);
  $('#edit-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      const { user } = await api('/api/me', { method: 'PUT', body: {
        name: $('#e-name').value, bio: $('#e-bio').value, location: $('#e-location').value,
        website: $('#e-website').value, avatarUrl: window._editAvatar || $('#e-avatar').value, coverUrl: window._editCover || $('#e-cover').value } }); window._editAvatar=''; window._editCover='';
      state.me = user;
      closeOverlay(); toast('Profile updated.');
      renderApp();
    } catch (ex) { toast(ex.message); }
  });
}

/* ---------------- ADMIN ---------------- */
async function renderAdmin() {
  const v = $('#view');
  v.innerHTML = `<div class="page-head"><div><h2>Admin dashboard</h2><p>Owner view — moderate CIRCLE</p></div></div><div id="admin-body"><p style="color:var(--ink2)">Loading…</p></div>`;
  try {
    const [{ stats }, { users }, { posts }] = await Promise.all([
      api('/api/admin/stats'), api('/api/admin/users'), api('/api/admin/posts')]);
    $('#admin-body').innerHTML = `
      <div class="stat-grid">
        <div class="stat-card"><b>${stats.users}</b><span>Users</span></div>
        <div class="stat-card"><b>${stats.posts}</b><span>Posts</span></div>
        <div class="stat-card"><b>${stats.comments}</b><span>Comments</span></div>
        <div class="stat-card"><b>${stats.likes}</b><span>Likes</span></div>
        <div class="stat-card"><b>${stats.follows}</b><span>Follows</span></div>
        <div class="stat-card"><b>${stats.stories}</b><span>Stories</span></div>
      </div>
      <div class="panel">
        <h3>Database</h3>
        <p style="font-size:14.5px;line-height:1.7;color:var(--ink2)">
          Mode: <span class="pill ${stats.permanent?'ok':''}">${esc(stats.dbMode)}</span>
          ${stats.permanent
            ? ' — data is stored permanently in Postgres (social_* tables).'
            : ' — local JSON storage. Set DATABASE_URL (Supabase Postgres) in Vercel env for permanent production data.'}
          <br>New in last 24h: ${stats.newUsers24h} users · ${stats.newPosts24h} posts
        </p>
      </div>
      <div class="panel" style="overflow-x:auto">
        <h3>Users (${users.length})</h3>
        <table class="admin-table"><thead><tr><th>User</th><th>Email</th><th>Posts</th><th>Followers</th><th>Role</th><th></th></tr></thead>
        <tbody>${users.map(u => `<tr>
          <td><div style="display:flex;align-items:center;gap:10px">${avatar(u,36)}<span><b>${esc(u.name)}</b><br><span style="color:var(--ink2)">@${esc(u.username)}</span></span></div></td>
          <td>${esc(u.email||'')}</td><td>${u.postsCount}</td><td>${u.followersCount}</td>
          <td><span class="pill ${u.role==='admin'?'admin':''}">${esc(u.role)}</span></td>
          <td>${u.role==='admin' ? '' : `<button class="del-btn" onclick="adminDeleteUser('${u.id}','${esc(u.username)}')">Delete</button>`}</td>
        </tr>`).join('')}</tbody></table>
      </div>
      <h3 style="font-family:'Fraunces',serif;font-size:22px;margin:24px 0 14px">All posts (${posts.length}) — moderate</h3>
      ${posts.map((p,i) => postCard(p,i)).join('')}`;
  } catch (e) {
    $('#admin-body').innerHTML = `<div class="empty"><h3>Admin only</h3><p>${esc(e.message)}</p></div>`;
  }
}
async function adminDeleteUser(id, username) {
  if (!confirm('Delete user @' + username + ' and all their content?')) return;
  try { await api(`/api/admin/users/${id}`, { method: 'DELETE' }); toast('User deleted.'); renderAdmin(); }
  catch (e) { toast(e.message); }
}

/* ---------------- REELS ---------------- */
function addReel() {
  pickedPhoto = '';
  openOverlay(`<div class="modal"><h3>Create reel</h3><p class="sub">Paste a direct MP4/WebM video link and add a cover photo.</p>
    <div class="field"><label>Video link (MP4 / WebM)</label><input id="reel-video" placeholder="https://…/video.mp4"></div>
    <div class="field"><label>Caption</label><textarea id="reel-caption" rows="3" maxlength="1000" placeholder="Write a caption… #Reels"></textarea></div>
    <label class="upload-drop">${icon('upload')}<b>Upload cover photo</b><span>Optional thumbnail</span>
      <input type="file" accept="image/*" class="file-input" onchange="handleUpload(this,d=>{pickedPhoto=d;toast('Cover ready.')},900)"></label>
    <div style="display:flex;gap:10px;margin-top:18px">
      <button class="btn btn-ghost" style="flex:1" onclick="closeOverlay()">Cancel</button>
      <button class="btn btn-accent" style="flex:1" onclick="submitReel()">Publish reel</button></div></div>`);
}
async function submitReel() {
  try {
    await api('/api/posts', { method:'POST', body:{ type:'reel', videoUrl:$('#reel-video').value.trim(), content:$('#reel-caption').value.trim(), imageUrl:pickedPhoto } });
    closeOverlay(); toast('Reel published.'); go('reels');
  } catch (e) { toast(e.message); }
}
async function renderReels() {
  const v = $('#view');
  v.innerHTML = `<div class="page-head"><div><h2>Reels</h2><p>Short videos from your circle</p></div>
    <button class="btn btn-accent btn-sm" onclick="addReel()">${icon('plus',15)} Reel</button></div><div id="reels-list"><p style="color:var(--ink2)">Loading reels…</p></div>`;
  try {
    const { posts } = await api('/api/reels');
    $('#reels-list').innerHTML = posts.length ? posts.map(p => `
      <article class="reel-card" id="post-${p.id}">
        <video src="${esc(p.videoUrl)}" poster="${esc(p.imageUrl||'')}" controls playsinline loop preload="metadata"></video>
        <div class="reel-actions">
          <button class="${p.likedByMe?'liked':''}" title="Like" onclick="toggleLike('${p.id}',this)">${icon('heart')}</button>
          <button title="Comments" onclick="go('feed');setTimeout(()=>toggleComments('${p.id}'),600)">${icon('comment')}</button>
          <button title="Share" onclick="sharePost('${p.id}')">${icon('share')}</button>
          <button class="${p.bookmarkedByMe?'saved':''}" title="Save" onclick="toggleBookmark('${p.id}',this)">${icon('bookmark')}</button>
        </div>
        <div class="reel-ui">
          <div style="display:flex;gap:10px;align-items:center;margin-bottom:9px">${avatar(p.author,40)}<b>@${esc(p.author?.username||'')}</b>${p.author?.verified?verifiedBadge:''}</div>
          <p style="line-height:1.55">${richText(p.content||'')}</p>
          <small style="opacity:.85">♥ ${p.likesCount} · 💬 ${p.commentsCount} · ${timeAgo(p.createdAt)}</small>
        </div>
      </article>`).join('')
      : `<div class="empty"><h3>No reels yet</h3><p>Publish the first reel for your circle.</p></div>`;
  } catch (e) { $('#reels-list').innerHTML = `<div class="empty"><h3>Could not load reels</h3><p>${esc(e.message)}</p></div>`; }
}
/* ---------------- MESSAGES ---------------- */
function openThread(userId) { state.threadUser = userId; go('thread'); }
async function renderMessages() {
  const v = $('#view');
  v.innerHTML = `<div class="page-head"><div><h2>Messages</h2><p>Chat with your circle</p></div>
    <button class="btn btn-accent btn-sm" onclick="newMessage()">${icon('pen',15)} New</button></div>
    <div id="chat-list" class="chat-list"><p style="color:var(--ink2)">Loading chats…</p></div>`;
  try {
    const { conversations } = await api('/api/messages');
    $('#chat-list').innerHTML = conversations.length ? conversations.map(c => `
      <button class="chat-row" onclick="openThread('${c.user.id}')">
        ${avatar(c.user,52)}
        <span class="meta"><b>${esc(c.user.name)} ${c.user.verified?verifiedBadge:''}</b>
        <p>${c.last.fromId===state.me.id?'You: ':''}${esc(c.last.text)}</p></span>
        <span style="text-align:right"><small style="color:var(--ink2)">${timeAgo(c.last.createdAt)}</small>
        ${c.unread?`<br><span class="badge" style="display:inline-flex;background:var(--accent);color:#fff;border-radius:99px;min-width:21px;height:21px;align-items:center;justify-content:center;font-size:11px;font-weight:800;padding:0 6px;margin-top:6px">${c.unread}</span>`:''}</span>
      </button>`).join('')
      : `<div class="empty"><h3>No chats yet</h3><p>Tap New and message someone in your circle.</p></div>`;
  } catch (e) { $('#chat-list').innerHTML = `<div class="empty"><h3>Could not load</h3><p>${esc(e.message)}</p></div>`; }
}
async function newMessage() {
  openOverlay(`<div class="modal"><h3>New message</h3><p class="sub">Choose a person to chat with.</p><div id="nm-list">Loading…</div>
    <button class="btn btn-ghost" style="width:100%;margin-top:14px" onclick="closeOverlay()">Cancel</button></div>`);
  try {
    const { users } = await api('/api/users');
    $('#nm-list').innerHTML = users.filter(u=>!u.isMe).map(u=>`
      <button class="chat-row" style="margin-bottom:9px" onclick="closeOverlay();openThread('${u.id}')">${avatar(u,46)}
      <span class="meta"><b>${esc(u.name)}</b><p>@${esc(u.username)}</p></span>${icon('message')}</button>`).join('');
  } catch (e) { $('#nm-list').textContent = e.message; }
}
async function renderThread(userId) {
  const v = $('#view');
  if (!userId) return renderMessages();
  v.innerHTML = '<p style="color:var(--ink2)">Loading chat…</p>';
  try {
    const { user, messages } = await api('/api/messages/' + userId);
    state.msgUnread = Math.max(0, state.msgUnread - messages.filter(m=>m.toId===state.me.id).length);
    v.innerHTML = `
      <div class="page-head"><div style="display:flex;gap:13px;align-items:center">
        <button class="icon-btn" onclick="go('messages')">←</button>${avatar(user,50)}
        <div><h2 style="font-size:24px">${esc(user.name)}</h2><p>@${esc(user.username)}</p></div></div>
        <button class="btn btn-ghost btn-sm" onclick="openProfile('${esc(user.username)}')">Profile</button></div>
      <div class="thread" id="thread-box">
        ${messages.length ? messages.map(m=>`<div class="bubble-msg ${m.fromId===state.me.id?'me':''}">${esc(m.text)}<small>${timeAgo(m.createdAt)}</small></div>`).join('')
          : '<div class="empty"><h3>Say hello</h3><p>Start the conversation below.</p></div>'}
      </div>
      <form class="chat-form" onsubmit="sendMessage(event,'${user.id}')">
        <input id="chat-input" placeholder="Message ${esc(user.name.split(' ')[0])}…" maxlength="1000" autocomplete="off">
        <button class="btn btn-accent btn-sm" type="submit">${icon('send',16)} Send</button>
      </form>`;
    window.scrollTo({top:document.body.scrollHeight});
    refreshUnread();
  } catch (e) { v.innerHTML = `<div class="empty"><h3>Chat not found</h3><p>${esc(e.message)}</p></div>`; }
}
async function sendMessage(e, userId) {
  e.preventDefault();
  const input = $('#chat-input'); const text = input.value.trim();
  if (!text) return;
  input.value = '';
  try {
    const { message } = await api('/api/messages/' + userId, { method:'POST', body:{ text } });
    const box = $('#thread-box');
    const empty = box.querySelector('.empty'); if (empty) empty.remove();
    box.insertAdjacentHTML('beforeend', `<div class="bubble-msg me">${esc(message.text)}<small>just now</small></div>`);
    window.scrollTo({top:document.body.scrollHeight,behavior:'smooth'});
  } catch (ex) { toast(ex.message); input.value = text; }
}
/* ---------------- BOOT ---------------- */
(async function boot() {
  if (new URLSearchParams(location.search).get('reset')) { renderAuth('reset'); return; }
  if (state.token) {
    try {
      const { user } = await api('/api/me');
      state.me = user;
      renderApp();
      return;
    } catch (e) { state.token = ''; localStorage.removeItem('circle_token'); }
  }
  renderAuth('login');
})();
