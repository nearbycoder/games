import {test} from 'node:test';
import {readFile, stat} from 'node:fs/promises';
import {join} from 'node:path';
import assert from 'node:assert/strict';
import {indexBook,normalize} from '../guide/model.mjs';
import {compare,preview,limit,extraCount} from '../guide/progress.mjs';
import {validateParts,gameBook,shelf as localCollection} from './catalog.mjs';

const readJson=async path=>JSON.parse(await readFile(path,'utf8'));
const games=await readJson(join(localCollection,'src/lineup.json'));
const bits=Array.from({length:8},(_,i)=>i);
const {instance,module:compiled}=await WebAssembly.instantiate(await readFile(join(localCollection,'assets/musicbox.wasm')),{});
const e=instance.exports;
e.__wasm_call_ctors?.();
test('freestanding Blood box safely counts every unique discovery',()=>{
 assert.equal(WebAssembly.Module.imports(compiled).length,0);
 for(let mask=0;mask<256;mask++){
   assert.equal(e.box_count(mask),bits.filter(i=>mask&(1<<i)).length);
   for(let i=0;i<=10;++i){
     assert.equal(e.box_light(mask,i),i<8?mask|1<<i:mask);
     assert.equal(e.box_light(e.box_light(mask,i),i),e.box_light(mask,i));
   }
 }
});
test('all 255 nonempty shelf combinations respect filters, unseen toys, no repetition',()=>{
 assert.equal(e.box_pick(0,0,0,8,100),8);
 for(let mask=1;mask<256;mask++)for(let seen=0;seen<256;seen++){
   let tour=0,last=8;
   const length=e.box_count(mask);
   for(let t=0;t<length;t++){
     const index=e.box_pick(mask,seen,tour,last,((mask*4001+seen*17+t*2171)%9707));
     const bit=1<<index;
     assert(index<8&&(mask&bit)&&!(tour&bit));
     if(mask&~seen&~tour)assert(!(bit&seen));
     tour=e.box_light(tour,index);last=index;
   }
   assert.equal(tour,mask);
   if(length>1)assert.notEqual(e.box_pick(mask,255,0,last,0),last);
 }
});
test('each game is exactly selectable across a uniform draw',()=>{
 for(let mask=1;mask<256;mask++){
   const n=e.box_count(mask);
   const choices=new Set(Array.from({length:n},(_,t)=>e.box_pick(mask,0,0,8,t)));
   assert.equal(n,choices.size);
 }
});


