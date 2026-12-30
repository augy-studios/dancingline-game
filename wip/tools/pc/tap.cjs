const {open,OUT}=require('./lib.cjs');
(async()=>{const [id,x,y,dx='0',dy='3']=process.argv.slice(2);const {b,p}=await open(id);
await p.evaluate(b=>levelEditor.onTime('scrub',b),+(process.env.BEAT||30));await p.click('[data-tab=level]');await p.click('text=Edit its pieces');await p.waitForFunction(()=>levelEditor.view.world.dressing?.size>0);await p.waitForTimeout(800);
await p.mouse.click(+x,+y);await p.waitForTimeout(600);await p.screenshot({path:OUT+'tap-'+id+'-a.png'});
console.log(id,JSON.stringify(await p.evaluate(()=>{const e=levelEditor,P=e.view.world.dressing,k=e.ids[0];window.K=k;if(typeof k!=='string')return {ids:e.ids,tab:e.tab};const i=P.info(k);return {k,kind:i.node?'whole':i.i!==undefined?'instance':'part',size:i.box.slice(3).map((n,j)=>+(n-i.box[j]).toFixed(1))}})));
await p.evaluate(([dx,dy])=>{if(typeof levelEditor.ids[0]!=='string')return;levelEditor.edit(t=>{t.at=[t.at[0]+dx,t.at[1]+dy,t.at[2]];t.turn=[0,40,0];t.size=[1.5,1.5,1.5];t.colour='#e030d0'});levelEditor.drawPanel()},[+dx,+dy]);
await p.waitForTimeout(900);await p.screenshot({path:OUT+'tap-'+id+'-b.png'});await b.close()})().catch(e=>{console.log('FAIL',e.message.slice(0,400));process.exit(1)});
