// which solid parts have a piece, and how long it takes: node hold.cjs <id>
const {open}=require('./lib.cjs');
(async()=>{const id=process.argv[2];const {b,p}=await open(id);
await p.click('[data-tab=level]');await p.click('text=Edit its pieces');await p.waitForFunction(()=>levelEditor.view.world.dressing?.size>0,null,{timeout:60000});
console.log(id,JSON.stringify(await p.evaluate(()=>{const e=levelEditor,P=e.view.world.dressing,L=e.view.level;
 // every pickable piece in batches as if deleted, to see which solid parts get a holder
 const keys=P.keys().filter(k=>P.info(k).pick);const t=performance.now();const held=new Map();let n=0;
 const all=keys.map(key=>({key,at:[1,0,0],turn:[0,0,0],size:[1,1,1],colour:null}));
 const own=[];P.set(all,[]);P.hold(all);for(const c of all)for(const h of c.holds??[]){held.set(h,c.key)}
 const ms=Math.round(performance.now()-t);P.set(e.data.pieces,[]);
 const most=all.filter(c=>c.holds).sort((a,b)=>b.holds.length-a.holds.length)[0];
 return {pieces:keys.length,grounds:L.grounds.length,solids:L.solids.length,cars:L.solids.cars?.length,held:held.size,g:[...held.keys()].filter(k=>k[0]=='g').length,ms,most:most&&[most.key,most.holds.length]};})));
await b.close()})().catch(e=>{console.log('FAIL',e.message.slice(0,500));process.exit(1)});