const raw=await readJson(join(localCollection,'guide/book.json'));
const pairs=await readJson(join(localCollection,'src/pairings.json'));
const index=indexBook(structuredClone(raw));
test('the unindexed book and the search view agree on every upgrade and extra rank',()=>{
  assert.equal(raw.reduce((n,g)=>n+extraCount(g.id),0),1779);
  assert.equal(raw.reduce((n,g)=>n+g.parts.length,0),726);
  for(const entry of raw){
    const ranks=entry.parts.map(()=>1);
    const set=compare(entry,ranks);
    assert.equal(set.owned.size,entry.parts.length);
    assert.deepEqual(set.count,[2,2,2]);
    assert.deepEqual([...set.owned],entry.parts.map(item=>entry.id+'-'+item.id));
  }
});
test('save previews count distinct purchases and favor the closest pair',()=>{
  const ordered=[...new Set(index.all.map(item=>item.game))];
  for(const game of ordered){
    const ranks=game.parts.map(()=>0);
    assert.equal(compare(game,ranks).missing.size,ranks.length);
    for(const [choice,pair] of game.builds.entries()){
      const slots=pair.ids.map(id=>game.parts.findIndex(part=>part.id===id));
      ranks[slots[0]]=1;
      const near=compare(game,ranks);
      assert.equal(near.combo,choice);
      assert.equal(near.count[choice],1);
      ranks[slots[1]]=1;
      assert.equal(compare(game,ranks).count[choice],2);
    }
    const complete=compare(game,ranks.fill(3));
    assert.equal(complete.owned.size,ranks.length);
    assert.equal(complete.missing.size,0);
    assert.throws(()=>compare(game,ranks.slice(1)));
    assert.throws(()=>compare(game,ranks.fill(-1)));
  }
  for(const sample of ['','{}','[]','null','{"data":[]}',' '.repeat(limit+1)]){
    assert.throws(()=>preview(sample,ordered));
  }
});
test('each guide entry is searchable by name, effect and game and branch',()=>{
  assert.equal(raw.length,8);
  const real=new Set(games.map(g=>g.slug));
  assert(new Set(raw.map(t=>t.slug)).size===raw.length);
  for(const g of raw){
    assert(real.has(g.slug));
    const {parts,branches,uniqueEffects}=validateParts({...g,upgradeCount:g.parts.length},{title:g.title,upgrades:g.parts});
    assert(parts.length>=80);
    assert(branches.length>=2);
    assert(uniqueEffects>=parts.length*.90);
    assert.equal(g.builds.length,3);
    assert.deepEqual(gameBook({...g,upgradeCount:g.parts.length},{title:g.title,upgrades:g.parts},pairs[g.slug]),g);
    for(const p of parts){
      const key=g.id+'-'+p.id;
      assert(index.filter({slug:g.slug,branch:p.branch,search:p.name}).some(v=>v.key===key));
      assert(index.filter({search:p.description}).some(v=>v.key===key));
      const k=index.filter({selection:index.select([key,key,'-missing-'])});
      assert.equal(k.length,1);assert.equal(k[0].name,p.name);
    }
  }
  assert.equal(new Set(index.all.map(p=>p.key)).size,index.all.length);
  assert.equal(new Set(index.all.slice(0,raw.length).map(p=>p.game.id)).size,raw.length);
  assert.equal(index.all.length,raw.reduce((n,g)=>n+g.parts.length,0));
});
test('guide avoids repeated numbers, repeated labels and missing builds',()=>{
  const game=raw[0],g={...game,upgradeCount:game.parts.length},data=()=>({title:g.title,upgrades:structuredClone(g.parts)});
  for(const key of ['id','name']){
    const obj=data();
    obj.upgrades[1][key]=obj.upgrades[0][key];
    assert.throws(()=>validateParts(g,obj),/Repeated/);
  }
  for(const key of ['branch','description']){
    const obj=data();obj.upgrades[1][key]='  ';
    assert.throws(()=>validateParts(g,obj),/Invalid/);
  }
  const duplicate=data();duplicate.upgrades.pop();
  assert.throws(()=>validateParts(g,duplicate),/totals/);
  assert.throws(()=>gameBook(g,data(),[{...game.builds[0],ids:['','missing']}]),/missing/);
});
test('unusual input, diacritics, punctuation, and combination links',()=>{
  assert.equal(normalize('Matinée CUT'),'matinee cut');
  assert.equal(normalize('Cross-peen   FoRge'),'cross peen forge');
  assert.equal(normalize('Three’s'),'threes');
  assert(index.filter({search:'matinee'}).some(x=>x.name==='Matinée Cut'));
  assert.equal(index.filter({search:'"><script>'}).length,0);
  assert.equal(index.pairs.length,raw.reduce((n,g)=>n+g.builds.length,0));
  for(const combo of index.pairs){
    const keys=combo.items.map(x=>x.key);
    assert(keys.every(k=>k.startsWith(combo.game.id+'-')));
    const url=new URL('https://example.org/');
    url.hash='kit='+keys.join(',');
    const f=new URLSearchParams(url.hash.slice(1));
    assert.deepEqual([...index.select(f.get('kit').split(','))],keys);
    assert.equal(index.filter({selection:index.select(keys),slug:combo.game.slug}).length,2);
  }
});

