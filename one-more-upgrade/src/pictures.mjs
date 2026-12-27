// Optimize the original game covers and captures. Source URLs and digests are pinned in pictures.json.
// No external image requests are made by the collection grid or screenshot viewer.
import {join,basename,dirname,resolve} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {mkdir,copyFile,stat,readFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {assets,ff,fetchGameAsset,read,lineup} from './film/common.mjs';

async function variant(input,file,width,quality) {
 await ff(['-threads','2','-i',input,'-map_metadata','-1','-frames:v','1','-vf',
  'scale='+width+':-2:flags=lanczos,setsar=1','-c:v','libwebp','-compression_level','5','-quality',String(quality),file]);
 return (await stat(file)).size;
}
export const smallBox=()=>variant(join(assets,'engine.webp'),join(assets,'engine-compact.webp'),864,87);

export async function convert(record,input){
 const {width,height,format,to,kind}=record;
 assert(Number.isSafeInteger(width)&&Number.isSafeInteger(height)&&width*height<40000000&&Math.min(width,height)>0);
 assert(/^[a-z0-9-]+\.webp$/.test(to));
 assert(['cover','screenshot'].includes(kind));
 const dir=join(assets,'media'),target=join(dir,to);
 await mkdir(dir,{recursive:true});
 const cover=kind==='cover',limit=cover?1080:1600,h=cover?800:1080;
 const source=await stat(input);
 const scale=Math.min(1,limit/width,h/height);
 const canCopy=format==='WEBP'&&scale===1&&source.size<(cover?180000:430000);
 if(canCopy)await copyFile(input,target);
 else{
   const w=Math.max(2,Math.round(width*scale/2)*2),z=Math.max(2,Math.round(height*scale/2)*2);
   await ff(['-threads','2','-i',input,'-map_metadata','-1','-frames:v','1','-vf',`scale=${w}:${z}:flags=lanczos,setsar=1`,'-c:v','libwebp','-compression_level','5','-quality',cover?'85':'86',target]);
   if(scale===1&&format==='WEBP'&&(await stat(target)).size>source.size)await copyFile(input,target);
 }
 let bytes=(await stat(target)).size;
 if(cover){
  bytes+=await variant(input,target.replace(/\.webp$/,'-icon.webp'),176,78);
  bytes+=await variant(input,target.replace(/\.webp$/,'-card.webp'),736,81);
 }
 return bytes;
}

if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
 const records=await read(join(dirname(fileURLToPath(import.meta.url)),'pictures.json'));
 const expected=lineup.flatMap(g=>[g.cover,...g.stills].map(f=>basename(f)));
 assert.deepEqual(records.map(r=>r.to),expected);
 let bytes=await smallBox();
 for(const r of records){
   const original=await fetchGameAsset(r);
   bytes+=await convert(r,original);
 }
 console.log(records.length+' originals and responsive sizes, '+(bytes/1000000).toFixed(1)+' MB in total.');
}
