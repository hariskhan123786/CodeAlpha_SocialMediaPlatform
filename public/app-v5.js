/* ===== CIRCLE v5: carousel, drafts/scheduling, story filters/stickers,
   gallery reels, voice messages, video calls, hashtags, highlights ===== */
Object.assign(ICONS,{
 mic:'<path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><path d="M12 19v3"/>',
 phone:'<path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.13.96.36 1.9.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.91.34 1.85.57 2.81.7A2 2 0 0 1 22 16.92z"/>',
 video:'<path d="m22 8-6 4 6 4V8Z"/><rect width="14" height="12" x="2" y="6" rx="2"/>',
 clock:'<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
 hash:'<path d="M4 9h16M4 15h16M10 3 8 21M16 3l-2 18"/>',
 layers:'<path d="m12 2 9 5-9 5-9-5 9-5Z"/><path d="m3 12 9 5 9-5"/><path d="m3 17 9 5 9-5"/>'
});
const STORY_FILTER_CSS={none:'',vivid:'saturate(1.5) contrast(1.12)',warm:'sepia(.35) saturate(1.3) hue-rotate(-8deg)',cool:'saturate(1.1) hue-rotate(18deg) brightness(1.03)',mono:'grayscale(1) contrast(1.1)',fade:'contrast(.85) brightness(1.12) saturate(.75)',sunset:'sepia(.45) saturate(1.6) hue-rotate(-18deg) contrast(1.05)',noir:'grayscale(1) contrast(1.35) brightness(.92)'};
const STICKER_EMOJI={love:'❤️',fire:'🔥',wow:'😮',lol:'😂',star:'⭐',party:'🎉',coffee:'☕',music:'🎵',travel:'✈️'};

