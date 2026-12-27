import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {existsSync} from 'node:fs';
import {execFile} from 'node:child_process';
import {resolve,join,basename} from 'node:path';
import {promisify} from 'node:util';
import {shelf} from '../catalog.mjs';
import assert from 'node:assert/strict';
export const assets=join(shelf,'assets'),source=join(shelf,'src/film');
export const tmp=resolve(process.env.FILM_WORK||join(shelf,'.film'));
export const draft=process.argv.includes('--draft');
await mkdir(tmp,{recursive:true});
export const read=async path=>JSON.parse(await readFile(path,'utf8'));
export const cues=await read(join(source,'cues.json'));
export const timeline=await read(join(source,'timeline.json'));
export const lineup=await read(join(shelf,draft?'../guides.json':'src/lineup.json'));
export const fps=30;
assert.equal(timeline.length,10);
for(const [i,x] of timeline.entries()){
  assert(x.start===(i?timeline[i-1].end:0)&&x.end>x.start);
  assert(x.from>=x.start&&x.to<=x.end&&x.from<x.to);
  if(x.slug)assert.equal(x.slug,lineup[i-1].slug);
}
assert.equal(timeline.at(-1).end,54);
const exec=promisify(execFile);
export const run=(program,args,opts)=>exec(program,args,{maxBuffer:96*1024*1024,timeout:240000,...opts});
export const ff=(args,opts)=>run('ffmpeg',['-y','-nostdin','-hide_banner','-loglevel','error',...args],opts);
const hash=b=>createHash('sha256').update(b).digest('hex');
export async function fetchGameAsset({url,sha256,file,game}){
  assert(file===basename(file)&&file[0]!=='.');
  const path=join(tmp,file);
  if(draft&&existsSync(path))return path;
  const uri=new URL(url);
  assert.equal(uri.origin,'https://raw.githubusercontent.com');
  assert(lineup.some(g=>g.slug===game));
  assert(uri.pathname.startsWith('/nearbycoder/'+game+'/'));
  assert.match(uri.pathname.split('/')[3],/^[a-f0-9]{40}$/);
  if(existsSync(path)){assert.equal(hash(await readFile(path)),sha256,file+' has changed');return path}
  const response=await fetch(uri,{signal:AbortSignal.timeout(140000)});
  assert(response.ok,'Cannot read '+file+' at commit '+uri.pathname.split('/')[3]);
  const data=Buffer.from(await response.arrayBuffer());
  assert.equal(hash(data),sha256,file+' checksum');
  await writeFile(path,data);
  return path;
}
