// All on-screen commands remain ordinary links, buttons and selects.
export function controller({page,back,board,cycle,first=()=>document.querySelector('#board'),afterCycle=()=>document.querySelector('#which').offsetWidth?document.querySelector('#which'):document.querySelector('#games-list [aria-pressed="true"]')}){
  const help=document.querySelector('#controller');
  const selected=document.activeElement;
  let focus=selected,raf=0,timeout=0;
  const pressed=new Map();
  const clear=()=>{focus?.removeAttribute('data-pad-focus');focus=null};
  addEventListener('pointerdown',clear,{passive:true});
  addEventListener('keydown',clear);
  const visible=el=>el?.isConnected&&el.getClientRects().length>0&&!el.disabled;
  function move(el){
    if(!visible(el))return;
    clear();focus=el;el.dataset.padFocus='';
    el.focus({preventScroll:true});el.scrollIntoView({block:'nearest',inline:'nearest',behavior:'instant'});
  }
  function controls(){
    return [...document.querySelectorAll('header a,button:not([disabled]),main a,main select,footer a')].filter(visible);
  }
  function dir(x,y){
    const nodes=controls();
    if(!nodes.includes(focus))return move(nodes.includes(document.activeElement)?document.activeElement:first());
    const pos=el=>{const r=el.getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]};
    const [a,b]=pos(focus);
    let best,low=Infinity;
    for(const el of nodes){
      if(el===focus)continue;
      const [i,j]=pos(el);
      const gap=(i-a)*x+(j-b)*y;
      const other=Math.abs((i-a)*y-(j-b)*x);
      if(gap<2)continue;
      const score=gap+other*2.25+Math.max(0,other-gap)*2;
      if(score<low){best=el;low=score}
    }
    move(best);
  }
  function act(i){
    if(i===0){
      if(!visible(focus)||focus===document.body)return move(first());
      if(focus.tagName==='SELECT'){
        focus.selectedIndex=(focus.selectedIndex+1)%focus.options.length;
        focus.dispatchEvent(new Event('change',{bubbles:true}));
      }else focus.click();
      if(!visible(focus))move(visible(document.activeElement)&&document.activeElement!==document.body?document.activeElement:first());
    }else if(i===1){back();move(first())}
    else if(i===2){if(board()!==false)move(first())}
    else if(i===3){if(cycle(1)!==false)move(afterCycle())}
    else if(i===4||i===5){if(page(i===4?-1:1))move(document.activeElement)}
    else if(i===12)dir(0,-1);
    else if(i===13)dir(0,1);
    else if(i===14)dir(-1,0);
    else if(i===15)dir(1,0);
  }
  function read(time){
    raf=0;if(document.hidden)return;
    let pads=[];
    try{pads=Array.from(navigator.getGamepads?.()||[]).filter(x=>x?.connected)}catch{return}
    help.hidden=!pads.length;
    if(!pads.length){pressed.clear();timeout=setTimeout(begin,1300);return}
    for(const i of [0,1,2,3,4,5,12,13,14,15]){
      const now=pads.some(p=>p.buttons[i]?.pressed||(i>=12&&(p.axes[i<14?1:0]||0)*(i%2?1:-1)>.63));
      if(!now){pressed.delete(i);continue}
      if(!pressed.has(i)||(i>=12&&time>pressed.get(i))){
        act(i);pressed.set(i,time+(pressed.has(i)?155:375));
      }
    }
    raf=requestAnimationFrame(read);
  }
  function begin(){clearTimeout(timeout);if(!raf&&!document.hidden)raf=requestAnimationFrame(read)}
  if(navigator.getGamepads){
    addEventListener('gamepadconnected',begin);
    addEventListener('gamepaddisconnected',()=>{pressed.clear();clear()});
    document.addEventListener('visibilitychange',begin);
    addEventListener('pageshow',begin);
    begin();
  }
}
