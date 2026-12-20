
/* ===== CIRCLE v4 overrides ===== */
Object.assign(ICONS,{
 gear:'<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M19.1 4.9 17 7M7 17l-2.1 2.1"/>',
 lock:'<rect width="18" height="11" x="3" y="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
 eye:'<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/>',
 moon:'<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>',
 sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
 edit:'<path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/>',
 dots:'<circle cx="12" cy="5" r="1.6" fill="currentColor"/><circle cx="12" cy="12" r="1.6" fill="currentColor"/><circle cx="12" cy="19" r="1.6" fill="currentColor"/>',
 grid:'<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>'
});
function currentTheme(){ return document.body.classList.contains('light')?'light':'dark'; }
function applyTheme(){ const t=localStorage.getItem('circle_theme')||(state.me&&state.me.settings&&state.me.settings.theme)||'dark';
 document.body.classList.toggle('light',t==='light'); localStorage.setItem('circle_theme',t);
 document.querySelector('meta[name=theme-color]')?.setAttribute('content',t==='light'?'#F7F7F5':'#05070A');
 document.querySelectorAll('.theme-toggle').forEach(b=>{b.innerHTML=icon(t==='light'?'moon':'sun');b.title=t==='light'?'Dark theme':'Light theme';b.setAttribute('aria-label',b.title);}); }
async function toggleTheme(){ const t=currentTheme()==='light'?'dark':'light'; localStorage.setItem('circle_theme',t);
 if(state.me){ state.me.settings={...(state.me.settings||{}),theme:t}; }
 applyTheme(); toast(t==='light'?'Light theme on':'Dark theme on');
 if(state.token){ try{ const d=await api('/api/me/settings',{method:'PUT',body:{theme:t}}); state.me=d.user; }catch(e){} }
 if(state.view==='settings'&&state.me) renderSettings(); }
function themeToggleBtn(){ return `<button class="theme-toggle" onclick="toggleTheme()" title="Theme" aria-label="Toggle theme">${icon(currentTheme()==='light'?'moon':'sun')}</button>`; }
function avWrap(u,size){ return `<span class="av-wrap">${avatar(u,size)}${u&&u.online?'<span class="online-dot"></span>':''}</span>`; }

/* nav + shell */
function navButtons(cls){
 if(cls==='bottom'){ let items=[['feed','home','Home'],['explore','compass','Explore'],['__create','plus','Create'],['reels','film','Reels'],['messages','message','Chats'],['profile','user','Profile']]; return items.map(([view,ic,label])=> view==='__create'?`<button class="create-fab" onclick="createMenu()">${icon(ic)}<span>${label}</span></button>`:`<button data-view="${view}" class="${state.view===view?'on':''}" onclick="go('${view}')">${icon(ic)}<span>${label}</span>${view==='messages'&&state.msgUnread?`<span class="badge">${state.msgUnread}</span>`:''}</button>`).join(''); }
 let items=[['feed','home','Home'],['explore','compass','Explore'],['reels','film','Reels'],['messages','message','Messages'],['notifications','bell','Notifications'],['bookmarks','bookmark','Saved'],['profile','user','Profile'],['settings','gear','Settings']];
 if(state.me&&state.me.role==='admin') items.push(['admin','shield','Admin']);
 return items.map(([view,ic,label])=>`<button data-view="${view}" class="${state.view===view?'on':''}" onclick="go('${view}')">${icon(ic)}<span>${label}</span>${view==='notifications'&&state.unread?`<span class="badge">${state.unread}</span>`:''}${view==='messages'&&state.msgUnread?`<span class="badge">${state.msgUnread}</span>`:''}</button>`).join('');
}
async function renderApp(){
 applyTheme();
 $('#app').innerHTML=`
 <div class="shell">
  <aside class="side">
   <div class="logo">${logoMark}<span class="logo-word">CIRCLE<small>SOCIAL, DONE RIGHT</small></span></div>
   <nav class="nav" id="side-nav">${navButtons()}</nav>
   <button class="btn create-btn" onclick="createMenu()">${icon('plus',18)} Create</button>
   <div class="side-user">${avWrap(state.me,44)}
    <div class="meta"><b>${esc(state.me.name)}</b><span>@${esc(state.me.username)}${state.me.role==='admin'?' · Admin':''}</span></div>
    ${themeToggleBtn()}
    <button class="icon-btn" title="Logout" onclick="logout()">${icon('logout')}</button>
   </div>
  </aside>
  <main class="main">
   <div class="mobile-top">
    <div class="logo" style="font-size:17px">${logoMark}<span class="logo-word">CIRCLE</span></div>
    <div class="mobile-actions">
     ${themeToggleBtn()}
     ${state.me&&state.me.role==='admin'?`<button class="icon-btn admin-top-btn" title="Admin" aria-label="Admin" onclick="go('admin')">${icon('shield')}</button>`:''}
     <button class="icon-btn" title="Notifications" aria-label="Notifications" onclick="go('notifications')">${icon('bell')}</button>
     <button class="icon-btn" title="Settings" aria-label="Settings" onclick="go('settings')">${icon('gear')}</button>
    </div>
   </div>
   <div id="view"></div>
  </main>
  <aside class="right">
   <div class="searchbox">${icon('search')}<input id="global-search" placeholder="Search people, posts, #tags" onkeydown="if(event.key==='Enter')doSearch(this.value)"></div>
   <div class="panel"><h3>Trending in CIRCLE</h3><div id="trending"><p style="color:var(--ink2);font-size:14px">Loading…</p></div></div>
   <div class="panel"><h3>Suggested for you</h3><div id="suggestions"><p style="color:var(--ink2);font-size:14px">Loading…</p></div></div>
   <p class="foot-note"><b>CIRCLE</b> — Social Media Platform<br>Developed by Haris Khan<br>CodeAlpha Full Stack Internship · Task 2</p>
  </aside>
 </div>
 <nav class="bottom-nav" id="bottom-nav">${navButtons('bottom')}</nav>`;
 loadSidebar(); refreshUnread(); startLive();
 go(state.view==='profile'&&state.profileUser?'profile':(state.view||'feed'),true);
}
function go(view,keep){
 state.view=view;
 const sn=$('#side-nav'); if(sn)sn.innerHTML=navButtons();
 const bn=$('#bottom-nav'); if(bn)bn.innerHTML=navButtons('bottom');
 if(view!=='thread') stopThreadPoll();
 window.scrollTo({top:0});
 if(view==='feed')renderFeed(); else if(view==='explore')renderExplore();
 else if(view==='notifications')renderNotifications(); else if(view==='bookmarks')renderBookmarks();
 else if(view==='profile')renderProfile(state.profileUser||state.me.username);
 else if(view==='admin')renderAdmin(); else if(view==='search')renderSearch();
 else if(view==='reels')renderReels(); else if(view==='messages')renderMessages();
 else if(view==='thread')renderThread(state.threadUser); else if(view==='settings')renderSettings();
}
function logout(){ stopLive(); state.token='';state.me=null;state.view='feed';localStorage.removeItem('circle_token');renderAuth('login');toast('Logged out. See you soon.'); }