test('the production site, each workshop and its paired tactics agree',async()=>{
  const html=await readFile(join(localCollection,'index.html'),'utf8');
  const data=JSON.parse(html.match(/<script[^>]*id="catalogue"[^>]*>([^<]+)<\/script>/)[1]);
  assert.equal(data.length,8);
  for(const [i,g] of games.entries()){
    assert.equal(g.id,i+1);
    assert.equal(data[i].slug,g.slug);
    assert.equal(data[i].title,raw[i].title);
    assert.equal(data[i].upgradeCount,raw[i].parts.length);
    assert.equal(data[i].play,raw[i].play);
    assert.equal(data[i].article,'https://www.nearbycoder.com/games/'+g.slug+'/');
    assert.equal(data[i].home,'https://nearbycoder.github.io/'+g.slug+'/');
    assert.equal(data[i].repo,'https://github.com/nearbycoder/'+g.slug);
    const keys=new Set();
    for(const pair of raw[i].builds){
      const key=pair.ids.slice().sort().join('+');
      assert(!keys.has(key));
      keys.add(key);
    }
  }
  assert(html.includes('https://buymeacoffee.com/nearbycoder'));
  assert((await stat(join(localCollection,'guide/pocket-cards.pdf'))).size>20000);
});

test('the film is 54 seconds of indexed, captioned chapters',async()=>{
  const times=await readJson(join(localCollection,'src/film/timeline.json'));
  const transcript=await readFile(join(localCollection,'transcript.html'),'utf8');
  const captions=await readFile(join(localCollection,'assets/trailer.vtt'),'utf8');
  const chapters=await readFile(join(localCollection,'assets/chapters.vtt'),'utf8');
  assert.equal(times.length,10);
  assert.equal((chapters.match(/ --> /g)||[]).length,10);
  let last=0,priorCue=0,num=0;
  for(const t of times){
    assert.equal(t.start,last);
    assert(t.start<=t.from&&t.from<t.to&&t.to<=t.end);
    assert(t.captions.length>=1);
    last=t.end;
    for(const [x,y,...lines] of t.captions){
      assert(x>=Math.max(priorCue,t.start)&&y<=t.end&&x<y);
      assert(lines.length>0&&lines.length<=2);
      assert(lines.join(' ').length/(y-x)<=20.5,'Check caption speed near '+x);
      priorCue=y;num++;
    }
    if(t.slug){
      const g=games.find(g=>g.slug===t.slug);
      assert.deepEqual(g.segment,[t.start,t.end]);
      assert(transcript.includes(g.play));
    }
  }
  assert.equal((captions.match(/ --> /g)||[]).length,num);
  assert.equal(last,54);
  const mp4=await readFile(join(localCollection,'assets/trailer.mp4'));
  assert(mp4.includes('moov')&&mp4.indexOf('moov')<mp4.indexOf('mdat'));
});

test('all pictures, effects and captures have pinned sources',async()=>{
  const images=await readJson(join(localCollection,'src/pictures.json'));
  const shots=await readJson(join(localCollection,'src/film/footage.json'));
  const fx=await readJson(join(localCollection,'src/film/cues.json'));
  const local=images.map(p=>'assets/media/'+p.to);
  assert.deepEqual(local,games.flatMap(g=>[g.cover,...g.stills]));
  assert.deepEqual(shots.map(s=>s.game),games.map(g=>g.slug));
  for(const record of [...images,...shots,...fx.filter(x=>x.game)]){
    assert(new URL(record.url).pathname.startsWith('/nearbycoder/'+record.game+'/'));
    assert.match(record.url,/^https:\/\/raw\.githubusercontent\.com\/nearbycoder\/[a-z0-9-]+\/[a-f0-9]{40}\//);
    assert.match(record.sha256,/^[a-f0-9]{64}$/);
  }
  const sizes=await Promise.all(local.map(p=>stat(join(localCollection,p))));
  assert(sizes.every(s=>s.size>512));
});
