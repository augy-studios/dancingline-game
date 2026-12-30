const {open,OUT}=require('./lib.cjs');
(async()=>{const [id,beat]=process.argv.slice(2);const {b,p}=await open(id);
await p.evaluate(b=>levelEditor.onTime('scrub',b),+beat);await p.click('[data-tab=level]');await p.click('text=Edit its pieces');await p.waitForFunction(()=>levelEditor.view.world.dressing?.size>0,null,{timeout:60000});await p.waitForTimeout(500);
const r=await p.evaluate(async(beat)=>{const e=levelEditor,P=e.view.world.dressing,s=e.view.spot(beat);const out={};
 const kinds={c:[],i:[],w:[]};for(const k of P.keys()){const q=P.info(k);if(!q.pick)continue;const d=Math.hypot(q.at[0]-s.x,q.at[2]-s.z);const big=Math.max(q.box[3]-q.box[0],q.box[5]-q.box[2],q.box[4]-q.box[1]);if(d<26&&big>1.2&&big<18&&P.box(k))kinds[k.split('.')[1][0]]?.push([d,k]);}
 const pick=Object.values(kinds).map(l=>l.sort((a,b)=>a[0]-b[0])[0]?.[1]).filter(Boolean);
 e.setTab('things');e.select(pick);e.drawPanel();out.panel=document.querySelector('.set')?.innerText.slice(0,300);
 e.edit(t=>{t.colour='#e030d0'});e.setTab('moves');
 const {PRESETS}=await import('/js/made/moves.js');
 const rows=PRESETS.find(q=>q.id==='hop').make({things:e.things,beat:beat-2,over:4});out.ok=e.animate(rows);out.pick=pick;out.who=e.data.moves.map(m=>m.who);out.pieces=e.data.pieces;
 e.select([]);e.drawPanel();const boxes=[];for(const b of [beat,beat+0.35*4-2,beat+2]){e.view.setBeat(b);e.view.draw(0);boxes.push(pick.map(k=>+(P.box(k)?.[0][1]??NaN).toFixed(2)))}out.boxes=boxes;
 e.view.setBeat(beat+0.35*4-2);out.now=e.past.length;return out},+beat);
console.log(id,JSON.stringify(r));await p.waitForTimeout(500);await p.screenshot({path:OUT+'anim-'+id+'.png'});
await p.evaluate(()=>{levelEditor.undo();});await p.waitForTimeout(900);console.log('undo',await p.evaluate(()=>JSON.stringify([levelEditor.data.moves.length,levelEditor.data.pieces.map(x=>x.holds?.length)])));
await b.close()})().catch(e=>{console.log('FAIL',e.message.slice(0,500));process.exit(1)});