/* live polling */
let liveTimer=null, threadTimer=null, lastLiveTs=Date.now();
function startLive(){ stopLive(); if(!state.token)return;
 const tick=async()=>{ try{ const d=await api('/api/live?since='+lastLiveTs); lastLiveTs=d.serverTime||Date.now();
   if(d.unreadNotifications!==state.unread||d.unreadMessages!==state.msgUnread){state.unread=d.unreadNotifications;state.msgUnread=d.unreadMessages;
     const sn=$('#side-nav');if(sn)sn.innerHTML=navButtons(); const bn=$('#bottom-nav');if(bn)bn.innerHTML=navButtons('bottom');}
 }catch(e){} };
 tick(); liveTimer=setInterval(tick,4000);
}
function stopLive(){ if(liveTimer)clearInterval(liveTimer); liveTimer=null; stopThreadPoll(); }
function stopThreadPoll(){ if(threadTimer)clearInterval(threadTimer); threadTimer=null; }

/* feed + stories */
async function renderFeed(){
 const v=$('#view');
 v.innerHTML=`
  <div class="stories-wrap"><div class="stories-head"><b>Stories</b><span>Tap a ring to watch · + to add yours</span></div>
   <div class="stories" id="stories"><p style="color:var(--ink2);font-size:13px;padding:8px">Loading stories…</p></div></div>
  <div class="composer rise">
   <div class="row">${avWrap(state.me,46)}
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
   <button class="${state.feedScope==='all'?'on':''}" onclick="state.feedScope='all';renderFeed()">For you</button>
   <button class="${state.feedScope==='following'?'on':''}" onclick="state.feedScope='following';renderFeed()">Following</button>
  </div><div style="height:16px"></div>
  <div id="feed-list"><p style="color:var(--ink2)">Loading posts…</p></div>`;
 loadStories();
 try{ const {posts}=await api('/api/feed?scope='+state.feedScope);
  const el=$('#feed-list'); if(el) el.innerHTML=posts.length?posts.map((p,i)=>postCard(p,i)).join('')
   :`<div class="empty"><h3>Nothing here yet</h3><p>${state.feedScope==='following'?'Follow people from Explore and their posts land here.':'Be the first to post something.'}</p></div>`;
 }catch(e){ const el=$('#feed-list'); if(el)el.innerHTML=`<div class="empty"><h3>Could not load feed</h3><p>${esc(e.message)}</p></div>`; }
}
async function loadStories(){
 try{ const {stories}=await api('/api/stories'); const el=$('#stories'); if(!el)return; window._stories=stories;
  const mine=stories.find(g=>g.author.id===state.me.id);
  el.innerHTML=`
   <button class="story add" onclick="addStory()"><div class="ring">${avatar(state.me,66)}<span class="plus">${icon('plus')}</span></div>
    <span>Your story</span><small>${mine?mine.items.length+' active':'Add story'}</small></button>`
   +stories.filter(g=>g.author.id!==state.me.id).map(g=>{const i=stories.indexOf(g);const seen=g.items.every(x=>x.viewedByMe);
     return `<button class="story ${seen?'seen':''}" onclick="viewStory(${i},0)"><div class="ring">${avatar(g.author,66)}</div>
      <span>${esc(g.author.name.split(' ')[0])}</span><small>${timeAgo(g.items[g.items.length-1].createdAt)}</small></button>`;}).join('')
   +(mine?`<button class="story" onclick="viewStory(${stories.indexOf(mine)},0)"><div class="ring">${avatar(mine.author,66)}</div><span>View yours</span><small>${mine.items.reduce((a,x)=>a+(x.viewsCount||0),0)} views</small></button>`:'');
 }catch(e){}
}
function postCard(p,i=0){
 const a=p.author||{};
 return `<article class="post rise" style="animation-delay:${Math.min(i*50,300)}ms" id="post-${p.id}">
  <div class="post-head">
   <button onclick="openProfile('${esc(a.username||'')}')">${avWrap(a,46)}</button>
   <div class="meta"><b><button onclick="openProfile('${esc(a.username||'')}')" style="font:inherit;text-align:left">${esc(a.name||'Unknown')}</button>${a.verified?verifiedBadge:''}
    <span style="font-weight:500">· ${timeAgo(p.createdAt)}</span></b>
    <span>@${esc(a.username||'')}${a.online?' · <span style="color:#22C55E;font-weight:700">Active now</span>':''}</span>
    ${p.location?`<span class="loc-line">${icon('pin',13)}${esc(p.location)}</span>`:''}</div>
   ${p.isMine||state.me.role==='admin'?`<button class="icon-btn" title="Edit post" onclick="editPost('${p.id}')">${icon('edit')}</button>
   <button class="icon-btn" title="Delete post" onclick="deletePost('${p.id}')">${icon('trash')}</button>`:''}
  </div>
  ${p.videoUrl?`<div class="post-img"><video src="${esc(p.videoUrl)}" poster="${esc(p.imageUrl||'')}" controls playsinline preload="metadata" style="width:100%;max-height:560px;background:#000"></video></div>`
   :p.imageUrl?`<div class="post-img"><img src="${esc(p.imageUrl)}" alt="Post photo" loading="lazy" ondblclick="doubleLike('${p.id}',this)"></div>`:''}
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
}
async function toggleLike(id,btn){
 try{ const {liked,likesCount}=await api(`/api/posts/${id}/like`,{method:'POST'});
  btn.classList.toggle('liked',liked); const lc=$('#lc-'+id); if(lc)lc.textContent=likesCount;
  const sp=btn.querySelector('span'); if(sp)sp.textContent=likesCount;
 }catch(e){toast(e.message);}
}
function editPost(id){
 const card=$('#post-'+id); const cap=card?card.querySelector('.post-caption'):null;
 const current=cap?cap.textContent.replace(/^\S+\s*/,''):'';
 openOverlay(`<div class="modal"><h3>Edit post</h3><p class="sub">Update your caption.</p>
  <div class="field"><label>Caption</label><textarea id="edit-caption" rows="4" maxlength="1000">${esc(current)}</textarea></div>
  <div style="display:flex;gap:10px"><button class="btn btn-ghost" style="flex:1" onclick="closeOverlay()">Cancel</button>
  <button class="btn btn-accent" style="flex:1" onclick="saveEditPost('${id}')">Save</button></div></div>`);
}
async function saveEditPost(id){
 try{ await api('/api/posts/'+id,{method:'PUT',body:{content:$('#edit-caption').value}});
  closeOverlay(); toast('Post updated.'); go(state.view==='profile'?'profile':'feed');
 }catch(e){toast(e.message);}
}

/* create post (IG flow) */
function createMenu(){
 openOverlay(`<div class="modal"><h3>Create</h3><p class="sub">Share something with your circle.</p>
  <div class="create-grid">
   <button onclick="createPost()">${icon('image')}Post</button>
   <button onclick="addStory()">${icon('plus')}Story</button>
   <button onclick="addReel()">${icon('film')}Reel</button>
  </div><button class="btn btn-ghost" style="width:100%;margin-top:16px" onclick="closeOverlay()">Cancel</button></div>`);
}
function createPost(){
 pickedPhoto='';
 openOverlay(`<div class="modal"><h3>Create post</h3><p class="sub">Choose a photo, write a caption, share it with your circle.</p>
  <div class="create-preview" id="create-preview"><span>${icon('image',34)}<br>Your photo preview</span></div>
  <div class="choice-row">
   <label class="btn btn-ghost btn-sm" style="cursor:pointer">${icon('upload',15)} Upload photo
    <input type="file" accept="image/*" class="file-input" onchange="handleUpload(this,d=>{pickedPhoto=d;updCreatePreview()})"></label>
   <button onclick="document.getElementById('sample-row').classList.toggle('hidden')">Sample photos</button>
  </div>
  <div class="photo-grid hidden" id="sample-row">${PHOTOS.map(url=>`<button onclick="pickedPhoto='${url}';updCreatePreview()"><img src="${url}" alt="Sample" loading="lazy"></button>`).join('')}</div>
  <div class="field"><label>Caption</label><textarea id="create-caption" rows="3" maxlength="1000" placeholder="Write a caption… #hashtags work"></textarea></div>
  <div class="field"><label>Location (optional)</label><input id="create-location" maxlength="80" placeholder="e.g. Quetta, Pakistan"></div>
  <div class="field"><label>Or image URL</label><input id="create-url" placeholder="https://…" oninput="pickedPhoto=this.value.trim();updCreatePreview()"></div>
  <div style="display:flex;gap:10px"><button class="btn btn-ghost" style="flex:1" onclick="closeOverlay()">Cancel</button>
  <button class="btn btn-accent" style="flex:1" id="create-share" onclick="submitCreatePost()">Share post</button></div></div>`);
}
function updCreatePreview(){ const el=$('#create-preview'); if(el&&pickedPhoto)el.innerHTML=`<img src="${esc(pickedPhoto)}" alt="Post preview">`; }
async function submitCreatePost(){
 const caption=$('#create-caption').value.trim();
 if(!caption&&!pickedPhoto)return toast('Add a photo or write a caption first.');
 const btn=$('#create-share'); btn.textContent='Sharing…'; btn.disabled=true;
 try{ await api('/api/posts',{method:'POST',body:{content:caption,imageUrl:pickedPhoto,location:$('#create-location').value.trim()}});
  closeOverlay(); toast('Post shared with your circle.'); state.feedScope='all'; go('feed');
 }catch(e){toast(e.message);btn.textContent='Share post';btn.disabled=false;}
}

/* stories create + viewer */
function addStory(){
 pickedPhoto='';
 openOverlay(`<div class="modal"><h3>Add to your story</h3><p class="sub">Vertical photo, caption on top. Stories stay live for 24 hours.</p>
  <div class="create-preview story-preview" id="story-preview"><span>${icon('image',34)}<br>9:16 story preview</span><div class="cap-overlay" id="story-cap-overlay"></div></div>
  <div class="choice-row">
   <label class="btn btn-ghost btn-sm" style="cursor:pointer">${icon('upload',15)} Upload photo
    <input type="file" accept="image/*" class="file-input" onchange="handleUpload(this,d=>{pickedPhoto=d;updStoryPreview()},1080)"></label>
   <button onclick="document.getElementById('story-samples').classList.toggle('hidden')">Sample photos</button>
  </div>
  <div class="photo-grid hidden" id="story-samples">${PHOTOS.map(url=>`<button onclick="pickedPhoto='${url}';updStoryPreview()"><img src="${url}" alt="Sample" loading="lazy"></button>`).join('')}</div>
  <div class="field"><label>Caption on story</label><input id="story-caption" maxlength="80" placeholder="e.g. Studio day ✨" oninput="const o=$('#story-cap-overlay');if(o)o.textContent=this.value"></div>
  <div class="field"><label>Or image URL</label><input id="story-url" placeholder="https://…" oninput="pickedPhoto=this.value.trim();updStoryPreview()"></div>
  <div style="display:flex;gap:10px"><button class="btn btn-ghost" style="flex:1" onclick="closeOverlay()">Cancel</button>
  <button class="btn btn-accent" style="flex:1" onclick="submitStory()">Publish story</button></div></div>`);
}
function updStoryPreview(){ const el=$('#story-preview'); if(!el||!pickedPhoto)return;
 const cap=($('#story-caption')||{}).value||'';
 el.innerHTML=`<img src="${esc(pickedPhoto)}" alt="Story preview"><div class="cap-overlay" id="story-cap-overlay">${esc(cap)}</div>`; }
async function submitStory(){
 const imageUrl=($('#story-url')?$('#story-url').value.trim():'')||pickedPhoto;
 if(!imageUrl)return toast('Pick a photo for your story.');
 try{ await api('/api/stories',{method:'POST',body:{imageUrl,caption:$('#story-caption').value}});
  closeOverlay(); toast('Story published for 24 hours.'); if(state.view==='feed')loadStories();
 }catch(e){toast(e.message);}
}
function viewStory(groupIdx,itemIdx){
 const groups=window._stories||[]; const group=groups[groupIdx]; if(!group)return;
 const item=group.items[itemIdx];
 if(!item){ if(itemIdx<0){ if(groupIdx>0)return viewStory(groupIdx-1,groups[groupIdx-1].items.length-1); return viewStory(0,0); }
  if(groupIdx+1<groups.length)return viewStory(groupIdx+1,0); closeOverlay(); if(state.view==='feed')loadStories(); return; }
 api('/api/stories/'+item.id+'/view',{method:'POST'}).catch(()=>{});
 const mine=group.author.id===state.me.id;
 openOverlay(`<div class="story-viewer">
  <img src="${esc(item.imageUrl)}" alt="Story by ${esc(group.author.name)}">
  <div class="shade"></div>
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
}
async function likeStory(id,btn){ try{ const d=await api('/api/stories/'+id+'/like',{method:'POST'});
 btn.style.color=d.liked?'#FF3B5C':'#fff'; toast(d.liked?'Story liked ♥':'Like removed'); }catch(e){toast(e.message);} }
