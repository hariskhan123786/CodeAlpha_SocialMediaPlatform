/* ===== CIRCLE v7 — Instagram-level create flow, chat and design polish =====
   Fixes the post system: instant photo/video preview (blob URL before any
   compression), video posts in the feed (not only reels), upload progress
   with retry, payload sizes that survive the live serverless body limit,
   clear English errors. Chat: search, active row, date separators, reply
   quotes, photo preview before sending, polished bubbles. Design: premium
   spacing/typography, glass bars, micro-animations, dark + light contrast.
   Loaded after app-v5.js; overrides by name, older layers stay untouched. */
Object.assign(ICONS, {
  reply: '<path d="m9 17-5-5 5-5"/><path d="M20 18v-2a4 4 0 0 0-4-4H4"/>',
  smile: '<circle cx="12" cy="12" r="10"/><path d="M8 14s1.5 2 4 2 4-2 4-2"/><line x1="9" x2="9.01" y1="9" y2="9"/><line x1="15" x2="15.01" y1="9" y2="9"/>',
  volume: '<path d="M11 5 6 9H2v6h4l5 4V5Z"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/>',
  volumeX: '<path d="M11 5 6 9H2v6h4l5 4V5Z"/><line x1="22" x2="16" y1="9" y2="15"/><line x1="16" x2="22" y1="9" y2="15"/>',
  pause: '<rect x="6" y="4" width="4" height="16" rx="1"/><rect x="14" y="4" width="4" height="16" rx="1"/>',
  chevronR: '<path d="m9 18 6-6-6-6"/>',
  arrowLeft: '<path d="m12 19-7-7 7-7"/><path d="M19 12H5"/>',
  camera: '<path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z"/><circle cx="12" cy="13" r="3"/>',
  expand: '<path d="M8 3H5a2 2 0 0 0-2 2v3"/><path d="M16 3h3a2 2 0 0 1 2 2v3"/><path d="M8 21H5a2 2 0 0 1-2-2v-3"/><path d="M16 21h3a2 2 0 0 0 2-2v-3"/>',
  gear: '<line x1="4" x2="4" y1="21" y2="14"/><line x1="4" x2="4" y1="10" y2="3"/><line x1="12" x2="12" y1="21" y2="12"/><line x1="12" x2="12" y1="8" y2="3"/><line x1="20" x2="20" y1="21" y2="16"/><line x1="20" x2="20" y1="12" y2="3"/><line x1="2" x2="6" y1="14" y2="14"/><line x1="10" x2="14" y1="8" y2="8"/><line x1="18" x2="22" y1="16" y2="16"/>'
});
const CIRCLE_VERSION = '6.3.0';
/* v6.2.1: Android WebView does not reliably open the gallery when a label
   points at a display:none file input. Inputs are now visually hidden but
   clickable (circle.css .file-input), and every label tap explicitly calls
   input.click() inside the user gesture, with visible feedback. */
document.addEventListener('click', function (e) {
  const label = e.target && e.target.closest ? e.target.closest('label') : null;
  if (!label) return;
  const input = label.htmlFor ? document.getElementById(label.htmlFor)
    : label.querySelector('input[type="file"]');
  if (!input || input.type !== 'file' || e.target === input) return;
  e.preventDefault();
  toast('Opening gallery…');
  if (typeof v7CreateStatus === 'function') v7CreateStatus('Gallery opening… choose a photo, then come back here.');
  input.click();
}, true);
const V7_VIDEO_MAX = 25 * 1024 * 1024;         // chunked upload cap (server assembles pieces)
const V7_PHOTOS_TOTAL_MAX = 4050000;            // base64 chars for all photos together
const v7fmtMB = n => (n / 1048576).toFixed(n >= 10485760 ? 0 : 1) + ' MB';
const v7fmtDur = s => { s = Math.max(0, Math.round(s || 0)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
function v7Clock(iso) {
  const d = new Date(iso);
  return d.toLocaleTimeString('en-GB', { hour: 'numeric', minute: '2-digit' });
}
function v7DayLabel(iso) {
  const d = new Date(iso), now = new Date();
  const day = x => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const diff = Math.round((day(now) - day(d)) / 86400000);
  if (diff === 0) return 'Today';
  if (diff === 1) return 'Yesterday';
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: d.getFullYear() === now.getFullYear() ? undefined : 'numeric' });
}
function v7IsVideoFile(f) {
  return /^video\//.test(f.type || '') || /\.(mp4|mov|m4v|webm|3gp|3gpp|mkv|avi)$/i.test(f.name || '');
}
function v7IsPhotoFile(f) {
  return /^image\//.test(f.type || '') || /\.(jpe?g|png|webp|gif|heic|heif|avif|bmp)$/i.test(f.name || '');
}
/* ---------- aspect ratio (v6.3) ----------
   Media keeps its REAL ratio by default. The old CSS forced every photo and
   video into 4:5 with object-fit:cover, so a 16:9 video was heavily cropped
   and looked wrong. Now the container follows the media (or the ratio the
   user picks: Original / 1:1 / 4:5 / 16:9) and nothing is ever stretched. */
const V7_RATIOS = { original: 0, '1:1': 1, '4:5': 4 / 5, '16:9': 16 / 9 };
function v7RatioValue(aspect, w, h) {
  if (aspect && aspect !== 'original' && V7_RATIOS[aspect]) return V7_RATIOS[aspect];
  if (w > 0 && h > 0) return Math.min(2.2, Math.max(0.42, w / h));
  return 4 / 5;
}
function v7RatioStyle(aspect, w, h, maxH) {
  const r = v7RatioValue(aspect, w, h);
  const mh = maxH || '72dvh';
  return `aspect-ratio:${r.toFixed(4)};width:min(100%,calc(${mh} * ${r.toFixed(4)}));margin-inline:auto`;
}
function v7RatioLabel(w, h) {
  if (!w || !h) return '';
  const r = w / h;
  const known = [[9 / 16, '9:16'], [4 / 5, '4:5'], [1, '1:1'], [16 / 9, '16:9'], [3 / 4, '3:4'], [4 / 3, '4:3']];
  for (const [v, l] of known) if (Math.abs(r - v) < 0.04) return l;
  return w + '×' + h;
}
function v7ImageMeta(url) {
  return new Promise(resolve => {
    const im = new Image();
    const t = setTimeout(() => resolve({ width: 0, height: 0 }), 6000);
    im.onload = () => { clearTimeout(t); resolve({ width: im.naturalWidth, height: im.naturalHeight }); };
    im.onerror = () => { clearTimeout(t); resolve({ width: 0, height: 0 }); };
    im.src = url;
  });
}
/* Detect HEVC inside MP4/MOV before upload: it saves fine but most Android
   WebViews cannot decode it, which looked like "video post hota hai, play
   nahi hota". H.264 (avc1) is the compatible codec. */
async function v7VideoCodecIssue(file) {
  try {
    const buf = await file.slice(0, 262144).arrayBuffer();
    const txt = new TextDecoder('latin1').decode(buf);
    if ((txt.includes('hvc1') || txt.includes('hev1')) && !txt.includes('avc1')) return 'hevc';
  } catch (e) {}
  return '';
}
const V7_HEVC_MSG = 'This video uses the HEVC/H.265 codec, which most browsers cannot play. In your phone camera settings choose “Most compatible” / H.264, or convert the video to MP4 (H.264), then choose it again.';
const V7_CODEC_MSG = 'This video could not be played here — its codec is not supported by the browser. Please choose an MP4 (H.264) or WebM video.';

/* ---------- robust photo compression (never a blank preview) ----------
   Old version: no timeout, no size target, HEIC/large photos failed with a
   vague toast and the preview stayed empty. New: createImageBitmap first,
   Image fallback with timeout, adaptive quality + downscale until the data
   URL fits the upload budget, clear format errors. */
compressImageFile = async function (file, maxDim = 1280, targetChars = 620000) {
  if (!file) throw new Error('Please choose a photo first.');
  const name = String(file.name || '');
  const isHeic = /image\/(heic|heif)/i.test(file.type || '') || /\.(heic|heif)$/i.test(name);
  const knownNonPhoto = /^(video|audio|text)\//.test(file.type || '') || /^application\/(pdf|zip|msword|vnd\.)/.test(file.type || '') ||
    /\.(mp4|mov|m4v|webm|3gp|mkv|avi|pdf|mp3|wav|zip|docx?)$/i.test(name);
  if (knownNonPhoto) throw new Error('That file is not a photo. Please choose a JPG, PNG or WebP image.');
  // Empty/unknown type or extension (common from Android galleries):
  // fall through and let the decoder decide instead of rejecting silently.
  if (file.size > 30 * 1024 * 1024) throw new Error('That photo is very large (' + v7fmtMB(file.size) + '). Please choose a smaller photo.');
  let bmp = null, img = null, url = '';
  try {
    if (window.createImageBitmap) {
      const withTimeout = pr => Promise.race([pr, new Promise((_, rej) =>
        setTimeout(() => rej(new Error('bitmap-timeout')), 12000))]);
      try { bmp = await withTimeout(createImageBitmap(file, { imageOrientation: 'from-image' })); }
      catch (e) { try { bmp = await withTimeout(createImageBitmap(file)); } catch (e2) { bmp = null; } }
    }
    if (!bmp) {
      url = URL.createObjectURL(file);
      img = await new Promise((resolve, reject) => {
        const im = new Image();
        const t = setTimeout(() => reject(new Error('timeout')), 15000);
        im.onload = () => { clearTimeout(t); resolve(im); };
        im.onerror = () => { clearTimeout(t); reject(new Error('decode')); };
        im.src = url;
      });
    }
  } catch (e) {
    if (url) URL.revokeObjectURL(url);
    if (isHeic) throw new Error('This photo is in HEIC format, which this browser cannot open. Open it in your gallery, save or share it as JPG, then try again.');
    throw new Error('This photo could not be opened. Please try a JPG, PNG or WebP photo.');
  }
  const srcW = bmp ? bmp.width : img.naturalWidth;
  const srcH = bmp ? bmp.height : img.naturalHeight;
  if (!srcW || !srcH) { if (url) URL.revokeObjectURL(url); throw new Error('This photo could not be opened. Please try another photo.'); }
  let dim = maxDim, out = '';
  for (let attempt = 0; attempt < 4; attempt++) {
    const scale = Math.min(1, dim / Math.max(srcW, srcH));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(srcW * scale));
    canvas.height = Math.max(1, Math.round(srcH * scale));
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(bmp || img, 0, 0, canvas.width, canvas.height);
    for (const q of [0.86, 0.8, 0.72, 0.64, 0.55]) {
      out = canvas.toDataURL('image/jpeg', q);
      if (out.length <= targetChars) break;
    }
    if (out.length <= targetChars) break;
    dim = Math.round(dim * 0.78);
  }
  if (bmp && bmp.close) bmp.close();
  if (url) URL.revokeObjectURL(url);
  if (!out || out.length < 100) throw new Error('This photo could not be prepared. Please try another photo.');
  return out;
};

/* ---------- upload with real progress + friendly errors ---------- */
function v7UploadJson(path, body, onProgress) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', path);
    xhr.setRequestHeader('Content-Type', 'application/json');
    if (state.token) xhr.setRequestHeader('Authorization', 'Bearer ' + state.token);
    xhr.timeout = 120000;
    if (xhr.upload && onProgress) xhr.upload.onprogress = e => {
      // Cap at 90: the last stretch is server processing, shown separately
      // as "Finishing up…" instead of sitting at 99% looking stuck.
      if (e.lengthComputable) onProgress(Math.min(90, Math.round(e.loaded / e.total * 100)));
    };
    if (xhr.upload && onProgress) xhr.upload.onload = () => onProgress(100);
    xhr.onload = () => {
      let data = {};
      try { data = JSON.parse(xhr.responseText || '{}'); } catch (e) {}
      if (xhr.status >= 200 && xhr.status < 300) return resolve(data);
      if (xhr.status === 413) return reject(new Error('This upload is too large for the server. Use fewer photos or a shorter video (under 25 MB), then tap Share again.'));
      reject(new Error(data.error || ('Upload failed (' + xhr.status + '). Please tap Share to try again.')));
    };
    xhr.onerror = () => reject(new Error('Network problem while uploading. Check your internet and tap Share to try again — your post is still here.'));
    xhr.ontimeout = () => reject(new Error('Upload timed out. Check your internet and tap Share to try again.'));
    xhr.send(JSON.stringify(body));
  });
}
function v7ReadAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result);
    r.onerror = () => reject(new Error('That file could not be read from your gallery. Please try again.'));
    r.readAsDataURL(file);
  });
}
/* Capture a cover frame from a video file (best effort). */
function v7VideoPoster(blobUrl) {
  return new Promise(resolve => {
    const v = document.createElement('video');
    v.muted = true; v.playsInline = true; v.preload = 'metadata';
    let done = false;
    const finish = val => { if (!done) { done = true; v.removeAttribute('src'); resolve(val || ''); } };
    const timer = setTimeout(() => finish(''), 6000);
    v.onloadedmetadata = () => { try { v.currentTime = Math.min(0.6, (v.duration || 1) / 3); } catch (e) { finish(''); } };
    v.onseeked = () => {
      try {
        const scale = Math.min(1, 720 / (v.videoWidth || 720));
        const c = document.createElement('canvas');
        c.width = Math.max(2, Math.round((v.videoWidth || 720) * scale));
        c.height = Math.max(2, Math.round((v.videoHeight || 720) * scale));
        c.getContext('2d').drawImage(v, 0, 0, c.width, c.height);
        clearTimeout(timer); finish(c.toDataURL('image/jpeg', 0.72));
      } catch (e) { clearTimeout(timer); finish(''); }
    };
    v.onerror = () => { clearTimeout(timer); finish(''); };
    v.src = blobUrl;
  });
}
function v7VideoMeta(blobUrl) {
  return new Promise(resolve => {
    const v = document.createElement('video');
    v.muted = true; v.playsInline = true; v.preload = 'metadata';
    const t = setTimeout(() => resolve({ duration: 0, error: true }), 9000);
    v.onloadedmetadata = () => { clearTimeout(t); resolve({ duration: v.duration || 0, width: v.videoWidth, height: v.videoHeight }); };
    v.onerror = () => { clearTimeout(t); resolve({ duration: 0, error: true }); };
    v.src = blobUrl;
  });
}

