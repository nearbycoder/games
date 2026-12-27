(() => {
  'use strict';

  const $ = (s, el = document) => el.querySelector(s);
  const all = (s, el = document) => Array.from(el.querySelectorAll(s));
  const data = JSON.parse($('#catalogue').textContent);
  const viewer = $('#viewer'), view = $('#view'), theme = $('#theme');
  const pieces = all('[data-piece]'), cards = all('.game'), filters = all('[data-filter]');
  const icon = name => '<svg class="icon" aria-hidden="true"><use href="#i-'+name+'"/></svg>';
  const esc = value => String(value).replace(/[<>&"']/g, c => ({'<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;',"'":'&#39;'}[c]));
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const prefix = 'nearby.one-more-upgrade.1.';
  const read = key => { try { return localStorage.getItem(prefix + key); } catch { return null; } };
  const write = (key, value) => { try { localStorage.setItem(prefix + key, String(value)); } catch { /* Session memory is enough. */ } };
  let discovered = Number(read('found')) & 255;
  let tour = 0, windTour = 0, last = 8, selected = -1, mode = '', previousFocus, restoreMusic = false;
  let still = 0, voice = null, activeSound = null, queue = null;
  let timer = 0, reelTime = 0, selectionTimer = 0, focusReturn = false;
  let chosen = 'All games', effects = read('effects') !== '0', pageBefore = '', backTrail = false;
  const sounds = new Map();
  const activeMask = () => cards.reduce((n,c,i) => c.hidden ? n : n | (1 << i), 0);
  const pop = mask => pieces.reduce((n,_,i) => n + ((mask >>> i) & 1), 0);
  const available = () => data.filter((_,index) => !cards[index].hidden);
  // Keep the collection navigable on readers without WebAssembly. All eight games require it.
  let box = {
    box_light: (mask,i) => i>=0 && i<8 ? mask | (1<<i) : mask,
    box_count: pop,
    box_pick(mask, seen, bag, previous, ticket) {
      let choices = (mask & ~seen & ~bag) || (mask & ~bag) || (mask & ~seen) || mask;
      if (pop(choices)>1) choices &= ~(1<<previous);
      const indexes = pieces.map((_,i) => i).filter(i => choices & (1<<i));
      return indexes[ticket % indexes.length] ?? 8;
    }
  };
  if (typeof WebAssembly !== 'undefined' && location.protocol !== 'file:') {
    fetch('assets/musicbox.wasm').then(r => {
      if (!r.ok) throw Error('Unreachable');
      return r.arrayBuffer();
    }).then(b => WebAssembly.instantiate(b,{})).then(({instance}) => {
      const exports = instance.exports;
      exports.__wasm_call_ctors?.();
      if (exports.box_count(255) === 8) {
        box = exports;
        document.documentElement.dataset.box = 'blood';
        displayStamps();
      }
    }).catch(() => { document.documentElement.dataset.box = 'basic'; });
  }

  function tell(text, ms=2700) {
    clearTimeout(timer);
    $('#toast').textContent='';
    const node = viewer.open ? $('.status-msg',viewer) || view.appendChild(Object.assign(document.createElement('div'),{className:'status-msg'})) : $('#toast');
    node.setAttribute('role','status');
    node.textContent = text;
    timer = setTimeout(() => { node.textContent=''; },ms);
  }
  function playFX(name,volume=.6) {
    if (!effects || document.hidden || !$('#theme').paused || $('video:not([hidden])',viewer) || (voice && !voice.paused)) return;
    if(!sounds.has(name)) sounds.set(name, new Audio('assets/'+name+'.mp3'));
    const audio = sounds.get(name);
    if(activeSound && activeSound!==audio)activeSound.pause();
    audio.currentTime = 0;
    audio.volume = volume;
    activeSound = audio;
    audio.play().catch(()=>{});
  }
  function setMusic(on) {
    $('#music').setAttribute('aria-pressed',String(on));
    $('#music').title=(on?'Pause':'Play')+' the music box';
  }
  function pauseMusic() { theme.pause(); setMusic(false); }
  async function playMusic() {
    activeSound?.pause();
    if(theme.ended) theme.currentTime=0;
    theme.volume=.7;
    try { await theme.play(); setMusic(!theme.paused); }
    catch(e) { if(e.name!=='AbortError') tell('Press the music note again to start the tune.'); setMusic(false); }
  }
  $('#music').addEventListener('click',() => theme.paused ? playMusic() : pauseMusic());
  theme.addEventListener('ended',() => setMusic(false));
  theme.addEventListener('pause',() => setMusic(false));
  theme.addEventListener('play',() => setMusic(true));
  theme.addEventListener('timeupdate',() => {
    if(!theme.paused && Math.floor(theme.currentTime*1.5) !== reelTime) {
      reelTime=Math.floor(theme.currentTime*1.5);
      const a = data[(reelTime*3+2)%8].area;
      scatter(a[0],a[1],3);
    }
  });
  function scatter(x,y,n=12) {
    if(motion.matches || document.hidden) return;
    const layer=$('#lights');
    for(let i=0;i<n;i++){
      const obj=document.createElement('i');
      obj.className='glint spark';
      const theta = i/n*2*Math.PI + Math.random()*.28, r=22+Math.random()*58;
      obj.style.cssText='left:'+x+'%;top:'+y+'%;--size:'+(1.2+Math.random()*2.7)+'%;--dx:'+Math.round(r*Math.cos(theta))+'px;--dy:'+Math.round(r*Math.sin(theta)-30)+'px;--life:'+(0.44+Math.random()*.38)+'s';
      layer.append(obj);obj.addEventListener('animationend',()=>obj.remove(),{once:true});
      setTimeout(()=>obj.remove(),1100);
    }
  }
  for(const [i,[x,y]] of [[11,17],[69.6,8.3],[85.8,19],[48.9,7.8],[57,19.5],[48.8,54.7],[16.2,67.3],[89.5,71.4],[64,85.1],[28,24.6]].entries()){
    const s = document.createElement('i');
    s.className='glint';s.style.cssText='left:'+x+'%;top:'+y+'%;--delay:-'+(i*.62)+'s;--size:'+(i%3===0?4:2.9)+'%';
    $('#lights').append(s);
  }
  function displayStamps(){
    const n=box.box_count(discovered);
    for(const [i,star] of all('.toy-stars .icon').entries()) star.classList.toggle('lit',!!(discovered & (1<<i)));
    $('#hint').textContent = n===8?'Open your gift':n?n+' of 8 toys found':'Find the eight toys';
    $('#discover').setAttribute('aria-label',$('#hint').textContent+(n===8?'. All eight toys found.':n?'':'. 0 of 8 found.'));
    for(const [i,el] of pieces.entries()) el.setAttribute('aria-label',data[i].toy+'. Explore '+data[i].title+(discovered & (1<<i)?'. Found.':''));
  }
  function find(i){
    const old=discovered;
    discovered=box.box_light(discovered,i);
    write('found',discovered);
    displayStamps();
    return old!==discovered;
  }
  function visibleIndices(){return cards.map((_,i)=>i).filter(i=>!cards[i].hidden);}
  function filterBy(next) {
    chosen=next;
    filters.forEach(b=>b.setAttribute('aria-pressed',String(next===b.dataset.filter)));
    cards.forEach(c=>c.hidden=next!=='All games'&&next!==c.dataset.mood);
    const items=available();
    const amount=items.reduce((n,g)=>n+(g.upgradeCount||80),0);
    $('#shelf-note').textContent=(items.length===8?'Eight':items.length)+' games · '+amount+' upgrades · Touch, keyboard, mouse and gamepad';
  }
  filters.forEach(b=>b.addEventListener('click',()=>{filterBy(b.dataset.filter);playFX('tick');}));
  window.addEventListener('storage',e=>{if(e.key===prefix+'found'){discovered|=Number(e.newValue)&255;displayStamps();}});
  function stopPending(){
    clearTimeout(selectionTimer);
    pieces.forEach(el=>el.classList.remove('targeted'));
    $('#toast').textContent='';
  }
  function chooseToy(fromKey){
    stopPending();
    const mask=fromKey?255:activeMask();
    // Shuffling the shelf must never make an undiscovered toy disappear.
    let bag=fromKey?windTour:tour;
    if((bag&mask)===mask) bag &= ~mask;
    const i=box.box_pick(mask,fromKey?discovered:0,bag,last,Math.floor(Math.random()*16777216));
    if(i>=8)return;
    if(fromKey)windTour=box.box_light(bag,i);else tour=box.box_light(bag,i);
    last=i;
    if(fromKey) {
      playFX('key');
      scatter(90.7,72);
      pieces[i].classList.add('targeted');
      const [x,y]=data[i].area;
      scatter(x,y,16);
      selectionTimer=setTimeout(()=>openGame(i,'overview',true),motion.matches?0:600);
    } else {
      playFX('pick');openGame(i,'overview',false);
    }
  }
  $('#key').addEventListener('click',()=>chooseToy(true));
  $('#random').addEventListener('click',()=>chooseToy(false));
  pieces.forEach((p,i)=>p.addEventListener('click',()=>{
    const [x,y]=data[i].area;scatter(x,y);
    openGame(i,'overview',true);
  }));
  all('[data-open]').forEach(a=>a.addEventListener('click',e=>{
    if(e.shiftKey||e.altKey||e.metaKey||e.ctrlKey||e.button>0)return;
    e.preventDefault();openGame(Number(a.dataset.open),'overview');
  }));
  all('[data-trailer]').forEach(b=>b.addEventListener('click',()=>openGame(Number(b.dataset.trailer),'trailer')));
  $('#discover').addEventListener('click',treasures);
  $('#highlights').addEventListener('click',()=>showCollection(true));
  $('#help').addEventListener('click',help);
  displayStamps();

  function cleanMedia() {
    queue=null;
    if(voice) { voice.pause();voice.removeAttribute('src');voice.load();voice=null; }
    activeSound?.pause();
    all('video',view).forEach(video=>{video.pause();video.removeAttribute('src');video.replaceChildren();video.load();});
  }
  function show(name, section, position='', canShare=false){
    stopPending();cleanMedia();
    const wasOpen=viewer.open;
    if(!wasOpen){
      previousFocus=document.activeElement;
      restoreMusic=!theme.paused;
      pauseMusic();
    }
    $('#section-name').textContent=section;
    $('#position').textContent=position;
    $('#share').hidden=!canShare;
    viewer.setAttribute('aria-label',name);
    view.replaceChildren();
    if(!wasOpen)viewer.showModal();
    viewer.scrollTop=0;
    $('#close').focus({preventScroll:true});
  }
  function route(hash,open){
    const to=location.pathname+location.search+(hash?'#'+hash:'');
    if(open&&!backTrail){
      pageBefore=location.pathname+location.search+location.hash;
      try{history.pushState({boxPanel:true,previous:pageBefore},'',to);backTrail=true;}catch{}
    }else{
      try{history.replaceState({boxPanel:backTrail,previous:pageBefore},'',to);}catch{}
    }
  }
  function closePanel(fromHistory=false){
    stopPending();
    if(!viewer.open)return;
    cleanMedia();viewer.close();view.replaceChildren();
    mode='';selected=-1;
    const goBack=backTrail;
    backTrail=false;
    if(!fromHistory){
      if(goBack)history.back();
      else if(hashPage(location.hash))route('',false);
    }
    if(restoreMusic&&!document.hidden)playMusic();
    restoreMusic=false;
    if(previousFocus?.isConnected && previousFocus!==document.body) previousFocus.focus({preventScroll:true});
    if(focusReturn){
      focusReturn=false;
      requestAnimationFrame(()=>scatter(51,65,19));
    }
  }
  $('#close').addEventListener('click',()=>closePanel());
  viewer.addEventListener('cancel',e=>{e.preventDefault();closePanel();});
  viewer.addEventListener('click',e=>{if(e.target===viewer){const b=viewer.getBoundingClientRect();if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)closePanel();}});
  $('#share').addEventListener('click',async()=>{
    try{await navigator.clipboard.writeText(location.href);tell('Link copied.');}
    catch{let input=$('#copybox',view);if(!input){input=document.createElement('input');input.id='copybox';input.type='url';input.readOnly=true;input.setAttribute('aria-label','Copy link');view.prepend(input);}input.value=location.href;input.focus();input.select();}
  });
  function hashPage(hash){
    const str=hash.replace(/^#/,'');
    if(str==='trailer'||str==='toys'||str==='about') return {special:str};
    const [slug,sub]=str.split('/');
    const i=data.findIndex(g=>g.slug===slug);
    return i<0?null:{i,tab:['trailer','gallery'].includes(sub)?sub:'overview'};
  }
  function syncPage(){
    const state=hashPage(location.hash);
    if(!state){if(viewer.open)closePanel(true);return;}
    backTrail=!!history.state?.boxPanel;
    pageBefore=history.state?.previous||'';
    if(state.special==='toys')treasures(true);
    else if(state.special==='about')help(true);
    else if(state.special==='trailer')showCollection(false,true);
    else openGame(state.i,state.tab,false,true);
  }
  window.addEventListener('popstate',syncPage);

  function videoPlayer(src,poster,captions,label,autoplay){
    const player=document.createElement('video');
    player.controls=true;player.playsInline=true;player.preload='metadata';player.crossOrigin='anonymous';
    player.setAttribute('aria-label',label);if(poster)player.poster=poster;
    if(captions) {
      const track=document.createElement('track');track.kind='captions';track.label='English';track.srclang='en';track.src=captions;track.default=true;player.append(track);
    }
    player.addEventListener('play',()=>{voice?.pause();pauseMusic();activeSound?.pause();});
    player.addEventListener('error',()=>{if(player.isConnected&&player.hasAttribute('src'))tell('Playback unavailable. Use the direct video link.',4000)});
    $('#screen').append(player);player.src=src;
    if(autoplay&&!document.hidden)player.play().catch(err=>{
      if(err.name==='NotAllowedError'&&player.isConnected)tell('Press play to start the film.');
    });
    return player;
  }
  function go(delta){
    if(selected<0)return;
    let subset=queue||visibleIndices();
    if(!subset.includes(selected))subset=data.map((_,i)=>i);
    const idx=(subset.indexOf(selected)+delta+subset.length)%subset.length;
    openGame(subset[idx],mode,false,false,queue);
  }
  function openGame(i,tab='overview',found=false,historyOnly=false,sequence=null){
    if(!Number.isInteger(i)||i<0||i>=data.length)return;
    const wasOpen=viewer.open;
    selected=i;mode=tab;still=0;
    const g=data[i];last=i;
    const shots=g.stills || [g.cover];
    show(g.title,'Game preview',String(i+1).padStart(2,'0')+' / 08',true);
    if(tab==='trailer'&&sequence?.includes(i))queue=sequence;
    if(!historyOnly)route(g.slug+(mode==='overview'?'':'/'+mode),!wasOpen);
    const earned=found&&find(i);
    const bonus=earned&&discovered===255;
    view.style.setProperty('--tint',g.color);
    const preferVideo=mode==='trailer';
    const mediaTabs=[['overview','Overview'],['trailer','Trailer'],['gallery','Screenshots']];
    view.innerHTML=`
      <div class="screen" id="screen"></div>
      <div class="details">
       <div class="media-keys" role="group" aria-label="Preview format">${mediaTabs.map(([k,t])=>'<button data-choice="'+k+'" aria-pressed="'+(mode===k)+'">'+t+'</button>').join('')}</div>
       <div class="feature-line">
        <div><p class="category">${esc(g.genre)} / ${g.upgradeCount||'80+'} upgrades</p><h2 id="feature-name">${esc(g.title)}</h2></div>
        <a href="${g.play}" class="button major" id="play-now" aria-label="Play now · ${esc(g.title)}">${icon('play')} Play now</a>
       </div>
       <p class="game-intro">${esc(g.story)}</p>
       <div class="detail-links">
        ${mode==='gallery'?'<a id="full-still" href="'+esc(shots[0])+'" target="_blank" rel="noopener">Full-size screenshot '+icon('ext')+'</a>':''}
        ${g.voice?'<button class="soundbite" id="hear">'+icon('sound')+' Hear '+esc(g.voiceName||'a voice')+'</button>':''}
        <a href="guide/?game=${g.slug}">${icon('book')} Upgrade guide</a>
        <a href="${g.home}">Game site ${icon('ext')}</a>
        <a href="${g.article}">Story ${icon('ext')}</a>
        <a href="${g.repo}">Source ${icon('ext')}</a>
        ${preferVideo?'<a href="'+esc(g.hd||g.trailer)+'">'+(g.hd?'Full resolution':'Video file')+' '+icon('ext')+'</a><a href="'+esc(g.transcript)+'">Transcript '+icon('ext')+'</a>':''}
       </div>
       ${g.voice?'<p class="subtitles" id="voice-line" hidden>'+esc(g.voiceText||'')+'</p>':''}
       ${bonus?'<button id="present" class="button major">'+icon('star')+' Open your gift</button>':''}
      </div>
      <div class="controls-bottom"><button id="before">${icon('left')} Previous</button><span id="found-label">${earned?esc(g.toy)+' found · '+pop(discovered)+'/8':esc(g.mood)}</span><button id="after">Next game ${icon('right')}</button></div>`;
    if(preferVideo){
      const player=videoPlayer(g.trailer||'assets/trailer.mp4',g.poster||g.cover,g.captions||'assets/trailer.vtt',g.title+' gameplay trailer',!historyOnly);
      if(queue){
        const inOrder=queue, pos=inOrder.indexOf(i), next=inOrder[pos+1];
        $('#section-name').textContent='Playlist';
        $('#position').textContent=(pos+1)+' / '+inOrder.length;
        const stop=document.createElement('button');
        stop.type='button';stop.className='stop-run';stop.id='stop-run';
        stop.setAttribute('aria-pressed','true');
        const update=()=>{
          const auto=queue===inOrder;
          stop.setAttribute('aria-pressed',String(auto));
          stop.textContent=auto?'Auto-play on':'Auto-play off';
          stop.title=auto&&next!=null?'Up next · '+data[next].title:'Play trailers in sequence';
          $('#section-name').textContent=auto?'Playlist':'Trailer';
        };
        stop.onclick=()=>{queue=queue?null:inOrder;update()};
        if(next!=null){
          $('.detail-links').prepend(stop);update();
        }
        // Only a deliberate "Watch all" starts a queue. Leaving the preview,
        // switching tabs, or stopping it drops the queue and all pending media.
        player.addEventListener('ended',()=>{
          if(!viewer.open||!player.isConnected||queue!==inOrder||document.hidden||selected!==i)return;
          if(next==null){
            queue=null;
            $('#section-name').textContent='Finished';
            return;
          }
          const showFocus=!!padEl;
          openGame(next,'trailer',false,false,inOrder);
          if(showFocus)moveTo($('video',view));
        });
      }
    }else if(mode==='gallery'){
      $('#section-name').textContent='Screenshot';
      $('#screen').innerHTML=`<img id="still" alt=""><button class="round carousel-arrow" id="prior-still" aria-label="Previous screenshot">${icon('left')}</button>
       <button class="round carousel-arrow next" id="next-still" aria-label="Next screenshot">${icon('right')}</button><span class="media-label" role="status"></span>`;
      const swap=n=>{
        still=(still+n+shots.length)%shots.length;
        const alt=g.alts?.[still]||g.title+' gameplay screenshot '+(still+1);
        $('#still').src=shots[still];$('#still').alt=alt;
        $('#position').textContent=(still+1)+' / '+shots.length;
        $('#full-still').href=shots[still];
        $('.media-label').textContent='Screenshot '+(still+1)+' of '+shots.length+'. '+alt;
      };
      $('#prior-still').onclick=()=>swap(-1);$('#next-still').onclick=()=>swap(1);swap(0);
      swipe($('#screen'),swap);
    }else{
      $('#screen').innerHTML=`<img class="poster" src="${g.cover}" alt="${esc(g.coverAlt||g.title+' cover')}"><button class="poster-button" aria-label="Watch trailer for ${esc(g.title)}">${icon('watch')} Watch trailer</button>`;
      $('.poster-button').onclick=()=>openGame(i,'trailer');
    }
    $('#before').onclick=()=>go(-1);
    $('#after').onclick=()=>go(1);
    if(bonus)$('#present').onclick=()=>treasures();
    if(earned) {
      playFX('bell',.8);focusReturn=true;
      $('#section-name').textContent=bonus?'All toys found':g.toy+' found';
      $('#position').textContent=pop(discovered)+' / 8';
    }
    all('[data-choice]').forEach(el=>{el.onclick=()=>{
      if(el.dataset.choice===mode)return;
      openGame(i,el.dataset.choice);
      $('[data-choice="'+mode+'"]').focus({preventScroll:true});
    };});
    if(g.voice){
      const button=$('#hear'),line=$('#voice-line');
      voice=new Audio();voice.preload='none';voice.src=g.voice;
      const part=voice;
      const label=button.innerHTML;
      const restore=()=>{button.innerHTML=label;button.setAttribute('aria-pressed','false')};
      part.onpause=part.onended=restore;
      button.addEventListener('click',async()=>{
        if(!part.paused){part.pause();line.hidden=true;return;}
        $('video',view)?.pause();activeSound?.pause();
        part.currentTime=0;line.hidden=false;
        try{await part.play();if(!part.paused){button.innerHTML=icon('pause')+' Pause voice';button.setAttribute('aria-pressed','true');}}
        catch(e){if(e.name!=='AbortError')tell('The recording is unavailable. Read the line below.');}
      });
    }
  }
  function swipe(el,next) {
    let start=null;
    el.style.touchAction='pan-y pinch-zoom';
    el.addEventListener('pointerdown',e=>{if(e.target.closest('button'))return;start=[e.clientX,e.clientY];});
    el.addEventListener('pointercancel',()=>{start=null});
    el.addEventListener('pointerup',e=>{if(!start)return;const dx=e.clientX-start[0],dy=e.clientY-start[1];if(Math.abs(dx)>45&&Math.abs(dx)>Math.abs(dy)*1.6)next(dx<0?1:-1);start=null;});
  }


  function showCollection(autoplay,historyOnly=false) {
    const wasOpen=viewer.open;
    selected=-1;mode='film';
    show('One More Upgrade','Collection trailer','',true);
    if(!historyOnly)route('trailer',!wasOpen);
    view.innerHTML=`<div class="screen" id="screen"></div><div class="details">
     <div class="feature-line"><h2 id="feature-name">One More Upgrade</h2></div>
     <div class="current-clip"><span id="now-playing">All eight games</span><span class="spring"></span>
     <a href="#games" id="jump">See the games ${icon('down')}</a></div>
     <div class="detail-links"><a href="assets/trailer.mp4">Video file ${icon('ext')}</a><a href="transcript.html">Transcript ${icon('ext')}</a>
      <button id="playlist">${icon('watch')} Watch all eight trailers</button></div>
    </div>`;
    const player=videoPlayer('assets/trailer.mp4','assets/trailer-poster.webp','assets/trailer.vtt','One More Upgrade collection trailer',autoplay);
    let active=-2;
    const jump=$('#jump');
    const update=()=>{
      if(!player.isConnected)return;
      const i=player.ended?-1:data.findIndex(g=>g.segment && player.currentTime>=g.segment[0]&&player.currentTime<g.segment[1]);
      if(active===i)return;active=i;
      $('#now-playing').textContent=i>=0?data[i].title:'All eight games';
      jump.href=i>=0?data[i].play:'#games';
      jump.innerHTML=i>=0?'Play now '+icon('play'):'See the games '+icon('down');
    };
    ['timeupdate','ended','seeked'].forEach(type=>player.addEventListener(type,update));
    jump.addEventListener('click',e=>{if(active<0){e.preventDefault();closePanel();setTimeout(()=>{$('#games').scrollIntoView({block:'start'});$('#games').focus({preventScroll:true});},140);}});
    $('#playlist').onclick=()=>openGame(0,'trailer',false,false,data.map((_,i)=>i));
  }
  function treasures(historyOnly=false) {
    const wasOpen=viewer.open;
    mode='toys';selected=-1;
    const complete=discovered===255;
    show(complete?'The Eighth Turn':'Find the eight toys','Music box',pop(discovered)+' / 8');
    if(historyOnly!==true)route('toys',!wasOpen);
    view.innerHTML=complete?`<div class="prose">
      <h2 id="feature-name">The Eighth Turn</h2>
      <img class="loot" src="assets/keepsake.webp" alt="The miniature train takes all eight toys on a moonlit ride.">
      <p>All eight toys are on the train. The night express can finally leave.</p>
      <p>Take the desktop and phone wallpapers and the music with you. They’re yours to keep.</p>
      <div class="treasure"><a class="button major" href="assets/keepsake.jpg" download="The-Eighth-Turn.jpg">${icon('download')} Desktop</a><a class="button line" href="assets/phone.jpg" download="The-Eighth-Turn-Phone.jpg">${icon('download')} Phone</a><a class="button line" href="assets/eighth-turn.mp3" download="The-Eighth-Turn.mp3">${icon('download')} Music</a></div>
      <p><button id="show-toys">Back to the music box ${icon('go')}</button></p></div>`:
      `<div class="prose"><h2 id="feature-name">Find the eight toys</h2>
       <p>Each miniature on the music box opens a game. Find all eight and the little train has a gift for you.</p>
       <ul class="stamp-list">${data.map((g,i)=>'<li><button data-find="'+i+'" class="'+(discovered&(1<<i)?'lit':'')+'">'+icon(discovered&(1<<i)?'check':'star')+esc(g.toy)+(discovered&(1<<i)?' · Found':'')+'</button></li>').join('')}</ul>
       <p>Try the winding key for a surprise. Your stars stay in this browser when local storage is available.</p>
       <button class="button major" id="show-toys">Back to the box ${icon('go')}</button></div>`;
    $('#show-toys').onclick=()=>returnToToy($('#key'));
    all('[data-find]').forEach(b=>b.onclick=()=>returnToToy(pieces[Number(b.dataset.find)]));
    if(complete)playFX('bell');
  }
  function returnToToy(target){
    closePanel();previousFocus=target;
    setTimeout(()=>{
      if(viewer.open)return;
      target.scrollIntoView({block:'center'});
      target.focus({preventScroll:true});
      target.classList.add('targeted');setTimeout(()=>target.classList.remove('targeted'),1800);
    },140);
  }
  function help(historyOnly=false){
    const wasOpen=viewer.open;
    mode='about';selected=-1;
    show('About this collection','Player guide');
    if(historyOnly!==true)route('about',!wasOpen);
    view.innerHTML=`<div class="prose">
    <h2 id="feature-name">About this collection</h2>
    <p>Choose a toy for a preview or use Play to go straight to a game. Each game keeps its own progress in your browser. Use the save export in each game to move it to another device.</p>
    <h3>Controls</h3>
    <p>Tap or click a toy. With a keyboard, use Tab and Enter. Left and right change the preview, and Escape closes it. Swipe the screenshots to see more.</p>
    <p>Open the collection trailer to watch all eight films in order. Turn off auto-play to stop after the current film. Only the film on screen is loaded.</p>
    <p>With a gamepad, move with the D-pad or left stick. The bottom face button selects, the right one goes back. Use the shoulders to switch games. The left face button plays or pauses the trailer. The top button picks a surprise.</p>
    <p>The music note plays the music box. Videos and voice clips have their own audio. A browser may need a tap or keypress before it will play sound.</p>
    <button class="button line" id="toggle-effect"></button>
    <h3>Made by Nearby Coder</h3>
    <p>Eight open-source games made with <a href="https://blood-lang.org/">Blood</a> and WebAssembly. Select any cover for its code, game page, and development story.</p>
    <p>The music box illustration and gift artwork were made with ImageGen. The score, mechanical effects and original voices use Sound. Fraunces and Space Grotesk are used under the SIL Open Font License.</p>
    <p><a href="https://github.com/nearbycoder/games/tree/main/one-more-upgrade">Source and credits</a> · <a href="https://buymeacoffee.com/nearbycoder">Buy me a coffee</a></p>
    </div>`;
    const b=$('#toggle-effect');
    const render=()=>{b.setAttribute('aria-pressed',String(effects));b.innerHTML=icon(effects?'sound':'silence')+' Toy sounds '+(effects?'on':'off')};
    b.onclick=()=>{effects=!effects;write('effects',+effects);render();if(effects)playFX('tick');else activeSound?.pause();};
    render();
  }

  window.addEventListener('keydown',e=>{
    if(e.defaultPrevented||e.metaKey||e.ctrlKey||e.altKey)return;
    if(e.key==='Escape'&&!viewer.open)stopPending();
    if(!viewer.open||selected<0||e.target.matches('video,input,textarea,select'))return;
    const delta=e.key==='ArrowLeft'?-1:e.key==='ArrowRight'?1:0;
    if(!delta)return;
    e.preventDefault();
    if(mode==='gallery') $(delta<0?'#prior-still':'#next-still').click();
    else go(delta);
  });
  let suspended=false;
  function hide(){
    if(!theme.paused)suspended=true;
    pauseMusic();voice?.pause();$('video',view)?.pause();activeSound?.pause();
    stopPending();
  }
  function resume(){if(suspended&&!viewer.open&&!document.hidden){suspended=false;playMusic();}}
  window.addEventListener('pagehide',hide);window.addEventListener('pageshow',resume);
  document.addEventListener('visibilitychange',()=>document.hidden?hide():resume());

  // Spatial focus works for the irregular arrangement on the box as well as the tile grid.
  let padEl=null;
  function resetPad(){
    padEl?.removeAttribute('data-pad-focus');
    padEl=null;
  }
  window.addEventListener('pointerdown',resetPad,{passive:true});
  window.addEventListener('keydown',resetPad);
  const moveTo=el=>{
    if(!el)return;
    resetPad();
    padEl=el;
    el.focus({preventScroll:true});el.dataset.padFocus='';
    const r=el.getBoundingClientRect();
    if(r.bottom>innerHeight-32||r.top<42||viewer.open) el.scrollIntoView({block:'nearest',inline:'nearest',behavior:'instant'});
  };
  const controls=()=>all('a[href],button:not([disabled]),video[controls],input',viewer.open?viewer:document).filter(el=>{
    const r=el.getBoundingClientRect();
    return r.width>=6&&r.height>=6&&!el.classList.contains('skip')&&getComputedStyle(el).visibility!=='hidden';
  });
  function stepFocus(dx,dy){
    const options=controls(),current=options.includes(padEl)?padEl:options.includes(document.activeElement)?document.activeElement:null;
    if(!current){moveTo(viewer.open?($('#play-now')||$('#close')):pieces[0]);return;}
    const point=el=>{const r=el.getBoundingClientRect();return [r.left+r.width*.5,r.top+r.height*.5];};
    const [x,y]=point(current);
    let best=Infinity,next;
    for(const el of options){
      if(el===current)continue;
      const [a,b]=point(el),along=(a-x)*dx+(b-y)*dy,across=Math.abs((b-y)*dx-(a-x)*dy);
      if(along<9)continue;
      const cost=along+across*1.55+across*across/(along+15);
      if(cost<best){best=cost;next=el;}
    }
    if(!next)next=options[(options.indexOf(current)+(dx+dy>0?1:-1)+options.length)%options.length];
    moveTo(next);
  }
  function playOrPause(){
    const v=$('video',view);
    if(v){if(v.paused)v.play().catch(()=>{});else v.pause();}
    else if(selected>=0)openGame(selected,'trailer');
    else if(!viewer.open)showCollection(true);
  }
  function command(id){
    const modal=viewer.open;
    const old=mode;
    if(id>=12){const at=[[0,-1],[0,1],[-1,0],[1,0]][id-12];if(at)stepFocus(...at);return;}
    if(id===0){
      const list=controls(),el=list.includes(padEl)?padEl:list.includes(document.activeElement)?document.activeElement:modal?$('#close'):pieces[0];
      if(el?.matches('video'))playOrPause();else el?.click();
    }else if(id===1){
      if(viewer.open)closePanel();else{stopPending();moveTo($('#key'));}
    }else if(id===2)playOrPause();
    else if(id===3)chooseToy(false);
    else if((id===4||id===5)&&selected>=0)go(id===4?-1:1);
    else if(id===9){if(viewer.open)closePanel();else help();}
    if(viewer.open&&(!modal||old!==mode||!padEl?.isConnected))moveTo($('#play-now')||$('video',view)||$('#close'));
    if(modal&&!viewer.open)moveTo(previousFocus===document.body?pieces[0]:previousFocus);
  }
  const pressed=new Set();let raf=0,repeat=0,slow=0;
  function frame(now){
    raf=0;
    if(document.hidden)return;
    let pads;
    try{pads=Array.from(navigator.getGamepads?.()||[]).filter(p=>p?.connected);}catch{return;}
    if(!pads.length){pressed.clear();slow=setTimeout(()=>{slow=0;if(!raf)raf=requestAnimationFrame(frame);},950);return;}
    const key=n=>pads.some(p=>p.buttons[n]?.pressed||p.buttons[n]?.value>.6);
    const axis=(n,sign)=>pads.some(p=>(p.axes[n]||0)*sign>.61);
    const live=new Set();
    for(const n of [0,1,2,3,4,5,9,12,13,14,15]){
      const down=key(n)||(n===12&&axis(1,-1))||(n===13&&axis(1,1))||(n===14&&axis(0,-1))||(n===15&&axis(0,1));
      if(!down)continue;
      live.add(n);
      if(!pressed.has(n)||(n>=12&&now>=repeat)){
        command(n);
        if(n>=12)repeat=now+(pressed.has(n)?160:390);
      }
    }
    pressed.clear();live.forEach(n=>pressed.add(n));raf=requestAnimationFrame(frame);
  }
  function listenPads(){clearTimeout(slow);if(!raf&&!document.hidden)raf=requestAnimationFrame(frame);}
  window.addEventListener('gamepadconnected',listenPads);
  window.addEventListener('gamepaddisconnected',()=>{pressed.clear();resetPad();});
  window.addEventListener('pageshow',listenPads);document.addEventListener('visibilitychange',listenPads);
  if(navigator.getGamepads)listenPads();
  syncPage();
})();