async function deleteStory(id){ if(!confirm('Delete this story?'))return;
 try{ await api('/api/stories/'+id,{method:'DELETE'}); clearTimeout(storyTimer); closeOverlay(); toast('Story deleted.'); loadStories(); }catch(e){toast(e.message);} }

/* explore / notifications */
let exploreTab='all';
async function renderExplore(){
 const v=$('#view');
 v.innerHTML=`<div class="page-head"><div><h2>Explore</h2><p>Discover people, posts and reels</p></div></div>
  <div class="searchbox" style="margin-bottom:16px">${icon('search')}<input placeholder="Search people, posts, #tags" oninput="clearTimeout(window._st);window._st=setTimeout(()=>{if(this.value.trim())doSearch(this.value)},650)" onkeydown="if(event.key==='Enter')doSearch(this.value)"></div>
  <div class="explore-tabs">${[['all','All'],['people','People'],['photos','Photos'],['reels','Reels']].map(([k,l])=>`<button class="${exploreTab===k?'on':''}" onclick="exploreTab='${k}';renderExplore()">${l}</button>`).join('')}</div>
  <div id="explore-body"><p style="color:var(--ink2)">Loading…</p></div>`;
 try{ const [{users},{posts}]=await Promise.all([api('/api/users'),api('/api/feed?scope=all')]);
  window._explorePosts=posts;
  const grid=list=>`<div class="explore-grid">${list.map(p=>`<button onclick="openExplorePost('${p.id}')"><img src="${esc(p.imageUrl||PHOTOS[0])}" alt="Explore" loading="lazy"><span class="cap">${p.type==='reel'?'▶ Reel · ':''}@${esc(p.author?.username||'')} · ♥ ${p.likesCount}</span></button>`).join('')||'<p style="color:var(--ink2)">Nothing here yet.</p>'}</div><div id="explore-post" style="margin-top:18px"></div>`;
  let html='';
  if(exploreTab==='people') html=`<div class="panel"><h3>People on CIRCLE</h3>${users.map(u=>personRow(u)).join('')}</div>`;
  else if(exploreTab==='photos') html=grid(posts.filter(p=>p.imageUrl&&p.type!=='reel'));
  else if(exploreTab==='reels') html=grid(posts.filter(p=>p.type==='reel'));
  else html=`<div class="panel"><h3>Suggested people</h3>${users.slice(0,5).map(u=>personRow(u)).join('')}</div>${grid(posts.filter(p=>p.imageUrl||p.videoUrl))}`;
  const el=$('#explore-body'); if(el)el.innerHTML=html;
 }catch(e){ const el=$('#explore-body'); if(el)el.innerHTML=`<div class="empty"><h3>Could not load</h3><p>${esc(e.message)}</p></div>`; }
}
async function renderNotifications(){
 const v=$('#view');
 v.innerHTML=`<div class="page-head"><div><h2>Notifications</h2><p>Likes, comments, follows and messages</p></div>
  <button class="btn btn-ghost btn-sm" onclick="markAllRead()">Mark all read</button></div>
  <div id="notif-list"><p style="color:var(--ink2)">Loading…</p></div>`;
 try{ const {notifications}=await api('/api/notifications');
  const icons={like:'heart',comment:'comment',follow:'users',message:'message'};
  $('#notif-list').innerHTML=notifications.length?notifications.map(n=>`
   <div class="notif ${n.read?'':'unread'}">
    <button onclick="openProfile('${esc(n.actor?.username||'')}')">${avWrap(n.actor,46)}</button>
    <p><b>${esc(n.actor?.name||'Someone')}</b> ${esc(n.text)} <span style="color:var(--accent);display:inline-flex;vertical-align:-3px">${icon(icons[n.type]||'bell',16)}</span></p>
    ${n.type==='message'&&n.actor?`<button class="btn btn-accent btn-sm" onclick="openThread('${n.actor.id}')">Reply</button>`:''}
    ${n.type==='follow'&&n.actor&&!n.actor.isFollowing?`<button class="follow-btn" onclick="toggleFollow('${n.actor.id}',this)">Follow back</button>`:''}
    <span class="when">${timeAgo(n.createdAt)}</span>${n.read?'':'<span class="dot"></span>'}
   </div>`).join('')
   :`<div class="empty"><h3>All quiet</h3><p>When people like, comment, follow or message you, it shows up here.</p></div>`;
 }catch(e){ $('#notif-list').innerHTML=`<div class="empty"><h3>Could not load</h3><p>${esc(e.message)}</p></div>`; }
}

