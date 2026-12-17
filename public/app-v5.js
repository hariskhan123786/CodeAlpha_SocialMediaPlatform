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
    <input type="file" accept="image/*" multiple class="hidden" onchange="handleGalleryPhotos(this)"></label>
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
    <input type="file" accept="image/*" class="hidden" onchange="handleUpload(this,d=>{pickedPhoto=d;updStoryPreview()},1080)"></label>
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
    <input type="file" accept="video/*" class="hidden" onchange="handleGalleryVideo(this)"></label>
   <label class="btn btn-ghost btn-sm" style="cursor:pointer">${icon('image',15)} Cover photo
    <input type="file" accept="image/*" class="hidden" onchange="handleUpload(this,d=>{pickedPhoto=d;toast('Cover ready.')},900)"></label>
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
   <input type="file" accept="image/*" class="hidden" onchange="handleUpload(this,d=>{hlDraft[${i}].coverUrl=d;drawHlEditor()},600)"></label>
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
