export const normalize=s=>String(s).normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase().replace(/[’'‘]/g,'').replace(/[-._\s]+/g,' ').trim();

export function indexBook(book) {
  const byId=new Map();
  const combos=[];
  for(const game of book) {
    game.branches=Array.from(new Set(game.parts.map(x=>x.branch)));
    for(const item of game.parts){
      item.game=game;
      item.key=game.id+'-'+item.id;
      item.query=normalize([item.name,item.description,item.branch,game.title].join(' '));
      byId.set(item.key,item);
    }
    for(const pair of game.builds){
      combos.push({...pair,game,items:pair.ids.map(id=>byId.get(game.id+'-'+id))});
    }
  }
  // In the complete guide each workshop gets a turn before the second entry of any game.
  const all=[];
  for(let i=0;i<Math.max(...book.map(g=>g.parts.length));++i){
    for(const game of book)if(game.parts[i])all.push(game.parts[i]);
  }
  const pairs=[];
  for(let i=0;i<Math.max(...book.map(g=>g.builds.length));++i){
    for(const game of book)if(game.builds[i])pairs.push(combos.find(c=>c.game===game&&c.name===game.builds[i].name));
  }
  const select=keys=>new Set(Array.from(keys).filter(k=>byId.has(k)));
  const filter=({slug,branch,search,selection})=>{
    const terms=normalize(search||'').split(' ').filter(Boolean);
    const base=selection?Array.from(selection,k=>byId.get(k)).filter(Boolean):all;
    return base.filter(p=>(!slug||p.game.slug===slug)&&(!branch||p.branch===branch)&&terms.every(s=>p.query.includes(s)));
  };
  return {all,byId,pairs,select,filter};
}
