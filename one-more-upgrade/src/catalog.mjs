import assert from 'node:assert/strict';
import {readFile,writeFile} from 'node:fs/promises';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {dirname,join,resolve} from 'node:path';

export const shelf=dirname(dirname(fileURLToPath(import.meta.url)));
const fold=s=>s.normalize('NFKC').toLowerCase().replace(/\s+/g,' ').trim();
const read=async file=>JSON.parse(await readFile(file,'utf8'));

export function validateParts(game,raw) {
  assert.equal(raw.title,game.title,'Unexpected workshop for '+game.slug);
  assert(Array.isArray(raw.upgrades));
  assert.equal(raw.upgrades.length,game.upgradeCount,'Release and workshop totals differ for '+game.slug);
  const ids=new Set(),names=new Set(),branches=new Set(),effects=new Set();
  const parts=raw.upgrades.map(({id,branch,name,description})=>{
    assert(typeof id==='string'||Number.isSafeInteger(id),'Missing part ID');
    id=String(id);
    // Public links use an ordered set of game number + stable workshop ID.
    assert.match(id,/^[A-Za-z0-9_.-]{1,80}$/);
    for(const text of [name,description,branch]){
      assert(typeof text==='string'&&text.trim()&&text.length<512,'Invalid text for '+id);
      assert(!/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(text));
    }
    assert(!ids.has(id),'Repeated ID '+id);
    assert(!names.has(fold(name)),'Repeated name '+name);
    ids.add(id);
    names.add(fold(name));
    effects.add(fold(description));
    branches.add(branch);
    return {id,branch,name,description};
  });
  assert(branches.size>=2&&effects.size>1,'Expected distinct choices');
  return {parts,branches:[...branches],uniqueEffects:effects.size};
}

export function gameBook(game,raw,pairings) {
  const {parts}=validateParts(game,raw);
  const ids=new Set(parts.map(p=>p.id));
  const builds=pairings.map(({name,tip,ids:items})=>{
    assert(typeof name==='string'&&name.length>0&&tip.length>=20,'Missing combination text');
    assert(items.length===2&&String(items[0])!==String(items[1]));
    items.forEach(id=>assert(ids.has(String(id)),game.slug+' missing part '+id));
    return {name,tip,ids:items.map(String)};
  });
  const {id,slug,title,color}=game;
  const play=game.play||'https://nearbycoder.github.io/'+slug+'/play/';
  assert.equal(new URL(play).origin,'https://nearbycoder.github.io');
  return {id,slug,title,color,play,builds,parts};
}

export async function build({games,pairs,load,allowPartial=false}) {
  const out=[];
  for(const g of games){
    const raw=await load(g);
    if(allowPartial&&!raw)continue;
    const combos=pairs[g.slug];
    assert(combos?.length>=2,g.title+' needs two tested pairings');
    out.push(gameBook(g,raw,combos));
  }
  if(!allowPartial)assert.equal(out.length,8);
  assert.equal(new Set(out.map(g=>g.id)).size,out.length);
  assert(out.length>0);
  const result=JSON.stringify(out)+'\n';
  await writeFile(join(shelf,'guide','book.json'),result);
  console.log(out.length+' workshops, '+out.reduce((n,g)=>n+g.parts.length,0)+' upgrades and '+out.reduce((n,g)=>n+g.builds.length,0)+' pairings.');
}

// Updating guide data is explicit. A normal site build only needs the checked-in book.
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
  const games=await read(join(shelf,'src/lineup.json'));
  const pairs=await read(join(shelf,'src/pairings.json'));
  const dir=process.argv[2];
  await build({games,pairs,load:async g=>{
    if(dir)return read(join(dir,g.slug,'upgrades.json'));
    const r=await fetch('https://nearbycoder.github.io/'+g.slug+'/upgrades.json',{signal:AbortSignal.timeout(25000)});
    assert(r.ok,g.slug+' status '+r.status);
    return r.json();
  }});
}
