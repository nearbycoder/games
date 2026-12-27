// Build the reel from clean in-engine captures. No footage is created by the compositor.
import {assets,source,fps,tmp,timeline,ff,run,read,fetchGameAsset,draft,lineup} from './common.mjs';
import {join} from 'node:path';
import {writeFile,rename} from 'node:fs/promises';
import assert from 'node:assert/strict';
const output=join(tmp,'reel.mp4');
const shots=await read(join(draft?tmp:source,'footage.json'));
assert.equal(shots.length,8);
const inputs=[],filters=[],streams=[];
const chapters=[';FFMETADATA1','title=One More Upgrade','artist=Nearby Arcade','comment=Eight free incremental games at games.nearbycoder.com'];
let nextInput=0;
const add=(...args)=>{inputs.push('-threads','2',...args);return nextInput++};
const runTime=timeline.at(-1).end;
const within=(n,a,b)=>Number.isFinite(n)&&n>=a&&n<=b;
for(const [i,section] of timeline.entries()){
  const game=section.slug&&lineup[i-1];
  const shot=game&&shots[i-1];
  const duration=section.end-section.start;
  const length=Math.round(duration*fps);
  assert(Math.abs(length/fps-duration)<.001);
  chapters.push('[CHAPTER]','TIMEBASE=1/1000','START='+Math.round(1000*section.start),'END='+Math.round(1000*section.end),'title='+(game?game.title:i===0?'The wind-up':'One more turn'));
  if(game)assert.equal(shot.game,game.slug);
  const file=game?await fetchGameAsset(shot):join(tmp,section.card+'.mkv');
  const {stdout}=await run('ffprobe',['-v','error','-select_streams','v:0','-show_entries','stream=width,height,avg_frame_rate,color_space:format=duration','-of','json',file]);
  const record=JSON.parse(stdout);
  const {width,height,color_space}=record.streams[0];
  const offset=shot?.in??0;
  assert(within(offset,0,120));
  assert(width>=1280&&height>=720&&Math.abs(width/height-16/9)<.01,'Expected 16:9 footage at 720p or above for '+file);
  assert(Number(record.format.duration)+.015>=offset+duration,'Short clip '+file);
  const matrix=({bt709:'bt709',smpte170m:'bt601',bt470bg:'bt601'})[color_space]||shot?.matrix||'bt601';
  assert(['bt601','bt709'].includes(matrix));
  const input=add('-i',file);
  const start=Math.round(offset*fps);
  const base=`[${input}:v]fps=fps=${fps}:start_time=0:round=near,trim=start_frame=${start}:end_frame=${start+length},settb=1/${fps},setpts=N,scale=1280:720:flags=lanczos:in_color_matrix=${matrix}:out_color_matrix=bt709:out_range=tv,setsar=1,format=yuv444p`;
  if(game){
    filters.push(base+`[s${i}]`);
    const marker=add('-loop','1','-framerate',String(fps),'-t',(duration+.1).toFixed(3),'-i',join(tmp,i+'.png'));
    const side=shot.side||'left',top=shot.top??24,margin=shot.margin??28;
    assert(['left','right','center'].includes(side)&&within(top,0,644)&&within(margin,0,150));
    // Keep the lower strip clear of badges for the player's native captions.
    const x=side==='left'?String(margin):side==='right'?'W-w-'+margin:'(W-w)/2';
    const y=top+"-9*pow(max(0,1-t/0.39),3)";
    const hold=shot.hold??Math.min(4,duration-.8);
    assert(within(hold,2.3,duration-.3));
    filters.push(`[${marker}:v]trim=end_frame=${length},settb=1/${fps},setpts=N,format=rgba,fade=t=in:st=0.08:d=0.22:alpha=1,fade=t=out:st=${hold}:d=0.27:alpha=1,scale=iw:ih:out_color_matrix=bt709:out_range=tv,format=yuva444p[badge${i}]`);
    filters.push(`[s${i}][badge${i}]overlay=x='${x}':y='${y}':eval=frame:format=yuv444:shortest=1[v${i}]`);
  }else filters.push(base+`[v${i}]`);
  streams.push(`[v${i}]`);
}
filters.push(streams.join('')+`concat=n=${streams.length}:v=1:a=0,settb=1/${fps},setpts=N,format=yuv420p[reel]`);
const wav=add('-i',join(tmp,'mix.wav'));
const meta=join(tmp,'chapters.ffmeta');
await writeFile(meta,chapters.join('\n')+'\n');
const tags=add('-f','ffmetadata','-i',meta);
const options=['-filter_complex_threads','3',...inputs,'-filter_complex',filters.join(';'),'-map','[reel]','-map',wav+':a:0','-map_metadata',String(tags),'-map_chapters',String(tags),
 '-pix_fmt','yuv420p','-colorspace','bt709','-color_trc','bt709','-color_primaries','bt709',
 '-c:v','libx264','-threads','5','-preset',draft?'veryfast':'slow','-crf',draft?'21':'18','-profile:v','high','-level:v','4.0',
 '-maxrate','7500k','-bufsize','12000k','-g','60','-force_key_frames',timeline.map(t=>t.start).join(','),
 '-c:a','aac','-b:a','192k','-ar','48000','-ac','2','-t',String(runTime),
 '-video_track_timescale','30000','-movflags','+faststart',output];
try{
  await ff(options,{timeout:600000});
}catch(e){console.error(e.stderr?.slice(-2000));throw Error('Film encoding failed')}
const probe=JSON.parse((await run('ffprobe',['-v','error','-show_chapters','-show_streams','-of','json',output])).stdout);
const stream=probe.streams.filter(s=>s.codec_type==='video')[0];
assert.equal(Number(stream.nb_frames),runTime*fps);
assert.equal(probe.chapters.length,timeline.length);
assert.equal(probe.streams.find(s=>s.codec_type==='audio').codec_name,'aac');
if(!draft)await rename(output,join(assets,'trailer.mp4'));
console.log(`${stream.nb_frames} frames · ${probe.chapters.length} chapters · ${draft?'draft reel':'trailer.mp4'}`);
