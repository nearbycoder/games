import {assets,source,cues,tmp,timeline,ff,run,fetchGameAsset} from './common.mjs';
import {join} from 'node:path';
import {writeFile,unlink} from 'node:fs/promises';
import assert from 'node:assert/strict';
const rate=48000,samples=54*rate;
const stereo=new Float32Array(samples*2);
const amp=db=>10**(db/20);
const fade=v=>v<=0?0:v>=1?1:v*v*(3-2*v);
async function wave(path,channels=1){
  const {stdout}=await ff(['-i',path,'-vn','-ar',String(rate),'-ac',String(channels),'-f','f32le','pipe:1'],{encoding:'buffer'});
  return new Float32Array(stdout.buffer,stdout.byteOffset,stdout.byteLength/4);
}
const voice=await wave(join(source,'narrator.flac'));
const music=await wave(join(assets,'eighth-turn.mp3'),2);
assert.equal(voice.length,samples);assert(Math.abs(music.length/2-samples)<rate/25);
// Keep space for speech without the music pumping on individual syllables.
const pad=new Float32Array(samples);
for(const {from,to} of timeline) {
  for(let i=Math.max(0,Math.floor((from-.28)*rate));i<Math.min(samples,(to+.29)*rate);i++){
    const t=i/rate;
    pad[i]=Math.max(pad[i],fade((t-from+.28)/.28)*fade((to+.29-t)/.29));
  }
}
for(let i=0;i<samples;i++){
  const t=i/rate;
  const bed=amp(4-3*fade((t-1.5)/4)-3*fade((t-21)/10)-3.8*fade((t-31)/8)-5.7*pad[i]);
  const narrator=voice[i]*amp(-.8);
  for(let b=0;b<2;b++)stereo[i*2+b]=(music[i*2+b]||0)*bed+narrator;
}
for(const cue of cues){
  const path=cue.game?await fetchGameAsset(cue):join(assets,cue.file);
  const fx=await wave(path);
  const offset=Math.round(rate*cue.source),first=Math.round(rate*cue.at);
  const total=Math.min(samples-first,Math.round(rate*cue.length),fx.length-offset);
  assert(total>0,cue.file);
  const end=Math.min(.22,total/rate*.16),gain=amp(cue.gain);
  const l=Math.sqrt(1-cue.pan),r=Math.sqrt(1+cue.pan);
  for(let n=0;n<total;n++){
    const v=fx[offset+n]*gain*fade(n/(.003*rate))*fade((total-n-1)/(rate*end));
    stereo[(first+n)*2]+=v*l;stereo[(first+n)*2+1]+=v*r;
  }
}
const raw=join(tmp,'premix.f32le');
await writeFile(raw,Buffer.from(stereo.buffer));
try{
 const file=['-nostdin','-hide_banner','-nostats','-f','f32le','-ar','48000','-ac','2','-i',raw];
 const target='loudnorm=I=-16.5:LRA=14:TP=-1.9';
 const {stderr}=await run('ffmpeg',[...file,'-af',target+':print_format=json','-f','null','-']);
 const stats=JSON.parse(stderr.slice(stderr.lastIndexOf('{'),stderr.lastIndexOf('}')+1));
 const gain=target+':measured_I='+stats.input_i+':measured_TP='+stats.input_tp+':measured_LRA='+stats.input_lra+':measured_thresh='+stats.input_thresh+':offset='+stats.target_offset+':linear=true:print_format=summary';
 const out=await run('ffmpeg',['-y',...file,'-af',gain+',aresample=48000,apad=whole_dur=54,atrim=0:54','-c:a','pcm_s24le',join(tmp,'mix.wav')]);
 console.log(out.stderr.split('Input Integrated:').at(-1));
}finally{await unlink(raw)}
