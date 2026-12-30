const {open}=require('./lib.cjs');
(async()=>{const {b,p}=await open('the-indian-journey');
const data=await p.evaluate(async()=>{const e=levelEditor;e.onTime('scrub',5);e.change('path',d=>{d.pieces=[]});await new Promise(r=>setTimeout(r,1500));const P=e.view.world.dressing;
 const L=e.view.world.level;const near=P.keys().map(k=>P.info(k)).filter(i=>i.pick&&Math.hypot(...i.box.slice(3).map((n,j)=>n-i.box[j]))>5).sort((a,b)=>{const s=L.segments[0].start??e.view.spot(4);const o=e.view.spot(4);return Math.hypot(a.at[0]-o.x,a.at[2]-o.z)-Math.hypot(b.at[0]-o.x,b.at[2]-o.z)}).slice(0,6);
 e.change('path',d=>{d.pieces=near.map(i=>({key:i.key,at:[0,4,0],turn:[0,45,0],size:[1.2,1.2,1.2],colour:'#20e040'}))});await e.save();return JSON.parse(JSON.stringify(e.data))});
console.log('pieces',data.pieces.length);
const c=p.context();await c.route('**/api/levels**',r=>{const u=new URL(r.request().url());if(u.searchParams.get('id'))return r.fulfill({json:{id:'abcdefg',data,maker:'Test',official:false,version:1,song_url:null}});if(u.searchParams.get('official'))return r.fulfill({json:{levels:[]}});return r.fallback()});
const q=await c.newPage();q.on('pageerror',e=>console.log('PAGEERR',e.stack.slice(0,400)));await q.goto('http://localhost:8127/l/abcdefg');await q.waitForTimeout(9000);await q.screenshot({path:'pc/shared1.png'});console.log(await q.evaluate(()=>[location.href,document.body.innerText.slice(0,300)]));
const btn=await q.$('text=/^Play/');if(btn){await btn.click();await q.waitForTimeout(5000);await q.screenshot({path:'pc/shared2.png'})}
await b.close()})().catch(e=>{console.log('FAIL',e.message.slice(0,500));process.exit(1)});