/* ---------- create menu (Instagram-style sheet) ---------- */
createMenu = function () {
  openOverlay(`<div class="modal sheet-modal create-menu-sheet">
    <div class="sheet-grab"></div>
    <h3>Create</h3><p class="sub">Share something with your circle.</p>
    <div class="create-menu-list">
      <button onclick="createPost()"><span class="cm-icon cm-post">${icon('image')}</span>
        <span class="cm-text"><b>Post</b><small>Photo, carousel or video for the feed</small></span>${icon('chevronR', 18)}</button>
      <button onclick="addStory()"><span class="cm-icon cm-story">${icon('plus')}</span>
        <span class="cm-text"><b>Story</b><small>Photo that stays live for 24 hours</small></span>${icon('chevronR', 18)}</button>
      <button onclick="addReel()"><span class="cm-icon cm-reel">${icon('film')}</span>
        <span class="cm-text"><b>Reel</b><small>Short vertical video</small></span>${icon('chevronR', 18)}</button>
      <button onclick="closeOverlay();go('drafts')"><span class="cm-icon cm-draft">${icon('clock')}</span>
        <span class="cm-text"><b>Drafts</b><small>Saved and scheduled posts</small></span>${icon('chevronR', 18)}</button>
    </div>
    <button class="btn btn-ghost" style="width:100%;margin-top:14px" onclick="closeOverlay()">Cancel</button>
  </div>`);
};

