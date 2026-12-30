const {open}=require('./lib.cjs');
(async()=>{const id=process.argv[2];const {b,p}=await open(id);
await p.click('[data-tab=level]');await p.click('text=Edit its pieces');await p.waitForFunction(()=>levelEditor.view.world.dressing?.size>0,null,{timeout:60000});
console.log(id,JSON.stringify(await p.evaluate(()=>{const P=levelEditor.view.world.dressing,G=levelEditor.view.level.grounds;const c={};const ex={};
 P.solidParts().forEach((q,i)=>{const h=P.holderOf(q);const w=Math.max(q.box[3]-q.box[0],q.box[5]-q.box[2]);const k=!h?'none '+(w>30?'big':w>6?'mid':'small'):h.pick?'pick':'wide';c[k]=(c[k]||0)+1;(ex[k]??=[]).length<4&&ex[k].push([q.box.map(n=>+n.toFixed(1)).join(),(G[i]?.from??0).toFixed?.(0)]);});return {c,ex}})));
await b.close()})().catch(e=>{console.log('FAIL',e.message.slice(0,500));process.exit(1)});
