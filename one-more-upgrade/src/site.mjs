import { writeFile, readFile, stat } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import assert from 'node:assert/strict';

const site=dirname(dirname(fileURLToPath(import.meta.url)));
const staging=process.argv.includes('--draft');
const data=JSON.parse(await readFile(join(site,staging?(process.argv.includes('--photos')?'../draft.json':'../guides.json'):'src/lineup.json'),'utf8'));
const root='https://games.nearbycoder.com/one-more-upgrade/';
const urls = g => {
  const base='https://nearbycoder.github.io/'+g.slug+'/';
  return {
    ...g, home:base, play:g.play||base+'play/', repo:'https://github.com/nearbycoder/'+g.slug,
    article:'https://www.nearbycoder.com/games/'+g.slug+'/',
    cover:'assets/media/'+g.slug+'.webp'
  };
};
const games=data.map(urls);
const tags = ['All games','Action','Strategy','Relaxed'];
const escape = s=>String(s).replace(/[<>&"']/g,c=>({'<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;',"'":'&#39;'}[c]));
const total = games.reduce((sum,g)=>sum+(g.upgradeCount||0),0);
assert.equal(new Set(games.map(g=>g.slug)).size,8);
assert(games.every((g,i)=>g.id===i+1&&tags.includes(g.mood)&&/^[a-z0-9-]+$/.test(g.slug)));
if(!staging){
  const book=JSON.parse(await readFile(join(site,'guide/book.json'),'utf8'));
  assert.equal(book.length,games.length);
  for(const game of games){
    const entry=book.find(x=>x.slug===game.slug);
    assert(entry && entry.parts.length===game.upgradeCount && entry.play===game.play);
    assert.equal(new URL(game.play).origin,'https://nearbycoder.github.io');
    assert(game.upgradeCount>=80);
    assert(game.stills.length>=5 && game.stills.length===game.alts.length && game.alts.every(x=>x.trim()));
    assert(game.coverAlt?.length>10 && game.segment.length===2 && game.segment[0]<game.segment[1]);
    for(const k of ['trailer','poster','captions','transcript','play','home','repo','article','voice']){
      assert(game[k]&&new URL(game[k]).protocol==='https:',game.slug+' '+k);
    }
    for(const asset of [game.cover,...game.stills])assert((await stat(join(site,asset))).size>512,asset);
    for(const size of ['icon','card'])assert((await stat(join(site,'assets/media/'+game.slug+'-'+size+'.webp'))).size>512);
  }
  for(const path of ['guide/pocket-cards.pdf','assets/engine-compact.webp'])assert((await stat(join(site,path))).size>2048);
  for(const name of ['musicbox.wasm','trailer.mp4','trailer.vtt','trailer-poster.webp','share.jpg','engine.webp','eighth-turn.mp3'])assert((await stat(join(site,'assets',name))).size>100,name);
}

const paths={
 'book':'<path d="M3 5q5-2 9 1 4-3 9-1v15q-5-2-9 1-4-3-9-1zM12 6v15"/>',
 'play':'<path fill="currentColor" stroke="none" d="M6 3.8a1 1 0 0 1 1.56-.84l13.1 8.2a1 1 0 0 1 0 1.68l-13.1 8.2A1 1 0 0 1 6 20.2Z"/>',
 'watch':'<circle cx="12" cy="12" r="9.5"/><path fill="currentColor" stroke="none" d="m10 7.7 6.4 4.3-6.4 4.3z"/>',
 'down':'<path d="M12 4v16m-7-7 7 7 7-7"/>',
 'back':'<path d="M20 12H4m7 7-7-7 7-7"/>',
 'go':'<path d="M4 12h16m-7-7 7 7-7 7"/>',
 'ext':'<path d="M5 19 19 5M6 5h13v13"/>',
 'left':'<path d="m15 5-7 7 7 7"/>',
 'right':'<path d="m9 5 7 7-7 7"/>',
 'close':'<path d="M5 5l14 14M19 5 5 19"/>',
 'coffee':'<path d="M3 8h14v6a6 6 0 0 1-6 6H9a6 6 0 0 1-6-6zM17 9h2a3 3 0 0 1 0 6h-2M5 3v1m5-2v2m5-1v1"/>',
 'shuffle':'<path d="M3 6h2c6 0 7 12 13 12h3m-3-3 3 3-3 3M3 18h2c1.5 0 3-1 4.5-3.3M14 9.5C15.5 7 17 6 18.5 6H21l-3-3m3 3-3 3"/>',
 'music':'<path d="M9 18V6l11-3v12M9 9l11-3"/><ellipse cx="6" cy="18" rx="3" ry="2.5"/><ellipse cx="17" cy="15" rx="3" ry="2.5"/>',
 'sound':'<path d="M3 9h4l5-5v16l-5-5H3zM16 8q3 4 0 8M19 5q6 7 0 14"/>',
 'silence':'<path d="M3 9h4l5-5v16l-5-5H3zM16 9l6 6m0-6-6 6"/>',
 'pause':'<path d="M8 5v14m8-14v14" stroke-width="5"/>',
 'key':'<path d="m13.5 10.5-9 9M7 16.8l2.6 2.6M4.5 19.5l1.6 1.6"/><circle cx="16.5" cy="7.5" r="4.7"/>',
 'share':'<path d="M10 14l4-4m-5 0-3 3a4 4 0 0 0 5.7 5.7l3.5-3.5M9 8.5l3.5-3.5a4 4 0 1 1 5.7 5.7l-3 3"/>',
 'star':'<path d="M12 .5c.9 7.9 2.6 10 11.5 11.5-8.9 1.5-10.6 3.6-11.5 11.5C11.1 15.6 9.4 13.5.5 12c8.9-1.5 10.6-3.6 11.5-11.5" fill="currentColor" stroke="none"/>',
 'check':'<path d="m4 12 5 5L20 6"/>',
 'download':'<path d="M4 16v4h16v-4m-8-13v12l-5-5m5 5 5-5"/>',
 'info':'<circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-9v.2"/>'
};
const svg = name=>'<svg class="icon" aria-hidden="true"><use href="#i-'+name+'"/></svg>';
const defs=Object.entries(paths).map(([k,p])=>'<symbol viewBox="0 0 24 24" id="i-'+k+'">'+p+'</symbol>').join('');
const button=(id,icon,title)=>'<button class="round" id="'+id+'" title="'+title+'" aria-label="'+title+'">'+svg(icon)+'</button>';
const schema={'@context':'https://schema.org','@type':'ItemList',name:'One More Upgrade',numberOfItems:8,itemListElement:games.map(g=>({'@type':'ListItem',position:g.id,name:g.title,url:g.play}))};
const page=`<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" content="#031322">
<title>One More Upgrade · Eight free incremental games · Nearby Arcade</title>
<meta name="description" content="Fly a kite into a thunderstorm, conduct a coral choir or run a railway through a living tree. Play eight free, open-source incremental games in your browser.">
<link rel="canonical" href="${root}">
<meta property="og:title" content="One More Upgrade">
<meta property="og:description" content="Eight free incremental games. One very busy music box.">
<meta property="og:type" content="website"><meta property="og:url" content="${root}">
<meta property="og:image" content="${root}assets/share.jpg"><meta property="og:image:alt" content="A miniature railway curves through eight worlds on an ornate music box.">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" type="image/svg+xml" href="assets/key.svg">
<link rel="preload" as="font" type="font/woff2" href="assets/fonts/fraunces-latin-full-normal.woff2" crossorigin>
<link rel="preload" as="font" type="font/woff2" href="assets/fonts/space-grotesk.woff2" crossorigin>
<link rel="stylesheet" href="arcade.css">
<script type="application/ld+json">${JSON.stringify(schema)}</script>
</head>
<body>
<svg class="symbols" role="presentation" aria-hidden="true">${defs}</svg>
<a class="skip" href="#games">Skip to games</a>
<header class="mast wrap">
 <a class="brand" href="https://games.nearbycoder.com/" aria-label="Back to Nearby Arcade">${svg('back')}<img src="assets/arcade.svg" alt="Nearby Arcade" width="160" height="22"></a>
 <nav aria-label="Collection"><a class="book-link" href="guide/" title="Upgrade guide">${svg('book')}<span>Upgrade guide</span></a><button class="music-link" id="music" aria-pressed="false" title="Play the music box">${svg('music')}<span>Music box</span><span class="bars" aria-hidden="true"><b></b><b></b><b></b><b></b></span></button>
 <a class="coffee" href="https://buymeacoffee.com/nearbycoder" target="_blank" rel="noopener">${svg('coffee')}<span>Buy me a coffee</span>${svg('ext')}</a></nav>
</header>
<main>
<section class="hero wrap" aria-labelledby="name">
 <div class="headline">
  <p class="eyebrow"><span></span> Eight incremental games <span></span></p>
  <h1 id="name">One More <em>Upgrade</em></h1>
  <p class="pitch">Start with a single spark, a scrap of bread or a length of string. See how far one little change can go.</p>
  <div class="hero-buttons"><a class="button major" href="#games">Pick a game ${svg('down')}</a><button class="button line" id="highlights">${svg('watch')} Watch trailer</button></div>
  <p class="facts">Free to play ${svg('star')} No installs ${svg('star')} Open source</p>
 </div>
 <figure class="box" aria-label="Choose a miniature to explore its game">
  <div class="machine" id="machine">
   <img src="assets/engine.webp" srcset="assets/engine-compact.webp 864w, assets/engine.webp 1536w" sizes="(max-width:520px) 100vw, (max-width:760px) 520px, (max-width:1540px) 56vw, 910px" width="1536" height="1024" alt="A brass music box carries a little train through a theatre, a coral sea and a forest. Eight miniature toys stand for eight games." fetchpriority="high">
   <div id="lights" aria-hidden="true"></div>
   ${games.map(({area:[x,y,w,h],id,title,toy})=>`<button class="miniature" data-piece="${id-1}" style="--x:${x}%;--y:${y}%;--w:${w}%;--h:${h}%" aria-label="${toy}. Explore ${title}"><span>${title}</span></button>`).join('\n   ')}
   <button class="miniature wind" style="--x:90.7%;--y:72%;--w:11%;--h:15%" id="key" aria-label="Wind the key for a surprise"><span>Wind the key</span></button>
  </div>
  <figcaption><span class="hairline"></span><button id="discover"><span class="toy-stars" aria-hidden="true">${games.map(()=>svg('star')).join('')}</span><span id="hint">Find the eight toys</span></button><span class="hairline"></span></figcaption>
 </figure>
</section>
<section class="shelf wrap" id="games" aria-labelledby="shelf-name" tabindex="-1">
 <div class="rule" aria-hidden="true"><span></span>${svg('star')}<span></span></div>
 <div class="shelf-top">
  <h2 id="shelf-name">The games</h2>
  <div class="sort" role="group" aria-label="Filter games by play style">
    ${tags.map((t,i)=>'<button aria-pressed="'+(i===0)+'" data-filter="'+t+'">'+t+'</button>').join('')}
  </div>
  <button id="random" class="lucky">${svg('shuffle')} Surprise me</button>
 </div>
 <div class="tiles">
 ${games.map(g=>`<article class="game" data-mood="${g.mood}" style="--tint:${g.color}">
  <a class="picture" href="${g.home}" data-open="${g.id-1}" aria-label="Preview ${g.title}"><img src="${g.cover}" ${g.coverAlt?'srcset="assets/media/'+g.slug+'-card.webp 736w, '+g.cover+' 1080w" sizes="(max-width:580px) 90vw, (max-width:1000px) 44vw, (max-width:1550px) 22vw, 355px"':''} alt="" width="840" height="470" loading="lazy"><span class="film">${svg('watch')} Preview</span></a>
  <div class="card-body">
   <p class="category">${escape(g.genre)} <span aria-hidden="true">/</span> ${g.upgradeCount||'80+'} upgrades</p>
   <h3><a href="${g.home}" data-open="${g.id-1}">${escape(g.title)}</a></h3>
   <p class="summary">${escape(g.tagline)}</p>
   <div class="actions"><a href="${g.play}" class="start" aria-label="Play ${g.title}">${svg('play')} Play</a>
   <button class="trailer" data-trailer="${g.id-1}" aria-label="Watch the trailer for ${g.title}">${svg('watch')} Trailer</button></div>
  </div>
 </article>`).join('\n ')}
 </div>
 <div class="shelf-footer">
  <p class="small-note" id="shelf-note"><span id="count">Eight games</span> <span aria-hidden="true">·</span> ${total||640} upgrades <span aria-hidden="true">·</span> Touch, keyboard, mouse and gamepad</p>
  <a class="book-link" href="guide/">${svg('book')} Explore the upgrade guide ${svg('go')}</a>
 </div>
</section>
</main>
<footer class="wrap"><div class="rule" aria-hidden="true"><span></span>${svg('star')}<span></span></div>
<div class="foot-content"><p>Made by <a href="https://www.nearbycoder.com/games/">Nearby Coder</a> with <a href="https://blood-lang.org/">Blood</a>.</p>
<div><button id="help">Controls &amp; credits</button><a href="https://github.com/nearbycoder/games/tree/main/one-more-upgrade">Source ${svg('ext')}</a><a class="support" href="https://buymeacoffee.com/nearbycoder" target="_blank" rel="noopener">Buy me a coffee ${svg('coffee')}</a></div></div></footer>
<div id="toast" role="status" aria-live="polite"></div>
<dialog id="viewer" aria-labelledby="feature-name">
 <div class="frame"><div class="controls-top"><span id="section-name"></span><span id="position"></span><span class="spring"></span><button class="plain" id="share" aria-label="Copy a link to this game" title="Copy link">${svg('share')}</button>${button('close','close','Close')}</div>
 <div id="view"></div></div>
</dialog>
<audio src="assets/eighth-turn.mp3" id="theme" preload="none"></audio>
<noscript><p class="wrap">Each Play link works without the music box controls. The games need JavaScript and WebAssembly.</p></noscript>
<script id="catalogue" type="application/json">${JSON.stringify(games).replace(/</g,'\\u003c')}</script>
<script src="arcade.js" defer></script>
</body></html>`;
await writeFile(join(site,'index.html'),page+'\n');
console.log(games.length+' games. '+(staging?'Local development data.':total+' verified upgrade nodes.'));