/* profile */
async function renderProfile(username){
 const v=$('#view'); v.innerHTML='<p style="color:var(--ink2)">Loading profile…</p>';
 try{ const {user:u,posts,followers,following,privateLocked}=await api('/api/users/'+encodeURIComponent(username));
  state.profileUser=u.username; window._profileLists={followers,following};
  const joined=new Date(u.createdAt).toLocaleDateString('en-GB',{month:'long',year:'numeric'});
  const photoPosts=posts.filter(p=>p.imageUrl);
  v.innerHTML=`
  <div class="profile-card rise">
   <div class="cover"><img src="${esc(u.coverUrl||PHOTOS[6])}" alt="Cover"></div>
   <div class="profile-body">
    <div class="profile-top">${avWrap(u,104)}
     <div class="profile-actions">
     ${u.isMe?`<button class="btn btn-ghost btn-sm" onclick="editProfile()">${icon('pen',15)} Edit profile</button>
              <button class="btn btn-ghost btn-sm" onclick="go('settings')">${icon('gear',15)} Settings</button>`
      :`<button class="btn btn-ghost btn-sm" onclick="openThread('${u.id}')">${icon('message',15)} Message</button>
        <button class="follow-btn ${u.isFollowing?'following':''}" style="padding:11px 24px;font-size:14px" onclick="toggleFollow('${u.id}',this)">${u.isFollowing?'Following':'Follow'}</button>
        <button class="icon-btn" title="Block / unblock" onclick="toggleBlock('${u.id}','${esc(u.username)}')">${icon('lock')}</button>`}
     </div></div>
    <h2>${esc(u.name)}${u.verified?verifiedBadge:''}${u.role==='admin'?' <span class="pill admin">Admin</span>':''}${u.privateAccount?' <span class="pill">🔒 Private</span>':''}</h2>
    <p class="handle">@${esc(u.username)}${u.online?' · <span style="color:#22C55E;font-weight:700">Active now</span>':''}</p>
    ${u.bio?`<p class="bio">${esc(u.bio)}</p>`:''}
    <div class="profile-meta">
     ${u.location?`<span>${icon('pin')}${esc(u.location)}</span>`:''}
     ${u.website?`<span>${icon('link')}<a href="${esc(u.website)}" target="_blank" rel="noopener">${esc(u.website.replace(/^https?:\/\//,''))}</a></span>`:''}
     <span>${icon('calendar')}Joined ${joined}</span>
    </div>
    <div class="profile-stats">
     <button><b>${u.postsCount}</b>Posts</button>
     <button onclick="showPeople('followers')"><b>${u.followersCount}</b>Followers</button>
     <button onclick="showPeople('following')"><b>${u.followingCount}</b>Following</button>
    </div>
    ${photoPosts.length?`<div class="hl-row">${photoPosts.slice(0,8).map(p=>`<button class="hl" onclick="document.getElementById('post-${p.id}')?.scrollIntoView({behavior:'smooth'})"><div class="ring"><img src="${esc(p.imageUrl)}" alt="Highlight" loading="lazy"></div><span>${p.type==='reel'?'Reel':'Post'} · ♥ ${p.likesCount}</span></button>`).join('')}</div>`:''}
   </div></div>
  ${privateLocked?`<div class="empty"><h3>🔒 This account is private</h3><p>Follow @${esc(u.username)} to see their posts and stories.</p></div>`
   :`<h3 style="font-size:19px;font-weight:800;margin:6px 0 14px;display:flex;gap:8px;align-items:center">${icon('grid',19)} ${u.isMe?'Your posts':'Posts'}</h3>
     ${photoPosts.length?`<div class="explore-grid" style="margin-bottom:20px">${photoPosts.map(p=>`<button onclick="document.getElementById('post-${p.id}')?.scrollIntoView({behavior:'smooth'})"><img src="${esc(p.imageUrl)}" alt="Profile post" loading="lazy"><span class="cap">${p.type==='reel'?'▶ Reel · ':''}♥ ${p.likesCount} · 💬 ${p.commentsCount}</span></button>`).join('')}</div>`:''}
     ${posts.length?posts.map((p,i)=>postCard(p,i)).join(''):`<div class="empty"><h3>No posts yet</h3><p>${u.isMe?'Share your first post with Create.':esc(u.name.split(' ')[0])+' has not posted yet.'}</p></div>`}`}`;
 }catch(e){ v.innerHTML=`<div class="empty"><h3>Profile not found</h3><p>${esc(e.message)}</p></div>`; }
}
async function toggleBlock(id,username){
 if(!confirm('Block or unblock @'+username+'? Blocked users cannot see your posts or message you.'))return;
 try{ const d=await api('/api/users/'+id+'/block',{method:'POST'});
  toast(d.blocked?'@'+username+' blocked.':'@'+username+' unblocked.'); go('explore');
 }catch(e){toast(e.message);}
}

/* reels */
async function renderReels(){
 const v=$('#view');
 v.innerHTML=`<div class="page-head"><div><h2>Reels</h2><p>Short videos from your circle</p></div>
  <button class="btn btn-accent btn-sm" onclick="addReel()">${icon('plus',15)} Reel</button></div>
  <div id="reels-list" class="reels-wrap"><p style="color:var(--ink2)">Loading reels…</p></div>`;
 try{ const {posts}=await api('/api/reels');
  $('#reels-list').innerHTML=posts.length?posts.map(p=>`
   <article class="reel-card" id="post-${p.id}">
    <video src="${esc(p.videoUrl)}" poster="${esc(p.imageUrl||'')}" controls playsinline loop preload="metadata"></video>
    <div class="reel-actions">
     <button class="${p.likedByMe?'liked':''}" title="Like" onclick="toggleLike('${p.id}',this)">${icon('heart')}</button>
     <button title="Comments" onclick="reelComments('${p.id}')">${icon('comment')}</button>
     <button title="Share" onclick="sharePost('${p.id}')">${icon('send')}</button>
     <button class="${p.bookmarkedByMe?'saved':''}" title="Save" onclick="toggleBookmark('${p.id}',this)">${icon('bookmark')}</button>
    </div>
    <div class="reel-ui">
     <div style="display:flex;gap:10px;align-items:center;margin-bottom:9px">${avatar(p.author,40)}<b>@${esc(p.author?.username||'')}</b>${p.author?.verified?verifiedBadge:''}
      ${p.author&&!p.author.isMe&&!p.author.isFollowing?`<button class="follow-btn" onclick="toggleFollow('${p.author.id}',this)">Follow</button>`:''}</div>
     <p style="line-height:1.55">${richText(p.content||'')}</p>
     <small style="opacity:.85">♥ <span id="lc-${p.id}">${p.likesCount}</span> · 💬 ${p.commentsCount} · ${timeAgo(p.createdAt)}</small>
     <div class="comments" id="comments-${p.id}" style="background:rgba(10,14,20,.72);border-radius:16px;padding:12px"></div>
    </div></article>`).join('')
   :`<div class="empty"><h3>No reels yet</h3><p>Publish the first reel for your circle.</p></div>`;
 }catch(e){ $('#reels-list').innerHTML=`<div class="empty"><h3>Could not load reels</h3><p>${esc(e.message)}</p></div>`; }
}
function reelComments(id){ const box=$('#comments-'+id); if(box&&!box.classList.contains('open'))toggleComments(id);
 else if(box)box.classList.remove('open'); }

/* messages live */
async function renderMessages(){
 const v=$('#view');
 v.innerHTML=`<div class="page-head"><div><h2>Messages</h2><p><span class="live-pill"><i></i> Live</span> Chat with anyone on CIRCLE</p></div>
  <button class="btn btn-accent btn-sm" onclick="newMessage()">${icon('pen',15)} New</button></div>
  <div id="chat-list" class="chat-list"><p style="color:var(--ink2)">Loading chats…</p></div>`;
 const load=async()=>{ try{ const {conversations}=await api('/api/messages'); const el=$('#chat-list'); if(!el||state.view!=='messages')return;
   el.innerHTML=conversations.length?conversations.map(c=>`
    <button class="chat-row" onclick="openThread('${c.user.id}')">${avWrap(c.user,52)}
     <span class="meta"><b>${esc(c.user.name)} ${c.user.verified?verifiedBadge:''}</b>
     <p>${c.last.fromId===state.me.id?'You: ':''}${esc(c.last.text)}</p></span>
     <span style="text-align:right"><small style="color:var(--ink2)">${timeAgo(c.last.createdAt)}</small>
     ${c.unread?`<br><span class="badge" style="display:inline-flex;background:var(--accent);color:#fff;border-radius:99px;min-width:21px;height:21px;align-items:center;justify-content:center;font-size:11px;font-weight:800;padding:0 6px;margin-top:6px">${c.unread}</span>`:''}</span>
    </button>`).join('')
    :`<div class="empty"><h3>No chats yet</h3><p>Tap New and message someone in your circle.</p></div>`;
  }catch(e){} };
 load(); stopThreadPoll(); threadTimer=setInterval(load,5000);
}
let threadLastTs=0;
async function renderThread(userId){
 const v=$('#view'); if(!userId)return renderMessages();
 v.innerHTML='<p style="color:var(--ink2)">Loading chat…</p>';
 try{ const {user,messages}=await api('/api/messages/'+userId);
  threadLastTs=messages.length?new Date(messages[messages.length-1].createdAt).getTime():0;
  v.innerHTML=`
   <div class="page-head"><div style="display:flex;gap:13px;align-items:center">
    <button class="icon-btn" onclick="go('messages')">←</button>${avWrap(user,50)}
    <div><h2 style="font-size:23px">${esc(user.name)}</h2>
    <p id="thread-status">${user.online?'<span style="color:#22C55E;font-weight:700">Active now</span>':'@'+esc(user.username)}</p></div></div>
    <button class="btn btn-ghost btn-sm" onclick="openProfile('${esc(user.username)}')">Profile</button></div>
   <div class="thread" id="thread-box">
    ${messages.length?messages.map(m=>msgBubble(m)).join(''):'<div class="empty"><h3>Say hello 👋</h3><p>Start the conversation below. Messages arrive live.</p></div>'}
   </div>
   <form class="chat-form" onsubmit="sendMessage(event,'${user.id}')">
    <input id="chat-input" placeholder="Message ${esc(user.name.split(' ')[0])}…" maxlength="1000" autocomplete="off"
      oninput="typingPing('${user.id}')">
    <button class="btn btn-accent btn-sm" type="submit">${icon('send',16)} Send</button>
   </form>`;
  window.scrollTo({top:document.body.scrollHeight});
  refreshUnread(); startThreadPoll(user);
 }catch(e){ v.innerHTML=`<div class="empty"><h3>Chat not found</h3><p>${esc(e.message)}</p></div>`; }
}
function msgBubble(m){ return `<div class="bubble-msg ${m.fromId===state.me.id?'me':''}" data-mid="${m.id}">${esc(m.text)}<small>${timeAgo(m.createdAt)}${m.fromId===state.me.id?(m.read?' · Seen':' · Sent'):''}</small></div>`; }
let typingSent=0;
function typingPing(userId){ const n=Date.now(); if(n-typingSent<2500)return; typingSent=n;
 api('/api/messages/'+userId+'/typing',{method:'POST'}).catch(()=>{}); }
function startThreadPoll(user){
 stopThreadPoll();
 threadTimer=setInterval(async()=>{
  if(state.view!=='thread')return stopThreadPoll();
  try{ const d=await api('/api/live?thread='+user.id+'&since='+threadLastTs);
   const box=$('#thread-box'); if(!box)return;
   const fresh=(d.threadMessages||[]).filter(m=>!box.querySelector(`[data-mid="${m.id}"]`));
   if(fresh.length){ const empty=box.querySelector('.empty'); if(empty)empty.remove();
    fresh.forEach(m=>{ box.insertAdjacentHTML('beforeend',msgBubble(m));
      threadLastTs=Math.max(threadLastTs,new Date(m.createdAt).getTime()); });
    api('/api/messages/'+user.id).catch(()=>{}); // mark read
    window.scrollTo({top:document.body.scrollHeight,behavior:'smooth'}); refreshUnread();
   }
   let tEl=$('#typing-indicator');
   if(d.typing&&!tEl)box.insertAdjacentHTML('beforeend','<div class="bubble-msg typing-dots" id="typing-indicator"><i></i><i></i><i></i></div>');
   if(!d.typing&&tEl)tEl.remove();
   const st=$('#thread-status');
   if(st)st.innerHTML=d.typing?'<span style="color:var(--teal);font-weight:700">typing…</span>'
     :(d.otherOnline?'<span style="color:#22C55E;font-weight:700">Active now</span>':'@'+esc(user.username));
  }catch(e){}
 },2000);
}
async function sendMessage(e,userId){
 e.preventDefault();
 const input=$('#chat-input'); const text=input.value.trim(); if(!text)return;
 input.value='';
 const box=$('#thread-box'); const empty=box.querySelector('.empty'); if(empty)empty.remove();
 const tempId='temp'+Date.now();
 box.insertAdjacentHTML('beforeend',`<div class="bubble-msg me" data-mid="${tempId}" style="opacity:.65">${esc(text)}<small>Sending…</small></div>`);
 window.scrollTo({top:document.body.scrollHeight,behavior:'smooth'});
 try{ const {message}=await api('/api/messages/'+userId,{method:'POST',body:{text}});
  const el=box.querySelector(`[data-mid="${tempId}"]`);
  if(el)el.outerHTML=msgBubble(message);
  threadLastTs=Math.max(threadLastTs,new Date(message.createdAt).getTime());
 }catch(ex){ const el=box.querySelector(`[data-mid="${tempId}"]`); if(el)el.remove(); toast(ex.message); input.value=text; }
}

/* settings */
async function renderSettings(){
 const v=$('#view');
 v.innerHTML=`<div class="page-head"><div><h2>Settings</h2><p>Your account, privacy and preferences</p></div></div>
  <div id="settings-body"><p style="color:var(--ink2)">Loading settings…</p></div>`;
 try{ const {settings:st,user}=await api('/api/me/settings'); state.me=user; window._settings=st;
  const sw=(key,val,label,desc)=>`<div class="set-row"><div><b>${label}</b><span>${desc}</span></div>
   <button class="switch ${val?'on':''}" onclick="saveSetting('${key}',${!val},this)" aria-label="${label}"></button></div>`;
  const seg=(key,val,opts)=>`<div class="seg">${opts.map(([k,l])=>`<button class="${val===k?'on':''}" onclick="saveSetting('${key}','${k}')">${l}</button>`).join('')}</div>`;
  $('#settings-body').innerHTML=`
  ${user.role==='admin'?`<div class="settings-card admin-entry-card"><div class="admin-entry-icon">${icon('shield',22)}</div>
   <div class="admin-entry-copy"><h3>Admin dashboard</h3><p class="sub2">Moderate users, posts and reports, and check CIRCLE stats.</p></div>
   <button class="btn btn-accent btn-sm admin-entry-btn" onclick="go('admin')">Open admin</button></div>`:''}
  <div class="settings-card"><h3>Profile</h3><p class="sub2">How people see you on CIRCLE.</p>
   <div style="display:flex;gap:14px;align-items:center;margin-bottom:16px">${avWrap(user,64)}
    <div><b style="font-size:17px">${esc(user.name)}</b><br><span style="color:var(--ink2)">@${esc(user.username)} · ${esc(user.email||'')}</span></div>
    <button class="btn btn-ghost btn-sm" style="margin-left:auto" onclick="editProfile()">${icon('pen',15)} Edit profile</button></div>
   <form id="account-form">
    <div class="field"><label>Username</label><input id="s-username" value="${esc(user.username)}" maxlength="30"></div>
    <div class="field"><label>Email</label><input id="s-email" type="email" value="${esc(user.email||'')}"></div>
    <button class="btn btn-accent btn-sm" type="submit">Save account</button>
   </form></div>
  <div class="settings-card"><h3>Privacy</h3><p class="sub2">Control who can see and contact you.</p>
   ${sw('privateAccount',st.privateAccount,'Private account','Only followers can see your posts and stories')}
   ${sw('showOnline',st.showOnline,'Show active status','Let people see when you are online')}
   <div class="set-row"><div><b>Who can message you</b><span>Choose who can start a chat with you</span></div>
    ${seg('allowMessages',st.allowMessages,[['everyone','Everyone'],['followers','Following'],['nobody','Nobody']])}</div>
   <div class="set-row"><div><b>Blocked users</b><span>${(st.blockedUserIds||[]).length} blocked — manage from their profile</span></div>
    <button class="btn btn-ghost btn-sm" onclick="go('explore')">Find people</button></div>
  </div>
  <div class="settings-card"><h3>Notifications</h3><p class="sub2">Choose what CIRCLE notifies you about.</p>
   ${sw('notifications.like',st.notifications.like,'Likes','When someone likes your post')}
   ${sw('notifications.comment',st.notifications.comment,'Comments','When someone comments on your post')}
   ${sw('notifications.follow',st.notifications.follow,'New followers','When someone follows you')}
   ${sw('notifications.message',st.notifications.message,'Messages','When someone sends you a message')}
  </div>
  <div class="settings-card"><h3>Appearance</h3><p class="sub2">Make CIRCLE yours.</p>
   <div class="set-row"><div><b>Theme</b><span>Dark is CIRCLE signature, light is clean and bright</span></div>
    ${seg('theme',st.theme,[['dark','🌙 Dark'],['light','☀️ Light']])}</div>
  </div>
  <div class="settings-card"><h3>Password</h3><p class="sub2">Change your account password.</p>
   <form id="password-form">
    <div class="field"><label>Current password</label><input id="p-current" type="password" required></div>
    <div class="field"><label>New password</label><input id="p-new" type="password" required minlength="8"></div>
    <button class="btn btn-accent btn-sm" type="submit">Change password</button>
   </form></div>
  <div class="settings-card"><h3>Session</h3><p class="sub2">Signed in as @${esc(user.username)}.</p>
   <button class="btn btn-ghost btn-sm" onclick="logout()">${icon('logout',15)} Log out</button></div>
  ${user.role!=='admin'?`<div class="settings-card danger-zone"><h3 style="color:#FF3B5C">Delete account</h3>
   <p class="sub2">Permanently delete your account, posts, stories and messages. This cannot be undone.</p>
   <form id="delete-form"><div class="field"><label>Enter password to confirm</label><input id="d-pass" type="password" required></div>
   <button class="btn btn-sm" style="background:#FF3B5C;color:#fff" type="submit">Delete my account</button></form></div>`:''}`;
  $('#account-form').addEventListener('submit',async e=>{e.preventDefault();
   try{ const d=await api('/api/me/settings',{method:'PUT',body:{username:$('#s-username').value,email:$('#s-email').value}});
    state.me=d.user; toast('Account saved.'); renderSettings();
   }catch(ex){toast(ex.message);} });
  $('#password-form').addEventListener('submit',async e=>{e.preventDefault();
   try{ const _pd=await api('/api/me/password',{method:'POST',body:{currentPassword:$('#p-current').value,newPassword:$('#p-new').value}}); if(_pd.token){state.token=_pd.token;localStorage.setItem('circle_token',_pd.token);}
    toast('Password changed.'); e.target.reset();
   }catch(ex){toast(ex.message);} });
  const df=$('#delete-form');
  if(df)df.addEventListener('submit',async e=>{e.preventDefault();
   if(!confirm('Delete your CIRCLE account permanently?'))return;
   try{ await api('/api/me',{method:'DELETE',body:{password:$('#d-pass').value}});
    toast('Account deleted.'); logout();
   }catch(ex){toast(ex.message);} });
 }catch(e){ $('#settings-body').innerHTML=`<div class="empty"><h3>Could not load settings</h3><p>${esc(e.message)}</p></div>`; }
}
async function saveSetting(key,value,btn){
 try{ let body={};
  if(key.startsWith('notifications.')){ body.notifications={}; body.notifications[key.split('.')[1]]=value; }
  else body[key]=value;
  const d=await api('/api/me/settings',{method:'PUT',body});
  state.me=d.user; window._settings=d.settings;
  if(key==='theme'){ localStorage.setItem('circle_theme',value); applyTheme(); renderSettings(); }
  else if(btn){ btn.classList.toggle('on',!!value); btn.setAttribute('onclick',`saveSetting('${key}',${!value},this)`); }
  else renderSettings();
  toast('Setting saved.');
 }catch(e){toast(e.message);}
}

/* v5: theme toggle on auth screen too */
const _renderAuthV4 = renderAuth;
renderAuth = function(mode){ _renderAuthV4(mode); applyTheme();
 const wrap=document.querySelector('.auth-wrap');
 if(wrap && !wrap.querySelector('.auth-theme')){ const d=document.createElement('div'); d.className='auth-theme'; d.innerHTML=themeToggleBtn(); wrap.appendChild(d); applyTheme(); } };
applyTheme();
