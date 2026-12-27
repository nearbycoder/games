// Offline previews of the public version 1 exports. Read only the inventory,
// never import a file into a game. Each list follows its game's workshop order.
// Original game implementations and export layouts are credited in MEDIA.md.
export const limit=256*1024;
// Extra levels are counted separately. The Museum's repeatable studies
// each include their first purchase in the standard inventory.
const rankCaps=[
  [], ...[[8,50],[9,25],[8,30],[8,20],[6,40],[9,30],[8,20]]
    .map(([tracks,maximum])=>Array(tracks).fill(maximum)),
  Array.from({length:96},(_,i)=>i===3?6:i===15?2:
    [0,7,8,12,24,28,30,38,40,48,55,60,63,73,76,80,84,88,92].includes(i)?4:0)
];
const sum=numbers=>numbers.reduce((a,b)=>a+b,0);
export const extraCount=id=>sum(rankCaps[id]||[]);
const invalid=()=>{throw Error('Choose a version 1 JSON save exported by one of these games.')};
function values(a,size,offset,count){
  if(!Array.isArray(a)||a.length!==size||!a.every(Number.isFinite)||a[0]!==1)invalid();
  return a.slice(offset,offset+count);
}
function foundry(encoded){
  if(typeof encoded!=='string'||encoded.length!==2944)invalid();
  const bytes=Uint8Array.from(atob(encoded),v=>v.charCodeAt(0));
  if(bytes.byteLength!==2208)invalid();
  const view=new DataView(bytes.buffer);
  if(view.getUint32(0,true)!==1)invalid();
  return Array.from({length:104},(_,n)=>{
    const offset=(48+n)*8;
    if(view.getUint32(offset+4,true))invalid();
    return view.getUint32(offset,true);
  });
}
function readInventory(data){
  if(!data||typeof data!=='object'||Array.isArray(data))invalid();
  if(data.game==='starbell-foundry'&&data.format===1){
    const parts=foundry(data.data);
    return [1,parts.slice(0,96),parts.slice(96)];
  }
  if(typeof data.body==='string'){
    const save=JSON.parse(data.body);
    if(save?.title==='Thunder on a String'&&save.version===1)
      return [2,values(save.data,1240,64,90),save.data.slice(154,163)];
  }
  if(data.edition==='Sapline Express / 1')
    return [3,values(data.railway,1248,80,88),data.railway.slice(72,80)];
  if(data.title==='Whalelight Chorus'&&data.version===1){
    const ranks=values(data.state,512,64,8);
    if(!ranks.every(v=>Number.isInteger(v)&&v>=0&&v<=32))invalid();
    return [4,ranks.flatMap(rank=>Array.from({length:12},(_,k)=>Number(k<rank))),ranks.map(n=>Math.max(0,n-12))];
  }
  if(data.game==='Crumb Brigade'&&data.edition===1)
    return [5,values(data.state,203,60,90),data.state.slice(150,156)];
  if(data.format==='Carapace Keep'&&data.version===1)
    return [6,values(data.world,2325,102,90),data.world.slice(192,201)];
  if(data.game==='encore-for-one'&&data.format===1)
    return [7,values(data.score,512,56,80),data.score.slice(136,144)];
  if(data.game==='Museum of Small Apocalypses'&&data.version===1){
    const studies=values(data.data,599,288,96);
    return [8,studies,studies.map(n=>Math.max(0,n-1))];
  }
  invalid();
}
export function preview(text,book){
  if(typeof text!=='string'||!text||text.length>limit)invalid();
  const [id,levels,training]=readInventory(JSON.parse(text));
  const game=book.find(g=>g.id===id);
  if(training.length!==rankCaps[id].length||training.some((v,i)=>!Number.isSafeInteger(v)||v<0||v>rankCaps[id][i]))invalid();
  return {...compare(game,levels),ranks:sum(training),rankLimit:extraCount(id)};
}
export function compare(game,levels){
  if(!game||game.parts.length!==levels.length||!levels.every(x=>Number.isSafeInteger(x)&&x>=0&&x<=9999))invalid();
  const owned=new Set(),missing=new Set();
  game.parts.forEach((part,n)=>(levels[n]>0?owned:missing).add(game.id+'-'+part.id));
  // A useful first suggestion needs one new part. Otherwise lead with an
  // unexplored pairing, and show already complete pairs in their usual order.
  const count=game.builds.map(p=>p.ids.filter(id=>owned.has(game.id+'-'+id)).length);
  const combo=Math.max(0,count.includes(1)?count.indexOf(1):count.indexOf(0));
  return {game,owned,missing,count,combo};
}
