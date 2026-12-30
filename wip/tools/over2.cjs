// ROOT=... node over.cjs [min gap]: pairs of standing blocks in Skyline that overlap or stand nearer than the gap
const {chromium}=require('playwright');const fs=require('fs'),http=require('http'),path=require('path');
const root=process.env.ROOT,GAP=+(process.argv[2]??0);const T={'.js':'text/javascript'};
(async()=>{
 const srv=http.createServer((q,r)=>{const p=q.url.split('?')[0];if(p==='/')return r.writeHead(200,{'content-type':'text/html'}),r.end('<!doctype html><canvas id=c></canvas>');
  const f=path.join(root,p);if(!fs.existsSync(f)){r.writeHead(404);return r.end();}r.writeHead(200,{'content-type':T[path.extname(f)]||'x/y'});r.end(fs.readFileSync(f));}).listen(0);
 const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const p=await b.newPage();p.on('pageerror',e=>console.log('PAGEERR',e.stack));p.on('console',m=>/warn|error/.test(m.type())&&console.log(m.text().slice(0,200)));
 await p.goto('http://localhost:'+srv.address().port+'/');
 const out=await p.evaluate(async(GAP)=>{
  const {Sculpt}=await import('/js/game/sculpt.js');const {Living}=await import('/js/game/skyline/live.js');
  const all=[];const old=Sculpt.prototype.prism;
  Sculpt.prototype.prism=function(...a){const from=this.pos.length;const r=old.apply(this,a);const st=new Error().stack.split('\n').map(l=>l.match(/skyline\/(\w+)\.js:(\d+)/)).filter(Boolean).filter(m=>m[1]!=='kit'&&m[1]!=='blocks'&&m[1]!=='live');(this.rec??=[]).push([from,this.pos.length,st.length?st[0][1]+':'+st[0][2]:'?']);return r};
  const g=Living.prototype.geometry;Living.prototype.geometry=function(){
   for(const [from,to,kind] of this.rec??[]){let y0=1e9,y1=-1e9;const pts=[];for(let i=from;i<to;i+=3){const [x,y,z]=[this.pos[i],this.pos[i+1],this.pos[i+2]];y0=Math.min(y0,y);y1=Math.max(y1,y);pts.push([x,z])}
    if(y1-y0<1.1)continue;
    const span=this.spans.find(s=>s.from*3<=from&&s.to*3>=to);
    pts.sort((a,b)=>a[0]-b[0]||a[1]-b[1]);const cr=(o,a,b)=>(a[0]-o[0])*(b[1]-o[1])-(a[1]-o[1])*(b[0]-o[0]);const half=l=>{const h=[];for(const q of l){while(h.length>1&&cr(h.at(-2),h.at(-1),q)<=1e-6)h.pop();h.push(q)}h.pop();return h};
    const hull=[...half(pts),...half([...pts].reverse())];if(hull.length<3)continue;
    const w=[0,1].map(i=>Math.max(...hull.map(q=>q[i]))-Math.min(...hull.map(q=>q[i])));if(Math.min(...w)<0.25)continue;
    all.push({hull,y0,y1,kind,id:span?span.hub[0].toFixed(1)+','+span.hub[2].toFixed(1):Math.random()+'',x:hull.reduce((t,q)=>t+q[0],0)/hull.length,z:hull.reduce((t,q)=>t+q[1],0)/hull.length,r:Math.max(...w)*.71})}
   return g.call(this)};
  const {LEVELS}=await import('/js/levels/index.js');const {compileLevel,pointAt}=await import('/js/game/level.js');const {World}=await import('/js/game/world.js');
  const lv=compileLevel(LEVELS[4]);const world=new World(document.getElementById('c'));world.setGraphics('low');world.build(lv,'cube');
  const near=(x,z)=>{let bb=0,d=1e9;for(let b=-10;b<lv.beats;b+=.5){const q=pointAt(lv,b),k=Math.hypot(q.x-x,q.z-z);if(k<d)[bb,d]=[b,k]}return [bb,d]};
  const apart=(A,B)=>{let best=-1e9;for(const [P,Q] of [[A,B],[B,A]])for(let i=0;i<P.length;i++){const a=P[i],b=P[(i+1)%P.length],L=Math.hypot(b[0]-a[0],b[1]-a[1])||1,nx=(b[1]-a[1])/L,nz=-(b[0]-a[0])/L;const k=Math.max(...P.map(q=>q[0]*nx+q[1]*nz)),m=Math.min(...P.map(q=>q[0]*nx+q[1]*nz));const lo=Math.min(...Q.map(q=>q[0]*nx+q[1]*nz)),hi=Math.max(...Q.map(q=>q[0]*nx+q[1]*nz));best=Math.max(best,lo-k,m-hi)}return best};
  const sum={},eg={};let n=0;const kinds={};for(const a of all)(kinds[a.kind]??=new Set).add(a.id);
  const seen=new Set;
  for(let i=0;i<all.length;i++)for(let j=i+1;j<all.length;j++){const a=all[i],c=all[j];if(a.id===c.id||a.y0>=c.y1||c.y0>=a.y1||Math.hypot(a.x-c.x,a.z-c.z)>a.r+c.r+GAP+1)continue;const d=apart(a.hull,c.hull);if(d>=GAP-0.02)continue;const key=[a.kind,c.kind].sort().join(' x ');const pr=[a.id,c.id].sort().join('|')+key;if(seen.has(pr))continue;seen.add(pr);sum[key]=(sum[key]??0)+1;const [bt,far]=near((a.x+c.x)/2,(a.z+c.z)/2);(eg[key]??=[]).push(bt+(far>20?'far':'')+'/'+d.toFixed(1))}
  return {n:all.length,kinds:Object.fromEntries(Object.entries(kinds).map(([k,v])=>[k,v.size])),rows:Object.entries(sum).sort((a,b)=>b[1]-a[1]).map(([k,v])=>k+': '+v+'   '+eg[k].slice(0,7).join(' '))}
 },GAP);
 console.log(out.n,JSON.stringify(out.kinds));console.log(out.rows.join('\n'));
 await b.close();srv.close();
})().catch(e=>{console.log('FAIL',e.message.slice(0,800));process.exit(1)});
