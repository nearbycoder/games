import {controller} from './guide/pad.mjs';
const entries=[...document.querySelectorAll('.seek')];
const starts=entries.map(el=>Number(el.dataset.start));
const player=document.querySelector('#reel');
const fault=document.querySelector('.fault');
let current=-1;
const update=()=>{
  let idx=-1;
  if(!player.ended){
    for(let n=0;n<entries.length;n++)if(starts[n]<=player.currentTime+.001)idx=n;
  }
  if(idx===current)return;
  if(current!==-1){
    delete entries[current].closest('li').dataset.current;
    entries[current].removeAttribute('aria-current');
  }
  current=idx;
  if(idx!==-1){
    entries[idx].setAttribute('aria-current','time');
    entries[idx].closest('li').dataset.current='';
  }
};
for(const ev of ['timeupdate','seeked','play','ended','loadedmetadata'])player.addEventListener(ev,update);
player.addEventListener('error',()=>fault.hidden=false);
player.addEventListener('playing',()=>fault.hidden=true);
function watch(index){
  player.currentTime=starts[index];
  player.play().catch(e=>{if(e.name!=='AbortError'&&e.name!=='NotAllowedError')fault.hidden=false});
  const rect=player.getBoundingClientRect();
  if(rect.top<0||rect.bottom>window.innerHeight){
    player.focus({preventScroll:true});
    player.scrollIntoView({block:'center',behavior:'instant'});
  }
  update();
}
for(const [i,anchor] of entries.entries()){
  anchor.addEventListener('click',e=>{
    if(e.ctrlKey||e.shiftKey||e.altKey||e.metaKey||e.button!==0)return;
    e.preventDefault();
    watch(i);
  });
}
document.addEventListener('visibilitychange',()=>{if(document.hidden)player.pause()});
controller({
  first:()=>entries[Math.max(0,current)],afterCycle:()=>entries[Math.max(0,current)],
  page:dir=>{watch((Math.max(0,current)+dir+entries.length)%entries.length);return false},
  cycle:()=>{const t=player.textTracks[0];if(t)t.mode=t.mode==='showing'?'disabled':'showing';return false},
  back:()=>{location.assign('./#games')},
  board:()=>{if(player.paused){player.scrollIntoView({block:'center',behavior:'instant'});player.play().catch(()=>{})}else player.pause();return false}
});
