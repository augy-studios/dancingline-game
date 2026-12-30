const {chromium}=require('playwright');const fs=require('fs'),http=require('http'),path=require('path');
const root=process.env.ROOT;(async()=>{
 const srv=http.createServer((q,r)=>{const p=q.url.split('?')[0];if(p==='/')return r.writeHead(200,{'content-type':'text/html'}),r.end('<canvas id=c></canvas>');const f=path.join(root,p);if(!fs.existsSync(f)){r.writeHead(404);return r.end();}r.writeHead(200,{'content-type':f.endsWith('.js')?'text/javascript':'x/y'});r.end(fs.readFileSync(f));}).listen(0);
 const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});const p=await b.newPage();p.on('pageerror',e=>console.log('PAGEERR',e.stack));
 // record every boat the kit makes
 await p.route('**/js/game/skyline/kit.js',async r=>{const t=fs.readFileSync(root+'/js/game/skyline/kit.js','utf8');const m=t.match(/const model = \(([^)]*)\) => \{/);if(!m)throw Error('model shape');r.fulfill({contentType:'text/javascript',body:t.replace('const model = (','const model = (...a) => { const o = model0(...a); (globalThis.BOATS ??= []).push([a[2], o, new Error().stack.split("\\n")[2]]); return o; };\n  const model0 = (')})});
 await p.goto('http://localhost:'+srv.address().port+'/');
 console.log(await p.evaluate(async()=>{
  const {LEVELS}=await import('/js/levels/index.js');const {compileLevel}=await import('/js/game/level.js');const {World}=await import('/js/game/world.js');const {Run}=await import('/js/game/run.js');
  const level=compileLevel(LEVELS[4]);const world=new World(document.getElementById('c'));world.setGraphics('low');world.build(level,'cube');world.renderer.render=()=>{};
  const run=new Run(level);run.setAutoplay(true);run.fx=()=>{};run.state='playing';
  const R=(BOATS??[]).filter(([n])=>['fisher','row','sail','tug','freighter','buoy'].includes(n)).map(([n,o,s])=>({n,o,s:s.match(/(\w+)\.js:(\d+)/)?.slice(1).join(':')}));
  const half={fisher:[1.1,2.3],tug:[1.1,2.1],sail:[1,2.2],row:[.6,1.1],freighter:[4,9],buoy:[.5,.5]};
  const box=(q)=>{const [w,l]=half[q.n],a=q.o.rotation.y,c=Math.cos(a),s=Math.sin(a);return [[w,l],[w,-l],[-w,-l],[-w,l]].map(([x,z])=>[q.o.position.x+x*c+z*s,q.o.position.z-x*s+z*c])};
  const apart=(A,B)=>{let best=-1e9;for(const [P,Q] of [[A,B],[B,A]])for(let i=0;i<4;i++){const a=P[i],b=P[(i+1)%4],L=Math.hypot(b[0]-a[0],b[1]-a[1]),nx=(b[1]-a[1])/L,nz=-(b[0]-a[0])/L,pr=(S)=>S.map(q=>q[0]*nx+q[1]*nz);const p=pr(P),q=pr(Q);best=Math.max(best,Math.min(...q)-Math.max(...p),Math.min(...p)-Math.max(...q))}return best};
  const hit={};let t=level.begin||0;
  for(let bt=level.start;bt<36;bt+=.5){const s=bt*level.spb;while(run.state==='playing'&&run.time<s)run.step();world.update(1/60,{player:run.player,beat:bt,state:run.state,gemsTaken:run.gemsTaken,gemsSpent:new Set(),used:new Set(),lit:run.lit,showGuides:false,showBoxes:false,ghosts:[],others:[],company:[]});
   const on=R.filter(q=>q.o.visible&&q.o.position.y>-50);const bx=on.map(box);for(let i=0;i<on.length;i++)for(let j=i+1;j<on.length;j++){const d=apart(bx[i],bx[j]);if(d<0.2){const k=R.indexOf(on[i])+on[i].n+'@'+on[i].s+' x '+R.indexOf(on[j])+on[j].n+'@'+on[j].s;(hit[k]??=[bt,bt,d]);hit[k][1]=bt;hit[k][2]=Math.min(hit[k][2],d)}}}
  return R.length+' boats\n'+Object.entries(hit).map(([k,v])=>k+' '+v.map(x=>x.toFixed(1)).join(' ')).join('\n')}));
 await b.close();srv.close();})().catch(e=>{console.log('FAIL',e.message.slice(0,500));process.exit(1)});