/* hashtags open hashtag page */
richText=function(text){ return esc(text).replace(/#(\w+)/g,'<span class="tag" onclick="openHashtag(\'$1\')\">#$1</span>'); };
function openHashtag(tag){ state.hashtag=String(tag).replace(/^#/,''); go('hashtag'); }
async function renderHashtag(){
 const v=$('#view'); const tag=state.hashtag||'';
 v.innerHTML=`<div class="page-head"><div><h2>#${esc(tag)}</h2><p id="tag-count">Loading…</p></div>
  <button class="btn btn-ghost btn-sm" onclick="go('explore')">Explore</button></div>
  <div id="tag-posts"><p style="color:var(--ink2)">Loading posts…</p></div>`;
 try{ const d=await api('/api/hashtags/'+encodeURIComponent(tag));
  const c=$('#tag-count'); if(c)c.textContent=d.count+' post'+(d.count===1?'':'s')+' · trending on CIRCLE';
  const el=$('#tag-posts'); if(el)el.innerHTML=d.posts.length?d.posts.map((p,i)=>postCard(p,i)).join('')
   :`<div class="empty"><h3>No posts with #${esc(tag)} yet</h3><p>Be the first to use this hashtag.</p></div>`;
 }catch(e){ const el=$('#tag-posts'); if(el)el.innerHTML=`<div class="empty"><h3>Could not load</h3><p>${esc(e.message)}</p></div>`; }
}
doSearch=function(q){ const s=String(q||'').trim(); if(!s)return;
 if(s.startsWith('#'))return openHashtag(s.slice(1));
 state.searchQ=s; go('search'); };

/* go() extra views */
const _goV4=go;
go=function(view,keep){
 if(view==='hashtag'){ state.view=view; const sn=$('#side-nav');if(sn)sn.innerHTML=navButtons();
  const bn=$('#bottom-nav');if(bn)bn.innerHTML=navButtons('bottom'); stopThreadPoll(); window.scrollTo({top:0}); renderHashtag(); return; }
 if(view==='drafts'){ state.view=view; const sn=$('#side-nav');if(sn)sn.innerHTML=navButtons();
  const bn=$('#bottom-nav');if(bn)bn.innerHTML=navButtons('bottom'); stopThreadPoll(); window.scrollTo({top:0}); renderDrafts(); return; }
 _goV4(view,keep);
};

/* post card with carousel */
function carouselHtml(p){
 const imgs=(p.images&&p.images.length)?p.images:(p.imageUrl?[p.imageUrl]:[]);
 if(!imgs.length)return '';
 if(imgs.length===1)return `<div class="post-img"><img src="${esc(imgs[0])}" alt="Post photo" loading="lazy" ondblclick="doubleLike('${p.id}',this)"></div>`;
 return `<div class="post-img carousel" id="car-${p.id}">
  <div class="car-track" onscroll="carDots('${p.id}',this)">${imgs.map(u=>`<img src="${esc(u)}" alt="Post photo" loading="lazy" ondblclick="doubleLike('${p.id}',this)">`).join('')}</div>
  <span class="car-count">1/${imgs.length}</span>
  <button class="car-btn prev" onclick="carMove('${p.id}',-1)" aria-label="Previous photo">‹</button>
  <button class="car-btn next" onclick="carMove('${p.id}',1)" aria-label="Next photo">›</button>
  <div class="car-dots">${imgs.map((_,i)=>`<i class="${i===0?'on':''}"></i>`).join('')}</div></div>`;
}
function carMove(id,dir){ const t=document.querySelector('#car-'+id+' .car-track'); if(!t)return;
 t.scrollBy({left:dir*t.clientWidth,behavior:'smooth'}); }
function carDots(id,track){ const idx=Math.round(track.scrollLeft/track.clientWidth);
 const wrap=track.parentElement; wrap.querySelectorAll('.car-dots i').forEach((d,i)=>d.classList.toggle('on',i===idx));
 const c=wrap.querySelector('.car-count'); if(c)c.textContent=(idx+1)+'/'+track.children.length; }
postCard=function(p,i=0){
 const a=p.author||{};
 return `<article class="post rise" style="animation-delay:${Math.min(i*50,300)}ms" id="post-${p.id}">
  <div class="post-head">
   <button onclick="openProfile('${esc(a.username||'')}')">${avWrap(a,46)}</button>
   <div class="meta"><b><button onclick="openProfile('${esc(a.username||'')}')" style="font:inherit;text-align:left">${esc(a.name||'Unknown')}</button>${a.verified?verifiedBadge:''}
    <span style="font-weight:500">· ${timeAgo(p.createdAt)}</span></b>
    <span>@${esc(a.username||'')}${a.online?' · <span style="color:#22C55E;font-weight:700">Active now</span>':''}</span>
    ${p.location?`<span class="loc-line">${icon('pin',13)}${esc(p.location)}</span>`:''}
    ${p.status&&p.status!=='published'?`<span class="status-pill">${p.status==='draft'?'📝 Draft':'🕐 Scheduled'+(p.scheduledAt?' · '+new Date(p.scheduledAt).toLocaleString():'')}</span>`:''}</div>
   ${p.isMine||state.me.role==='admin'?`<button class="icon-btn" title="Edit post" onclick="editPost('${p.id}')">${icon('edit')}</button>
   <button class="icon-btn" title="Delete post" onclick="deletePost('${p.id}')">${icon('trash')}</button>`:''}
  </div>
  ${p.videoUrl?`<div class="post-img"><video src="${esc(p.videoUrl)}" poster="${esc(p.imageUrl||'')}" controls playsinline preload="metadata" style="width:100%;max-height:560px;background:#000"></video></div>`
   :carouselHtml(p)}
  <div class="post-actions">
   <button class="act ${p.likedByMe?'liked':''}" onclick="toggleLike('${p.id}',this)">${icon('heart')}</button>
   <button class="act" onclick="toggleComments('${p.id}')">${icon('comment')}</button>
   <button class="act" onclick="sharePost('${p.id}')">${icon('send')}</button>
   <button class="act right-act ${p.bookmarkedByMe?'saved':''}" title="Save" onclick="toggleBookmark('${p.id}',this)">${icon('bookmark')}</button>
  </div>
  <div class="post-likes"><span id="lc-${p.id}">${p.likesCount}</span> likes · <span id="cc-${p.id}">${p.commentsCount}</span> comments</div>
  ${p.content?`<p class="post-caption"><b>${esc(a.username||'')}</b>${richText(p.content)}</p>`:''}
  <div class="comments" id="comments-${p.id}"></div>
 </article>`;
};

/* create menu + post with gallery multi-select, draft & schedule */
createMenu=function(){
 openOverlay(`<div class="modal"><h3>Create</h3><p class="sub">Share something with your circle.</p>
  <div class="create-grid">
   <button onclick="createPost()">${icon('image')}Post</button>
   <button onclick="addStory()">${icon('plus')}Story</button>
   <button onclick="addReel()">${icon('film')}Reel</button>
   <button onclick="closeOverlay();go('drafts')">${icon('clock')}Drafts</button>
  </div><button class="btn btn-ghost" style="width:100%;margin-top:16px" onclick="closeOverlay()">Cancel</button></div>`);
};
let pickedPhotos=[];
createPost=function(){
 pickedPhotos=[]; pickedPhoto='';
 openOverlay(`<div class="modal"><h3>Create post</h3><p class="sub">Select photos from your gallery — multiple photos become a carousel.</p>
  <div class="create-preview" id="create-preview"><span>${icon('image',34)}<br>Your photo preview</span></div>
  <div class="thumb-row" id="thumb-row"></div>
  <div class="choice-row">
   <label class="btn btn-accent btn-sm" style="cursor:pointer">${icon('upload',15)} Photos from gallery
    <input type="file" accept="image/*" multiple class="file-input" onchange="handleGalleryPhotos(this)"></label>
   <button onclick="document.getElementById('sample-row').classList.toggle('hidden')">Sample photos</button>
  </div>
  <div class="photo-grid hidden" id="sample-row">${PHOTOS.map(url=>`<button onclick="addPickedPhoto('${url}')"><img src="${url}" alt="Sample" loading="lazy"></button>`).join('')}</div>
  <div class="field"><label>Caption</label><textarea id="create-caption" rows="3" maxlength="1000" placeholder="Write a caption… #hashtags work"></textarea></div>
  <div class="field"><label>Location (optional)</label><input id="create-location" maxlength="80" placeholder="e.g. Quetta, Pakistan"></div>
  <div class="field"><label>Schedule for later (optional)</label><input id="create-schedule" type="datetime-local"></div>
  <div class="field"><label>Or image URL</label><input id="create-url" placeholder="https://…" onchange="if(this.value.trim())addPickedPhoto(this.value.trim())"></div>
  <div style="display:flex;gap:8px;flex-wrap:wrap">
   <button class="btn btn-ghost" style="flex:1" onclick="closeOverlay()">Cancel</button>
   <button class="btn btn-ghost" style="flex:1" onclick="submitCreatePost('draft')">Save draft</button>
   <button class="btn btn-accent" style="flex:1" id="create-share" onclick="submitCreatePost()">Share post</button></div></div>`);
};
async function handleGalleryPhotos(input){
 const files=[...(input.files||[])].slice(0,10); input.value='';
 if(!files.length)return; toast(files.length+' photo(s) preparing…');
 for(const f of files){ try{ pickedPhotos.push(await compressImageFile(f,1280)); }catch(e){ toast(e.message); } }
 pickedPhotos=pickedPhotos.slice(0,10); updCreatePreview();
}
function addPickedPhoto(url){ if(pickedPhotos.length>=10)return toast('Max 10 photos in one post.');
 pickedPhotos.push(url); updCreatePreview(); }
function removePickedPhoto(i){ pickedPhotos.splice(i,1); updCreatePreview(); }
updCreatePreview=function(){
 const el=$('#create-preview'); if(!el)return;
 el.innerHTML=pickedPhotos.length?`<img src="${esc(pickedPhotos[0])}" alt="Post preview">${pickedPhotos.length>1?`<span class="car-count">${pickedPhotos.length} photos · carousel</span>`:''}`
  :`<span>${icon('image',34)}<br>Your photo preview</span>`;
 const row=$('#thumb-row');
 if(row)row.innerHTML=pickedPhotos.map((u,i)=>`<span class="thumb"><img src="${esc(u)}" alt="Photo ${i+1}"><button onclick="removePickedPhoto(${i})" aria-label="Remove">×</button></span>`).join('');
};
submitCreatePost=async function(mode){
 const caption=$('#create-caption').value.trim();
 const schedVal=($('#create-schedule')||{}).value||'';
 let status='published', scheduledAt=null;
 if(mode==='draft')status='draft';
 else if(schedVal){ const t=new Date(schedVal).getTime();
  if(!t||t<=Date.now())return toast('Please select a future time to schedule this post.');
  status='scheduled'; scheduledAt=new Date(t).toISOString(); }
 if(!caption&&!pickedPhotos.length)return toast('Add a photo or write a caption first.');
 const btn=$('#create-share'); if(btn){btn.textContent='Saving…';btn.disabled=true;}
 try{ await api('/api/posts',{method:'POST',body:{content:caption,images:pickedPhotos,imageUrl:pickedPhotos[0]||'',location:$('#create-location').value.trim(),status,scheduledAt}});
  closeOverlay();
  if(status==='draft'){ toast('Draft saved. You can find it under Drafts in the Create menu.'); }
  else if(status==='scheduled'){ toast('Post scheduled for '+new Date(scheduledAt).toLocaleString()); }
  else { toast('Post shared with your circle.'); state.feedScope='all'; go('feed'); }
 }catch(e){ toast(e.message); if(btn){btn.textContent='Share post';btn.disabled=false;} }
};
async function renderDrafts(){
 const v=$('#view');
 v.innerHTML=`<div class="page-head"><div><h2>Drafts &amp; scheduled</h2><p>Saved posts are only visible to you</p></div>
  <button class="btn btn-accent btn-sm" onclick="createPost()">${icon('plus',15)} New post</button></div>
  <div id="draft-list"><p style="color:var(--ink2)">Loading…</p></div>`;
 try{ const {posts}=await api('/api/me/drafts');
  const el=$('#draft-list'); if(!el)return;
  el.innerHTML=posts.length?posts.map(p=>`
   <div class="draft-card" id="draft-${p.id}">
    ${p.imageUrl?`<img src="${esc(p.imageUrl)}" alt="Draft photo">`:`<div class="draft-noimg">${icon('image',26)}</div>`}
    <div class="meta"><b>${p.status==='draft'?'📝 Draft':'🕐 Scheduled'}</b>
     <span>${p.scheduledAt?new Date(p.scheduledAt).toLocaleString():timeAgo(p.createdAt)}${p.images&&p.images.length>1?' · '+p.images.length+' photos':''}</span>
     <p>${esc((p.content||'').slice(0,120))||'(no caption)'}</p></div>
    <div class="draft-actions">
     <button class="btn btn-accent btn-sm" onclick="publishDraft('${p.id}')">Publish now</button>
     <button class="btn btn-ghost btn-sm" onclick="deleteDraft('${p.id}')">Delete</button>
    </div></div>`).join('')
   :`<div class="empty"><h3>No drafts yet</h3><p>Use "Save draft" or pick a schedule time when creating a post.</p></div>`;
 }catch(e){ const el=$('#draft-list'); if(el)el.innerHTML=`<div class="empty"><h3>Could not load</h3><p>${esc(e.message)}</p></div>`; }
}
async function publishDraft(id){ try{ await api('/api/posts/'+id+'/publish',{method:'POST'});
 toast('Published!'); go('feed'); }catch(e){toast(e.message);} }
async function deleteDraft(id){ if(!confirm('Delete this draft?'))return;
 try{ await api('/api/posts/'+id,{method:'DELETE'}); toast('Deleted.'); renderDrafts(); }catch(e){toast(e.message);} }

/* stories: filters + text stickers + gallery */
let storyFilter='none', storySticker='';
addStory=function(){
 pickedPhoto=''; storyFilter='none'; storySticker='';
 openOverlay(`<div class="modal"><h3>Add to your story</h3><p class="sub">Pick a photo from your gallery, add a filter and sticker. It stays live for 24 hours.</p>
  <div class="create-preview story-preview" id="story-preview"><span>${icon('image',34)}<br>9:16 story preview</span><div class="cap-overlay" id="story-cap-overlay"></div><div class="sticker-overlay" id="story-sticker-overlay"></div></div>
  <div class="choice-row">
   <label class="btn btn-accent btn-sm" style="cursor:pointer">${icon('upload',15)} Photo from gallery
    <input type="file" accept="image/*" class="file-input" onchange="handleUpload(this,d=>{pickedPhoto=d;updStoryPreview()},1080)"></label>
   <button onclick="document.getElementById('story-samples').classList.toggle('hidden')">Sample photos</button>
  </div>
  <div class="photo-grid hidden" id="story-samples">${PHOTOS.map(url=>`<button onclick="pickedPhoto='${url}';updStoryPreview()"><img src="${url}" alt="Sample" loading="lazy"></button>`).join('')}</div>
  <div class="field"><label>Filter</label><div class="chip-row" id="filter-row">
   ${Object.keys(STORY_FILTER_CSS).map(f=>`<button class="chip ${f==='none'?'on':''}" data-filter="${f}" onclick="setStoryFilter('${f}')">${f[0].toUpperCase()+f.slice(1)}</button>`).join('')}
  </div></div>
  <div class="field"><label>Sticker</label><div class="chip-row" id="sticker-row">
   <button class="chip on" data-sticker="" onclick="setStorySticker('')">None</button>
   ${Object.entries(STICKER_EMOJI).map(([k,e])=>`<button class="chip" data-sticker="${k}" onclick="setStorySticker('${k}')">${e}</button>`).join('')}
  </div></div>
  <div class="field"><label>Sticker text (optional)</label><input id="story-sticker-text" maxlength="40" placeholder="e.g. Quetta vibes" oninput="updStoryPreview()"></div>
  <div class="field"><label>Caption on story</label><input id="story-caption" maxlength="80" placeholder="e.g. Studio day" oninput="updStoryPreview()"></div>
  <div class="field"><label>Or image URL</label><input id="story-url" placeholder="https://…" oninput="pickedPhoto=this.value.trim();updStoryPreview()"></div>
  <div style="display:flex;gap:10px"><button class="btn btn-ghost" style="flex:1" onclick="closeOverlay()">Cancel</button>
  <button class="btn btn-accent" style="flex:1" onclick="submitStory()">Publish story</button></div></div>`);
};
function setStoryFilter(f){ storyFilter=f;
 document.querySelectorAll('#filter-row .chip').forEach(c=>c.classList.toggle('on',c.dataset.filter===f)); updStoryPreview(); }
function setStorySticker(s){ storySticker=s;
 document.querySelectorAll('#sticker-row .chip').forEach(c=>c.classList.toggle('on',c.dataset.sticker===s)); updStoryPreview(); }
updStoryPreview=function(){
 const el=$('#story-preview'); if(!el)return;
 const cap=($('#story-caption')||{}).value||'';
 const stText=($('#story-sticker-text')||{}).value||'';
 const stickerHtml=storySticker?`<span class="sticker-badge">${STICKER_EMOJI[storySticker]||''}${stText?' '+esc(stText):''}</span>`:(stText?`<span class="sticker-badge">${esc(stText)}</span>`:'');
 el.innerHTML=(pickedPhoto?`<img src="${esc(pickedPhoto)}" alt="Story preview" style="filter:${STORY_FILTER_CSS[storyFilter]||''}">`
   :`<span>${icon('image',34)}<br>9:16 story preview</span>`)
  +`<div class="cap-overlay" id="story-cap-overlay">${esc(cap)}</div><div class="sticker-overlay">${stickerHtml}</div>`;
};
submitStory=async function(){
 const imageUrl=($('#story-url')?$('#story-url').value.trim():'')||pickedPhoto;
 if(!imageUrl)return toast('Please pick a photo from your gallery for your story.');
 try{ await api('/api/stories',{method:'POST',body:{imageUrl,caption:$('#story-caption').value,filter:storyFilter,sticker:storySticker,stickerText:($('#story-sticker-text')||{}).value||''}});
  closeOverlay(); toast('Story published for 24 hours.'); if(state.view==='feed')loadStories();
 }catch(e){toast(e.message);}
};
viewStory=function(groupIdx,itemIdx){
 const groups=window._stories||[]; const group=groups[groupIdx]; if(!group)return;
 const item=group.items[itemIdx];
 if(!item){ if(itemIdx<0){ if(groupIdx>0)return viewStory(groupIdx-1,groups[groupIdx-1].items.length-1); return viewStory(0,0); }
  if(groupIdx+1<groups.length)return viewStory(groupIdx+1,0); closeOverlay(); if(state.view==='feed')loadStories(); return; }
 api('/api/stories/'+item.id+'/view',{method:'POST'}).catch(()=>{});
 const mine=group.author.id===state.me.id;
 const stickerHtml=(item.sticker||item.stickerText)?`<div class="sticker-overlay viewer"><span class="sticker-badge">${STICKER_EMOJI[item.sticker]||''}${item.stickerText?' '+esc(item.stickerText):''}</span></div>`:'';
 openOverlay(`<div class="story-viewer">
  <img src="${esc(item.imageUrl)}" alt="Story by ${esc(group.author.name)}" style="filter:${STORY_FILTER_CSS[item.filter]||''}">
  <div class="shade"></div>${stickerHtml}
  <div class="top">
   <div class="story-bars">${group.items.map((_,i)=>`<i class="${i<itemIdx?'done':i===itemIdx?'active':''}"></i>`).join('')}</div>
   <div class="who">${avatar(group.author,38)}<span>${esc(group.author.name)}<br><small style="font-weight:500;opacity:.85">${timeAgo(item.createdAt)}${mine?' · '+(item.viewsCount||0)+' views':''}</small></span>
   ${mine?`<button class="icon-btn" style="margin-left:auto;color:#fff" title="Delete story" onclick="deleteStory('${item.id}')">${icon('trash')}</button>`:''}
   <button class="icon-btn" style="${mine?'':'margin-left:auto;'}color:#fff" onclick="clearTimeout(storyTimer);closeOverlay();if(state.view==='feed')loadStories()">${icon('x')}</button></div>
  </div>
  ${item.caption?`<div class="caption" style="bottom:84px;text-align:center">${esc(item.caption)}</div>`:''}
  ${!mine?`<form class="story-reply" onsubmit="replyStory(event,'${group.author.id}')">
    <input id="story-reply-input" placeholder="Reply to ${esc(group.author.name.split(' ')[0])}…" maxlength="500" onfocus="clearTimeout(storyTimer)">
    <button type="button" class="btn btn-ghost btn-sm" style="color:#fff;border-color:rgba(255,255,255,.5)" onclick="likeStory('${item.id}',this)">${icon('heart',17)}</button>
    <button class="btn btn-accent btn-sm" type="submit">${icon('send',16)}</button></form>`
   :`<div class="story-reply" style="justify-content:center"><span style="color:#fff;font-weight:700;background:rgba(10,14,20,.55);padding:11px 20px;border-radius:99px">👁 ${item.viewsCount||0} views · ♥ ${item.likesCount||0} likes</span></div>`}
  <button class="story-nav" style="left:0" onclick="clearTimeout(storyTimer);viewStory(${groupIdx},${itemIdx-1})" aria-label="Previous"></button>
  <button class="story-nav" style="right:0" onclick="clearTimeout(storyTimer);viewStory(${groupIdx},${itemIdx+1})" aria-label="Next"></button>
 </div>`);
 clearTimeout(storyTimer); storyTimer=setTimeout(()=>viewStory(groupIdx,itemIdx+1),4500);
};

/* reels: direct gallery video upload */
let pickedVideo='';
addReel=function(){
 pickedPhoto=''; pickedVideo='';
 openOverlay(`<div class="modal"><h3>Create reel</h3><p class="sub">Select a video from your phone gallery (max ~4MB), or paste a video link.</p>
  <div class="create-preview story-preview" id="reel-preview"><span>${icon('film',34)}<br>Reel preview</span></div>
  <div class="choice-row">
   <label class="btn btn-accent btn-sm" style="cursor:pointer">${icon('upload',15)} Video from gallery
    <input type="file" accept="video/*" class="file-input" onchange="handleGalleryVideo(this)"></label>
   <label class="btn btn-ghost btn-sm" style="cursor:pointer">${icon('image',15)} Cover photo
    <input type="file" accept="image/*" class="file-input" onchange="handleUpload(this,d=>{pickedPhoto=d;toast('Cover ready.')},900)"></label>
  </div>
  <div class="field"><label>Or video link (MP4 / WebM)</label><input id="reel-video" placeholder="https://…/video.mp4"></div>
  <div class="field"><label>Caption</label><textarea id="reel-caption" rows="3" maxlength="1000" placeholder="Write a caption… #Reels"></textarea></div>
  <div style="display:flex;gap:10px"><button class="btn btn-ghost" style="flex:1" onclick="closeOverlay()">Cancel</button>
  <button class="btn btn-accent" style="flex:1" id="reel-share" onclick="submitReel()">Publish reel</button></div></div>`);
};
function handleGalleryVideo(input){
 const file=input.files&&input.files[0]; input.value=''; if(!file)return;
 if(!file.type.startsWith('video/'))return toast('Please select a video file.');
 if(file.size>4*1024*1024)return toast('Please keep the video under 4MB, or use a video link instead.');
 toast('Video preparing…');
 const reader=new FileReader();
 reader.onload=()=>{ pickedVideo=reader.result;
  const el=$('#reel-preview'); if(el)el.innerHTML=`<video src="${pickedVideo}" controls playsinline muted loop autoplay style="width:100%;height:100%;object-fit:cover"></video>`;
  toast('Video ready. Tap Publish.'); };
 reader.onerror=()=>toast('The video could not be read.');
 reader.readAsDataURL(file);
}
submitReel=async function(){
 const videoUrl=pickedVideo||$('#reel-video').value.trim();
 if(!videoUrl)return toast('Select a video from your gallery or paste a link.');
 const btn=$('#reel-share'); if(btn){btn.textContent='Publishing…';btn.disabled=true;}
 try{ await api('/api/posts',{method:'POST',body:{type:'reel',videoUrl,content:$('#reel-caption').value.trim(),imageUrl:pickedPhoto}});
  closeOverlay(); toast('Reel published.'); go('reels');
 }catch(e){ toast(e.message); if(btn){btn.textContent='Publish reel';btn.disabled=false;} }
};

/* voice messages + call buttons in thread */
msgBubble=function(m){
 const voice=m.type==='voice'&&m.audioUrl
  ?`<span class="voice-msg">${icon('mic',16)}<audio controls preload="metadata" src="${esc(m.audioUrl)}"></audio>${m.duration?`<b>${Math.round(m.duration)}s</b>`:''}</span>`
  :esc(m.text);
 return `<div class="bubble-msg ${m.fromId===state.me.id?'me':''}" data-mid="${m.id}">${voice}<small>${timeAgo(m.createdAt)}${m.fromId===state.me.id?(m.read?' · Seen':' · Sent'):''}</small></div>`;
};
const _renderThreadV4=renderThread;
renderThread=async function(userId){
 await _renderThreadV4(userId);
 if(state.view!=='thread'||!userId)return;
 let other=null;
 try{ const d=await api('/api/messages/'+userId); other=d.user; }catch(e){}
 window._threadOther=other;
 const form=$('.chat-form');
 if(form&&!form.querySelector('.voice-btn')){
  const mic=document.createElement('button');
  mic.type='button'; mic.className='icon-btn voice-btn'; mic.title='Voice message';
  mic.innerHTML=icon('mic'); mic.onclick=()=>toggleVoiceRecord(userId,mic);
  form.insertBefore(mic,form.querySelector('button[type=submit]'));
 }
 const head=$('.page-head');
 if(head&&other&&!head.querySelector('.call-btns')){
  const wrap=document.createElement('span'); wrap.className='call-btns';
  wrap.innerHTML=`<button class="icon-btn" title="Video call" onclick="startCall('${other.id}')">${icon('video')}</button>`;
  const prof=head.querySelector('button.btn'); if(prof)head.insertBefore(wrap,prof); else head.appendChild(wrap);
 }
};
let voiceRec=null, voiceChunks=[], voiceStart=0;
async function toggleVoiceRecord(userId,btn){
 if(voiceRec&&voiceRec.state==='recording'){ voiceRec.stop(); return; }
 if(!navigator.mediaDevices||!window.MediaRecorder)return toast('Voice recording is not supported in this browser.');
 try{
  const stream=await navigator.mediaDevices.getUserMedia({audio:true});
  voiceChunks=[]; voiceRec=new MediaRecorder(stream); voiceStart=Date.now();
  btn.classList.add('recording'); btn.innerHTML=icon('x'); toast('Recording… tap the mic again to send.');
  voiceRec.ondataavailable=e=>{ if(e.data.size)voiceChunks.push(e.data); };
  voiceRec.onstop=async()=>{
   stream.getTracks().forEach(t=>t.stop());
   btn.classList.remove('recording'); btn.innerHTML=icon('mic');
   const blob=new Blob(voiceChunks,{type:voiceRec.mimeType||'audio/webm'});
   const duration=Math.max(1,Math.round((Date.now()-voiceStart)/1000));
   if(blob.size>2*1024*1024)return toast('That voice message is too long. Please keep it shorter.');
   const reader=new FileReader();
   reader.onload=async()=>{
    const box=$('#thread-box');
    try{ const {message}=await api('/api/messages/'+userId,{method:'POST',body:{audioUrl:reader.result,duration}});
     if(box){ const empty=box.querySelector('.empty'); if(empty)empty.remove();
      box.insertAdjacentHTML('beforeend',msgBubble(message));
      threadLastTs=Math.max(threadLastTs,new Date(message.createdAt).getTime());
      window.scrollTo({top:document.body.scrollHeight,behavior:'smooth'}); }
     toast('Voice message sent.');
    }catch(e){ toast(e.message); }
   };
   reader.readAsDataURL(blob);
  };
  voiceRec.start();
 }catch(e){ toast('Microphone permission is required to send a voice message.'); }
}

/* video calls (WebRTC + polling signaling) */
let callPc=null, callStream=null, callId=null, callPoll=null, callSeenIce=0, incomingTimer=null, ringingCallId=null;
const RTC_CFG={iceServers:[{urls:'stun:stun.l.google.com:19302'},{urls:'stun:stun1.l.google.com:19302'}]};
function callOverlayHtml(title,sub){
 return `<div class="call-screen">
  <video id="remote-video" autoplay playsinline></video>
  <video id="local-video" autoplay playsinline muted></video>
  <div class="call-info"><h3>${esc(title)}</h3><p id="call-status">${esc(sub)}</p></div>
  <div class="call-actions" id="call-actions">
   <button class="call-end" onclick="endCall()" title="End call">${icon('phone',24)}</button>
  </div></div>`;
}
async function setupPeer(otherId,isCaller){
 callPc=new RTCPeerConnection(RTC_CFG); callSeenIce=0;
 callStream=await navigator.mediaDevices.getUserMedia({video:true,audio:true});
 callStream.getTracks().forEach(t=>callPc.addTrack(t,callStream));
 const lv=$('#local-video'); if(lv)lv.srcObject=callStream;
 callPc.ontrack=e=>{ const rv=$('#remote-video'); if(rv&&e.streams[0])rv.srcObject=e.streams[0];
  const st=$('#call-status'); if(st)st.textContent='Connected'; };
 callPc.onicecandidate=async e=>{ if(e.candidate&&callId){
  try{ await api('/api/calls/'+callId+'/ice',{method:'POST',body:{candidate:e.candidate.toJSON()}}); }catch(err){} } };
 callPc.onconnectionstatechange=()=>{ const st=$('#call-status');
  if(st&&callPc)st.textContent=callPc.connectionState==='connected'?'Connected':callPc.connectionState; };
}
function pollCall(isCaller){
 clearInterval(callPoll);
 callPoll=setInterval(async()=>{
  if(!callId)return clearInterval(callPoll);
  try{ const {call}=await api('/api/calls/'+callId);
   if(call.status==='declined'||call.status==='ended'){ toast(call.status==='declined'?'Call declined.':'Call ended.'); cleanupCall(false); return; }
   if(isCaller&&call.answer&&callPc&&!callPc.currentRemoteDescription){
    await callPc.setRemoteDescription(new RTCSessionDescription(call.answer)); }
   const remoteIce=isCaller?(call.iceTo||[]):(call.iceFrom||[]);
   for(;callSeenIce<remoteIce.length;callSeenIce++){
    try{ await callPc.addIceCandidate(new RTCIceCandidate(remoteIce[callSeenIce])); }catch(e){} }
  }catch(e){}
 },1800);
}
async function startCall(userId){
 if(!navigator.mediaDevices||!window.RTCPeerConnection)return toast('Video calls are not supported in this browser.');
 const other=window._threadOther&&window._threadOther.id===userId?window._threadOther:null;
 openOverlay(callOverlayHtml(other?other.name:'Calling…','Starting your camera…'));
 try{
  await setupPeer(userId,true);
  const offer=await callPc.createOffer(); await callPc.setLocalDescription(offer);
  const {call}=await api('/api/calls/'+userId,{method:'POST',body:{offer:callPc.localDescription.toJSON()}});
  callId=call.id;
  const st=$('#call-status'); if(st)st.textContent='Ringing… the call will connect when they accept.';
  pollCall(true);
 }catch(e){ toast(e.name==='NotAllowedError'?'Camera and microphone permission is required for the call.':e.message); cleanupCall(false); }
}
async function acceptCall(id){
 ringingCallId=null;
 try{
  const {call}=await api('/api/calls/'+id); callId=id;
  openOverlay(callOverlayHtml(call.other?call.other.name:'Video call','Connecting…'));
  await setupPeer(call.fromId,false);
  await callPc.setRemoteDescription(new RTCSessionDescription(call.offer));
  const answer=await callPc.createAnswer(); await callPc.setLocalDescription(answer);
  await api('/api/calls/'+id+'/answer',{method:'POST',body:{answer:callPc.localDescription.toJSON()}});
  pollCall(false);
 }catch(e){ toast(e.name==='NotAllowedError'?'Camera and microphone permission is required for the call.':e.message); cleanupCall(true); }
}
async function declineCall(id){ ringingCallId=null; closeOverlay();
 try{ await api('/api/calls/'+id+'/end',{method:'POST',body:{declined:true}}); }catch(e){} }
function cleanupCall(notifyServer){
 clearInterval(callPoll); callPoll=null;
 if(callStream){ callStream.getTracks().forEach(t=>t.stop()); callStream=null; }
 if(callPc){ try{callPc.close();}catch(e){} callPc=null; }
 const id=callId; callId=null; closeOverlay();
 if(notifyServer&&id)api('/api/calls/'+id+'/end',{method:'POST',body:{}}).catch(()=>{});
}
function endCall(){ cleanupCall(true); toast('Call ended.'); }
function startIncomingCallPoll(){
 clearInterval(incomingTimer);
 incomingTimer=setInterval(async()=>{
  if(!state.token||callId||ringingCallId)return;
  try{ const {calls}=await api('/api/calls/incoming');
   if(calls.length){ const c=calls[0]; ringingCallId=c.id;
    openOverlay(`<div class="modal call-incoming">
     ${c.other?avWrap(c.other,76):''}
     <h3>${esc(c.other?c.other.name:'Someone')}</h3><p class="sub">📹 Incoming video call…</p>
     <div style="display:flex;gap:10px">
      <button class="btn" style="flex:1;background:#FF3B5C;color:#fff" onclick="declineCall('${c.id}')">Decline</button>
      <button class="btn" style="flex:1;background:#22C55E;color:#fff" onclick="acceptCall('${c.id}')">Accept</button>
     </div></div>`);
    setTimeout(()=>{ if(ringingCallId===c.id){ ringingCallId=null; closeOverlay(); } },45000);
   }
  }catch(e){}
 },3500);
}
startIncomingCallPoll();

/* profile highlights with editable covers */
const _renderProfileV4=renderProfile;
renderProfile=async function(username){
 await _renderProfileV4(username);
 const body=$('.profile-body'); if(!body)return;
 let u=null;
 try{ const d=await api('/api/users/'+encodeURIComponent(username)); u=d.user; }catch(e){ return; }
 window._profileUserData=u;
 const old=body.querySelector('.hl-row'); if(old)old.remove();
 const highlights=u.highlights||[];
 const row=document.createElement('div'); row.className='hl-row'; row.id='hl-row';
 row.innerHTML=highlights.map(h=>`<button class="hl" title="${esc(h.title)}"><div class="ring"><img src="${esc(h.coverUrl)}" alt="${esc(h.title)}" loading="lazy"></div><span>${esc(h.title)}</span></button>`).join('')
  +(u.isMe?`<button class="hl" onclick="editHighlights()"><div class="ring hl-add">${icon('plus',22)}</div><span>${highlights.length?'Edit highlights':'Add highlight'}</span></button>`:'');
 const stats=body.querySelector('.profile-stats');
 if(stats)stats.after(row); else body.appendChild(row);
};
let hlDraft=[];
function editHighlights(){
 const u=window._profileUserData||state.me;
 hlDraft=(u.highlights||[]).map(h=>({...h}));
 openOverlay(`<div class="modal"><h3>Profile highlights</h3><p class="sub">Select a cover photo from your gallery and add a title. Round highlights will appear on your profile.</p>
  <div id="hl-editor"></div>
  <button class="btn btn-ghost btn-sm" onclick="hlDraft.push({id:'',title:'',coverUrl:''});drawHlEditor()">${icon('plus',15)} Add highlight</button>
  <div style="display:flex;gap:10px;margin-top:16px"><button class="btn btn-ghost" style="flex:1" onclick="closeOverlay()">Cancel</button>
  <button class="btn btn-accent" style="flex:1" onclick="saveHighlights()">Save highlights</button></div></div>`);
 if(!hlDraft.length)hlDraft.push({id:'',title:'',coverUrl:''});
 drawHlEditor();
}
function drawHlEditor(){
 const el=$('#hl-editor'); if(!el)return;
 el.innerHTML=hlDraft.map((h,i)=>`<div class="hl-edit-row">
  <label class="hl-cover-pick" title="Cover photo from gallery">
   ${h.coverUrl?`<img src="${esc(h.coverUrl)}" alt="Cover">`:icon('image',22)}
   <input type="file" accept="image/*" class="file-input" onchange="handleUpload(this,d=>{hlDraft[${i}].coverUrl=d;drawHlEditor()},600)"></label>
  <input placeholder="Title e.g. Travel" maxlength="24" value="${esc(h.title)}" oninput="hlDraft[${i}].title=this.value">
  <button class="icon-btn" title="Remove" onclick="hlDraft.splice(${i},1);drawHlEditor()">${icon('trash')}</button>
 </div>`).join('')||'<p style="color:var(--ink2)">No highlights yet.</p>';
}
async function saveHighlights(){
 const list=hlDraft.filter(h=>h.title.trim()&&h.coverUrl);
 if(hlDraft.some(h=>(h.title.trim()&&!h.coverUrl)||(!h.title.trim()&&h.coverUrl)))
  return toast('Every highlight needs both a title and a cover photo.');
 try{ const d=await api('/api/me/highlights',{method:'PUT',body:{highlights:list}});
  state.me=d.user; closeOverlay(); toast('Highlights saved.'); renderProfile(state.me.username);
 }catch(e){ toast(e.message); }
}

/* ===== CIRCLE v6: private follow requests, reports/moderation, pagination,
   skeletons, reels autoplay, threaded comments, DM photo/reactions/groups,
   close friends, onboarding, push (VAPID-gated), email verification ===== */
Object.assign(ICONS,{
 flag:'<path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"/><line x1="4" x2="4" y1="22" y2="15"/>',
 at:'<circle cx="12" cy="12" r="4"/><path d="M16 8v5a3 3 0 0 0 6 0v-1a10 10 0 1 0-4 8"/>'
});
/* api(): support ETag/304 for cheap live polling */
api = async function(path, opts = {}) {
  const res = await fetch(path, {
    method: opts.method || 'GET',
    headers: { 'Content-Type': 'application/json',
      ...(state.token ? { Authorization: 'Bearer ' + state.token } : {}),
      ...(opts.etag ? { 'If-None-Match': opts.etag } : {}) },
    body: opts.body ? JSON.stringify(opts.body) : undefined
  });
  if (res.status === 304) return { notModified: true, etag: opts.etag };
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Something went wrong');
  data._etag = res.headers.get('etag');
  return data;
};
/* live polling with ETag */
let liveEtag = null;
startLive = function() {
  stopLive(); if (!state.token) return;
  const tick = async () => {
    try {
      const d = await api('/api/live?since=' + lastLiveTs, { etag: liveEtag });
      if (d.notModified) return;
      liveEtag = d._etag || liveEtag;
      lastLiveTs = d.serverTime || Date.now();
      const total = (d.unreadNotifications || 0) + (d.followRequests || 0);
      if (total !== state.unread || d.unreadMessages !== state.msgUnread) {
        state.unread = total; state.msgUnread = d.unreadMessages;
        const sn = $('#side-nav'); if (sn) sn.innerHTML = navButtons();
        const bn = $('#bottom-nav'); if (bn) bn.innerHTML = navButtons('bottom');
      }
    } catch (e) {}
  };
  tick(); liveTimer = setInterval(tick, 5000);
};
/* mentions linkify (after escaping) */
richText = function(text) {
  return esc(text)
    .replace(/#(\w+)/g, '<span class="tag" onclick="openHashtag(\'$1\')">#$1</span>')
    .replace(/@([a-z0-9_]{3,30})/gi, '<span class="tag" onclick="openProfile(\'$1\')">@$1</span>');
};
function skeletonCards(n = 3) {
  return Array.from({ length: n }, () => `<div class="post skeleton-card" aria-hidden="true">
    <div class="sk-row"><span class="sk sk-av"></span><span class="sk sk-line" style="width:38%"></span></div>
    <div class="sk sk-img"></div><div class="sk sk-line" style="width:82%"></div>
    <div class="sk sk-line" style="width:56%"></div></div>`).join('');
}
/* follow: private accounts -> Requested state */
toggleFollow = async function(id, btn) {
  try {
    const d = await api(`/api/users/${id}/follow`, { method: 'POST' });
    if (btn) {
      btn.textContent = d.following ? 'Following' : d.requested ? 'Requested' : 'Follow';
      btn.classList.toggle('following', d.following || d.requested);
    }
    toast(d.following ? 'Following. Their posts will appear in your Following feed.'
      : d.requested ? 'Follow request sent. They need to approve it first.' : 'Unfollowed.');
    loadSidebar();
    if (state.view === 'profile') renderProfile(state.profileUser);
  } catch (e) { toast(e.message); }
};
personRow = function(u) {
  return `<div class="person">
    <button onclick="openProfile('${esc(u.username)}')">${avWrap(u, 44)}</button>
    <div class="meta">
      <b><button onclick="openProfile('${esc(u.username)}')" style="font:inherit;text-align:left">${esc(u.name)}</button>${u.verified ? verifiedBadge : ''}${u.privateAccount ? ' 🔒' : ''}</b>
      <span>@${esc(u.username)} · ${u.followersCount} followers${u.suggestionReason ? ' · ' + esc(u.suggestionReason) : ''}</span>
    </div>
    ${u.isMe ? '' : `<button class="follow-btn ${u.isFollowing || u.followRequested ? 'following' : ''}" onclick="toggleFollow('${u.id}', this)">${u.isFollowing ? 'Following' : u.followRequested ? 'Requested' : 'Follow'}</button>`}
  </div>`;
};
/* report button on posts */
const _postCardV5 = postCard;
postCard = function(p, i = 0) {
  let html = _postCardV5(p, i);
  if (!p.isMine) {
    html = html.replace('<button class="act right-act',
      `<button class="act" title="Report post" onclick="reportContent('post','${p.id}')">${icon('flag')}</button><button class="act right-act`);
  }
  return html;
};
let _reportTarget = null;
function reportContent(targetType, targetId) {
  _reportTarget = { targetType, targetId };
  const reasons = [['spam','Spam'],['harassment','Harassment or bullying'],['hate','Hate speech'],['violence','Violence'],['nudity','Nudity'],['scam','Scam or fraud'],['other','Something else']];
  openOverlay(`<div class="modal"><h3>Report ${targetType}</h3>
   <p class="sub">The CIRCLE admin will review this. The other person will not know you reported them.</p>
   <div class="field"><label>Reason</label><select id="report-reason" class="select-input">
     ${reasons.map(([k, l]) => `<option value="${k}">${l}</option>`).join('')}</select></div>
   <div class="field"><label>Details (optional)</label><textarea id="report-detail" rows="3" maxlength="500" placeholder="Anything the admin should know?"></textarea></div>
   <div style="display:flex;gap:10px"><button class="btn btn-ghost" style="flex:1" onclick="closeOverlay()">Cancel</button>
   <button class="btn btn-accent" style="flex:1" onclick="submitReport()">Send report</button></div></div>`);
}
async function submitReport() {
  try {
    const d = await api('/api/reports', { method: 'POST', body: {
      ..._reportTarget, reason: $('#report-reason').value, detail: $('#report-detail').value.trim() } });
    closeOverlay(); toast(d.message || 'Report sent.');
  } catch (e) { toast(e.message); }
}
/* threaded comments with likes + replies + report */
let replyParent = {};
commentRow = function(c, postId, isReply) {
  return `<div class="comment ${isReply ? 'comment-reply' : ''}" id="comment-${c.id}">
    <button onclick="openProfile('${esc(c.author?.username || '')}')">${avatar(c.author, isReply ? 30 : 36)}</button>
    <div class="bubble">
      <b>${esc(c.author?.name || 'Unknown')}</b> <span style="color:var(--ink2);font-size:12.5px">@${esc(c.author?.username || '')}</span>
      <p>${richText(c.content)}</p>
      <div class="when">${timeAgo(c.createdAt)}
        · <button class="c-act ${c.likedByMe ? 'liked' : ''}" onclick="toggleCommentLike('${c.id}',this)">♥ <span>${c.likesCount || 0}</span></button>
        ${!isReply ? `· <button class="c-act" onclick="startReply('${postId}','${c.id}','${esc(c.author?.username || '')}')">Reply</button>` : ''}
        ${c.isMine ? `· <button class="c-act" style="color:#FF3B5C" onclick="deleteComment('${c.id}','${postId}')">Delete</button>`
                   : `· <button class="c-act" onclick="reportContent('comment','${c.id}')">Report</button>`}
      </div>
      <div class="replies" id="replies-${c.id}"></div>
    </div>
  </div>`;
};
function startReply(postId, commentId, username) {
  replyParent[postId] = commentId;
  const input = $('#comment-input-' + postId);
  if (input) { input.value = '@' + username + ' '; input.focus(); }
  toast('Replying to @' + username);
}
async function toggleCommentLike(id, btn) {
  try {
    const d = await api('/api/comments/' + id + '/like', { method: 'POST' });
    btn.classList.toggle('liked', d.liked);
    const sp = btn.querySelector('span'); if (sp) sp.textContent = d.likesCount;
  } catch (e) { toast(e.message); }
}
toggleComments = async function(id) {
  const box = $('#comments-' + id);
  if (!box) return;
  if (box.classList.contains('open')) { box.classList.remove('open'); return; }
  box.classList.add('open');
  box.innerHTML = '<p style="color:var(--ink2);font-size:14px">Loading comments…</p>';
  try {
    const { comments } = await api(`/api/posts/${id}/comments?limit=100`);
    const roots = comments.filter(c => !c.parentId);
    const replies = comments.filter(c => c.parentId);
    box.innerHTML = (roots.length ? roots.map(c => commentRow(c, id)).join('')
      : '<p style="color:var(--ink2);font-size:14px;padding:6px 0">No comments yet. Start the conversation.</p>') + `
      <form class="comment-form" onsubmit="submitComment(event,'${id}')">
        ${avatar(state.me, 36)}
        <input id="comment-input-${id}" placeholder="Write a comment… @mentions work" maxlength="500" required>
        <button class="btn btn-accent btn-sm" type="submit">Reply</button>
      </form>`;
    for (const r of replies) {
      const host = $('#replies-' + r.parentId);
      if (host) host.insertAdjacentHTML('beforeend', commentRow(r, id, true));
    }
  } catch (e) { box.innerHTML = `<p style="color:#FF3B5C;font-size:14px">${esc(e.message)}</p>`; }
};
submitComment = async function(e, postId) {
  e.preventDefault();
  const input = $('#comment-input-' + postId);
  try {
    const { comment, commentsCount } = await api(`/api/posts/${postId}/comments`, { method: 'POST',
      body: { content: input.value, parentId: replyParent[postId] || undefined } });
    const cc = $('#cc-' + postId); if (cc) cc.textContent = commentsCount;
    const box = $('#comments-' + postId);
    if (comment.parentId) {
      const host = $('#replies-' + comment.parentId);
      if (host) host.insertAdjacentHTML('beforeend', commentRow(comment, postId, true));
    } else {
      const form = box.querySelector('.comment-form');
      const empty = box.querySelector('p'); if (empty && empty.textContent.includes('No comments')) empty.remove();
      form.insertAdjacentHTML('beforebegin', commentRow(comment, postId));
    }
    replyParent[postId] = null;
    input.value = '';
  } catch (ex) { toast(ex.message); }
};
/* feed: skeletons + infinite scroll + pull-to-refresh */
let feedCursor = null, feedLoading = false, feedObserver = null;
renderFeed = async function() {
  const v = $('#view');
  v.innerHTML = `
   <div class="stories-wrap"><div class="stories-head"><b>Stories</b><span>Tap a ring to watch · + to add yours</span></div>
    <div class="stories" id="stories"><p style="color:var(--ink2);font-size:13px;padding:8px">Loading stories…</p></div></div>
   <div class="composer rise">
    <div class="row">${avWrap(state.me, 46)}
     <textarea id="composer-text" maxlength="1000" placeholder="What's happening, ${esc(state.me.name.split(' ')[0])}?" oninput="$('#char-count').textContent=this.value.length+' / 1000'"></textarea></div>
    <div id="composer-preview"></div>
    <div class="bar">
     <button class="tool" onclick="createPost()">${icon('image')} Photo post</button>
     <button class="tool" onclick="addStory()">${icon('plus')} Story</button>
     <button class="tool" onclick="addReel()">${icon('film')} Reel</button>
     <span class="char-count" id="char-count">0 / 1000</span>
     <button class="btn btn-accent btn-sm" id="post-btn" onclick="submitPost()">Share</button>
    </div></div>
   <div class="feed-tabs">
    <button class="${state.feedScope === 'all' ? 'on' : ''}" onclick="state.feedScope='all';renderFeed()">For you</button>
    <button class="${state.feedScope === 'following' ? 'on' : ''}" onclick="state.feedScope='following';renderFeed()">Following</button>
   </div><div style="height:16px"></div>
   <div id="feed-list">${skeletonCards(3)}</div>
   <div id="feed-sentinel"></div>`;
  loadStories();
  feedCursor = null;
  try {
    const d = await api('/api/feed?scope=' + state.feedScope + '&limit=10');
    feedCursor = d.nextCursor;
    const el = $('#feed-list');
    if (el) el.innerHTML = d.posts.length ? d.posts.map((p, i) => postCard(p, i)).join('')
      : `<div class="empty"><h3>Nothing here yet</h3><p>${state.feedScope === 'following' ? 'Follow people from Explore and their posts land here.' : 'Be the first to post something.'}</p></div>`;
    setupFeedScroll();
  } catch (e) { const el = $('#feed-list'); if (el) el.innerHTML = `<div class="empty"><h3>Could not load feed</h3><p>${esc(e.message)}</p></div>`; }
};
function setupFeedScroll() {
  const sentinel = $('#feed-sentinel');
  if (!sentinel || !feedCursor) return;
  sentinel.innerHTML = '<p style="text-align:center;color:var(--ink2);padding:14px">Loading more…</p>';
  if (feedObserver) feedObserver.disconnect();
  feedObserver = new IntersectionObserver(async entries => {
    if (!entries[0].isIntersecting || feedLoading || !feedCursor || state.view !== 'feed') return;
    feedLoading = true;
    try {
      const d = await api('/api/feed?scope=' + state.feedScope + '&limit=10&cursor=' + feedCursor);
      feedCursor = d.nextCursor;
      const el = $('#feed-list');
      if (el) el.insertAdjacentHTML('beforeend', d.posts.map((p, i) => postCard(p, i)).join(''));
      if (!feedCursor) { sentinel.innerHTML = '<p style="text-align:center;color:var(--ink2);padding:14px">You are all caught up 🎉</p>'; feedObserver.disconnect(); }
    } catch (e) { sentinel.innerHTML = ''; }
    feedLoading = false;
  }, { rootMargin: '600px' });
  feedObserver.observe(sentinel);
}
let ptrStartY = null;
document.addEventListener('touchstart', e => { if (window.scrollY <= 0) ptrStartY = e.touches[0].clientY; }, { passive: true });
document.addEventListener('touchend', e => {
  if (ptrStartY === null) return;
  const dy = e.changedTouches[0].clientY - ptrStartY;
  ptrStartY = null;
  if (dy > 90 && state.view === 'feed' && state.me) { toast('Refreshing feed…'); renderFeed(); }
}, { passive: true });
/* reels: full-screen snap + autoplay muted + pause offscreen + pagination */
let reelsCursor = null, reelsObserver = null;
renderReels = async function() {
  const v = $('#view');
  v.innerHTML = `<div class="page-head"><div><h2>Reels</h2><p>Short videos from your circle</p></div>
   <button class="btn btn-accent btn-sm" onclick="addReel()">${icon('plus', 15)} Reel</button></div>
   <div id="reels-list" class="reels-wrap reels-snap">${skeletonCards(1)}</div>
   <div id="reels-more" style="text-align:center;padding:12px"></div>`;
  try {
    const d = await api('/api/reels?limit=6');
    reelsCursor = d.nextCursor;
    const el = $('#reels-list');
    el.innerHTML = d.posts.length ? d.posts.map(p => reelCardHtml(p)).join('')
      : `<div class="empty"><h3>No reels yet</h3><p>Publish the first reel for your circle.</p></div>`;
    observeReels();
    const more = $('#reels-more');
    if (more) more.innerHTML = reelsCursor ? '<button class="btn btn-ghost btn-sm" onclick="loadMoreReels()">Load more reels</button>' : '';
  } catch (e) { const el = $('#reels-list'); if (el) el.innerHTML = `<div class="empty"><h3>Could not load reels</h3><p>${esc(e.message)}</p></div>`; }
};
function reelCardHtml(p) {
  return `<article class="reel-card" id="post-${p.id}">
    <video src="${esc(p.videoUrl)}" poster="${esc(p.imageUrl || '')}" playsinline loop muted preload="metadata" onclick="this.muted=!this.muted;toast(this.muted?'Muted':'Sound on')"></video>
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
     <small style="opacity:.85">♥ <span id="lc-${p.id}">${p.likesCount}</span> · 💬 <span id="cc-${p.id}">${p.commentsCount}</span> · ${timeAgo(p.createdAt)} · tap video for sound</small>
     <div class="comments" id="comments-${p.id}" style="background:rgba(10,14,20,.72);border-radius:16px;padding:12px"></div>
    </div></article>`;
}
function observeReels() {
  if (reelsObserver) reelsObserver.disconnect();
  reelsObserver = new IntersectionObserver(entries => {
    for (const en of entries) {
      const video = en.target.querySelector('video');
      if (!video) continue;
      if (en.intersectionRatio >= 0.6) video.play().catch(() => {});
      else video.pause();
    }
  }, { threshold: [0, 0.6] });
  document.querySelectorAll('.reel-card').forEach(c => reelsObserver.observe(c));
}
async function loadMoreReels() {
  if (!reelsCursor) return;
  try {
    const d = await api('/api/reels?limit=6&cursor=' + reelsCursor);
    reelsCursor = d.nextCursor;
    $('#reels-list').insertAdjacentHTML('beforeend', d.posts.map(p => reelCardHtml(p)).join(''));
    observeReels();
    $('#reels-more').innerHTML = reelsCursor ? '<button class="btn btn-ghost btn-sm" onclick="loadMoreReels()">Load more reels</button>' : '<p style="color:var(--ink2)">That is every reel 🎉</p>';
  } catch (e) { toast(e.message); }
}
/* notifications: follow requests + pagination */
let notifCursor = null;
renderNotifications = async function() {
  const v = $('#view');
  v.innerHTML = `<div class="page-head"><div><h2>Notifications</h2><p>Likes, comments, follows, mentions and messages</p></div>
   <button class="btn btn-ghost btn-sm" onclick="markAllRead()">Mark all read</button></div>
   <div id="follow-requests"></div><div id="notif-list">${skeletonCards(2)}</div>
   <div id="notif-more" style="text-align:center;padding:12px"></div>`;
  try {
    const { requests } = await api('/api/follow-requests');
    const fr = $('#follow-requests');
    if (fr && requests.length) {
      fr.innerHTML = `<div class="panel"><h3>Follow requests (${requests.length})</h3>` + requests.map(r => `
        <div class="person"><button onclick="openProfile('${esc(r.from.username)}')">${avWrap(r.from, 46)}</button>
         <div class="meta"><b>${esc(r.from.name)}</b><span>@${esc(r.from.username)} wants to follow you · ${timeAgo(r.createdAt)}</span></div>
         <button class="btn btn-accent btn-sm" onclick="answerFollowRequest('${r.id}',true,this)">Approve</button>
         <button class="btn btn-ghost btn-sm" onclick="answerFollowRequest('${r.id}',false,this)">Reject</button></div>`).join('') + '</div>';
    }
  } catch (e) {}
  try {
    const d = await api('/api/notifications?limit=30');
    notifCursor = d.nextCursor;
    $('#notif-list').innerHTML = d.notifications.length ? d.notifications.map(n => notifHtml(n)).join('')
      : `<div class="empty"><h3>All quiet</h3><p>When people like, comment, follow or message you, it shows up here.</p></div>`;
    $('#notif-more').innerHTML = notifCursor ? '<button class="btn btn-ghost btn-sm" onclick="loadMoreNotifs()">Load more</button>' : '';
  } catch (e) { $('#notif-list').innerHTML = `<div class="empty"><h3>Could not load</h3><p>${esc(e.message)}</p></div>`; }
};
function notifHtml(n) {
  const icons = { like: 'heart', comment: 'comment', follow: 'users', followRequest: 'lock', message: 'message', mention: 'at' };
  return `<div class="notif ${n.read ? '' : 'unread'}">
    <button onclick="openProfile('${esc(n.actor?.username || '')}')">${avWrap(n.actor, 46)}</button>
    <p><b>${esc(n.actor?.name || 'Someone')}</b> ${esc(n.text)} <span style="color:var(--accent);display:inline-flex;vertical-align:-3px">${icon(icons[n.type] || 'bell', 16)}</span></p>
    ${n.type === 'message' && n.actor ? `<button class="btn btn-accent btn-sm" onclick="openThread('${n.actor.id}')">Reply</button>` : ''}
    ${n.type === 'follow' && n.actor && !n.actor.isFollowing ? `<button class="follow-btn" onclick="toggleFollow('${n.actor.id}',this)">${n.actor.followRequested ? 'Requested' : 'Follow back'}</button>` : ''}
    <span class="when">${timeAgo(n.createdAt)}</span>${n.read ? '' : '<span class="dot"></span>'}
   </div>`;
}
async function loadMoreNotifs() {
  if (!notifCursor) return;
  try {
    const d = await api('/api/notifications?limit=30&cursor=' + notifCursor);
    notifCursor = d.nextCursor;
    $('#notif-list').insertAdjacentHTML('beforeend', d.notifications.map(n => notifHtml(n)).join(''));
    $('#notif-more').innerHTML = notifCursor ? '<button class="btn btn-ghost btn-sm" onclick="loadMoreNotifs()">Load more</button>' : '';
  } catch (e) { toast(e.message); }
}
async function answerFollowRequest(id, approve, btn) {
  try {
    await api('/api/follow-requests/' + id + (approve ? '/approve' : '/reject'), { method: 'POST' });
    toast(approve ? 'Follow request approved.' : 'Follow request rejected.');
    renderNotifications(); refreshUnread();
  } catch (e) { toast(e.message); }
}
/* profile: requested state, report user, mobile quick links, load more */
const _renderProfileV6 = renderProfile;
let profileCursor = null;
renderProfile = async function(username) {
  await _renderProfileV6(username);
  try {
    const d = await api('/api/users/' + encodeURIComponent(username) + '?limit=24');
    profileCursor = d.nextCursor;
    const u = d.user;
    document.querySelectorAll('.profile-actions .follow-btn').forEach(b => {
      if (u.followRequested && !u.isFollowing) { b.textContent = 'Requested'; b.classList.add('following'); }
    });
    const actions = $('.profile-actions');
    if (actions && u.isMe && !actions.querySelector('.quick-links')) {
      const span = document.createElement('span');
      span.className = 'quick-links';
      span.innerHTML = `<button class="btn btn-ghost btn-sm" onclick="go('bookmarks')">${icon('bookmark', 15)} Saved</button>
        <button class="btn btn-ghost btn-sm" onclick="go('notifications')">${icon('bell', 15)} Alerts</button>`;
      actions.appendChild(span);
    }
    if (actions && !u.isMe && !actions.querySelector('.report-user-btn')) {
      const b = document.createElement('button');
      b.className = 'icon-btn report-user-btn'; b.title = 'Report user'; b.innerHTML = icon('flag');
      b.onclick = () => reportContent('user', u.id);
      actions.appendChild(b);
    }
    const view = $('#view');
    if (view && profileCursor && !$('#profile-more')) {
      view.insertAdjacentHTML('beforeend',
        '<div id="profile-more" style="text-align:center;padding:14px"><button class="btn btn-ghost btn-sm" onclick="loadMoreProfile()">Load more posts</button></div>');
    }
  } catch (e) {}
};
async function loadMoreProfile() {
  if (!profileCursor) return;
  try {
    const d = await api('/api/users/' + encodeURIComponent(state.profileUser) + '?limit=24&cursor=' + profileCursor);
    profileCursor = d.nextCursor;
    const more = $('#profile-more');
    more.insertAdjacentHTML('beforebegin', d.posts.map((p, i) => postCard(p, i)).join(''));
    if (!profileCursor) more.innerHTML = '<p style="color:var(--ink2)">That is every post 🎉</p>';
  } catch (e) { toast(e.message); }
}
/* messages: photo, reactions, groups */
msgBubble = function(m) {
  const mine = m.fromId === state.me.id;
  let body;
  if (m.type === 'voice' && m.audioUrl) body = `<span class="voice-msg">${icon('mic', 16)}<audio controls preload="metadata" src="${esc(m.audioUrl)}"></audio>${m.duration ? `<b>${Math.round(m.duration)}s</b>` : ''}</span>`;
  else if (m.imageUrl) body = `<img class="msg-photo" src="${esc(m.imageUrl)}" alt="Photo message" loading="lazy">${m.text && m.text !== 'Photo' ? `<div>${esc(m.text)}</div>` : ''}`;
  else body = esc(m.text);
  const reactions = (m.reactions || []).length
    ? `<span class="msg-reactions">${m.reactions.map(r => esc(r.emoji)).join(' ')}</span>` : '';
  return `<div class="bubble-msg ${mine ? 'me' : ''}" data-mid="${m.id}">
    ${m.groupId && !mine && m.sender ? `<b class="msg-sender">@${esc(m.sender.username)}</b>` : ''}${body}${reactions}
    <small>${timeAgo(m.createdAt)}${mine && !m.groupId ? (m.read ? ' · Seen' : ' · Sent') : ''}
    <button class="react-btn" title="React" onclick="reactToMessage('${m.id}')">😊</button></small></div>`;
};
function reactToMessage(id) {
  openOverlay(`<div class="modal" style="text-align:center"><h3>React</h3>
   <div class="react-row">${['❤️','😂','😮','😢','👍','🔥'].map(e =>
     `<button onclick="sendReaction('${id}','${e}')">${e}</button>`).join('')}</div>
   <button class="btn btn-ghost" style="width:100%;margin-top:14px" onclick="closeOverlay()">Cancel</button></div>`);
}
async function sendReaction(id, emoji) {
  try {
    const { message } = await api('/api/message-items/' + id + '/react', { method: 'POST', body: { emoji } });
    closeOverlay();
    const el = document.querySelector(`[data-mid="${id}"]`);
    if (el) el.outerHTML = msgBubble(message);
  } catch (e) { toast(e.message); }
}
const _renderThreadV6 = renderThread;
renderThread = async function(userId) {
  await _renderThreadV6(userId);
  const form = $('.chat-form');
  if (form && userId && !form.querySelector('.photo-btn')) {
    const label = document.createElement('label');
    label.className = 'icon-btn photo-btn'; label.title = 'Send a photo'; label.style.cursor = 'pointer';
    label.innerHTML = icon('image') + `<input type="file" accept="image/*" class="file-input" onchange="sendPhotoMessage('${userId}',this)">`;
    form.insertBefore(label, form.querySelector('input'));
  }
};
async function sendPhotoMessage(userId, input) {
  const file = input.files && input.files[0];
  input.value = '';
  if (!file) return;
  try {
    const dataUrl = await compressImageFile(file, 1280);
    const { message } = await api('/api/messages/' + userId, { method: 'POST', body: { imageUrl: dataUrl } });
    const box = $('#thread-box');
    if (box) { const empty = box.querySelector('.empty'); if (empty) empty.remove();
      box.insertAdjacentHTML('beforeend', msgBubble(message));
      threadLastTs = Math.max(threadLastTs, new Date(message.createdAt).getTime());
      window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' }); }
    toast('Photo sent.');
  } catch (e) { toast(e.message); }
}
const _renderMessagesV6 = renderMessages;
renderMessages = async function() {
  await _renderMessagesV6();
  const head = $('.page-head');
  if (head && !head.querySelector('.group-btn')) {
    const b = document.createElement('button');
    b.className = 'btn btn-ghost btn-sm group-btn';
    b.innerHTML = icon('users', 15) + ' New group';
    b.onclick = newGroup;
    head.appendChild(b);
  }
  try {
    const { groups } = await api('/api/messages');
    const list = $('#chat-list');
    if (list && groups && groups.length) {
      list.insertAdjacentHTML('afterbegin', groups.map(g => `
       <button class="chat-row" onclick="openGroup('${g.id}')">
        <span class="av-fallback" style="width:52px;height:52px;background:var(--teal,#0F766E);font-size:19px">👥</span>
        <span class="meta"><b>${esc(g.name)}</b>
        <p>${g.last ? esc((g.last.sender ? '@' + g.last.sender.username + ': ' : '') + g.last.text) : g.members.length + ' members'}</p></span>
        ${g.unread ? `<span class="badge" style="display:inline-flex;background:var(--accent);color:#fff;border-radius:99px;min-width:21px;height:21px;align-items:center;justify-content:center;font-size:11px;font-weight:800;padding:0 6px">${g.unread}</span>` : ''}
       </button>`).join(''));
    }
  } catch (e) {}
};
async function newGroup() {
  openOverlay(`<div class="modal"><h3>New group chat</h3><p class="sub">Name your group and pick people.</p>
   <div class="field"><label>Group name</label><input id="group-name" maxlength="60" placeholder="e.g. Dev Circle"></div>
   <div id="group-members" style="max-height:300px;overflow:auto">Loading people…</div>
   <div style="display:flex;gap:10px;margin-top:14px"><button class="btn btn-ghost" style="flex:1" onclick="closeOverlay()">Cancel</button>
   <button class="btn btn-accent" style="flex:1" onclick="createGroup()">Create group</button></div></div>`);
  try {
    const { users } = await api('/api/users');
    $('#group-members').innerHTML = users.filter(u => !u.isMe).map(u => `
     <label class="person" style="cursor:pointer">${avatar(u, 40)}
      <span class="meta"><b>${esc(u.name)}</b><span>@${esc(u.username)}</span></span>
      <input type="checkbox" class="group-member" value="${u.id}" style="width:20px;height:20px"></label>`).join('');
  } catch (e) { $('#group-members').textContent = e.message; }
}
async function createGroup() {
  const name = $('#group-name').value.trim();
  const memberIds = [...document.querySelectorAll('.group-member:checked')].map(x => x.value);
  if (!name) return toast('Give your group a name.');
  if (!memberIds.length) return toast('Pick at least one person.');
  try {
    const { group } = await api('/api/groups', { method: 'POST', body: { name, memberIds } });
    closeOverlay(); toast('Group created.'); openGroup(group.id);
  } catch (e) { toast(e.message); }
}
function openGroup(id) { state.groupId = id; go('group'); }
async function renderGroupThread(groupId) {
  const v = $('#view');
  v.innerHTML = skeletonCards(1);
  try {
    const { group, messages } = await api('/api/groups/' + groupId + '/messages');
    v.innerHTML = `
     <div class="page-head"><div style="display:flex;gap:13px;align-items:center">
      <button class="icon-btn" onclick="go('messages')">←</button>
      <span class="av-fallback" style="width:50px;height:50px;background:var(--teal,#0F766E);font-size:18px">👥</span>
      <div><h2 style="font-size:23px">${esc(group.name)}</h2>
      <p>${group.members.map(m => '@' + esc(m.username)).join(' · ')}</p></div></div></div>
     <div class="thread" id="thread-box">
      ${messages.length ? messages.map(m => msgBubble(m)).join('') : '<div class="empty"><h3>Say hello 👋</h3><p>Start the group conversation below.</p></div>'}
     </div>
     <form class="chat-form" onsubmit="sendGroupMessage(event,'${group.id}')">
      <label class="icon-btn" title="Send a photo" style="cursor:pointer">${icon('image')}
       <input type="file" accept="image/*" class="file-input" onchange="sendGroupPhoto('${group.id}',this)"></label>
      <input id="chat-input" placeholder="Message ${esc(group.name)}…" maxlength="1000" autocomplete="off">
      <button class="btn btn-accent btn-sm" type="submit">${icon('send', 16)} Send</button>
     </form>`;
    window.scrollTo({ top: document.body.scrollHeight });
    refreshUnread();
    stopThreadPoll();
    threadTimer = setInterval(async () => {
      if (state.view !== 'group') return stopThreadPoll();
      try {
        const d = await api('/api/groups/' + groupId + '/messages');
        const box = $('#thread-box'); if (!box) return;
        const fresh = d.messages.filter(m => !box.querySelector(`[data-mid="${m.id}"]`));
        if (fresh.length) { const empty = box.querySelector('.empty'); if (empty) empty.remove();
          fresh.forEach(m => box.insertAdjacentHTML('beforeend', msgBubble(m)));
          window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' }); }
      } catch (e) {}
    }, 4000);
  } catch (e) { v.innerHTML = `<div class="empty"><h3>Group not found</h3><p>${esc(e.message)}</p></div>`; }
}
async function sendGroupMessage(e, groupId) {
  e.preventDefault();
  const input = $('#chat-input'); const text = input.value.trim();
  if (!text) return;
  input.value = '';
  try {
    const { message } = await api('/api/groups/' + groupId + '/messages', { method: 'POST', body: { text } });
    const box = $('#thread-box');
    const empty = box.querySelector('.empty'); if (empty) empty.remove();
    box.insertAdjacentHTML('beforeend', msgBubble(message));
    window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' });
  } catch (ex) { toast(ex.message); input.value = text; }
}
async function sendGroupPhoto(groupId, input) {
  const file = input.files && input.files[0];
  input.value = '';
  if (!file) return;
  try {
    const dataUrl = await compressImageFile(file, 1280);
    const { message } = await api('/api/groups/' + groupId + '/messages', { method: 'POST', body: { imageUrl: dataUrl } });
    const box = $('#thread-box');
    const empty = box.querySelector('.empty'); if (empty) empty.remove();
    box.insertAdjacentHTML('beforeend', msgBubble(message));
    window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' });
  } catch (e) { toast(e.message); }
}
const _goV6 = go;
go = function(view, keep) {
  if (view === 'group') {
    state.view = view;
    const sn = $('#side-nav'); if (sn) sn.innerHTML = navButtons();
    const bn = $('#bottom-nav'); if (bn) bn.innerHTML = navButtons('bottom');
    window.scrollTo({ top: 0 });
    renderGroupThread(state.groupId);
    return;
  }
  _goV6(view, keep);
};
/* story audience: everyone / close friends */
const _addStoryV6 = addStory;
addStory = function() {
  _addStoryV6();
  const modal = document.querySelector('.modal');
  if (modal && !$('#story-audience')) {
    const div = document.createElement('div');
    div.className = 'field';
    div.innerHTML = `<label>Who can see this story?</label>
      <select id="story-audience" class="select-input">
       <option value="everyone">Everyone who can see my profile</option>
       <option value="close">Close friends only</option></select>`;
    const captionField = $('#story-caption')?.closest('.field');
    if (captionField) captionField.after(div); else modal.appendChild(div);
  }
};
submitStory = async function() {
  const imageUrl = ($('#story-url') ? $('#story-url').value.trim() : '') || pickedPhoto;
  if (!imageUrl) return toast('Pick a photo for your story.');
  try {
    await api('/api/stories', { method: 'POST', body: {
      imageUrl, caption: $('#story-caption').value,
      filter: typeof storyFilter !== 'undefined' ? storyFilter : 'none',
      sticker: typeof storySticker !== 'undefined' ? storySticker : '',
      stickerText: ($('#story-sticker-text') || {}).value || '',
      audience: ($('#story-audience') || {}).value || 'everyone' } });
    closeOverlay(); toast('Story published for 24 hours.');
    if (state.view === 'feed') loadStories();
  } catch (e) { toast(e.message); }
};
/* admin: reports queue, suspend, audit */
let adminPostsCursor = null;
renderAdmin = async function() {
  const v = $('#view');
  v.innerHTML = `<div class="page-head"><div><h2>Admin dashboard</h2><p>Owner view — moderate CIRCLE</p></div></div>
   <div id="admin-body">${skeletonCards(2)}</div>`;
  try {
    const [{ stats }, { users }, postsPage, { reports }, { entries }] = await Promise.all([
      api('/api/admin/stats'), api('/api/admin/users'), api('/api/admin/posts?limit=20'),
      api('/api/admin/reports'), api('/api/admin/audit?limit=20')]);
    adminPostsCursor = postsPage.nextCursor;
    $('#admin-body').innerHTML = `
      <div class="stat-grid">
        <div class="stat-card"><b>${stats.users}</b><span>Users</span></div>
        <div class="stat-card"><b>${stats.posts}</b><span>Posts</span></div>
        <div class="stat-card"><b>${stats.comments}</b><span>Comments</span></div>
        <div class="stat-card"><b>${stats.likes}</b><span>Likes</span></div>
        <div class="stat-card"><b>${stats.openReports || 0}</b><span>Open reports</span></div>
        <div class="stat-card"><b>${stats.suspendedUsers || 0}</b><span>Suspended</span></div>
      </div>
      <div class="panel"><h3>Database</h3>
        <p style="font-size:14.5px;line-height:1.7;color:var(--ink2)">
          Mode: <span class="pill ${stats.permanent ? 'ok' : ''}">${esc(stats.dbMode)}</span>
          ${stats.permanent ? ' — permanent Postgres, row-level writes (no full-DB rewrite).'
            : ' — local JSON storage. Set DATABASE_URL in Vercel env for permanent production data.'}
          <br>New in last 24h: ${stats.newUsers24h} users · ${stats.newPosts24h} posts
          <br>Push notifications: ${stats.pushEnabled ? 'configured (VAPID)' : 'not configured — set VAPID env vars to enable'}</p></div>
      <div class="panel"><h3>Reports queue (${reports.length} open)</h3>
        ${reports.length ? reports.map(r => `
         <div class="report-row" id="report-${r.id}">
          <div class="meta"><b>${esc(r.targetType)} · ${esc(r.reason)}</b>
           <span>by @${esc(r.reporter?.username || '?')} · about @${esc(r.targetOwner?.username || '?')} · ${timeAgo(r.createdAt)}</span>
           ${r.snapshot ? `<p>“${esc(r.snapshot)}”</p>` : ''}${r.detail ? `<p>${esc(r.detail)}</p>` : ''}</div>
          <div class="report-actions">
           ${r.targetType !== 'user' ? `<button class="btn btn-ghost btn-sm" onclick="resolveReport('${r.id}','delete-content')">Delete content</button>` : ''}
           <button class="btn btn-ghost btn-sm" onclick="resolveReport('${r.id}','suspend-user')">Suspend user</button>
           <button class="btn btn-accent btn-sm" onclick="resolveReport('${r.id}','dismiss')">Dismiss</button>
          </div></div>`).join('')
        : '<p style="color:var(--ink2)">No open reports. Your circle is behaving 🎉</p>'}</div>
      <div class="panel" style="overflow-x:auto"><h3>Users (${users.length})</h3>
        <table class="admin-table"><thead><tr><th>User</th><th>Email</th><th>Posts</th><th>Followers</th><th>Role</th><th></th></tr></thead>
        <tbody>${users.map(u => `<tr>
          <td><div style="display:flex;align-items:center;gap:10px">${avatar(u, 36)}<span><b>${esc(u.name)}</b>${u.suspended ? ' <span class="pill" style="background:#FF3B5C;color:#fff">Suspended</span>' : ''}<br><span style="color:var(--ink2)">@${esc(u.username)}</span></span></div></td>
          <td>${esc(u.email || '')}</td><td>${u.postsCount}</td><td>${u.followersCount}</td>
          <td><span class="pill ${u.role === 'admin' ? 'admin' : ''}">${esc(u.role)}</span></td>
          <td>${u.role === 'admin' ? '' : `
            <button class="del-btn" onclick="adminSuspendUser('${u.id}','${esc(u.username)}',${u.suspended ? 'false' : 'true'})">${u.suspended ? 'Unsuspend' : 'Suspend'}</button>
            <button class="del-btn" onclick="adminDeleteUser('${u.id}','${esc(u.username)}')">Delete</button>`}</td>
        </tr>`).join('')}</tbody></table></div>
      <div class="panel"><h3>Moderation audit log</h3>
        ${entries.length ? entries.map(e => `<p style="font-size:14px;color:var(--ink2);padding:5px 0">
          <b style="color:var(--ink)">${esc(e.action)}</b> ${esc(e.detail)} · by @${esc(e.actor?.username || '?')} · ${timeAgo(e.createdAt)}</p>`).join('')
        : '<p style="color:var(--ink2)">No moderation actions yet.</p>'}</div>
      <h3 style="font-size:20px;font-weight:800;margin:24px 0 14px">All posts (${postsPage.total}) — moderate</h3>
      <div id="admin-posts">${postsPage.posts.map((p, i) => postCard(p, i)).join('')}</div>
      <div id="admin-posts-more" style="text-align:center;padding:12px">
        ${adminPostsCursor ? '<button class="btn btn-ghost btn-sm" onclick="loadMoreAdminPosts()">Load more posts</button>' : ''}</div>`;
  } catch (e) {
    $('#admin-body').innerHTML = `<div class="empty"><h3>Admin only</h3><p>${esc(e.message)}</p></div>`;
  }
};
async function loadMoreAdminPosts() {
  if (!adminPostsCursor) return;
  try {
    const d = await api('/api/admin/posts?limit=20&cursor=' + adminPostsCursor);
    adminPostsCursor = d.nextCursor;
    $('#admin-posts').insertAdjacentHTML('beforeend', d.posts.map((p, i) => postCard(p, i)).join(''));
    $('#admin-posts-more').innerHTML = adminPostsCursor
      ? '<button class="btn btn-ghost btn-sm" onclick="loadMoreAdminPosts()">Load more posts</button>' : '';
  } catch (e) { toast(e.message); }
}
async function resolveReport(id, action) {
  if (action !== 'dismiss' && !confirm('Apply "' + action.replace('-', ' ') + '" for this report?')) return;
  try {
    await api('/api/admin/reports/' + id + '/resolve', { method: 'POST', body: { action } });
    toast('Report resolved.'); renderAdmin();
  } catch (e) { toast(e.message); }
}
async function adminSuspendUser(id, username, suspend) {
  if (!confirm((suspend ? 'Suspend' : 'Unsuspend') + ' @' + username + '?')) return;
  try {
    await api('/api/admin/users/' + id + '/suspend', { method: 'POST', body: { suspended: suspend } });
    toast(suspend ? '@' + username + ' suspended.' : '@' + username + ' can log in again.');
    renderAdmin();
  } catch (e) { toast(e.message); }
}
/* settings extras: close friends, push, verification, sessions */
const _renderSettingsV6 = renderSettings;
renderSettings = async function() {
  await _renderSettingsV6();
  const body = $('#settings-body');
  if (!body || body.querySelector('.v6-settings')) return;
  const wrap = document.createElement('div');
  wrap.className = 'v6-settings';
  wrap.innerHTML = `
   <div class="settings-card"><h3>Close friends</h3>
    <p class="sub2">Stories you share with "Close friends only" are visible to just these people.</p>
    <div id="close-friends-list">Loading…</div>
    <button class="btn btn-accent btn-sm" style="margin-top:10px" onclick="saveCloseFriends()">Save close friends</button></div>
   <div class="settings-card"><h3>Push notifications</h3>
    <p class="sub2" id="push-status">Checking…</p>
    <button class="btn btn-ghost btn-sm" id="push-btn" onclick="enablePush()">Enable push on this device</button></div>
   <div class="settings-card"><h3>Email &amp; sessions</h3>
    <p class="sub2">${state.me.emailVerified === false
      ? 'Your email is not verified yet. Verify it so password resets reach you.'
      : 'Your email is verified ✓'}</p>
    ${state.me.emailVerified === false ? '<button class="btn btn-ghost btn-sm" onclick="resendVerification()">Resend verification email</button> ' : ''}
    <button class="btn btn-ghost btn-sm" onclick="logoutAllDevices()">Sign out all other devices</button></div>`;
  body.appendChild(wrap);
  try {
    const d = await api('/api/me/close-friends');
    const el = $('#close-friends-list');
    if (el) el.innerHTML = d.following.length ? d.following.map(u => `
      <label class="person" style="cursor:pointer">${avatar(u, 40)}
       <span class="meta"><b>${esc(u.name)}</b><span>@${esc(u.username)}</span></span>
       <input type="checkbox" class="close-friend" value="${u.id}" ${d.closeFriendIds.includes(u.id) ? 'checked' : ''} style="width:20px;height:20px"></label>`).join('')
      : '<p style="color:var(--ink2)">Follow people first, then add them here.</p>';
  } catch (e) {}
  try {
    const cfg = await api('/api/push/config');
    const st = $('#push-status'), btn = $('#push-btn');
    if (!cfg.enabled) {
      if (st) st.textContent = 'Push is not configured on the server yet (VAPID keys needed). In-app notifications still work.';
      if (btn) btn.disabled = true;
    } else if (st) st.textContent = 'Get notified about messages, likes and follows even when CIRCLE is closed.';
  } catch (e) {}
  /* email change needs current password: replace account form handler */
  const form = $('#account-form');
  if (form) {
    const clone = form.cloneNode(true);
    form.replaceWith(clone);
    clone.addEventListener('submit', async e => {
      e.preventDefault();
      const username = $('#s-username').value, email = $('#s-email').value.trim();
      const bodyObj = { username };
      if (email.toLowerCase() !== String(state.me.email || '').toLowerCase()) {
        const pw = prompt('Enter your current password to change your email. A verification link will be sent to the new address.');
        if (!pw) return;
        bodyObj.email = email; bodyObj.currentPassword = pw;
      }
      try {
        const d = await api('/api/me/settings', { method: 'PUT', body: bodyObj });
        state.me = d.user;
        toast(d.message || 'Account saved.');
        renderSettings();
      } catch (ex) { toast(ex.message); }
    });
  }
};
async function saveCloseFriends() {
  const userIds = [...document.querySelectorAll('.close-friend:checked')].map(x => x.value);
  try {
    await api('/api/me/close-friends', { method: 'PUT', body: { userIds } });
    toast('Close friends saved (' + userIds.length + ').');
  } catch (e) { toast(e.message); }
}
async function resendVerification() {
  try { const d = await api('/api/me/resend-verification', { method: 'POST' }); toast(d.message); }
  catch (e) { toast(e.message); }
}
async function logoutAllDevices() {
  if (!confirm('Sign out CIRCLE on every other device?')) return;
  try {
    const d = await api('/api/me/logout-all', { method: 'POST' });
    if (d.token) { state.token = d.token; localStorage.setItem('circle_token', d.token); }
    toast(d.message || 'Other devices signed out.');
  } catch (e) { toast(e.message); }
}
/* service worker + push subscribe */
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('/sw.js').catch(() => {});
}
function urlBase64ToUint8Array(base64String) {
  const padding = '='.repeat((4 - base64String.length % 4) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const raw = atob(base64);
  return Uint8Array.from([...raw].map(c => c.charCodeAt(0)));
}
async function enablePush() {
  try {
    const cfg = await api('/api/push/config');
    if (!cfg.enabled) return toast('Push is not configured on the server yet.');
    if (!('serviceWorker' in navigator) || !('PushManager' in window)) return toast('Push is not supported in this browser.');
    const perm = await Notification.requestPermission();
    if (perm !== 'granted') return toast('Notification permission was not granted.');
    const reg = await navigator.serviceWorker.ready;
    const sub = await reg.pushManager.subscribe({
      userVisibleOnly: true, applicationServerKey: urlBase64ToUint8Array(cfg.publicKey) });
    await api('/api/push/subscribe', { method: 'POST', body: { subscription: sub.toJSON() } });
    toast('Push notifications enabled on this device 🎉');
  } catch (e) { toast(e.message || 'Could not enable push.'); }
}
/* onboarding for new users */
let onboardingShown = false;
async function showOnboarding() {
  if (onboardingShown) return;
  onboardingShown = true;
  let interests = [], suggestions = [];
  try {
    const [a, b] = await Promise.all([api('/api/interests'), api('/api/suggestions')]);
    interests = a.interests; suggestions = b.users;
  } catch (e) {}
  openOverlay(`<div class="modal"><h3>Welcome to CIRCLE 🎉</h3>
   <p class="sub">Pick what you are into and follow a few people — your feed gets good fast.</p>
   <div class="field"><label>Your interests</label>
    <div class="chip-row" id="ob-interests">${interests.map(i =>
      `<button type="button" class="chip" onclick="this.classList.toggle('on')">${esc(i)}</button>`).join('')}</div></div>
   <div class="field"><label>Suggested people</label>
    <div id="ob-people">${suggestions.length ? suggestions.map(u => `
      <label class="person" style="cursor:pointer">${avatar(u, 42)}
       <span class="meta"><b>${esc(u.name)}${u.verified ? verifiedBadge : ''}</b>
       <span>@${esc(u.username)}${u.suggestionReason ? ' · ' + esc(u.suggestionReason) : ''}</span></span>
       <input type="checkbox" class="ob-follow" value="${u.id}" checked style="width:20px;height:20px"></label>`).join('')
      : '<p style="color:var(--ink2)">No suggestions yet.</p>'}</div></div>
   <div style="display:flex;gap:10px"><button class="btn btn-ghost" style="flex:1" onclick="finishOnboarding(true)">Skip</button>
   <button class="btn btn-accent" style="flex:1" onclick="finishOnboarding(false)">Done</button></div></div>`);
}
async function finishOnboarding(skip) {
  try {
    const interests = skip ? [] : [...document.querySelectorAll('#ob-interests .chip.on')].map(c => c.textContent.trim());
    const followIds = skip ? [] : [...document.querySelectorAll('.ob-follow:checked')].map(x => x.value);
    const d = await api('/api/me/onboarding', { method: 'POST', body: { interests, followIds } });
    state.me = d.user;
    closeOverlay();
    toast(skip ? 'Welcome to CIRCLE!' : 'You are all set. Enjoy your circle 🎉');
    renderFeed(); loadSidebar();
  } catch (e) { toast(e.message); }
}
const _renderAppV6 = renderApp;
renderApp = async function() {
  await _renderAppV6();
  const actions = document.querySelector('.mobile-actions');
  if (actions && !actions.querySelector('.saved-btn')) {
    const b = document.createElement('button');
    b.className = 'icon-btn saved-btn'; b.title = 'Saved posts'; b.innerHTML = icon('bookmark');
    b.onclick = () => go('bookmarks');
    actions.prepend(b);
  }
  if (state.me && state.me.onboarded === false) setTimeout(showOnboarding, 600);
  else if (state.me && state.me.emailVerified === false) {
    const view = $('#view');
    if (view && !$('#verify-banner')) {
      view.insertAdjacentHTML('beforebegin',
        `<div id="verify-banner" class="verify-banner">📧 Verify your email so password resets reach you.
         <button class="btn btn-accent btn-sm" onclick="resendVerification()">Resend link</button></div>`);
    }
  }
};
/* email verification link landing */
(async function verifyEmailLanding() {
  const token = new URLSearchParams(location.search).get('verifyEmail');
  if (!token) return;
  history.replaceState({}, '', location.pathname);
  try {
    const res = await fetch('/api/auth/verify-email', { method: 'POST',
      headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token }) });
    const d = await res.json().catch(() => ({}));
    toast(res.ok ? d.message : (d.error || 'Verification failed.'));
    if (res.ok && d.kind === 'change') { localStorage.removeItem('circle_token'); setTimeout(() => location.reload(), 1600); }
  } catch (e) { toast('Verification failed. Please try again.'); }
})();
