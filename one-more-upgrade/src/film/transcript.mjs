// One timing sheet for the open transcript, closed captions, chapters and edit.
import {timeline,assets,source,tmp,lineup,draft} from './common.mjs';
import {join} from 'node:path';
import {writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
const escape=s=>String(s).replace(/[<>&"']/g,c=>({'<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;',"'":'&#39;'}[c]));
const stamp=t=>'00:00:'+t.toFixed(3).padStart(6,'0');
const short=t=>'0:'+String(Math.floor(t)).padStart(2,'0');
const captions=['WEBVTT'],chapters=['WEBVTT'];
let content='',last=0;
const list=[];
for(const [i,mark] of timeline.entries()){
  const game=mark.slug&&lineup[i-1];
  const title=game?.title||(i===0?'The wind-up':'One more turn');
  const words=[];
  for(const [from,to,...lines] of mark.captions){
    assert(from>=last&&from>=mark.start&&to<=mark.end&&to>from,'Bad caption timing for '+title);
    assert(lines.length>0&&lines.length<3&&lines.every(l=>l.length<=42));
    assert((lines.join(' ').length/(to-from))<=23,'Fast caption at '+from);
    last=to;
    captions.push(stamp(from)+' --> '+stamp(to)+'\n'+lines.map(escape).join('\n'));
    words.push(...lines.filter(l=>!l.startsWith('[')));
  }
  assert.equal(words.join(' '),mark.speech,'Narration changed for '+title);
  chapters.push(stamp(mark.start)+' --> '+stamp(mark.end)+'\n'+escape(title));
  if(game&&game.segment)assert.deepEqual(game.segment,[mark.start,mark.end]);
  list.push(`<li id="${mark.slug??mark.card}" class="scene" style="--light:${game?.color||'#ffcb61'}">
   <div class="scene-header"><a class="seek" data-start="${mark.start}" href="assets/trailer.mp4#t=${mark.start}" aria-label="${short(mark.start)} · Watch ${escape(title)}"><span aria-hidden="true"></span>${short(mark.start)}</a>
   <h2>${escape(title)}</h2></div>
   <div class="description">
    <p>${escape(mark.scene)}</p>
    <p class="noise">${escape(mark.sound)}</p>
    <p class="spoken"><span class="sr">Narrator</span>“${escape(mark.speech)}”</p>
    ${game?`<nav aria-label="${escape(title)}"><a class="direct" href="${escape(game.play||('https://nearbycoder.github.io/'+mark.slug+'/play/'))}">Play game <span aria-hidden="true">↗</span></a><a href="./#${mark.slug}/trailer">Full trailer</a><a href="./#${mark.slug}">Explore</a></nav>`:''}
   </div>
  </li>`);
}
const page=`<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" content="#031222">
<title>Trailer transcript · One More Upgrade · Nearby Arcade</title>
<meta name="description" content="Read the collection trailer, watch any of its ten chapters and jump straight into each of the eight games. Includes scene and sound descriptions.">
<link rel="canonical" href="https://games.nearbycoder.com/one-more-upgrade/transcript.html">
<link rel="stylesheet" href="arcade.css">
<link rel="stylesheet" href="transcript.css">
<link rel="icon" type="image/svg+xml" href="assets/key.svg">
</head>
<body>
<a class="skip" href="#transcript">Skip to transcript</a>
<header class="mast wrap">
 <a class="brand" href="./"><span aria-hidden="true">←</span> One More Upgrade</a>
 <nav aria-label="Collection"><a href="./#games">All games</a><a href="guide/">Upgrade guide</a></nav>
</header>
<main class="wrap screenplay">
 <section class="watch" aria-labelledby="name">
  <p class="eyebrow">Collection trailer <span></span> 54 seconds</p>
  <h1 id="name">One More Upgrade</h1>
  <video id="reel" controls playsinline preload="metadata" width="1280" height="720" poster="assets/trailer-poster.webp" aria-label="One More Upgrade trailer">
   <source src="assets/trailer.mp4" type="video/mp4">
   <track kind="captions" label="English" srclang="en" src="assets/trailer.vtt" default>
   <track kind="chapters" label="Games" srclang="en" src="assets/chapters.vtt">
   <p><a href="assets/trailer.mp4">Download the video</a> or follow the transcript.</p>
  </video>
  <div class="after-film">
   <p>Score <a href="assets/eighth-turn.mp3">The Eighth Turn</a></p>
   <a href="assets/trailer.mp4" download="One More Upgrade.mp4">Download film</a>
  </div>
  <p class="fault" hidden role="status">Couldn’t play the film. Try the download link.</p>
  <p id="controller" hidden>Use the D-pad to move, A to choose, X to play or pause, Y for captions and the bumpers to skip a scene. B returns to the games.</p>
 </section>
 <section class="script" aria-labelledby="transcript">
  <h2 id="transcript" tabindex="-1">Transcript</h2>
  <p>Choose a time to watch that scene. The narrator’s words appear in gold.</p>
  <ol>${list.join('\n')}</ol>
 </section>
</main>
<footer class="wrap"><a href="./#games">Choose a game</a><a href="https://buymeacoffee.com/nearbycoder">Buy me a coffee</a></footer>
<script type="module" src="transcript.js"></script>
</body>
</html>`;
await writeFile(join(assets,'trailer.vtt'),captions.join('\n\n')+'\n');
await writeFile(join(assets,'chapters.vtt'),chapters.join('\n\n')+'\n');
await writeFile(join(assets,'../transcript.html'),page.replace(/^ +$/gm,'')+'\n');
console.log((chapters.length-1)+' chapters and '+(captions.length-1)+' cues');