/* ---------- create post: photos OR one video, instant preview ---------- */
let v7Create = null; // {kind:'photos'|'video'|null, items:[], video:null, ratio, busy, error}
function v7ResetCreate() {
  if (v7Create) {
    (v7Create.items || []).forEach(it => { if (it.blobUrl) URL.revokeObjectURL(it.blobUrl); });
    if (v7Create.video && v7Create.video.blobUrl) URL.revokeObjectURL(v7Create.video.blobUrl);
  }
  v7Create = { kind: null, items: [], video: null, ratio: 'original', busy: false, error: '' };
  pickedPhotos = [];
}
createPost = function () {
  v7ResetCreate();
  pickedPhoto = '';
  const priv = !!(state.me.settings && state.me.settings.privateAccount);
  openOverlay(`<div class="modal create-modal">
    <div class="create-head">
      <button class="icon-btn" aria-label="Close" onclick="closeOverlay()">${icon('x')}</button>
      <h3>New post</h3>
      <span class="create-head-spacer"></span>
    </div>
    <div class="create-body">
      <div class="create-preview" id="create-preview"></div>
      <div class="thumb-row" id="thumb-row"></div>
      <div class="ratio-row hidden" id="ratio-row" role="group" aria-label="Post ratio">
        <span class="ratio-label">Ratio</span>
        ${[['original', 'Original'], ['1:1', 'Square 1:1'], ['4:5', 'Portrait 4:5'], ['16:9', 'Wide 16:9']]
          .map(([k, l]) => `<button type="button" class="chip ratio-chip ${k === 'original' ? 'on' : ''}" data-ratio="${k}" onclick="v7SetRatio('${k}')">${l}</button>`).join('')}
        <span class="ratio-size" id="ratio-size"></span>
      </div>
      <div class="create-error hidden" id="create-error" role="alert"></div>
      <p class="create-status" id="create-status" role="status">Tap Photos or Video, then choose from your gallery.</p>
      <div class="create-progress hidden" id="create-progress"><div class="create-progress-bar" id="create-progress-bar"></div><span id="create-progress-text">Uploading…</span></div>
      <div class="create-pick-row">
        <label class="btn btn-accent create-pick" for="create-photo-input">${icon('image', 18)} Photos</label>
        <label class="btn btn-ghost create-pick" for="create-video-input">${icon('film', 18)} Video</label>
      </div>
      <input type="file" id="create-photo-input" accept="image/*" multiple class="file-input" onchange="handleCreateFiles(this)">
      <input type="file" id="create-video-input" accept="video/*" class="file-input" onchange="handleCreateFiles(this)">
      <p class="create-hint">Up to 10 photos (carousel), or one video up to 25 MB (MP4 H.264 or WebM plays best; big videos upload in pieces with real progress). Preview shows instantly in the real ratio.</p>
      <div class="caption-row">${avatar(state.me, 38)}
        <textarea id="create-caption" rows="3" maxlength="1000" placeholder="Write a caption… #hashtags and @mentions work"
          oninput="v7CaptionChanged(this)"></textarea></div>
      <div class="create-count" id="create-count">0 / 1000</div>
      <div class="field"><label>${icon('pin', 13)} Location (optional)</label>
        <input id="create-location" maxlength="80" placeholder="e.g. Quetta, Pakistan"></div>
      <p class="audience-note">${icon('lock', 14)} ${priv
        ? 'Your account is private — only approved followers can see this post.'
        : 'Visible to everyone who can see your profile.'}</p>
      <details class="create-more">
        <summary>More options — schedule, sample photos, image link</summary>
        <div class="field" style="margin-top:12px"><label>Schedule for later (optional)</label>
          <input id="create-schedule" type="datetime-local"></div>
        <button class="btn btn-ghost btn-sm" type="button" onclick="document.getElementById('sample-row').classList.toggle('hidden')">Sample photos</button>
        <div class="photo-grid hidden" id="sample-row" style="margin-top:12px">${PHOTOS.map(url =>
          `<button type="button" onclick="addPickedPhoto('${url}')"><img src="${url}" alt="Sample" loading="lazy"></button>`).join('')}</div>
        <div class="field" style="margin-top:12px"><label>Or image link</label>
          <input id="create-url" placeholder="https://…" onchange="if(this.value.trim()){addPickedPhoto(this.value.trim());this.value=''}"></div>
      </details>
    </div>
    <div class="create-foot">
      <button class="btn btn-ghost" id="create-draft" onclick="submitCreatePost('draft')">Save draft</button>
      <button class="btn btn-accent" id="create-share" onclick="submitCreatePost()">Share post</button>
    </div>
  </div>`);
  updCreatePreview();
};
function v7CreateStatus(msg) {
  const el = $('#create-status');
  if (el) el.textContent = msg;
}
function v7CreateError(msg) {
  if (!v7Create) return;
  v7Create.error = msg || '';
  const el = $('#create-error');
  if (el) { el.textContent = v7Create.error; el.classList.toggle('hidden', !v7Create.error); }
}
function v7SetRatio(ratio) {
  if (!v7Create || !V7_RATIOS.hasOwnProperty(ratio)) return;
  v7Create.ratio = ratio;
  document.querySelectorAll('.ratio-chip').forEach(c => c.classList.toggle('on', c.dataset.ratio === ratio));
  updCreatePreview();
}
function v7CreateNaturalSize() {
  if (!v7Create) return { width: 0, height: 0 };
  if (v7Create.kind === 'video' && v7Create.video)
    return { width: v7Create.video.width || 0, height: v7Create.video.height || 0 };
  const first = v7Create.items[0];
  return first ? { width: first.width || 0, height: first.height || 0 } : { width: 0, height: 0 };
}
async function handleCreateFiles(input) {
  const files = [...(input.files || [])];
  input.value = '';
  if (!files.length) {
    toast('No photo came back from the gallery. Tap Photos and choose again.');
    v7CreateStatus('No photo came back from the gallery. Tap Photos and choose again.');
    v7CreateError('The gallery did not return a photo. Tap Photos and choose again — if it keeps happening, try a different photo.');
    return;
  }
  if (!v7Create) { toast('Please open Create → Post again, then choose your photo.'); return; }
  const first = files[0];
  v7CreateStatus('Received: ' + (first.name || 'photo') + ' (' + v7fmtMB(first.size || 0) + ')' +
    (files.length > 1 ? ' + ' + (files.length - 1) + ' more' : '') + ' — preview below.');
  toast(files.length + (files.length === 1 ? ' file selected — preview below.' : ' files selected — preview below.'));
  const videos = files.filter(v7IsVideoFile);
  const photos = files.filter(f => !v7IsVideoFile(f));
  if (videos.length) {
    if (photos.length || videos.length > 1) toast('One video per post — the extra files were not added.');
    await v7SetCreateVideo(videos[0]);
    return;
  }
  await v7AddCreatePhotos(photos);
}
handleGalleryPhotos = handleCreateFiles;
async function v7AddCreatePhotos(files) {
  if (!v7Create) return;
  if (v7Create.kind === 'video') { v7Create.video = null; }
  v7Create.kind = 'photos';
  const room = 10 - v7Create.items.length;
  if (room <= 0) return v7CreateError('Maximum 10 photos in one post. Remove one to add another.');
  const batch = files.slice(0, room);
  if (files.length > room) toast('Only the first ' + room + ' photo(s) were added — max 10 per post.');
  const target = Math.max(300000, Math.min(620000, Math.floor(V7_PHOTOS_TOTAL_MAX / Math.max(1, v7Create.items.length + batch.length))));
  const newItems = batch.map(f => ({
    id: 'it' + Math.random().toString(36).slice(2, 9), name: f.name || 'Photo',
    blobUrl: URL.createObjectURL(f), dataUrl: '', status: 'preparing', error: '', width: 0, height: 0
  }));
  newItems.forEach(it => v7ImageMeta(it.blobUrl).then(m => {
    it.width = m.width; it.height = m.height;
    if (v7Create && v7Create.items.includes(it)) updCreatePreview();
  }));
  v7Create.items.push(...newItems);
  v7CreateError('');
  updCreatePreview(); // instant preview from blob URLs, before compression
  for (let i = 0; i < batch.length; i++) {
    const item = newItems[i];
    try {
      item.dataUrl = await compressImageFile(batch[i], 1280, target);
      item.status = 'ready';
    } catch (e) {
      // Fallback: a small original can be uploaded as-is.
      let recovered = false;
      try {
        if (batch[i].size && batch[i].size <= 1400000) {
          let raw = await v7ReadAsDataUrl(batch[i]);
          // Android may return no MIME type: data:;base64,... — normalise.
          if (/^data:;base64,/.test(raw)) raw = raw.replace('data:;base64,', 'data:image/jpeg;base64,');
          if (/^data:image\//.test(raw)) { item.dataUrl = raw; item.status = 'ready'; recovered = true; }
        }
      } catch (e2) { /* fall through to visible error */ }
      if (!recovered) {
        item.status = 'error'; item.error = e.message;
        v7CreateError(e.message + ' Remove it and choose the photo again to retry.');
        v7CreateStatus('That photo could not be prepared. Remove it and choose another photo.');
      }
    }
    if (!v7Create || !v7Create.items.includes(item)) return;
    updCreatePreview();
  }
  const total = v7Create.items.reduce((n, it) => n + (it.dataUrl || '').length, 0);
  if (total > V7_PHOTOS_TOTAL_MAX) v7CreateError('These photos are too large to upload together. Remove one or two photos, then share.');
}
async function v7SetCreateVideo(file) {
  if (!v7Create) return;
  const ext = (String(file.name || '').match(/\.([a-z0-9]+)$/i) || [])[1]?.toLowerCase() || '';
  const supported = /video\/(mp4|webm|quicktime|x-m4v|3gpp)/.test(file.type || '') ||
    ['mp4', 'mov', 'm4v', 'webm', '3gp', '3gpp'].includes(ext) || (!file.type && !ext);
  v7Create.items.forEach(it => { if (it.blobUrl) URL.revokeObjectURL(it.blobUrl); });
  v7Create.items = [];
  v7Create.kind = 'video';
  const blobUrl = URL.createObjectURL(file);
  v7Create.video = { name: file.name || 'Video', size: file.size, file, mime: file.type || 'video/mp4', blobUrl, dataUrl: '', poster: '', duration: 0, width: 0, height: 0, status: 'preparing' };
  v7CreateError('');
  updCreatePreview(); // instant video preview
  if (!supported) {
    v7Create.video.status = 'error';
    v7CreateError('This video format (' + (ext ? ext.toUpperCase() : file.type || 'unknown') + ') cannot play in CIRCLE. Please choose an MP4, MOV or WebM video.');
    updCreatePreview(); return;
  }
  if (file.size > V7_VIDEO_MAX) {
    v7Create.video.status = 'error';
    v7CreateError('This video is ' + v7fmtMB(file.size) + ' — gallery videos must be under 25 MB. Trim it or lower the quality in your gallery editor, then try again.');
    updCreatePreview(); return;
  }
  const [meta, poster, codecIssue] = await Promise.all([v7VideoMeta(blobUrl), v7VideoPoster(blobUrl), v7VideoCodecIssue(file)]);
  if (!v7Create || !v7Create.video || v7Create.video.blobUrl !== blobUrl) return;
  v7Create.video.duration = meta.duration || 0;
  v7Create.video.width = meta.width || 0;
  v7Create.video.height = meta.height || 0;
  v7Create.video.poster = poster || '';
  if (codecIssue === 'hevc') {
    v7Create.video.status = 'error';
    v7CreateError(V7_HEVC_MSG);
    updCreatePreview(); return;
  }
  if (meta.error || !meta.width || !meta.height) {
    v7Create.video.status = 'error';
    v7CreateError(V7_CODEC_MSG);
    updCreatePreview(); return;
  }
  try {
    // Small videos ride in the post body; big ones upload in chunks at Share.
    if (file.size <= 2800000) v7Create.video.dataUrl = await v7ReadAsDataUrl(file);
    v7Create.video.status = 'ready';
  } catch (e) {
    v7Create.video.status = 'error';
    v7CreateError(e.message);
  }
  updCreatePreview();
}
addPickedPhoto = function (url) {
  if (!v7Create) return;
  if (v7Create.kind === 'video') { v7Create.video = null; }
  v7Create.kind = 'photos';
  if (v7Create.items.length >= 10) return v7CreateError('Maximum 10 photos in one post.');
  const item = { id: 'it' + Math.random().toString(36).slice(2, 9), name: 'Photo', blobUrl: '', dataUrl: url, preview: url, status: 'ready', error: '', width: 0, height: 0 };
  v7Create.items.push(item);
  v7ImageMeta(url).then(m => { item.width = m.width; item.height = m.height; if (v7Create) updCreatePreview(); });
  v7CreateError('');
  updCreatePreview();
};
removePickedPhoto = function (i) {
  if (!v7Create) return;
  const [gone] = v7Create.items.splice(i, 1);
  if (gone && gone.blobUrl) URL.revokeObjectURL(gone.blobUrl);
  if (!v7Create.items.length && v7Create.kind === 'photos') v7Create.kind = null;
  v7CreateError('');
  updCreatePreview();
};
function v7MakeCover(i) {
  if (!v7Create || i <= 0) return;
  const [it] = v7Create.items.splice(i, 1);
  v7Create.items.unshift(it);
  updCreatePreview();
  toast('Cover photo updated.');
}
function v7RemoveCreateVideo() {
  if (!v7Create) return;
  if (v7Create.video && v7Create.video.blobUrl) URL.revokeObjectURL(v7Create.video.blobUrl);
  v7Create.video = null; v7Create.kind = null;
  v7CreateError('');
  updCreatePreview();
}
updCreatePreview = function () {
  const el = $('#create-preview');
  if (!el || !v7Create) return;
  const nat = v7CreateNaturalSize();
  const hasMedia = (v7Create.kind === 'video' && v7Create.video) || v7Create.items.length > 0;
  el.className = 'create-preview' + (v7Create.ratio !== 'original' ? ' fit-cover' : ' fit-contain');
  el.style.cssText = hasMedia ? v7RatioStyle(v7Create.ratio, nat.width, nat.height, '52dvh') : '';
  const ratioRow = $('#ratio-row');
  if (ratioRow) ratioRow.classList.toggle('hidden', !hasMedia);
  const ratioSize = $('#ratio-size');
  if (ratioSize) ratioSize.textContent = nat.width ? (v7RatioLabel(nat.width, nat.height) + ' · ' + nat.width + '×' + nat.height) : '';
  const share = $('#create-share'), draft = $('#create-draft');
  let ready = false;
  if (v7Create.kind === 'video' && v7Create.video) {
    const v = v7Create.video;
    ready = v.status === 'ready';
    el.innerHTML = `<video src="${v.blobUrl}" controls playsinline muted loop autoplay preload="auto"
        onerror="v7PreviewVideoError()"></video>
      <span class="car-count" style="left:12px;right:auto">${icon('film', 13)} Video${v.duration ? ' · ' + v7fmtDur(v.duration) : ''}${v.width ? ' · ' + v7RatioLabel(v.width, v.height) : ''} · ${v7fmtMB(v.size)}</span>
      <button type="button" class="preview-remove" aria-label="Remove video" onclick="v7RemoveCreateVideo()">${icon('x', 16)}</button>
      ${v.status === 'preparing' ? '<span class="preview-status">Preparing video…</span>' : ''}`;
    const row = $('#thumb-row');
    if (row) row.innerHTML = v.poster
      ? `<span class="thumb thumb-video"><img src="${v.poster}" alt="Video cover"><span class="thumb-badge">${icon('play', 12)} Cover</span></span>
         <span class="thumb-note">Cover frame is picked automatically from your video.</span>`
      : '<span class="thumb-note">Your video will appear in the feed, profile and Explore.</span>';
  } else if (v7Create.items.length) {
    const items = v7Create.items;
    ready = items.every(it => it.status === 'ready') &&
      items.reduce((n, it) => n + (it.dataUrl || '').length, 0) <= V7_PHOTOS_TOTAL_MAX;
    el.innerHTML = `<div class="car-track create-track" onscroll="carDots('create',this)">
        ${items.map((it, i) => it.status === 'error'
          ? `<div class="preview-error-tile">${icon('image', 30)}<b>Could not open this photo</b><span>${esc(it.name)}</span>
             <button type="button" class="btn btn-ghost btn-sm" onclick="removePickedPhoto(${i})">Remove</button></div>`
          : `<img src="${it.blobUrl || it.preview || it.dataUrl}" alt="Post preview ${i + 1}"
              onerror="if(this.dataset.fb!=='1'&&'${''}'!=='x'){this.dataset.fb='1';var u=(window.__v7ItemDataUrl||{})['${it.id}'];if(u)this.src=u;}">`).join('')}
      </div>
      ${items.length > 1 ? `<span class="car-count" id="car-count-create">1/${items.length}</span>
        <div class="car-dots" id="car-dots-create">${items.map((_, i) => `<i class="${i === 0 ? 'on' : ''}"></i>`).join('')}</div>` : ''}
      ${items.some(it => it.status === 'preparing') ? '<span class="preview-status">Preparing photos…</span>' : ''}`;
    const row = $('#thumb-row');
    if (row) row.innerHTML = items.map((it, i) => `
      <span class="thumb ${i === 0 ? 'thumb-cover' : ''} ${it.status === 'error' ? 'thumb-error' : ''}">
        <button type="button" class="thumb-main" title="${i === 0 ? 'Cover photo' : 'Tap to make cover'}" onclick="v7MakeCover(${i})">
          ${it.status === 'error' ? icon('image', 20) : `<img src="${it.blobUrl || it.preview || it.dataUrl}" alt="Photo ${i + 1}">`}
        </button>
        ${i === 0 && items.length > 1 ? '<span class="thumb-badge">Cover</span>' : ''}
        <button type="button" class="thumb-x" aria-label="Remove photo" onclick="removePickedPhoto(${i})">×</button>
      </span>`).join('')
      + (items.length < 10 ? `<label class="thumb thumb-add" for="create-photo-input" title="Add more">${icon('plus', 20)}</label>` : '')
      + (items.length > 1 ? '<span class="thumb-note">Swipe the preview · tap a thumbnail to make it the cover.</span>' : '');
  } else {
    el.innerHTML = `<div class="create-empty">${icon('image', 40)}
      <b>Your preview will appear here</b>
      <span>Choose photos or a video from your gallery.</span></div>`;
    const row = $('#thumb-row'); if (row) row.innerHTML = '';
  }
  window.__v7ItemDataUrl = {};
  v7Create.items.forEach(it => { if (it.dataUrl) window.__v7ItemDataUrl[it.id] = it.dataUrl; });
  pickedPhotos = v7Create.items.filter(it => it.status === 'ready').map(it => it.dataUrl);
  const caption = ($('#create-caption') || {}).value || '';
  const canShare = !v7Create.busy && (ready || (!v7Create.kind && caption.trim().length > 0));
  if (share) { share.disabled = !canShare; share.textContent = v7Create.busy ? 'Sharing…' : 'Share post'; }
  if (draft) draft.disabled = v7Create.busy || !canShare;
};
function v7PreviewVideoError() {
  if (!v7Create || v7Create.kind !== 'video' || !v7Create.video) return;
  if (v7Create.video.status === 'error') return;
  v7Create.video.status = 'error';
  v7CreateError(V7_CODEC_MSG);
  const share = $('#create-share'); if (share) share.disabled = true;
}
/* Chunked upload: sends a big video in ~1.5MB pieces (real progress),
   server assembles it. Returns the upload id for the post body. */
async function v8ChunkedUpload(file, mime, onProgress) {
  const init = await api('/api/uploads/init', { method: 'POST',
    body: { name: file.name || 'Video', mime: mime || file.type || 'video/mp4', size: file.size } });
  const chunkSize = init.chunkSize || 1536000;
  const total = init.totalChunks;
  for (let i = 0; i < total; i++) {
    const slice = file.slice(i * chunkSize, Math.min(file.size, (i + 1) * chunkSize));
    const buf = new Uint8Array(await slice.arrayBuffer());
    let bin = '';
    for (let j = 0; j < buf.length; j += 32768) bin += String.fromCharCode.apply(null, buf.subarray(j, j + 32768));
    await api('/api/uploads/' + init.uploadId + '/chunk', { method: 'POST',
      body: { index: i, data: btoa(bin) } });
    if (onProgress) onProgress(Math.round(((i + 1) / total) * 100));
  }
  return init.uploadId;
}
submitCreatePost = async function (mode) {
  if (!v7Create || v7Create.busy) return;
  const caption = ($('#create-caption') || {}).value?.trim() || '';
  const schedVal = ($('#create-schedule') || {}).value || '';
  let status = 'published', scheduledAt = null;
  if (mode === 'draft') status = 'draft';
  else if (schedVal) {
    const t = new Date(schedVal).getTime();
    if (!t || t <= Date.now()) return v7CreateError('Please select a future time to schedule this post.');
    status = 'scheduled'; scheduledAt = new Date(t).toISOString();
  }
  const isVideo = v7Create.kind === 'video' && v7Create.video;
  const readyPhotos = v7Create.items.filter(it => it.status === 'ready').map(it => it.dataUrl);
  if (v7Create.items.some(it => it.status === 'preparing') || (isVideo && v7Create.video.status === 'preparing'))
    return v7CreateError('Please wait a moment — your media is still preparing.');
  if (v7Create.items.some(it => it.status === 'error'))
    return v7CreateError('Remove the photo that could not be opened, then share.');
  if (isVideo && v7Create.video.status !== 'ready')
    return v7CreateError(v7Create.error || 'This video cannot be shared yet. Choose a video under 25 MB.');
  if (!caption && !readyPhotos.length && !isVideo)
    return v7CreateError('Add a photo or video, or write a caption first.');
  if (!v7Create.clientId) v7Create.clientId = 'c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
  let finalPhotos = readyPhotos;
  if (!isVideo && readyPhotos.length && window.v8BakePhotos) {
    try { finalPhotos = await window.v8BakePhotos(readyPhotos, v7Create); } catch (e) { /* keep originals */ }
  }
  const body = {
    clientId: v7Create.clientId,
    content: caption,
    images: isVideo ? (v7Create.video.poster ? [v7Create.video.poster] : []) : finalPhotos,
    imageUrl: isVideo ? (v7Create.video.poster || '') : (finalPhotos[0] || ''),
    videoUrl: isVideo ? v7Create.video.dataUrl : '',
    aspect: v7Create.ratio || 'original',
    mediaWidth: v7CreateNaturalSize().width || 0,
    mediaHeight: v7CreateNaturalSize().height || 0,
    duration: isVideo ? (v7Create.video.duration || 0) : 0,
    location: ($('#create-location') || {}).value?.trim() || '',
    status, scheduledAt,
    musicTone: ($('#create-music-tone') || {}).value || '',
    musicUrl: window._v8MusicDataUrl || '',
    collabUsername: ($('#create-collab') || {}).value?.trim().replace(/^@/, '') || '',
    hideLikes: !!($('#create-hide-likes') || {}).checked,
    poll: ($('#create-poll-q') || {}).value?.trim() ? {
      question: $('#create-poll-q').value.trim(),
      options: [($('#create-poll-a') || {}).value || '', ($('#create-poll-b') || {}).value || '',
        ($('#create-poll-c') || {}).value || ''].map(x => x.trim()).filter(Boolean)
    } : null
  };
  v7Create.busy = true; v7CreateError('');
  const prog = $('#create-progress'), bar = $('#create-progress-bar'), ptxt = $('#create-progress-text');
  if (prog) prog.classList.remove('hidden');
  updCreatePreview();
  try {
    if (isVideo && !v7Create.video.dataUrl && v7Create.video.file) {
      body.videoUrl = '';
      body.videoUploadId = await v8ChunkedUpload(v7Create.video.file, v7Create.video.mime, pct => {
        if (bar) bar.style.width = Math.round(pct * 0.9) + '%';
        if (ptxt) ptxt.textContent = 'Uploading video in pieces… ' + pct + '%';
      });
    }
    const created = await v7UploadJson('/api/posts', body, pct => {
      if (pct >= 100) {
        if (bar) { bar.style.width = '92%'; bar.classList.add('finishing'); }
        if (ptxt) ptxt.textContent = 'Finishing up… saving your post';
      } else {
        if (bar) bar.style.width = pct + '%';
        if (ptxt) ptxt.textContent = (isVideo ? 'Uploading video… ' : 'Uploading… ') + pct + '%';
      }
    });
    if (bar) bar.style.width = '100%';
    if (ptxt) ptxt.textContent = 'Done';
    const kind = v7Create.kind;
    if (created && created.post) window._v7JustPosted = created.post;
    v7ResetCreate();
    closeOverlay();
    if (status === 'draft') toast('Draft saved. Find it under Create → Drafts.');
    else if (status === 'scheduled') toast('Post scheduled for ' + new Date(scheduledAt).toLocaleString());
    else {
      toast(kind === 'video' ? 'Video post shared — it is at the top of your feed.' : 'Post shared with your circle.');
      state.feedScope = 'all'; go('feed');
    }
  } catch (e) {
    v7Create.busy = false;
    if (prog) prog.classList.add('hidden');
    if (bar) bar.style.width = '0%';
    v7CreateError(e.message + ' Your media and caption are still here — tap Share to retry.');
    updCreatePreview();
  }
};

/* ---------- reel: instant preview, 25 MB chunked guidance, progress ---------- */
let v7Reel = null;
addReel = function () {
  v7Reel = { blobUrl: '', dataUrl: '', poster: '', size: 0, duration: 0, status: '', busy: false };
  pickedPhoto = ''; pickedVideo = '';
  openOverlay(`<div class="modal create-modal">
    <div class="create-head"><button class="icon-btn" aria-label="Close" onclick="closeOverlay()">${icon('x')}</button>
      <h3>New reel</h3><span class="create-head-spacer"></span></div>
    <div class="create-body">
      <div class="create-preview story-preview" id="reel-preview">
        <div class="create-empty">${icon('film', 40)}<b>Reel preview</b><span>Choose a vertical video from your gallery.</span></div>
      </div>
      <div class="create-error hidden" id="reel-error" role="alert"></div>
      <div class="create-progress hidden" id="reel-progress"><div class="create-progress-bar" id="reel-progress-bar"></div><span id="reel-progress-text">Uploading…</span></div>
      <label class="btn btn-accent create-pick" for="reel-file-input">${icon('film', 18)} Video from gallery</label>
      <input type="file" id="reel-file-input" accept="video/*" class="file-input" onchange="handleGalleryVideo(this)">
      <p class="create-hint">Gallery videos up to 25 MB (uploaded in pieces with real progress) (MP4 H.264 or WebM plays best). Vertical 9:16 looks best; other ratios are letterboxed, never stretched.</p>
      <div class="field"><label>Or video link (MP4 / WebM)</label><input id="reel-video" placeholder="https://…/video.mp4"></div>
      <div class="field"><label>Cover photo (optional)</label>
        <label class="btn btn-ghost btn-sm" style="cursor:pointer">${icon('image', 15)} Choose cover
          <input type="file" accept="image/*" class="file-input" onchange="handleUpload(this,d=>{pickedPhoto=d;toast('Cover ready.')},900)"></label></div>
      <div class="field"><label>Caption</label>
        <textarea id="reel-caption" rows="3" maxlength="1000" placeholder="Write a caption… #Reels"></textarea></div>
    </div>
    <div class="create-foot">
      <button class="btn btn-ghost" onclick="closeOverlay()">Cancel</button>
      <button class="btn btn-accent" id="reel-share" onclick="submitReel()">Publish reel</button>
    </div>
  </div>`);
};
function v7ReelError(msg) {
  const el = $('#reel-error');
  if (el) { el.textContent = msg || ''; el.classList.toggle('hidden', !msg); }
}
handleGalleryVideo = async function (input) {
  const file = input.files && input.files[0];
  input.value = '';
  if (!file || !v7Reel) return;
  if (!v7IsVideoFile(file)) return v7ReelError('Please select a video file (MP4, MOV or WebM).');
  if (v7Reel.blobUrl) URL.revokeObjectURL(v7Reel.blobUrl);
  const blobUrl = URL.createObjectURL(file);
  v7Reel = { blobUrl, dataUrl: '', poster: '', size: file.size, file, mime: file.type || 'video/mp4', duration: 0, width: 0, height: 0, status: 'preparing', busy: false };
  v7ReelError('');
  const el = $('#reel-preview');
  if (el) el.innerHTML = `<video src="${blobUrl}" controls playsinline muted loop autoplay preload="auto"></video>
    <span class="car-count">${icon('film', 13)} ${v7fmtMB(file.size)}</span>`;
  const ext = (String(file.name || '').match(/\.([a-z0-9]+)$/i) || [])[1]?.toLowerCase() || '';
  const supported = /video\/(mp4|webm|quicktime|x-m4v|3gpp)/.test(file.type || '') || ['mp4', 'mov', 'm4v', 'webm', '3gp', '3gpp'].includes(ext);
  if (!supported) { v7Reel.status = 'error'; return v7ReelError('This video format cannot play in CIRCLE. Please choose an MP4, MOV or WebM video.'); }
  if (file.size > V7_VIDEO_MAX) {
    v7Reel.status = 'error';
    return v7ReelError('This video is ' + v7fmtMB(file.size) + ' — gallery videos must be under 25 MB. Trim it, lower the quality, or paste a direct video link instead.');
  }
  const [meta, poster, codecIssue] = await Promise.all([v7VideoMeta(blobUrl), v7VideoPoster(blobUrl), v7VideoCodecIssue(file)]);
  if (!v7Reel || v7Reel.blobUrl !== blobUrl) return;
  v7Reel.duration = meta.duration || 0;
  v7Reel.width = meta.width || 0;
  v7Reel.height = meta.height || 0;
  v7Reel.poster = poster || '';
  if (codecIssue === 'hevc') { v7Reel.status = 'error'; return v7ReelError(V7_HEVC_MSG); }
  if (meta.error || !meta.width || !meta.height) { v7Reel.status = 'error'; return v7ReelError(V7_CODEC_MSG); }
  try {
    if (file.size <= 2800000) v7Reel.dataUrl = await v7ReadAsDataUrl(file);
    pickedVideo = v7Reel.dataUrl;
    v7Reel.status = 'ready';
    toast('Video ready. Tap Publish reel.');
  } catch (e) { v7Reel.status = 'error'; v7ReelError(e.message); }
};
submitReel = async function () {
  if (!v7Reel || v7Reel.busy) return;
  const link = ($('#reel-video') || {}).value?.trim() || '';
  const videoUrl = v7Reel.dataUrl || link;
  if (v7Reel.status === 'preparing') return v7ReelError('Please wait a moment — your video is still preparing.');
  if (v7Reel.status === 'error' && !link) return v7ReelError('Choose a video under 25 MB, or paste a direct video link.');
  if (!videoUrl && !(v7Reel.file && v7Reel.status === 'ready')) return v7ReelError('Select a video from your gallery or paste a video link.');
  v7Reel.busy = true;
  const btn = $('#reel-share');
  const prog = $('#reel-progress'), bar = $('#reel-progress-bar'), ptxt = $('#reel-progress-text');
  if (btn) { btn.disabled = true; btn.textContent = 'Publishing…'; }
  if (prog) prog.classList.remove('hidden');
  try {
    if (!v7Reel.clientId) v7Reel.clientId = 'c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
    let reelUploadId = '';
    if (!link && !v7Reel.dataUrl && v7Reel.file) {
      reelUploadId = await v8ChunkedUpload(v7Reel.file, v7Reel.mime, pct => {
        if (bar) bar.style.width = Math.round(pct * 0.9) + '%';
        if (ptxt) ptxt.textContent = 'Uploading reel in pieces… ' + pct + '%';
      });
    }
    await v7UploadJson('/api/posts', {
      type: 'reel', clientId: v7Reel.clientId, videoUrl: reelUploadId ? '' : videoUrl, videoUploadId: reelUploadId,
      mediaWidth: v7Reel.width || 0, mediaHeight: v7Reel.height || 0, duration: v7Reel.duration || 0,
      content: ($('#reel-caption') || {}).value?.trim() || '', reelEdit: window.v8ReelEdit || null,
      imageUrl: pickedPhoto || v7Reel.poster || ''
    }, pct => {
      if (pct >= 100) { if (bar) { bar.style.width = '92%'; bar.classList.add('finishing'); } if (ptxt) ptxt.textContent = 'Finishing up… saving your reel'; }
      else { if (bar) bar.style.width = pct + '%'; if (ptxt) ptxt.textContent = 'Uploading reel… ' + pct + '%'; }
    });
    closeOverlay(); toast('Reel published.'); go('reels');
  } catch (e) {
    v7Reel.busy = false;
    if (btn) { btn.disabled = false; btn.textContent = 'Publish reel'; }
    if (prog) prog.classList.add('hidden');
    v7ReelError(e.message + ' Tap Publish to retry.');
  }
};

/* ---------- story: instant preview + sticky publish ---------- */
let v7StoryPreviewUrl = '';
addStory = function () {
  pickedPhoto = ''; storyFilter = 'none'; storySticker = ''; v7StoryPreviewUrl = '';
  openOverlay(`<div class="modal create-modal">
    <div class="create-head"><button class="icon-btn" aria-label="Close" onclick="closeOverlay()">${icon('x')}</button>
      <h3>Add to your story</h3><span class="create-head-spacer"></span></div>
    <div class="create-body">
      <div class="create-preview story-preview" id="story-preview"></div>
      <div class="create-error hidden" id="story-error" role="alert"></div>
      <label class="btn btn-accent create-pick" for="story-file-input">${icon('camera', 18)} Photo from gallery</label>
      <input type="file" id="story-file-input" accept="image/*" class="file-input" onchange="v7HandleStoryPhoto(this)">
      <p class="create-hint">Your story stays live for 24 hours. Preview shows instantly.</p>
      <div class="field"><label>Filter</label><div class="chip-row" id="filter-row">
        ${Object.keys(STORY_FILTER_CSS).map(f => `<button type="button" class="chip ${f === 'none' ? 'on' : ''}" data-filter="${f}" onclick="setStoryFilter('${f}')">${f[0].toUpperCase() + f.slice(1)}</button>`).join('')}
      </div></div>
      <div class="field"><label>Sticker</label><div class="chip-row" id="sticker-row">
        <button type="button" class="chip on" data-sticker="" onclick="setStorySticker('')">None</button>
        ${Object.entries(STICKER_EMOJI).map(([k, e]) => `<button type="button" class="chip" data-sticker="${k}" onclick="setStorySticker('${k}')">${e}</button>`).join('')}
      </div></div>
      <div class="field"><label>Sticker text (optional)</label>
        <input id="story-sticker-text" maxlength="40" placeholder="e.g. Quetta vibes" oninput="updStoryPreview()"></div>
      <div class="field"><label>Caption on story</label>
        <input id="story-caption" maxlength="80" placeholder="e.g. Studio day" oninput="updStoryPreview()"></div>
      <div class="field"><label>Who can see this story?</label>
        <select id="story-audience" class="select-input">
          <option value="everyone">Everyone who can see my profile</option>
          <option value="close">Close friends only</option></select></div>
      <details class="create-more"><summary>Sample photos or image link</summary>
        <div class="photo-grid" style="margin-top:12px">${PHOTOS.map(url =>
          `<button type="button" onclick="pickedPhoto='${url}';v7StoryPreviewUrl='${url}';updStoryPreview()"><img src="${url}" alt="Sample" loading="lazy"></button>`).join('')}</div>
        <div class="field"><label>Or image link</label>
          <input id="story-url" placeholder="https://…" oninput="pickedPhoto=this.value.trim();v7StoryPreviewUrl=pickedPhoto;updStoryPreview()"></div>
      </details>
    </div>
    <div class="create-foot">
      <button class="btn btn-ghost" onclick="closeOverlay()">Cancel</button>
      <button class="btn btn-accent" id="story-share" onclick="submitStory()">Publish story</button>
    </div>
  </div>`);
  updStoryPreview();
};
async function v7HandleStoryPhoto(input) {
  const file = input.files && input.files[0];
  input.value = '';
  if (!file) return;
  const err = $('#story-error');
  if (err) err.classList.add('hidden');
  if (v7StoryPreviewUrl && v7StoryPreviewUrl.startsWith('blob:')) URL.revokeObjectURL(v7StoryPreviewUrl);
  v7StoryPreviewUrl = URL.createObjectURL(file);
  toast('Photo selected — story preview below.');
  updStoryPreview(); // instant preview
  try {
    pickedPhoto = await compressImageFile(file, 1080, 700000);
    updStoryPreview();
  } catch (e) {
    pickedPhoto = '';
    if (err) { err.textContent = e.message; err.classList.remove('hidden'); }
    updStoryPreview();
  }
}
updStoryPreview = function () {
  const el = $('#story-preview');
  if (!el) return;
  const cap = ($('#story-caption') || {}).value || '';
  const stText = ($('#story-sticker-text') || {}).value || '';
  const stickerHtml = storySticker
    ? `<span class="sticker-badge">${STICKER_EMOJI[storySticker] || ''}${stText ? ' ' + esc(stText) : ''}</span>`
    : (stText ? `<span class="sticker-badge">${esc(stText)}</span>` : '');
  const src = v7StoryPreviewUrl || pickedPhoto;
  el.innerHTML = (src
    ? `<img src="${esc(src)}" alt="Story preview" style="filter:${STORY_FILTER_CSS[storyFilter] || ''}">`
    : `<div class="create-empty">${icon('image', 38)}<b>9:16 story preview</b><span>Choose a photo to see it here.</span></div>`)
    + `<div class="cap-overlay">${esc(cap)}</div><div class="sticker-overlay">${stickerHtml}</div>`;
};
submitStory = async function () {
  const imageUrl = ($('#story-url') ? $('#story-url').value.trim() : '') || pickedPhoto;
  const err = $('#story-error');
  if (!imageUrl) {
    if (err) { err.textContent = 'Pick a photo for your story first — tap “Photo from gallery”.'; err.classList.remove('hidden'); }
    return;
  }
  const btn = $('#story-share');
  if (btn) { btn.disabled = true; btn.textContent = 'Publishing…'; }
  try {
    await api('/api/stories', { method: 'POST', body: {
      imageUrl, caption: ($('#story-caption') || {}).value || '',
      filter: storyFilter, sticker: storySticker,
      stickerText: ($('#story-sticker-text') || {}).value || '',
      audience: ($('#story-audience') || {}).value || 'everyone',
      poll: ($('#story-poll-q') || {}).value?.trim() ? {
        question: $('#story-poll-q').value.trim(),
        options: [($('#story-poll-a') || {}).value || '', ($('#story-poll-b') || {}).value || ''].map(x => x.trim()).filter(Boolean)
      } : null,
      question: ($('#story-question') || {}).value?.trim() ? { prompt: $('#story-question').value.trim() } : null,
      tone: ($('#story-tone') || {}).value || '',
      publishAt: ($('#story-schedule') || {}).value ? new Date($('#story-schedule').value).toISOString() : null } });
    closeOverlay(); toast('Story published for 24 hours.');
    if (state.view === 'feed') loadStories();
  } catch (e) {
    if (btn) { btn.disabled = false; btn.textContent = 'Publish story'; }
    if (err) { err.textContent = e.message; err.classList.remove('hidden'); }
  }
};

/* ---------- feed post card: video player, heart burst, comments preview ---------- */
function v7VideoHtml(p) {
  const style = v7RatioStyle(p.aspect, p.mediaWidth, p.mediaHeight, '72dvh');
  const fit = p.aspect && p.aspect !== 'original' ? 'fit-cover' : 'fit-contain';
  return `<div class="post-img post-video ${fit}" id="pv-${p.id}" style="${style}" ${p.aspect && p.aspect !== 'original' ? 'data-ratio-locked="1"' : ''}>
    <video class="feed-video" src="${esc(p.videoUrl)}" poster="${esc(p.imageUrl || '')}"
      muted loop playsinline preload="metadata" onclick="v7VidTap(event,'${p.id}')"
      ondblclick="v7MediaDbl('${p.id}',this)"
      onloadedmetadata="v7VidMeta('${p.id}',this)" onerror="v7VidError('${p.id}')"></video>
    <span class="video-badge">${icon('film', 13)} ${p.type === 'reel' ? 'Reel' : 'Video'}${p.duration ? ' · ' + v7fmtDur(p.duration) : ''}</span>
    <span class="video-loading" aria-hidden="true"><i></i></span>
    <button type="button" class="video-center-play" aria-label="Play video" onclick="v7VidToggle('${p.id}')">${icon('play', 30)}</button>
    <div class="video-error hidden" role="alert">
      <b>This video cannot play here</b>
      <span>Its codec may not be supported by this browser. MP4 (H.264) or WebM plays best.</span>
      <button type="button" class="btn btn-ghost btn-sm" onclick="v7VidRetry('${p.id}')">Retry</button>
    </div>
    <div class="video-controls">
      <button type="button" class="vc-btn vc-play" aria-label="Play or pause" onclick="v7VidToggle('${p.id}')">${icon('play', 17)}</button>
      <input type="range" class="vc-seek" min="0" max="100" value="0" step="0.1" aria-label="Seek"
        oninput="v7VidSeek('${p.id}',this)">
      <span class="vc-time">0:00</span>
      <button type="button" class="vc-btn vc-mute" aria-label="Sound on or off" onclick="v7VidMute('${p.id}')">${icon('volumeX', 17)}</button>
      <button type="button" class="vc-btn vc-full" aria-label="Full screen" onclick="v7VidFull('${p.id}')">${icon('expand', 16)}</button>
    </div>
    <span class="heart-burst" aria-hidden="true">${icon('heart', 84)}</span>
  </div>`;
}
function v7VidMeta(id, v) {
  // Older posts have no stored dimensions: size the container from the real
  // video once metadata arrives, so 16:9 stays wide and 9:16 stays tall.
  const wrap = document.getElementById('pv-' + id);
  if (wrap && v.videoWidth && v.videoHeight && !wrap.dataset.ratioLocked) {
    wrap.style.cssText = v7RatioStyle('original', v.videoWidth, v.videoHeight, '72dvh');
  }
  v7VidSync(id);
}
function v7VidError(id) {
  const wrap = document.getElementById('pv-' + id); if (!wrap) return;
  wrap.classList.add('has-error');
  const err = wrap.querySelector('.video-error');
  if (err) err.classList.remove('hidden');
  v7VidSync(id);
}
function v7VidRetry(id) {
  const wrap = document.getElementById('pv-' + id); if (!wrap) return;
  const v = wrap.querySelector('video'); if (!v) return;
  wrap.classList.remove('has-error');
  const err = wrap.querySelector('.video-error');
  if (err) err.classList.add('hidden');
  const src = v.getAttribute('src');
  v.removeAttribute('src'); v.load();
  v.src = src; v.load();
  v.play().catch(() => v7VidSync(id));
}
function v7VidFull(id) {
  const v = v7VidEl(id); if (!v) return;
  const wrap = document.getElementById('pv-' + id);
  const target = wrap || v;
  if (target.requestFullscreen) target.requestFullscreen().catch(() => { if (v.webkitEnterFullscreen) v.webkitEnterFullscreen(); });
  else if (v.webkitEnterFullscreen) v.webkitEnterFullscreen();
  if (v.paused) v.play().catch(() => {});
}
function v7VidEl(id) { const w = document.getElementById('pv-' + id); return w ? w.querySelector('video') : null; }
function v7VidSync(id) {
  const wrap = document.getElementById('pv-' + id); if (!wrap) return;
  const v = wrap.querySelector('video'); if (!v) return;
  wrap.classList.toggle('is-playing', !v.paused);
  wrap.classList.toggle('is-loading', v.readyState < 3 && !v.paused && !wrap.classList.contains('has-error'));
  const playBtn = wrap.querySelector('.vc-play');
  if (playBtn) playBtn.innerHTML = icon(v.paused ? 'play' : 'pause', 17);
  const muteBtn = wrap.querySelector('.vc-mute');
  if (muteBtn) muteBtn.innerHTML = icon(v.muted ? 'volumeX' : 'volume', 17);
  const seek = wrap.querySelector('.vc-seek');
  if (seek && v.duration) seek.value = String(v.currentTime / v.duration * 100);
  const time = wrap.querySelector('.vc-time');
  if (time) time.textContent = v7fmtDur(v.currentTime) + (v.duration ? ' / ' + v7fmtDur(v.duration) : '');
}
function v7VidToggle(id) {
  const v = v7VidEl(id); if (!v) return;
  if (v.paused) {
    document.querySelectorAll('video.feed-video, .reel-card video').forEach(o => { if (o !== v && !o.paused) o.pause(); });
    if (v.readyState === 0) v.load();
    const wrap = document.getElementById('pv-' + id);
    if (wrap) wrap.classList.add('is-loading');
    v.play().then(() => v7VidSync(id)).catch(() => {
      // Autoplay/codec failure must be visible, not a silent dead tap.
      if (v.error) v7VidError(id); else v7VidSync(id);
    });
  } else v.pause();
  setTimeout(() => v7VidSync(id), 60);
}
function v7VidMute(id) {
  const v = v7VidEl(id); if (!v) return;
  v.muted = !v.muted;
  if (!v.muted && v.paused) v.play().catch(() => {});
  toast(v.muted ? 'Muted' : 'Sound on');
  v7VidSync(id);
}
function v7VidTap(e, id) {
  // Single tap toggles sound (Instagram style); double-tap likes.
  if (e.detail > 1) return;
  clearTimeout(window._v7TapTimer);
  window._v7TapTimer = setTimeout(() => v7VidMute(id), 260);
}
function v7VidSeek(id, input) {
  const v = v7VidEl(id); if (!v || !v.duration) return;
  v.currentTime = Number(input.value) / 100 * v.duration;
  v7VidSync(id);
}
function v7HeartBurst(host) {
  const wrap = host.closest('.post-img') || host.parentElement;
  if (!wrap) return;
  let burst = wrap.querySelector('.heart-burst');
  if (!burst) {
    burst = document.createElement('span');
    burst.className = 'heart-burst';
    burst.innerHTML = icon('heart', 84);
    wrap.appendChild(burst);
  }
  burst.classList.remove('bursting');
  void burst.offsetWidth;
  burst.classList.add('bursting');
}
function v7MediaDbl(id, el) {
  clearTimeout(window._v7TapTimer);
  v7HeartBurst(el);
  const card = document.getElementById('post-' + id);
  const btn = card && card.querySelector('.act-like');
  if (btn && !btn.classList.contains('liked')) toggleLike(id, btn);
}
doubleLike = function (id, img) { v7MediaDbl(id, img); };
toggleLike = async function (id, btn) {
  try {
    const { liked, likesCount } = await api('/api/posts/' + id + '/like', { method: 'POST' });
    if (btn) {
      btn.classList.toggle('liked', liked);
      btn.classList.remove('pop-anim'); void btn.offsetWidth; btn.classList.add('pop-anim');
      const sp = btn.querySelector('span'); if (sp) sp.textContent = likesCount;
    }
    const lc = document.getElementById('lc-' + id);
    if (lc) lc.textContent = likesCount;
    const ll = document.getElementById('ll-' + id);
    if (ll) ll.textContent = likesCount + (likesCount === 1 ? ' like' : ' likes');
  } catch (e) { toast(e.message); }
};
/* Muted autoplay for feed videos in view; pause off-screen. */
const v7VideoObserver = ('IntersectionObserver' in window) ? new IntersectionObserver(entries => {
  for (const en of entries) {
    const v = en.target;
    if (en.intersectionRatio >= 0.35) { if (v.readyState === 0) v.load(); v.play().catch(() => v7VidSync(idFromVideo(v))); }
    else if (!v.paused) v.pause();
  }
}, { threshold: [0, 0.35, 0.6] }) : null;
function idFromVideo(v) { return ((v.closest('.post-video') || {}).id || '').replace('pv-', ''); }
function v7ObserveVideos(root) {
  if (!v7VideoObserver) return;
  (root || document).querySelectorAll('video.feed-video:not([data-v7-obs])').forEach(v => {
    v.dataset.v7Obs = '1';
    const id = (v.closest('.post-video') || {}).id?.replace('pv-', '');
    ['play', 'pause', 'timeupdate', 'loadedmetadata', 'volumechange', 'waiting', 'canplay', 'error'].forEach(ev =>
      v.addEventListener(ev, () => v7VidSync(id)));
    v7VideoObserver.observe(v);
  });
}
if ('MutationObserver' in window) {
  new MutationObserver(muts => {
    for (const m of muts) for (const n of m.addedNodes) {
      if (n.nodeType === 1 && (n.querySelector?.('video.feed-video') || n.classList?.contains('feed-video')))
        v7ObserveVideos(n.parentElement || document);
    }
  }).observe(document.documentElement, { childList: true, subtree: true });
}
function v7ImgMeta(img) {
  const wrap = img.closest('.post-img');
  if (wrap && img.naturalWidth && img.naturalHeight && !wrap.dataset.ratioLocked
      && wrap.classList.contains('fit-contain')) {
    wrap.style.cssText = v7RatioStyle('original', img.naturalWidth, img.naturalHeight, '72dvh');
  }
}
postCard = function (p, i = 0) {
  const a = p.author || {};
  const imgs = (p.images && p.images.length) ? p.images : (p.imageUrl ? [p.imageUrl] : []);
  let media = '';
  const mediaStyle = v7RatioStyle(p.aspect, p.mediaWidth, p.mediaHeight, '72dvh');
  const mediaFit = p.aspect && p.aspect !== 'original' ? 'fit-cover' : 'fit-contain';
  if (p.videoUrl) media = v7VideoHtml(p);
  else if (imgs.length === 1) media = `<div class="post-img ${mediaFit}" style="${mediaStyle}" ${p.aspect && p.aspect !== 'original' ? 'data-ratio-locked="1"' : ''}><img src="${esc(imgs[0])}" alt="Post photo" loading="lazy" onload="v7ImgMeta(this)" ondblclick="v7MediaDbl('${p.id}',this)"><span class="heart-burst" aria-hidden="true">${icon('heart', 84)}</span></div>`;
  else if (imgs.length > 1) media = `<div class="post-img carousel ${mediaFit}" id="car-${p.id}" style="${mediaStyle}" ${p.aspect && p.aspect !== 'original' ? 'data-ratio-locked="1"' : ''}>
      <div class="car-track" onscroll="carDots('${p.id}',this)">${imgs.map(u =>
        `<img src="${esc(u)}" alt="Post photo" loading="lazy" ondblclick="v7MediaDbl('${p.id}',this)">`).join('')}</div>
      <span class="car-count">1/${imgs.length}</span>
      <button class="car-btn prev" onclick="carMove('${p.id}',-1)" aria-label="Previous photo">‹</button>
      <button class="car-btn next" onclick="carMove('${p.id}',1)" aria-label="Next photo">›</button>
      <div class="car-dots">${imgs.map((_, j) => `<i class="${j === 0 ? 'on' : ''}"></i>`).join('')}</div>
      <span class="heart-burst" aria-hidden="true">${icon('heart', 84)}</span></div>`;
  return `<article class="post rise" style="animation-delay:${Math.min(i * 45, 270)}ms" id="post-${p.id}" data-ptype="${p.type === 'reel' ? 'reel' : 'post'}">
    <div class="post-head">
      <button class="post-av" onclick="openProfile('${esc(a.username || '')}')" aria-label="Open profile">${avWrap(a, 44)}</button>
      <div class="meta">
        <b><button onclick="openProfile('${esc(a.username || '')}')" style="font:inherit;text-align:left">${esc(a.name || 'Unknown')}</button>${a.verified ? verifiedBadge : ''}
          <span class="post-time">· ${timeAgo(p.createdAt)}</span></b>
        <span>@${esc(a.username || '')}${a.online ? ' · <span class="active-now">Active now</span>' : ''}</span>
        ${p.location ? `<span class="loc-line">${icon('pin', 13)}${esc(p.location)}</span>` : ''}
        ${p.status && p.status !== 'published' ? `<span class="status-pill">${p.status === 'draft' ? 'Draft' : 'Scheduled' + (p.scheduledAt ? ' · ' + new Date(p.scheduledAt).toLocaleString() : '')}</span>` : ''}
      </div>
      ${p.isMine || state.me.role === 'admin'
        ? `<button class="icon-btn" title="Edit post" aria-label="Edit post" onclick="editPost('${p.id}')">${icon('edit')}</button>
           <button class="icon-btn" title="Delete post" aria-label="Delete post" onclick="deletePost('${p.id}')">${icon('trash')}</button>`
        : `<button class="icon-btn" title="Report post" aria-label="Report post" onclick="reportContent('post','${p.id}')">${icon('flag')}</button>`}
    </div>
    ${media}
    ${!media && p.content ? `<p class="post-body">${richText(p.content)}</p>` : ''}
    <div class="post-actions">
      <button class="act act-like ${p.likedByMe ? 'liked' : ''}" aria-label="Like" onclick="toggleLike('${p.id}',this)">${icon('heart')}</button>
      <button class="act" aria-label="Comments" onclick="toggleComments('${p.id}')">${icon('comment')}</button>
      <button class="act" aria-label="Share" onclick="sharePost('${p.id}')">${icon('send')}</button>
      <button class="act right-act ${p.bookmarkedByMe ? 'saved' : ''}" title="Save" aria-label="Save post" onclick="toggleBookmark('${p.id}',this)">${icon('bookmark')}</button>
    </div>
    <div class="post-likes" id="ll-${p.id}">${p.likesCount}${p.likesCount === 1 ? ' like' : ' likes'}</div>
    ${media && p.content ? `<p class="post-caption"><b>${esc(a.username || '')}</b>${richText(p.content)}</p>` : ''}
    ${p.commentsCount > 0 ? `<button class="view-comments" onclick="toggleComments('${p.id}')">View all <span id="cc-${p.id}">${p.commentsCount}</span> comments</button>`
      : `<span class="hidden" id="cc-${p.id}">0</span>`}
    <div class="comments" id="comments-${p.id}"></div>
  </article>`;
};
/* Composer: label the media button honestly (photo AND video). */
const _renderFeedV7 = renderFeed;
renderFeed = async function () {
  await _renderFeedV7();
  document.querySelectorAll('.composer .tool').forEach(btn => {
    if (btn.textContent.includes('Photo post')) btn.innerHTML = icon('image') + '<span>Photo / video</span>';
  });
  // A post that just succeeded must be visible at the top immediately, even
  // if the feed refetch raced a slow/stale server instance.
  const jp = window._v7JustPosted;
  const list = $('#feed-list');
  if (jp && list && state.feedScope === 'all') {
    if (!document.getElementById('post-' + jp.id)) {
      const empty = list.querySelector('.empty'); if (empty) empty.remove();
      list.insertAdjacentHTML('afterbegin', postCard(jp, 0));
    }
    window._v7JustPosted = null;
  }
  if (list && list.querySelector('.empty h3') && list.textContent.includes('Could not load feed')
      && !list.querySelector('.feed-retry')) {
    list.querySelector('.empty').insertAdjacentHTML('beforeend',
      '<button class="btn btn-accent btn-sm feed-retry" style="margin-top:14px" onclick="renderFeed()">Retry</button>');
  }
  v7ObserveVideos(document);
};
/* Drafts: show video drafts properly. */
const _renderDraftsV7 = renderDrafts;
renderDrafts = async function () {
  await _renderDraftsV7();
  try {
    const { posts } = await api('/api/me/drafts');
    posts.forEach(p => {
      const card = document.getElementById('draft-' + p.id);
      if (!card || !p.videoUrl) return;
      const meta = card.querySelector('.meta span');
      if (meta && !meta.textContent.includes('video')) meta.textContent += ' · video post';
      const img = card.querySelector('img');
      if (!img) {
        const noimg = card.querySelector('.draft-noimg');
        if (noimg) noimg.innerHTML = icon('film', 26);
      }
    });
  } catch (e) {}
};

/* ---------- chat: Instagram DM feel ---------- */
let v7Reply = null; // {id, name, text} for the open thread/group
function v7MsgLabel(m) {
  if (!m) return '';
  if (m.type === 'voice' || m.audioUrl) return 'Voice message';
  if (m.imageUrl && (!m.text || m.text === 'Photo')) return 'Photo';
  return m.text || '';
}
function v7ReplyQuoteHtml(m) {
  if (!m.replyTo) return '';
  const who = m.replyTo.fromId === state.me.id ? 'You' : (m.replyTo.senderName || 'Someone');
  return `<span class="reply-quote"><b>${esc(who)}</b>${esc(m.replyTo.text || '')}</span>`;
}
msgBubble = function (m) {
  const mine = m.fromId === state.me.id;
  let body;
  if (m.type === 'voice' && m.audioUrl) {
    body = `<span class="voice-msg">
      <button type="button" class="voice-play" aria-label="Play voice message" onclick="v7VoiceToggle(this)">${icon('play', 16)}</button>
      <span class="voice-bars" aria-hidden="true">${'<i></i>'.repeat(14)}</span>
      <b>${m.duration ? v7fmtDur(m.duration) : ''}</b>
      <audio preload="metadata" src="${esc(m.audioUrl)}" onended="v7VoiceEnded(this)"></audio></span>`;
  } else if (m.imageUrl) {
    body = `<img class="msg-photo" src="${esc(m.imageUrl)}" alt="Photo message" loading="lazy"
      onclick="openPhotoLightbox('${esc(m.imageUrl)}')">`
      + (m.text && m.text !== 'Photo' ? `<div class="msg-text">${esc(m.text)}</div>` : '');
  } else body = `<span class="msg-text">${esc(m.text)}</span>`;
  const reactions = (m.reactions || []).length
    ? `<span class="msg-reactions">${m.reactions.map(r => esc(r.emoji)).join(' ')}</span>` : '';
  const replyName = mine ? 'You' : (m.sender ? m.sender.name : 'them');
  return `<div class="msg-row ${mine ? 'me' : ''}" data-mid="${m.id}">
    <div class="bubble-msg ${mine ? 'me' : ''}">
      ${m.groupId && !mine && m.sender ? `<b class="msg-sender">${esc(m.sender.name)}</b>` : ''}
      ${v7ReplyQuoteHtml(m)}${body}
      <small>${v7Clock(m.createdAt)}</small>
      ${reactions}
    </div>
    <span class="msg-tools">
      <button type="button" title="Reply" aria-label="Reply to message"
        onclick="v7StartReply('${m.id}','${esc(replyName).replace(/'/g, '')}','${esc(v7MsgLabel(m)).replace(/'/g, '').slice(0, 80)}')">${icon('reply', 15)}</button>
      <button type="button" title="React" aria-label="React to message" onclick="reactToMessage('${m.id}')">${icon('smile', 15)}</button>
    </span>
  </div>`;
};
function v7VoiceToggle(btn) {
  const audio = btn.parentElement.querySelector('audio');
  if (!audio) return;
  document.querySelectorAll('.voice-msg audio').forEach(a => { if (a !== audio && !a.paused) { a.pause(); v7VoiceEnded(a); } });
  if (audio.paused) { audio.play().catch(() => {}); btn.innerHTML = icon('pause', 16); btn.closest('.voice-msg').classList.add('playing'); }
  else { audio.pause(); btn.innerHTML = icon('play', 16); btn.closest('.voice-msg').classList.remove('playing'); }
}
function v7VoiceEnded(audio) {
  const wrap = audio.closest('.voice-msg');
  if (!wrap) return;
  wrap.classList.remove('playing');
  const btn = wrap.querySelector('.voice-play');
  if (btn) btn.innerHTML = icon('play', 16);
}
function openPhotoLightbox(src) {
  openOverlay(`<div class="lightbox" onclick="if(event.target===this)closeOverlay()">
    <button class="icon-btn lightbox-close" aria-label="Close photo" onclick="closeOverlay()">${icon('x')}</button>
    <img src="${esc(src)}" alt="Photo"></div>`);
}
function v7StartReply(id, name, text) {
  v7Reply = { id, name, text };
  const bar = $('#reply-bar');
  if (bar) {
    bar.classList.remove('hidden');
    bar.querySelector('.reply-bar-text').innerHTML =
      `<b>Replying to ${esc(name)}</b><span>${esc(text)}</span>`;
  }
  const input = $('#chat-input');
  if (input) input.focus();
}
function v7CancelReply() {
  v7Reply = null;
  const bar = $('#reply-bar');
  if (bar) bar.classList.add('hidden');
}
function v7ThreadHtml(messages) {
  if (!messages.length) return '<div class="empty chat-empty"><h3>Say hello</h3><p>Start the conversation below. Messages arrive live.</p></div>';
  let html = '', lastDay = '';
  const lastMineIdx = messages.map((m, i) => m.fromId === state.me.id && !m.groupId ? i : -1).filter(i => i >= 0).pop();
  messages.forEach((m, i) => {
    const day = v7DayLabel(m.createdAt);
    if (day !== lastDay) { html += `<div class="date-sep"><span>${day}</span></div>`; lastDay = day; }
    html += msgBubble(m);
    if (i === lastMineIdx) html += `<div class="seen-line" id="seen-line">${m.read ? 'Seen' : 'Sent'} · ${v7Clock(m.createdAt)}</div>`;
  });
  return html;
}
function v7AppendMessages(box, messages) {
  const empty = box.querySelector('.empty'); if (empty) empty.remove();
  const typing = box.querySelector('#typing-indicator');
  let lastDayEl = [...box.querySelectorAll('.date-sep span')].pop();
  let lastDay = lastDayEl ? lastDayEl.textContent : '';
  for (const m of messages) {
    if (box.querySelector(`[data-mid="${m.id}"]`)) continue;
    const day = v7DayLabel(m.createdAt);
    let html = '';
    if (day !== lastDay) { html += `<div class="date-sep"><span>${day}</span></div>`; lastDay = day; }
    html += msgBubble(m);
    if (typing) typing.insertAdjacentHTML('beforebegin', html);
    else box.insertAdjacentHTML('beforeend', html);
  }
}
function v7NearBottom() {
  return window.innerHeight + window.scrollY >= document.body.scrollHeight - 320;
}
function v7ScrollThread(smooth) {
  window.scrollTo({ top: document.body.scrollHeight, behavior: smooth ? 'smooth' : 'auto' });
  const pill = $('#new-msg-pill'); if (pill) pill.classList.add('hidden');
}
function v7ChatFormHtml(placeholder, onSubmit, extraTools) {
  return `<div class="chat-dock">
    <div class="reply-bar hidden" id="reply-bar">
      <span class="reply-bar-text"></span>
      <button type="button" class="icon-btn" aria-label="Cancel reply" onclick="v7CancelReply()">${icon('x', 16)}</button>
    </div>
    <button type="button" id="new-msg-pill" class="new-msg-pill hidden" onclick="v7ScrollThread(true)">New messages ↓</button>
    <form class="chat-form" onsubmit="${onSubmit}">
      ${extraTools}
      <textarea id="chat-input" rows="1" placeholder="${esc(placeholder)}" maxlength="1000" autocomplete="off"
        oninput="v7ChatInput(this)" onkeydown="v7ChatKey(event)"></textarea>
      <button class="chat-send" type="submit" aria-label="Send message">${icon('send', 18)}</button>
    </form>
  </div>`;
}
function v7ChatInput(el) {
  el.style.height = 'auto';
  el.style.height = Math.min(120, el.scrollHeight) + 'px';
  const form = el.closest('.chat-form');
  if (form) form.classList.toggle('has-text', el.value.trim().length > 0);
  if (window._v7TypingUser) typingPing(window._v7TypingUser);
}
function v7ChatKey(e) {
  if (e.key === 'Enter' && !e.shiftKey && window.innerWidth > 820) {
    e.preventDefault();
    e.target.closest('form').requestSubmit();
  }
}

/* Chat list: search + active row + merged groups, live refresh. */
let v7ChatSearch = '';
renderMessages = async function () {
  const v = $('#view');
  v7Reply = null; window._v7TypingUser = null;
  v.innerHTML = `<div class="page-head chat-head"><div><h2>Messages</h2>
      <p><span class="live-pill"><i></i> Live</span> Chat with anyone on CIRCLE</p></div>
    <span class="chat-head-actions">
      <button class="btn btn-ghost btn-sm" onclick="newGroup()">${icon('users', 15)} Group</button>
      <button class="btn btn-accent btn-sm" onclick="newMessage()">${icon('pen', 15)} New</button>
    </span></div>
    <div class="searchbox chat-search">${icon('search')}
      <input id="chat-search" placeholder="Search chats" value="${esc(v7ChatSearch)}"
        oninput="v7ChatSearch=this.value;v7DrawChatList()"></div>
    <div id="active-row"></div>
    <div id="chat-list" class="chat-list"><div class="chat-skeleton">${'<span class="sk chat-sk-row"></span>'.repeat(4)}</div></div>`;
  const load = async () => {
    try {
      const d = await api('/api/messages');
      window._v7Chats = d;
      if (state.view === 'messages') v7DrawChatList();
    } catch (e) {
      const el = $('#chat-list');
      if (el && state.view === 'messages') el.innerHTML = `<div class="empty"><h3>Could not load chats</h3><p>${esc(e.message)}</p></div>`;
    }
  };
  load();
  stopThreadPoll();
  threadTimer = setInterval(load, 5000);
};
function v7DrawChatList() {
  const d = window._v7Chats;
  const list = $('#chat-list');
  if (!d || !list) return;
  const q = v7ChatSearch.trim().toLowerCase();
  const convs = (d.conversations || []).map(c => ({ kind: 'dm', at: c.last.createdAt, c }));
  const groups = (d.groups || []).map(g => ({ kind: 'group', at: (g.last || g).createdAt, g }));
  let rows = [...convs, ...groups].sort((a, b) => new Date(b.at) - new Date(a.at));
  if (q) rows = rows.filter(r => {
    const hay = r.kind === 'dm'
      ? (r.c.user.name + ' ' + r.c.user.username + ' ' + v7MsgLabel(r.c.last))
      : (r.g.name + ' ' + v7MsgLabel(r.g.last));
    return hay.toLowerCase().includes(q);
  });
  const active = (d.conversations || []).filter(c => c.user.online);
  const activeEl = $('#active-row');
  if (activeEl) activeEl.innerHTML = active.length && !q
    ? `<div class="active-row"><span class="active-label">Active now</span><div class="active-scroll">${
        active.map(c => `<button class="active-person" onclick="openThread('${c.user.id}')">${avWrap(c.user, 52)}
          <span>${esc(c.user.name.split(' ')[0])}</span></button>`).join('')}</div></div>` : '';
  if (!rows.length) {
    list.innerHTML = q
      ? `<div class="empty"><h3>No chats match “${esc(v7ChatSearch)}”</h3><p>Try another name or word.</p></div>`
      : `<div class="empty"><h3>No chats yet</h3><p>Tap New and message someone in your circle.</p></div>`;
    return;
  }
  list.innerHTML = rows.map(r => {
    if (r.kind === 'group') {
      const g = r.g;
      const last = g.last
        ? (g.last.sender ? esc(g.last.sender.name.split(' ')[0]) + ': ' : '') + esc(v7MsgLabel(g.last))
        : g.members.length + ' members';
      return `<button class="chat-row ${g.unread ? 'unread' : ''}" onclick="openGroup('${g.id}')">
        <span class="av-fallback group-av">${icon('users', 22)}</span>
        <span class="meta"><b>${esc(g.name)}</b><p>${last}</p></span>
        <span class="chat-side"><small>${timeAgo(r.at)}</small>
        ${g.unread ? `<span class="chat-badge">${g.unread}</span>` : ''}</span></button>`;
    }
    const c = r.c;
    return `<button class="chat-row ${c.unread ? 'unread' : ''}" onclick="openThread('${c.user.id}')">
      ${avWrap(c.user, 54)}
      <span class="meta"><b>${esc(c.user.name)} ${c.user.verified ? verifiedBadge : ''}</b>
      <p>${c.last.fromId === state.me.id ? 'You: ' : ''}${esc(v7MsgLabel(c.last))}</p></span>
      <span class="chat-side"><small>${timeAgo(c.last.createdAt)}</small>
      ${c.unread ? `<span class="chat-badge">${c.unread}</span>` : ''}</span></button>`;
  }).join('');
}
/* DM thread */
renderThread = async function (userId) {
  const v = $('#view');
  if (!userId) return renderMessages();
  v7Reply = null;
  v.innerHTML = '<div class="chat-skeleton">' + '<span class="sk chat-sk-row"></span>'.repeat(3) + '</div>';
  try {
    const { user, messages } = await api('/api/messages/' + userId);
    window._threadOther = user;
    window._v7TypingUser = user.id;
    threadLastTs = messages.length ? new Date(messages[messages.length - 1].createdAt).getTime() : 0;
    v.innerHTML = `
      <div class="thread-head">
        <button class="icon-btn" aria-label="Back to messages" onclick="go('messages')">${icon('arrowLeft')}</button>
        <button class="thread-who" onclick="openProfile('${esc(user.username)}')">
          ${avWrap(user, 44)}
          <span class="thread-who-text"><b>${esc(user.name)}${user.verified ? verifiedBadge : ''}</b>
          <small id="thread-status">${user.online ? '<span class="active-now">Active now</span>' : '@' + esc(user.username)}</small></span>
        </button>
        <button class="icon-btn" title="Video call" aria-label="Video call" onclick="startCall('${user.id}')">${icon('video')}</button>
        <button class="icon-btn" title="Profile" aria-label="View profile" onclick="openProfile('${esc(user.username)}')">${icon('user')}</button>
      </div>
      <div class="thread" id="thread-box">${v7ThreadHtml(messages)}</div>
      ${v7ChatFormHtml('Message ' + user.name.split(' ')[0] + '…', `sendMessage(event,'${user.id}')`,
        `<label class="icon-btn photo-btn" title="Send a photo" aria-label="Send a photo">${icon('image')}
           <input type="file" accept="image/*" class="file-input" onchange="sendPhotoMessage('${user.id}',this)"></label>
         <button type="button" class="icon-btn voice-btn" title="Voice message" aria-label="Voice message"
           onclick="toggleVoiceRecord('${user.id}',this)">${icon('mic')}</button>`)}`;
    v7ScrollThread(false);
    refreshUnread();
    stopThreadPoll();
    threadTimer = setInterval(async () => {
      if (state.view !== 'thread') return stopThreadPoll();
      try {
        const d = await api('/api/live?thread=' + user.id + '&since=' + threadLastTs);
        const box = $('#thread-box'); if (!box) return;
        const fresh = (d.threadMessages || []).filter(m => !box.querySelector(`[data-mid="${m.id}"]`));
        if (fresh.length) {
          const near = v7NearBottom();
          v7AppendMessages(box, fresh);
          fresh.forEach(m => { threadLastTs = Math.max(threadLastTs, new Date(m.createdAt).getTime()); });
          api('/api/messages/' + user.id).catch(() => {}); // mark read
          if (near) v7ScrollThread(true);
          else { const pill = $('#new-msg-pill'); if (pill) pill.classList.remove('hidden'); }
          refreshUnread();
        }
        let tEl = $('#typing-indicator');
        if (d.typing && !tEl) {
          box.insertAdjacentHTML('beforeend', '<div class="msg-row" id="typing-indicator"><div class="bubble-msg typing-dots"><i></i><i></i><i></i></div></div>');
          if (v7NearBottom()) v7ScrollThread(true);
        }
        if (!d.typing && tEl) tEl.remove();
        const st = $('#thread-status');
        if (st) st.innerHTML = d.typing ? '<span class="typing-now">typing…</span>'
          : (d.otherOnline ? '<span class="active-now">Active now</span>' : '@' + esc(user.username));
      } catch (e) {}
    }, 2000);
  } catch (e) {
    v.innerHTML = `<div class="empty"><h3>Chat not found</h3><p>${esc(e.message)}</p></div>`;
  }
};
sendMessage = async function (e, userId) {
  e.preventDefault();
  const input = $('#chat-input');
  const text = input.value.trim();
  if (!text) return;
  const reply = v7Reply;
  input.value = ''; v7ChatInput(input); v7CancelReply();
  const box = $('#thread-box');
  const empty = box.querySelector('.empty'); if (empty) empty.remove();
  const tempId = 'temp' + Date.now();
  const temp = { id: tempId, fromId: state.me.id, text, type: 'text', createdAt: new Date().toISOString(),
    replyTo: reply ? { id: reply.id, fromId: '', senderName: reply.name, text: reply.text, type: 'text' } : null };
  box.insertAdjacentHTML('beforeend', msgBubble(temp).replace('msg-row me', 'msg-row me sending'));
  v7ScrollThread(true);
  try {
    const { message } = await api('/api/messages/' + userId, { method: 'POST',
      body: { text, replyToId: reply ? reply.id : undefined } });
    const el = box.querySelector(`[data-mid="${tempId}"]`);
    if (el) el.outerHTML = msgBubble(message);
    const seen = $('#seen-line'); if (seen) seen.remove();
    box.insertAdjacentHTML('beforeend', `<div class="seen-line" id="seen-line">Sent · ${v7Clock(message.createdAt)}</div>`);
    threadLastTs = Math.max(threadLastTs, new Date(message.createdAt).getTime());
    v7ScrollThread(true);
  } catch (ex) {
    const el = box.querySelector(`[data-mid="${tempId}"]`);
    if (el) el.remove();
    toast(ex.message);
    input.value = text; v7ChatInput(input);
    if (reply) v7StartReply(reply.id, reply.name, reply.text);
  }
};
/* Photo message: preview + optional caption before sending. */
let v7PendingPhoto = null;
sendPhotoMessage = async function (userId, input) {
  const file = input.files && input.files[0];
  input.value = '';
  if (!file) return;
  const blobUrl = URL.createObjectURL(file);
  v7PendingPhoto = { userId, groupId: null, blobUrl, dataUrl: '', status: 'preparing' };
  openOverlay(`<div class="modal sheet-modal photo-send-sheet">
    <h3>Send photo</h3>
    <div class="photo-send-preview"><img src="${blobUrl}" alt="Photo preview"></div>
    <div class="create-error hidden" id="photo-send-error" role="alert"></div>
    <div class="field"><label>Caption (optional)</label>
      <input id="photo-send-caption" maxlength="500" placeholder="Add a caption…"></div>
    <div style="display:flex;gap:10px">
      <button class="btn btn-ghost" style="flex:1" onclick="closeOverlay()">Cancel</button>
      <button class="btn btn-accent" style="flex:1" id="photo-send-btn" disabled onclick="v7ConfirmPhotoSend()">Preparing…</button>
    </div></div>`);
  try {
    v7PendingPhoto.dataUrl = await compressImageFile(file, 1280, 800000);
    v7PendingPhoto.status = 'ready';
    const btn = $('#photo-send-btn');
    if (btn) { btn.disabled = false; btn.textContent = 'Send photo'; }
  } catch (e) {
    v7PendingPhoto.status = 'error';
    const err = $('#photo-send-error');
    if (err) { err.textContent = e.message; err.classList.remove('hidden'); }
  }
};
async function v7ConfirmPhotoSend() {
  const p = v7PendingPhoto;
  if (!p || p.status !== 'ready') return;
  const caption = ($('#photo-send-caption') || {}).value?.trim() || '';
  const btn = $('#photo-send-btn');
  if (btn) { btn.disabled = true; btn.textContent = 'Sending…'; }
  const reply = v7Reply;
  try {
    const path = p.groupId ? '/api/groups/' + p.groupId + '/messages' : '/api/messages/' + p.userId;
    const { message } = await api(path, { method: 'POST',
      body: { imageUrl: p.dataUrl, text: caption || undefined, replyToId: reply ? reply.id : undefined } });
    closeOverlay(); v7CancelReply();
    const box = $('#thread-box');
    if (box) {
      v7AppendMessages(box, [message]);
      if (!p.groupId) threadLastTs = Math.max(threadLastTs, new Date(message.createdAt).getTime());
      v7ScrollThread(true);
    }
    toast('Photo sent.');
  } catch (e) {
    if (btn) { btn.disabled = false; btn.textContent = 'Send photo'; }
    const err = $('#photo-send-error');
    if (err) { err.textContent = e.message; err.classList.remove('hidden'); }
  }
}

/* Group thread: same polished bubbles, reply, photo preview. */
renderGroupThread = async function (groupId) {
  const v = $('#view');
  v7Reply = null; window._v7TypingUser = null;
  v.innerHTML = '<div class="chat-skeleton">' + '<span class="sk chat-sk-row"></span>'.repeat(3) + '</div>';
  try {
    const { group, messages } = await api('/api/groups/' + groupId + '/messages');
    v.innerHTML = `
      <div class="thread-head">
        <button class="icon-btn" aria-label="Back to messages" onclick="go('messages')">${icon('arrowLeft')}</button>
        <span class="av-fallback group-av" style="width:44px;height:44px">${icon('users', 20)}</span>
        <span class="thread-who-text" style="flex:1;min-width:0"><b>${esc(group.name)}</b>
          <small>${group.members.map(m => '@' + esc(m.username)).join(' · ')}</small></span>
      </div>
      <div class="thread" id="thread-box">${v7ThreadHtml(messages)}</div>
      ${v7ChatFormHtml('Message ' + group.name + '…', `sendGroupMessage(event,'${group.id}')`,
        `<label class="icon-btn photo-btn" title="Send a photo" aria-label="Send a photo">${icon('image')}
           <input type="file" accept="image/*" class="file-input" onchange="sendGroupPhoto('${group.id}',this)"></label>`)}`;
    v7ScrollThread(false);
    refreshUnread();
    stopThreadPoll();
    threadTimer = setInterval(async () => {
      if (state.view !== 'group') return stopThreadPoll();
      try {
        const d = await api('/api/groups/' + groupId + '/messages');
        const box = $('#thread-box'); if (!box) return;
        const fresh = d.messages.filter(m => !box.querySelector(`[data-mid="${m.id}"]`));
        if (fresh.length) {
          const near = v7NearBottom();
          v7AppendMessages(box, fresh);
          if (near) v7ScrollThread(true);
          else { const pill = $('#new-msg-pill'); if (pill) pill.classList.remove('hidden'); }
        }
      } catch (e) {}
    }, 4000);
  } catch (e) {
    v.innerHTML = `<div class="empty"><h3>Group not found</h3><p>${esc(e.message)}</p></div>`;
  }
};
sendGroupMessage = async function (e, groupId) {
  e.preventDefault();
  const input = $('#chat-input');
  const text = input.value.trim();
  if (!text) return;
  const reply = v7Reply;
  input.value = ''; v7ChatInput(input); v7CancelReply();
  const box = $('#thread-box');
  const tempId = 'temp' + Date.now();
  const temp = { id: tempId, fromId: state.me.id, groupId, text, type: 'text', createdAt: new Date().toISOString(),
    replyTo: reply ? { id: reply.id, fromId: '', senderName: reply.name, text: reply.text, type: 'text' } : null };
  const empty = box.querySelector('.empty'); if (empty) empty.remove();
  box.insertAdjacentHTML('beforeend', msgBubble(temp));
  v7ScrollThread(true);
  try {
    const { message } = await api('/api/groups/' + groupId + '/messages', { method: 'POST',
      body: { text, replyToId: reply ? reply.id : undefined } });
    const el = box.querySelector(`[data-mid="${tempId}"]`);
    if (el) el.outerHTML = msgBubble(message);
    v7ScrollThread(true);
  } catch (ex) {
    const el = box.querySelector(`[data-mid="${tempId}"]`);
    if (el) el.remove();
    toast(ex.message);
    input.value = text; v7ChatInput(input);
  }
};
sendGroupPhoto = async function (groupId, input) {
  const file = input.files && input.files[0];
  if (!file) return;
  // Reuse the DM photo-preview sheet, targeted at the group.
  const fake = { files: [file], value: '' };
  await sendPhotoMessage(null, fake);
  if (v7PendingPhoto) { v7PendingPhoto.groupId = groupId; v7PendingPhoto.userId = null; }
  input.value = '';
};
/* Voice send: append with new bubble + scroll (override stop handler target). */
const _toggleVoiceRecordV7 = toggleVoiceRecord;
/* (toggleVoiceRecord already appends via msgBubble, which is now v7.) */

/* Explore/profile tap: open the post and make its video actually play. */
openExplorePost = function (id) {
  const p = (window._explorePosts || []).find(x => x.id === id);
  const box = $('#explore-post');
  if (p && box) {
    box.innerHTML = postCard(p);
    box.scrollIntoView({ behavior: 'smooth', block: 'center' });
    v7ObserveVideos(box);
    const v = box.querySelector('video.feed-video');
    if (v) setTimeout(() => { v.muted = true; v.play().catch(() => {}); }, 350);
  }
};
/* Reel player: reliable playback, tap play/pause, mute + fullscreen,
   letterboxed (contain) inside a true 9:16 card — never stretched. */
reelCardHtml = function (p) {
  return `<article class="reel-card" id="post-${p.id}">
    <video src="${esc(p.videoUrl)}" poster="${esc(p.imageUrl || '')}" playsinline loop muted preload="metadata"
      onclick="v7ReelTap(this)" onerror="v7ReelError(this)"></video>
    <span class="video-loading" aria-hidden="true"><i></i></span>
    <button type="button" class="video-center-play reel-center-play" aria-label="Play reel" onclick="v7ReelToggle(this)">${icon('play', 30)}</button>
    <div class="video-error hidden" role="alert"><b>This reel cannot play here</b>
      <span>Its codec may not be supported. MP4 (H.264) or WebM plays best.</span></div>
    <div class="reel-controls">
      <button type="button" class="vc-btn" aria-label="Sound on or off" onclick="v7ReelMute(this)">${icon('volumeX', 17)}</button>
      <button type="button" class="vc-btn" aria-label="Full screen" onclick="v7ReelFull(this)">${icon('expand', 16)}</button>
    </div>
    <div class="reel-actions">
     <button class="${p.likedByMe ? 'liked' : ''}" title="Like" onclick="toggleLike('${p.id}',this)">${icon('heart')}</button>
     <button title="Comments" onclick="reelComments('${p.id}')">${icon('comment')}</button>
     <button title="Share" onclick="sharePost('${p.id}')">${icon('send')}</button>
     <button class="${p.bookmarkedByMe ? 'saved' : ''}" title="Save" onclick="toggleBookmark('${p.id}',this)">${icon('bookmark')}</button>
     ${p.isMine ? '' : `<button title="Report" onclick="reportContent('post','${p.id}')">${icon('flag')}</button>`}
    </div>
    <div class="reel-ui">
     <div style="display:flex;gap:10px;align-items:center;margin-bottom:9px">${avatar(p.author, 40)}<b>@${esc(p.author?.username || '')}</b>${p.author?.verified ? verifiedBadge : ''}
      ${p.author && !p.author.isMe && !p.author.isFollowing ? `<button class="follow-btn" onclick="toggleFollow('${p.author.id}',this)">${p.author.followRequested ? 'Requested' : 'Follow'}</button>` : ''}</div>
     <p style="line-height:1.55">${richText(p.content || '')}</p>
     <small style="opacity:.85">♥ <span id="lc-${p.id}">${p.likesCount}</span> · 💬 <span id="cc-${p.id}">${p.commentsCount}</span> · ${timeAgo(p.createdAt)}${p.duration ? ' · ' + v7fmtDur(p.duration) : ''} · tap video to play/pause</small>
     <div class="comments" id="comments-${p.id}" style="background:rgba(10,14,20,.72);border-radius:16px;padding:12px"></div>
    </div></article>`;
};
function v7ReelVideo(el) { const c = el.closest('.reel-card'); return c ? c.querySelector('video') : null; }
function v7ReelSync(card) {
  if (!card) return;
  const v = card.querySelector('video'); if (!v) return;
  card.classList.toggle('is-playing', !v.paused);
  card.classList.toggle('is-loading', v.readyState < 3 && !v.paused);
}
function v7ReelToggle(btn) {
  const v = v7ReelVideo(btn); if (!v) return;
  if (v.paused) {
    document.querySelectorAll('video.feed-video, .reel-card video').forEach(o => { if (o !== v && !o.paused) o.pause(); });
    if (v.readyState === 0) v.load();
    v.play().then(() => v7ReelSync(btn.closest('.reel-card')))
      .catch(() => { if (v.error) v7ReelError(v); v7ReelSync(btn.closest('.reel-card')); });
  } else v.pause();
  setTimeout(() => v7ReelSync(btn.closest('.reel-card')), 60);
}
function v7ReelTap(v) { v7ReelToggle(v); }
function v7ReelMute(btn) {
  const v = v7ReelVideo(btn); if (!v) return;
  v.muted = !v.muted;
  btn.innerHTML = icon(v.muted ? 'volumeX' : 'volume', 17);
  toast(v.muted ? 'Muted' : 'Sound on');
  if (!v.muted && v.paused) v.play().catch(() => {});
}
function v7ReelFull(btn) {
  const card = btn.closest('.reel-card'); const v = v7ReelVideo(btn);
  if (card && card.requestFullscreen) card.requestFullscreen().catch(() => {});
  else if (v && v.webkitEnterFullscreen) v.webkitEnterFullscreen();
  if (v && v.paused) v.play().catch(() => {});
}
function v7ReelError(v) {
  const card = v.closest('.reel-card'); if (!card) return;
  card.classList.add('has-error');
  const err = card.querySelector('.video-error');
  if (err) err.classList.remove('hidden');
  v7ReelSync(card);
}
observeReels = function () {
  if (reelsObserver) reelsObserver.disconnect();
  reelsObserver = new IntersectionObserver(entries => {
    for (const en of entries) {
      const video = en.target.querySelector('video');
      if (!video) continue;
      if (en.intersectionRatio >= 0.45) {
        if (video.readyState === 0) video.load();
        video.play().then(() => v7ReelSync(en.target)).catch(() => v7ReelSync(en.target));
      } else { video.pause(); v7ReelSync(en.target); }
    }
  }, { threshold: [0, 0.45, 0.7] });
  document.querySelectorAll('.reel-card').forEach(c => {
    const v = c.querySelector('video');
    if (v && !v.dataset.v7ReelObs) {
      v.dataset.v7ReelObs = '1';
      ['play', 'pause', 'waiting', 'canplay'].forEach(ev => v.addEventListener(ev, () => v7ReelSync(c)));
    }
    reelsObserver.observe(c);
  });
};

/* ---------- explore: video tiles with play badge + stats overlay ---------- */
let v7ExploreTab = 'all';
renderExplore = async function () {
  const v = $('#view');
  v.innerHTML = `<div class="page-head"><div><h2>Explore</h2><p>Discover people, posts and reels</p></div></div>
    <div class="searchbox" style="margin-bottom:14px">${icon('search')}
      <input placeholder="Search people, posts, #tags" aria-label="Search"
        oninput="clearTimeout(window._st);window._st=setTimeout(()=>{if(this.value.trim())doSearch(this.value)},650)"
        onkeydown="if(event.key==='Enter')doSearch(this.value)"></div>
    <div class="explore-tabs">${[['all', 'All'], ['people', 'People'], ['photos', 'Photos'], ['videos', 'Videos'], ['reels', 'Reels']]
      .map(([k, l]) => `<button class="${v7ExploreTab === k ? 'on' : ''}" onclick="v7ExploreTab='${k}';renderExplore()">${l}</button>`).join('')}</div>
    <div id="explore-body"><div class="explore-grid">${'<span class="sk explore-sk"></span>'.repeat(9)}</div></div>`;
  try {
    const [{ users }, { posts }] = await Promise.all([api('/api/users'), api('/api/feed?scope=all&limit=60')]);
    window._explorePosts = posts;
    const tile = p => {
      const isVideo = !!p.videoUrl;
      const multi = (p.images || []).length > 1 && !isVideo;
      const thumb = p.imageUrl
        ? `<img src="${esc(p.imageUrl)}" alt="Explore post" loading="lazy">`
        : isVideo ? `<video src="${esc(p.videoUrl)}#t=0.1" muted playsinline preload="metadata"></video>`
        : `<span class="explore-text-tile">${esc((p.content || '').slice(0, 90))}</span>`;
      return `<button class="explore-tile" onclick="openExplorePost('${p.id}')" aria-label="Open post by ${esc(p.author?.username || '')}">
        ${thumb}
        ${isVideo ? `<span class="tile-badge">${icon('play', 13)}${p.type === 'reel' ? ' Reel' : ' Video'}${p.duration ? ' · ' + v7fmtDur(p.duration) : ''}</span>` : ''}
        ${multi ? `<span class="tile-badge">${icon('layers', 13)} ${p.images.length}</span>` : ''}
        <span class="cap">@${esc(p.author?.username || '')} · ♥ ${p.likesCount} · 💬 ${p.commentsCount}</span>
      </button>`;
    };
    const grid = list => list.length
      ? `<div class="explore-grid">${list.map(tile).join('')}</div><div id="explore-post" style="margin-top:18px"></div>`
      : `<div class="empty"><h3>Nothing here yet</h3><p>Posts will appear here as your circle shares.</p></div>`;
    let html = '';
    if (v7ExploreTab === 'people') html = `<div class="panel"><h3>People on CIRCLE</h3>${users.map(u => personRow(u)).join('')}</div>`;
    else if (v7ExploreTab === 'photos') html = grid(posts.filter(p => p.imageUrl && !p.videoUrl));
    else if (v7ExploreTab === 'videos') html = grid(posts.filter(p => p.videoUrl && p.type !== 'reel'));
    else if (v7ExploreTab === 'reels') html = grid(posts.filter(p => p.type === 'reel'));
    else html = `<div class="panel"><h3>Suggested people</h3>${users.slice(0, 5).map(u => personRow(u)).join('')}</div>`
      + grid(posts.filter(p => p.imageUrl || p.videoUrl));
    const el = $('#explore-body');
    if (el) { el.innerHTML = html; v7ObserveVideos(el); }
  } catch (e) {
    const el = $('#explore-body');
    if (el) el.innerHTML = `<div class="empty"><h3>Could not load</h3><p>${esc(e.message)}</p></div>`;
  }
};

/* ---------- profile: Posts / Reels tabs over the existing layout ---------- */
let v7ProfileTab = 'posts';
const _renderProfileV7 = renderProfile;
renderProfile = async function (username) {
  v7ProfileTab = 'posts';
  await _renderProfileV7(username);
  try {
    const d = await api('/api/users/' + encodeURIComponent(username) + '?limit=60');
    const typeById = {};
    (d.posts || []).forEach(p => { typeById[p.id] = p.type === 'reel' ? 'reel' : 'post'; });
    const view = $('#view');
    if (!view) return;
    view.querySelectorAll('.cover img').forEach(img => {
      const hide = () => { img.style.display = 'none'; };
      if (img.complete && !img.naturalWidth) hide();
      img.addEventListener('error', hide);
    });
    // Tag grid tiles + cards with their type; add video badges to tiles.
    view.querySelectorAll('.explore-grid button').forEach(btn => {
      const m = String(btn.getAttribute('onclick') || '').match(/post-([A-Za-z0-9_-]+)/);
      if (!m) return;
      btn.dataset.ptype = typeById[m[1]] || 'post';
      btn.classList.add('explore-tile');
      const post = (d.posts || []).find(p => p.id === m[1]);
      if (post && post.videoUrl && !btn.querySelector('.tile-badge')) {
        btn.insertAdjacentHTML('beforeend',
          `<span class="tile-badge">${icon('play', 13)}${post.type === 'reel' ? ' Reel' : ' Video'}</span>`);
      }
      if (post && (post.images || []).length > 1 && !post.videoUrl && !btn.querySelector('.tile-badge')) {
        btn.insertAdjacentHTML('beforeend', `<span class="tile-badge">${icon('layers', 13)} ${post.images.length}</span>`);
      }
    });
    view.querySelectorAll('article.post').forEach(card => {
      if (!card.dataset.ptype) card.dataset.ptype = typeById[card.id.replace('post-', '')] || 'post';
    });
    const grid = view.querySelector('.explore-grid');
    const firstCard = view.querySelector('article.post');
    const anchor = grid || firstCard;
    if (!anchor || view.querySelector('.profile-tabs')) { v7ObserveVideos(view); return; }
    const postsCount = (d.posts || []).filter(p => p.type !== 'reel').length;
    const reelsCount = (d.posts || []).filter(p => p.type === 'reel').length;
    const tabs = document.createElement('div');
    tabs.className = 'profile-tabs';
    tabs.innerHTML = `
      <button class="on" data-ptab="posts" onclick="v7SetProfileTab('posts')">${icon('grid', 16)} Posts <span>${postsCount}</span></button>
      <button data-ptab="reels" onclick="v7SetProfileTab('reels')">${icon('film', 16)} Reels <span>${reelsCount}</span></button>`;
    anchor.before(tabs);
    const emptyNote = document.createElement('div');
    emptyNote.className = 'empty profile-tab-empty hidden';
    emptyNote.id = 'profile-tab-empty';
    tabs.after(emptyNote);
    v7ApplyProfileTab();
    v7ObserveVideos(view);
  } catch (e) {}
};
function v7SetProfileTab(tab) {
  v7ProfileTab = tab;
  document.querySelectorAll('.profile-tabs button').forEach(b =>
    b.classList.toggle('on', b.dataset.ptab === tab));
  v7ApplyProfileTab();
}
function v7ApplyProfileTab() {
  const want = v7ProfileTab === 'reels' ? 'reel' : 'post';
  let visible = 0;
  document.querySelectorAll('#view .explore-grid button[data-ptype], #view article.post[data-ptype]').forEach(el => {
    const show = el.dataset.ptype === want;
    el.classList.toggle('hidden', !show);
    if (show && el.tagName === 'ARTICLE') visible++;
  });
  const note = $('#profile-tab-empty');
  if (note) {
    note.classList.toggle('hidden', visible > 0);
    note.innerHTML = v7ProfileTab === 'reels'
      ? '<h3>No reels yet</h3><p>Reels will appear here.</p>'
      : '<h3>No posts yet</h3><p>Posts will appear here.</p>';
  }
}
const _loadMoreProfileV7 = loadMoreProfile;
loadMoreProfile = async function () {
  await _loadMoreProfileV7();
  v7ApplyProfileTab();
  v7ObserveVideos(document);
};

/* Caption typing enables Share for text-only posts without re-rendering media. */
function v7CaptionChanged(el) {
  const c = document.getElementById('create-count');
  if (c) c.textContent = el.value.length + ' / 1000';
  if (!v7Create) return;
  const hasMedia = v7Create.kind === 'video'
    ? v7Create.video && v7Create.video.status === 'ready'
    : v7Create.items.length > 0 && v7Create.items.every(it => it.status === 'ready');
  const can = !v7Create.busy && (hasMedia || (!v7Create.kind && el.value.trim().length > 0));
  const share = $('#create-share'), draft = $('#create-draft');
  if (share) share.disabled = !can;
  if (draft) draft.disabled = !can;
}

/* ---------- v6.2: cache/update safety, version, resilient cards ---------- */
// One bad post must never blank the whole feed.
const _postCardV62 = postCard;
postCard = function (p, i = 0) {
  try { return _postCardV62(p, i); }
  catch (e) { console.error('postCard failed', p && p.id, e); return ''; }
};
// Service worker: always check for a new version, reload once when it takes
// over — this is what stops the APK/website running the old design forever.
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('/sw.js', { updateViaCache: 'none' })
    .then(reg => { reg.update().catch(() => {}); })
    .catch(() => {});
  let swReloaded = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (swReloaded) return;
    try {
      if (sessionStorage.getItem('circle_sw_reloaded') === CIRCLE_VERSION) return;
      sessionStorage.setItem('circle_sw_reloaded', CIRCLE_VERSION);
    } catch (e) {}
    swReloaded = true;
    location.reload();
  });
}
// Visible version so Haris can confirm the new build is actually running.
const _renderSettingsV62 = renderSettings;
renderSettings = async function () {
  await _renderSettingsV62();
  const v = $('#view');
  if (v && !v.querySelector('.circle-version')) {
    v.insertAdjacentHTML('beforeend',
      `<p class="circle-version" style="text-align:center;color:var(--ink2);font-size:13px;font-weight:700;padding:18px 0 8px">CIRCLE v${CIRCLE_VERSION}</p>`);
  }
};
