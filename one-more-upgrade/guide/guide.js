import { indexBook } from './model.mjs';
import { controller } from './pad.mjs';
import { preview, limit, extraCount } from './progress.mjs';
const $=selector=>document.querySelector(selector);
const html=s=>String(s).replace(/[<>&"']/g,k=>({'<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;',"'":'&#39;'}[k]));
const icon=name=>'<svg class="icon" aria-hidden="true"><use href="#i-'+name+'"/></svg>';
const size=24,store='nearby.upgrade.pins.v1';
let messageTimer;
function notify(message){
  clearTimeout(messageTimer);
  $('#toast').textContent=message;
  messageTimer=setTimeout(()=>$('#toast').textContent='',2450);
}
const motion=()=>matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth';
const reveal=(el,focus=false)=>{
  if(focus)el.focus({preventScroll:true});
  el.scrollIntoView({block:'start',behavior:motion()});
};

function workshop(book){
  const index=indexBook(book),select=$('#which'),field=$('#q'),filter=$('#branch');
  let pins=new Set(),portable=true;
  function getPins(s){
    try{const keys=JSON.parse(s);return Array.isArray(keys)?index.select(keys):new Set()}catch{return new Set()}
  }
  try{pins=getPins(localStorage.getItem(store))}catch{portable=false}
  function save(){
    try{localStorage.setItem(store,JSON.stringify([...pins]));portable=true}catch{portable=false}
  }
  const state={slug:'',search:'',branch:'',page:1,mode:'all',shared:new Set(),combo:0};
  let snapshot=null,subset='all',reading=0;
  const reader=$('#reader'),browse=$('#browse-save'),file=$('#source-file'),msg=$('#reader-msg');
  const firstLook=$('#look-name').textContent,firstHint=$('#help-save').textContent;
  const current=()=>book.find(g=>g.slug===state.slug);
  const comparing=()=>snapshot&&current()===snapshot.game&&state.mode==='all';
  const selected=()=>state.mode==='pins'?pins:state.mode==='shared'?state.shared:null;
  const combos=()=>index.pairs.filter(c=>!current()||c.game===current());
  const count=amount=>amount.toLocaleString('en-US');
  const link=url=>new URL(url,location.href);
  const base=()=>link('./');
  const prefix=slug=>'../#'+slug;
  function readURL(){
    subset='all';
    const p=link(location.href).searchParams;
    const fragment=new URLSearchParams(location.hash.slice(1));
    state.shared=index.select((fragment.get('kit')||'').slice(0,65536).split(','));
    state.mode=state.shared.size?'shared':p.get('view')==='pins'?'pins':'all';
    state.slug=book.find(g=>g.slug===p.get('game'))?.slug||'';
    state.branch=current()?.branches.includes(p.get('branch'))?p.get('branch'):'';
    state.search=(p.get('q')||'').slice(0,120);
    state.combo=Math.max(0,Math.min(combos().length-1,parseInt(p.get('pair'),10)-1||0));
    state.page=Math.max(1,parseInt(p.get('page'),10)||1);
    field.value=state.search;
  }
  let debounce;
  function writeURL(later=false){
    clearTimeout(debounce);
    // Preserve the browsing position from before the inspection. Neither the
    // file nor a decision based on its contents belongs in a shared URL.
    if(snapshot)return;
    const url=base();
    const p=url.searchParams;
    if(state.mode==='shared')url.hash='kit='+[...state.shared].join(',');
    if(state.mode==='pins')p.set('view','pins');
    if(state.slug)p.set('game',state.slug);
    if(state.branch)p.set('branch',state.branch);
    if(state.search)p.set('q',state.search);
    if(state.page>1)p.set('page',String(state.page));
    if(state.combo>0)p.set('pair',String(state.combo+1));
    const replace=()=>{
      if(url.href!==location.href)try{history.replaceState(null,'',url)}catch{}
    };
    if(later)debounce=setTimeout(replace,210);
    else replace();
  }
  function choose(slug){
    subset='all';
    state.slug=slug;state.page=1;state.combo=0;state.branch='';
    draw();
  }
  function view(mode){
    subset='all';
    state.mode=mode;state.slug='';state.branch='';state.search=field.value='';state.combo=0;state.page=1;
    draw();
    if(window.scrollY>$('#intro').offsetTop)reveal($('#intro'));
  }
  function readout(){
    $('#ruler').hidden=$('#training').hidden=$('#show-owned').hidden=!snapshot;
    $('#leave-save').setAttribute('aria-label',snapshot?'Forget this save and close':'Close save preview');
    if(!snapshot){
      $('#look-name').textContent=firstLook;
      $('#help-save').textContent=firstHint;
      $('#reader').style.removeProperty('--tint');
      $('#ruler span').textContent='';
      $('#ruler .track div').style.removeProperty('width');
      $('#training span').textContent='';
      $('#training .track div').style.removeProperty('width');
      $('[data-limit=owned]').textContent='Owned';
      $('[data-limit=missing]').textContent='Still to find';
      for(const b of document.querySelectorAll('[data-limit]'))b.setAttribute('aria-pressed','false');
      browse.textContent='Choose a save';
      return;
    }
    const {game,owned,missing,count,ranks,rankLimit}=snapshot;
    reader.style.setProperty('--tint',game.color);
    $('#look-name').textContent=game.title;
    $('#help-save').textContent=missing.size?(count.includes(1)?'You’re one upgrade away from a featured pair.':count.includes(0)?'Find your next combination. Each upgrade counts once, even if it has several ranks.':'You have all three featured pairs. See what else is left to try.'):'You’ve collected every named upgrade in this workshop.';
    $('#ruler span').textContent=owned.size+' of '+game.parts.length+' owned';
    $('#ruler .track div').style.width=owned.size/game.parts.length*100+'%';
    $('#training span').textContent=ranks+' of '+rankLimit+' extra ranks';
    $('#training .track div').style.width=ranks/rankLimit*100+'%';
    if(!missing.size&&ranks===rankLimit)$('#help-save').textContent='Full set. You’ve collected every upgrade and every extra rank.';
    browse.textContent='Change save';
    for(const b of document.querySelectorAll('[data-limit]')){
      b.setAttribute('aria-pressed',String(!!comparing()&&b.dataset.limit===subset));
      if(b.dataset.limit==='owned')b.textContent='Owned · '+owned.size;
      if(b.dataset.limit==='missing')b.textContent='Still to find · '+missing.size;
    }
  }
  function selectSave(which){
    state.mode='all';state.slug=snapshot.game.slug;state.combo=snapshot.combo;
    state.branch='';state.page=1;state.search=field.value='';subset=which;
    draw();
  }
  function closeSave(focus=true){
    const restore=!!snapshot;
    reading++;snapshot=null;subset='all';file.value='';msg.textContent='';
    reader.hidden=true;$('#inspect').setAttribute('aria-expanded','false');
    if(restore)readURL();
    draw();if(focus)$('#inspect').focus({preventScroll:true});
  }
  $('#inspect').onclick=()=>{
    if(!reader.hidden)return closeSave();
    reader.hidden=false;$('#inspect').setAttribute('aria-expanded','true');
    browse.focus({preventScroll:true});reader.scrollIntoView({block:'nearest',behavior:motion()});
  };
  $('#leave-save').onclick=()=>closeSave();
  addEventListener('pagehide',()=>{if(!reader.hidden)closeSave(false)});
  browse.onclick=()=>file.click();
  file.onchange=async()=>{
    const [input]=file.files;file.value='';
    if(!input)return;
    const turn=++reading;
    try{
      if(input.size>limit||input.size<20||!input.name.toLowerCase().endsWith('.json'))throw Error();
      const next=preview(await input.text(),book);
      if(turn!==reading)return;
      snapshot=next;
      selectSave('all');
      msg.textContent='';
      $('#show-pair').focus({preventScroll:true});
      reader.scrollIntoView({block:'nearest',behavior:motion()});
    }catch{
      if(turn===reading)msg.textContent='Couldn’t read that file. Choose a JSON save exported by a game in this collection.'+(snapshot?' Your earlier preview is still open.':'');
    }
  };
  $('#show-pair').onclick=()=>{selectSave('all');reveal($('#pair .game-name'),true)};
  for(const b of document.querySelectorAll('[data-limit]'))b.onclick=()=>{
    selectSave(b.dataset.limit);
    reveal($('#items [data-pin]')||$('#reset'),true);
  };
  function updateSidebar(){
    const chosen=selected();
    const counts=new Map(book.map(g=>[g.slug,chosen?g.parts.filter(p=>chosen.has(p.key)).length:g.parts.length]));
    for(const btn of document.querySelectorAll('#games-list [data-game]')){
      const id=btn.dataset.game;
      btn.querySelector('b').textContent=count(id?counts.get(id):(chosen?.size??index.all.length));
      btn.setAttribute('aria-pressed',String(id===state.slug));
    }
    select.value=state.slug;
    if(filter.dataset.forGame!==state.slug){
      filter.replaceChildren(new Option('All branches',''));
      for(const b of current()?.branches||[])filter.add(new Option(b,b));
      filter.dataset.forGame=state.slug;
    }
    filter.value=state.branch;
    $('#branch-bar').hidden=!state.slug;
    $('#board').setAttribute('aria-pressed',String(state.mode==='pins'));
    $('#pin-total').textContent=count(pins.size);
    $('#clear').hidden=!state.search;
    $('kbd').hidden=!!state.search;
    const g=current();
    const back=$('a.brand');
    back.href=g?prefix(g.slug):'../';
    back.title=g?'Return to '+g.title:'Return to the collection';
    document.title=(g?g.title+' · ':'')+'Upgrade guide · One More Upgrade';
  }
  for(const g of [{slug:'',title:'All games'},...book]){
    select.add(new Option(g.title,g.slug));
    const node=document.createElement('button');
    node.dataset.game=g.slug;
    node.style.setProperty('--tint',g.color||'var(--brass)');
    node.innerHTML=(g.slug?'<img src="../assets/media/'+g.slug+'-icon.webp" alt="" width="59" height="43">':'<span class="all-icon">'+icon('book')+'</span>')+'<span>'+html(g.title)+'</span><b></b>';
    node.onclick=()=>{choose(g.slug);if($('#intro').getBoundingClientRect().bottom<0)reveal($('#intro'))};
    $('#games-list').append(node);
  }
  function pair(){
    const slot=$('#pair');
    const active=state.mode==='all'&&!state.branch&&!state.search.trim();
    slot.hidden=!active;
    if(!active){slot.replaceChildren();return}
    const list=combos(),entry=list[state.combo];
    const {game:g,items,name,tip}=entry;
    const number=snapshot?.game===g?items.filter(x=>snapshot.owned.has(x.key)).length:-1;
    const prompt=number===1?'One to go':number===2?'Pair complete':'Try this pair';
    const saved=items.every(p=>pins.has(p.key));
    slot.style.setProperty('--tint',g.color);
    slot.innerHTML=`<div class="scene" aria-hidden="true"><img src="../assets/media/${g.slug}-card.webp" alt=""></div>
     <div class="idea">
      <div class="inspiration"><p>${icon('star')} ${prompt}</p>
       <div class="turn"><button id="prior-pair" aria-label="Previous pair">${icon('left')}</button><span>${state.combo+1} / ${list.length}</span><button id="other-pair" aria-label="Next pair">${icon('right')}</button></div>
      </div>
      <a class="game-name" href="${prefix(g.slug)}">${html(g.title)}</a>
      <h2>${html(name)}</h2>
      <div class="together">${items.map(x=>'<button title="Show effect" data-see="'+x.key+'">'+(snapshot?.owned.has(x.key)?'<span class="have" aria-label="Owned" role="img">✓</span> ':'')+html(x.name)+'</button>').join(icon('plus'))}</div>
      <p class="tip">${html(tip)}</p>
      <div class="try">
        <a class="launch" href="${g.play}" aria-label="Play now · ${html(g.title)}">${icon('play')} Play now</a>
        <button id="pin-pair" data-pinned="${saved}"${saved?' aria-label="View pins. Both upgrades are pinned."':''}>${icon(saved?'check':'pin')} ${saved?'View pins':'Pin pair'}</button>
      </div>
     </div>`;
    const cycle=(step,sel)=>{
      state.combo=(state.combo+list.length+step)%list.length;
      pair();
      $(sel).focus({preventScroll:true});
      writeURL();
    };
    $('#prior-pair').onclick=()=>cycle(-1,'#prior-pair');
    $('#other-pair').onclick=()=>cycle(1,'#other-pair');
    $('#pin-pair').onclick=()=>{
      if(saved){
        view('pins');
        $('#exit-pins').focus({preventScroll:true});
        return;
      }
      items.forEach(x=>pins.add(x.key));
      save();draw();
      $('#pin-pair').focus({preventScroll:true});
      notify(portable?'Both upgrades pinned':'Pinned until you leave this page');
    };
    for(const b of slot.querySelectorAll('[data-see]'))b.onclick=()=>{
      const x=index.byId.get(b.dataset.see);
      state.search=field.value=x.name;
      choose(g.slug);
      reveal($('#items [data-pin]')||field,true);
    };
  }
  async function copyPins(){
    const url=base();url.hash='kit='+[...pins].join(',');
    try{await navigator.clipboard.writeText(url.href);notify('Link to your pins copied')}
    catch{
      const box=$('#clipboard');
      if(!box)return;
      box.hidden=false;box.value=url.href;box.focus();box.select();
      notify('Copy the selected link');
    }
  }
  function notes(){
    const slot=$('#notes');
    const shared=state.mode==='shared';
    slot.hidden=state.mode==='all';
    if(slot.hidden){slot.replaceChildren();return}
    const total=selected().size;
    const every=shared&&Array.from(state.shared).every(k=>pins.has(k));
    const detail=shared?'Pin the ones you like, or save the whole list. Your existing pins stay put.':portable?'Your notes stay in this browser. Share a link to all your pins.':'Storage is off. Copy a link before you leave to keep these notes.';
    slot.innerHTML=`<h2>${shared?'A shared list':'Your pins'}</h2>
      <p>${total?detail:'Pin an upgrade to keep it here.'}</p>
      <div class="note-controls">
      <button id="exit-pins">${icon('back')} Browse all</button>
      ${shared?'<button id="merge">'+icon(every?'check':'pin')+(every?'View your pins':'Pin all '+total)+'</button>':''}
      ${!shared&&total?'<button id="copy">'+icon('link')+' Copy link</button>':''}
      </div><input type="text" id="clipboard" readonly hidden aria-label="Link to your pins">`;
    $('#exit-pins').onclick=()=>{
      view('all');
      // Start at the workshop picker without opening the phone's keyboard.
      const picker=select.getClientRects().length?select:$('#games-list button');
      picker.focus({preventScroll:true});
    };
    if($('#copy'))$('#copy').onclick=copyPins;
    if($('#merge'))$('#merge').onclick=()=>{
      state.shared.forEach(k=>pins.add(k));
      save();view('pins');$('#board').focus({preventScroll:true});
      if(!every)notify(portable?'Shared upgrades pinned':'Pinned until you leave this page');
    };
  }
  function draw(typing=false){
    const narrowed=comparing()&&subset!=='all';
    const list=index.filter({...state,selection:narrowed?snapshot[subset]:selected()});
    const pages=Math.max(1,Math.ceil(list.length/size));
    state.page=Math.min(state.page,pages);
    const start=(state.page-1)*size;
    const slice=list.slice(start,start+size);
    updateSidebar();pair();notes();readout();
    $('.pages').hidden=pages===1;
    $('#page-count').textContent=state.page+' / '+pages;
    $('#next').disabled=state.page===pages;
    $('#prev').disabled=state.page===1;
    const g=current();
    const heading=g?g.title:state.search.trim()?'Search results':selected()?'Saved upgrades':'All upgrades';
    $('#blurb').textContent=g?g.title+' has '+g.parts.length+' upgrades and '+extraCount(g.id)+' extra ranks.':
      count(index.all.length)+' upgrades across '+book.length+' games, plus '+count(book.reduce((n,game)=>n+extraCount(game.id),0))+' extra ranks.';
    $('#list-title').textContent=narrowed?(subset==='owned'?'Owned in ':'Still to find in ')+g.title:heading;
    $('#total').textContent=(pages>1?count(start+1)+'–'+count(start+slice.length)+' of ':'')+count(list.length)+' upgrade'+(list.length===1?'':'s');
    $('#items').innerHTML=slice.map(p=>{
      const on=pins.has(p.key);
      return `<article class="part" style="--tint:${p.game.color}">
        <div class="part-top">
          <a class="ident" href="${prefix(p.game.slug)}" >
            <img width="39" height="39" alt="" src="../assets/media/${p.game.slug}-icon.webp" loading="lazy">
            <span><span>${html(p.game.title)}</span><strong>${html(p.branch)}</strong></span>
          </a>
          <button class="pin" data-pin="${p.key}" aria-pressed="${on}" aria-label="Pin ${html(p.name)}" title="${on?'Unpin':'Pin'} ${html(p.name)}">${icon('pin')}</button>
        </div>
        <h3>${html(p.name)}</h3>
        ${snapshot?.game===p.game?'<div class="inventory-mark">'+(snapshot.owned.has(p.key)?icon('check')+' Owned':'Still to find')+'</div>':''}
        <p>${html(p.description)}</p>
        <div class="part-foot">
          <button class="choose-branch" data-branch="${p.key}">${state.branch?'All branches':'See branch'} ${icon('right')}</button>
          <a class="play-small" aria-label="Play ${html(p.game.title)}" href="${p.game.play}">${icon('play')} Play</a>
        </div>
      </article>`;
    }).join('');
    $('#empty').hidden=!!list.length;
    if(!list.length){
      const none=state.mode==='pins'&&!pins.size;
      const complete=narrowed&&subset==='missing'&&!snapshot.missing.size;
      $('#empty-name').textContent=complete?'All upgrades found':none?'Build a shortlist':'No matching upgrades';
      $('#empty-tip').textContent=complete?(snapshot.ranks===snapshot.rankLimit?'Every extra rank is yours, too.':'You still have '+(snapshot.rankLimit-snapshot.ranks)+' extra ranks to earn.'):none?'Start with a suggested pair or choose a workshop.':'Try a shorter search or another workshop.';
    }
    writeURL(typing);
  }
  $('#items').onclick=e=>{
    const button=e.target.closest('[data-pin],[data-branch]');
    if(!button)return;
    const item=index.byId.get(button.dataset.pin||button.dataset.branch);
    if(button.dataset.pin){
      const indexOnPage=[...document.querySelectorAll('[data-pin]')].indexOf(button);
      const remove=pins.has(item.key);
      if(remove)pins.delete(item.key);else pins.add(item.key);
      save();draw();
      const buttons=[...document.querySelectorAll('[data-pin]')];
      const target=buttons.find(x=>x.dataset.pin===item.key)||buttons[Math.min(indexOnPage,buttons.length-1)]||$('#reset');
      target.focus({preventScroll:true});
      notify((remove?'Unpinned ':'Pinned ')+item.name+(!remove&&!portable?' for this visit':''));
    }else{
      state.slug=item.game.slug;state.branch=state.branch?'':item.branch;
      field.value=state.search='';state.page=1;state.combo=0;
      draw();reveal($('#list'));filter.focus({preventScroll:true});
    }
  };
  function page(step){
    const target=step<0?$('#prev'):$('#next');
    if(target.disabled||$('.pages').hidden)return false;
    state.page+=step;
    draw();reveal($('#list'));$('#items [data-pin]')?.focus({preventScroll:true});
    return true;
  }
  $('#prev').onclick=()=>page(-1);
  $('#next').onclick=()=>page(1);
  $('#reset').onclick=()=>{view('all');field.focus({preventScroll:true})};
  $('#board').onclick=()=>view(state.mode==='pins'?'all':'pins');
  select.onchange=()=>choose(select.value);
  filter.onchange=()=>{state.branch=filter.value;state.page=1;draw()};
  field.oninput=()=>{state.search=field.value;state.page=1;draw(true)};
  $('#clear').onclick=()=>{field.value='';field.oninput();field.focus()};
  $('#up').onclick=e=>{e.preventDefault();reveal($('#intro'));field.focus({preventScroll:true})};
  const showUp=()=>$('#up').hidden=window.scrollY<Math.max(innerHeight*.6,250);
  addEventListener('scroll',showUp,{passive:true});showUp();
  addEventListener('keydown',e=>{
    if(e.defaultPrevented||e.ctrlKey||e.metaKey||e.altKey||e.isComposing)return;
    if(e.key==='Escape'&&state.search){e.preventDefault();$('#clear').click();return}
    if(['INPUT','SELECT','TEXTAREA'].includes(e.target.tagName))return;
    if(e.key==='/'){e.preventDefault();field.focus();field.select()}
    if(e.key==='Escape'&&state.mode!=='all')view('all');
  });
  addEventListener('storage',e=>{
    if(e.key!==store&&e.key!==null)return;
    pins=getPins(e.newValue);draw();
  });
  addEventListener('popstate',()=>{readURL();draw()});
  readURL();
  field.disabled=$('#board').disabled=$('#inspect').disabled=false;
  $('#boot').hidden=true;
  $('.workspace').hidden=false;
  draw();
  controller({
    page,board:()=>$('#board').click(),
    back:()=>{
      if(state.search||state.mode!=='all'||state.slug||state.branch||state.page>1)view('all');
      else location.assign('../');
    },
    cycle:dir=>{
      const entries=['',...book.map(g=>g.slug)],i=entries.indexOf(state.slug);
      choose(entries[(i+dir+entries.length)%entries.length]);
      reveal($('#intro'));
    }
  });
  window.addEventListener('pageshow',e=>{
    if(!e.persisted)return;
    try{pins=getPins(localStorage.getItem(store))}catch{}
    readURL();draw();
  });
}
try{
  const r=await fetch('book.json');
  if(!r.ok)throw Error('Workshop status '+r.status);
  workshop(await r.json());
}catch(err){
  console.error(err);
  $('#boot').hidden=false;
  $('#boot').innerHTML='The workshop guide couldn’t load. <a href="./">Try again</a> or <a href="../">browse the games</a>.';
}
