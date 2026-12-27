// Static social art, title animation, and transparent in-film labels.
// Only the media build needs Playwright. The live site is entirely static.
import { createRequire } from 'node:module';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { spawn,execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { resolve,join } from 'node:path';
import { shelf } from '../catalog.mjs';
import { once } from 'node:events';
const run=promisify(execFile);
const local=createRequire(import.meta.url);
const {chromium}=process.env.MEDIA_TOOLKIT ? createRequire(join(resolve(process.env.MEDIA_TOOLKIT),'package.json'))('playwright') : local('playwright');
const assets=join(shelf,'assets');
const tmp=resolve(process.env.FILM_WORK||join(shelf,'.film'));
await mkdir(tmp,{recursive:true});
const fast=process.argv.includes('--stills');
const src=async(path,mime)=>'data:'+mime+';base64,'+(await readFile(join(assets,path))).toString('base64');
const [image,display,body,logo]=await Promise.all([src('engine.webp','image/webp'),src('fonts/fraunces-latin-full-normal.woff2','font/woff2'),src('fonts/space-grotesk.woff2','font/woff2'),src('arcade.svg','image/svg+xml')]);
const font=`@font-face{font-family:F;src:url(${display});font-weight:100 900}@font-face{font-family:S;src:url(${body});font-weight:300 700}`;
const points=[[27.1,11.4],[19.9,33],[33.3,71],[45.9,52],[31,22],[55.2,13.1],[47.5,28.3],[63,38.9],[70.2,15.2],[80.2,13.4],[90.5,44.3],[65.9,81.5],[29.5,80.2],[71,60.5],[55.1,55.8],[60.2,68.5],[10,43],[90,72]];
function art(kind){
 const close=kind==='end',social=kind==='share';
 return `<!doctype html><html lang="en"><meta charset="utf-8"><title>One More Upgrade</title>
 <style>
 ${font}
 *{box-sizing:border-box;margin:0}
 body{width:100vw;height:100vh;background:radial-gradient(ellipse 50% 85% at 15% 44%,#11314c,#071728 64%,#031222);font:600 2vw S;color:#fff0ce;overflow:hidden}
 .model{position:absolute;z-index:0;top:49%;right:-.5vw;translate:0 -50%;width:64vw;aspect-ratio:1.5;mask-image:radial-gradient(ellipse 55% 58%,#000 80%,#000d 88%,transparent 99%)}
 .model img{width:100%;height:100%;display:block}
 .ink{position:absolute;inset:0;box-shadow:inset 0 0 5vw #010814c2;background:radial-gradient(ellipse 50% 66% at 67% 52%,transparent 55%,#04112152)}
 .copy{position:absolute;inset:0 auto 0 5vw;display:flex;align-items:flex-start;flex-direction:column;justify-content:center}
 .company{position:absolute;left:5.3vw;top:6.5vh;width:15.5vw}
 .kicker{display:flex;align-items:center;gap:.95vw;text-transform:uppercase;font-size:1.29vw;font-weight:670;letter-spacing:.2em;color:#83e7da;margin:.2vw .36vw 1.78vw}
 .kicker::before{content:"";width:2.3vw;height:.12vw;background:currentColor}
 h1{font:845 8.23vw/.92 F;letter-spacing:-.024em;word-spacing:.025em;font-variation-settings:"opsz" 131,"SOFT" 25,"WONK" 1;color:#fff2d2;filter:drop-shadow(.05vw .62vw .22vw #020817cc)}
 h1 span{display:block;white-space:nowrap;text-shadow:0 .16vw #cf8544,0 .32vw #9b4922,0 .49vw #4f2922;position:relative}
 h1 .gold{font-size:1.064em;color:#ffc44f;text-shadow:0 .18vw #eb6828,0 .35vw #c93f23,0 .55vw #7c3025}
 .sub{font-size:1.86vw;font-weight:520;line-height:1.35;letter-spacing:-.01em;color:#ffedce;margin:2.6vw 0 0 .4vw;max-width:37vw}
 .where{display:flex;align-items:center;position:absolute;bottom:6.6vh;left:5.3vw;font-size:1.59vw;letter-spacing:.016em;gap:1vw;color:#ffd782;font-weight:620}
 .where span{display:inline-flex;align-items:center;padding:.6vw 1.06vw .59vw 1.18vw;min-width:24vw;background:#ffcc65;color:#142737;font-weight:730;box-shadow:0 .3vw 0 #965127;border-radius:.74vw}
 .smallstar{position:absolute;background:#fff0ac;opacity:.67;width:.78vw;height:.78vw;clip-path:polygon(50% 0,58% 36%,68% 43%,100% 50%,62% 57%,57% 67%,50% 100%,43% 66%,37% 57%,0 50%,38% 43%,44% 36%)}
 .glow{position:absolute;width:12%;height:12%;translate:-50% -50%;background:radial-gradient(ellipse closest-side,#fffaddc9,#ffdb62b8 12%,#ffb02e22 50%,transparent);mix-blend-mode:screen;opacity:.5}
 .glow b{position:absolute;top:50%;left:50%;translate:-50% -50%;width:29%;height:55%;filter:drop-shadow(0 0 .2vw #ffe7b8);background:white;clip-path:polygon(50% 0,59% 41%,100% 50%,60% 59%,50% 100%,41% 58%,0 50%,42% 41%)}
 .ring{position:absolute;inset:2.7vh 1.35vw;border:1.8px solid #e3b95d45;border-radius:1.62vw;mask-image:linear-gradient(100deg,#fff,transparent 58%,#fffa)}
 .flourish{position:absolute;top:77%;left:5.3vw;width:28vw;height:2px;background:linear-gradient(90deg,#d1a245,transparent);transform-origin:left}
 .flourish:before{position:absolute;top:1px;content:"";height:.58vw;width:.58vw;background:#f3bf54;transform:translateY(-50%) rotate(45deg)}
 </style>
 <div class="ink"></div>
 <div class="model"><img alt="" src="${image}">${points.map(([x,y])=>'<span class="glow" style="left:'+x+'%;top:'+y+'%"><b></b></span>').join('')}</div>
 <div class="ring"></div>
 <img class="company" src="${logo}" alt="Nearby Arcade">
 <div class="copy">
  <p class="kicker">${close?'Every game is free':'Eight incremental games'}</p>
  <h1><span class="first">One More</span><span class="gold">Upgrade</span></h1>
  <p class="sub">${close?'Pick a toy. Start a new world.':social?'Free to play in your browser.':'One key turns eight little worlds.'}</p>
 </div>
 <div class="where">${close?'<span>games.nearbycoder.com</span>':'games.nearbycoder.com'}</div>
 <div class="flourish"></div>
 <script>
 const stars=Array.from(document.querySelectorAll('.glow'));
 const clamp=x=>Math.min(1,Math.max(0,x));
 const ease=x=>1-Math.pow(1-clamp(x),3);
 const layers=['.kicker','.first','.gold','.sub','.where','.flourish'].map(s=>document.querySelector(s));
 for(let i=0;i<41;i++){
   const b=document.createElement('b');
   b.className='smallstar';
   b.style.left=(3+((i*112.83+5.4)%94))+'%';
   b.style.top=((i*119.23)%93+3)+'%';
   if(parseFloat(b.style.left)<42&&parseFloat(b.style.top)>20&&parseFloat(b.style.top)<79)continue;
   const s=.18+((i*323.4)%72)*.01;b.style.width=b.style.height=s+'vw';
   document.querySelector('.ink').append(b);
 }
 const glitter=Array.from(document.querySelectorAll('.smallstar'));
 window.sample=t=>{
   for(const [i,e] of layers.entries()){
     const v=ease((t-(${close?'.05':'.09'})*i)/.43);
     e.style.opacity=.12+v*.88;
     e.style.transform=i===5?'scaleX('+v+')':'translateY('+((1-v)*1.8)+'vw)';
   }
   for(const [i,el] of stars.entries()){
     const w=Math.max(0,Math.cos((i*.73258+t*.47)*Math.PI*2));
     const a=w*w*w*w;
     el.style.opacity=.07+a*.92;el.style.transform='scale('+(.37+a*.68)+') rotate('+Math.round(t*21)+'deg)';
   }
   for(const [i,el] of glitter.entries()){
     el.style.opacity=.5+Math.sin(i*95.113+t*3.23)*.39;
   }
 };
 window.sample(1.73);
 </script></html>`;
}

const escape=s=>s.replace(/[<&>"]/g,c=>({'<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;'}[c]));
function tag(g){
 return `<!doctype html><html lang="en"><meta charset="utf-8"><style>
 ${font}
 *{box-sizing:border-box;margin:0}body{background:transparent;padding:3px}
 .tag{display:inline-flex;align-items:center;background:#061627f7;gap:13px;color:#ffefcd;border-radius:12px;box-shadow:0 3px 0 #0004;border:1.5px solid #f4dbab91;padding:6px 18px 8px 8px;font:735 29px/1.12 F;letter-spacing:-.52px;white-space:nowrap}
 .idx{display:grid;place-items:center;min-width:48px;min-height:45px;border-radius:7px;background:${g.color};color:#061627;font:790 26px/1 S}
 </style><div class="tag"><span class="idx">${String(g.id).padStart(2,'0')}</span>${escape(g.title)}</div></html>`;
}
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||undefined,args:['--disable-dev-shm-usage','--disable-accelerated-2d-canvas','--disable-gpu-rasterization']});
const page=await browser.newPage({viewport:{width:1280,height:720}});
async function set(text,width=1280,height=720){
 await page.setViewportSize({width,height});
 await page.setContent(text);
 await page.evaluate(async()=>{await document.fonts.ready;await Promise.all([...document.images].map(i=>i.decode()))});
}
try{
 await set(art('share'),1200,630);
 await page.screenshot({path:join(assets,'share.jpg'),type:'jpeg',quality:95});
 for(const [kind,n] of [['intro',90],['end',123]]){
   await set(art(kind));
   const still=join(tmp,kind+'.png');
   await page.screenshot({path:still});
   if(kind==='intro')await run('ffmpeg',['-y','-v','error','-i',still,'-frames:v','1','-c:v','libwebp','-quality','92',join(assets,'trailer-poster.webp')]);
   if(fast)continue;
   const args=['-v','error','-y','-f','image2pipe','-r','30','-vcodec','png','-i','pipe:0','-pix_fmt','yuv444p','-c:v','libx264','-threads','3','-crf','8','-preset','veryfast','-an',join(tmp,kind+'.mkv')];
   const ff=spawn('ffmpeg',args,{stdio:['pipe','ignore','inherit']});
   const done=once(ff,'exit');
   for(let i=0;i<n;i++){
     await page.evaluate(t=>window.sample(t),i/30);
     const still=await page.screenshot({type:'png'});
     if(!ff.stdin.write(still))await once(ff.stdin,'drain');
   }
   ff.stdin.end();
   const [exit]=await done;
   if(exit!==0)throw Error('Animation export failed for '+kind);
 }
 const lineup=JSON.parse(await readFile(join(shelf,process.argv.includes('--draft')?'../guides.json':'src/lineup.json')));
 for(const g of lineup){
   await set(tag(g),820,85);
   const clip=await page.evaluate(()=>{const box=document.querySelector('.tag').getBoundingClientRect();return {x:0,y:0,width:Math.ceil((box.right+4)/2)*2,height:Math.ceil((box.bottom+6)/2)*2}});
   await page.screenshot({path:join(tmp,g.id+'.png'),omitBackground:true,clip});
 }
} finally{await browser.close()}
