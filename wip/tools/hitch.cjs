// node hitch.cjs <level index> : plays with real drawing, counts shaders and shapes first sent during play, and the slowest frames
const {chromium}=require('playwright');const fs=require('fs'),http=require('http'),path=require('path');
const root=process.env.ROOT;const T={'.js':'text/javascript','.html':'text/html'};
(async()=>{const [,,lvl,to='60',to2='0']=process.argv;
 const srv=http.createServer((q,r)=>{const p=q.url.split('?')[0];if(p==='/')return r.writeHead(200,{'content-type':'text/html'}),r.end('<!doctype html><body style="margin:0"><canvas id=c style="width:100vw;height:100vh;display:block"></canvas>');
  const f=path.join(root,p);if(!fs.existsSync(f)){r.writeHead(404);return r.end();}r.writeHead(200,{'content-type':T[path.extname(f)]||'x/y'});r.end(fs.readFileSync(f));}).listen(0);
 const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const p=await b.newPage({viewport:{width:195,height:422}});p.on('pageerror',e=>console.log('PAGEERR',e.stack));p.on('console',m=>{if(['error','warning'].includes(m.type())&&!/GPU stall|404/.test(m.text()))console.log(m.type(),m.text())});
 await p.goto('http://localhost:'+srv.address().port+'/');
 console.log(lvl,process.env.GFX||'ultra',JSON.stringify(await p.evaluate(async([lvl,gfx,to,to2])=>{
  const {LEVELS}=await import('/js/levels/index.js');const {compileLevel}=await import('/js/game/level.js');const {World}=await import('/js/game/world.js');const {Run}=await import('/js/game/run.js');
  const level=compileLevel(LEVELS[lvl]);const world=new World(document.getElementById('c'));world.frees=true;world.setGraphics(gfx,gfx==='ultra');world.build(level,'cube');world.resize(innerWidth,innerHeight);
  const run=new Run(level);run.setAutoplay(true);run.fx=()=>{};run.state='playing';world.snapCamera(run.player);
  const go=(state,dt)=>world.update(dt,{player:run.player,beat:run.time/level.spb,state,gemsTaken:run.gemsTaken,gemsSpent:new Set(),used:new Set(),lit:run.lit,showGuides:true,showBoxes:true,ghosts:[],others:[],company:[]});
  const I=world.renderer.info,gl=world.renderer.getContext(),w0=performance.now();let n=0;const px=new Uint8Array(4);
  do{go('ready',1/60);n++;}while(n<240&&(n<3||world.cold?.length));const ready=Math.round(performance.now()-w0);
  const at=[I.programs.length,I.memory.geometries,I.memory.textures];let last=[...at];const jumps=[],slow=[],names=[],diffs=[];let step=0;const grab=()=>{const a=new Uint8Array(innerWidth*innerHeight*4);world.renderer.render(world.scene,world.camera);gl.readPixels(0,0,innerWidth,innerHeight,gl.RGBA,gl.UNSIGNED_BYTE,a);return a};const differ=()=>{const fr=[...world.freed.keys()];if(!fr.length)return;world.renderer.setRenderTarget(null);const c=world.camera,q=c.quaternion.clone();for(const turned of [0,1]){if(turned){c.rotateOnWorldAxis(new world.focus.constructor(0,1,0),Math.PI);c.updateMatrixWorld()}const a=grab();for(const o of fr)o.layers.enable(0);const b=grab();for(const o of fr)o.layers.disable(0);let n=0;for(let i=0;i<a.length;i+=4)if(Math.abs(a[i]-b[i])+Math.abs(a[i+1]-b[i+1])+Math.abs(a[i+2]-b[i+2])>9)n++;if(n)diffs.push([+(run.time/level.spb).toFixed(1),turned?'back':'front',+(n/a.length*400).toFixed(2)+'%'])}c.quaternion.copy(q);c.updateMatrixWorld()};let map=world.sun.shadow.map;let maps=0;
  let t=level.begin||0;const lim=Math.min(level.beats*level.spb,t+ +to);
  while(t<lim&&run.state==='playing'){t+=1/12;while(run.state==='playing'&&run.time<t)run.step();const s=performance.now();go('playing',1/12);gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px);const ms=performance.now()-s;
   const now=[I.programs.length,I.memory.geometries,I.memory.textures];if(now.some((v,i)=>v>last[i]))jumps.push([+(run.time/level.spb).toFixed(1),...now.map((v,i)=>v-last[i]),Math.round(ms)]);if(now[0]>last[0])names.push(I.programs.slice(last[0]).map(x=>x.name+' '+x.cacheKey.slice(-160)));last=now;if(+to2&&++step%+to2===0)differ();if(world.sun.shadow.map!==map){maps++;map=world.sun.shadow.map}slow.push([Math.round(ms),+(run.time/level.spb).toFixed(1),I.memory.geometries]);}
  const peak=Math.max(...slow.map(x=>x[2]));const end=I.memory.geometries,freed=world.freed?.size;
  // back to a third of the way, as a revive does
  const back=run.time*0.33;run.time=back;const again=new Run(level);again.setAutoplay(true);again.fx=()=>{};again.state='playing';let u=level.begin||0;while(again.time<back)again.step();Object.assign(run,{player:again.player});
  const g2=(state)=>world.update(1/12,{player:again.player,beat:again.time/level.spb,state,gemsTaken:new Set(),gemsSpent:new Set(),used:new Set(),lit:new Set(),showGuides:true,showBoxes:true,ghosts:[],others:[],company:[]});
  world.snapCamera(again.player);let q=0;do{g2('ready');q++}while(q<240&&(q<3||world.cold?.length));const ready2=I.memory.geometries;let re=0,l2=I.memory.geometries;for(let i=0;i<120&&again.state==='playing';i++){for(let k=0;k<20;k++)again.step();g2('playing');if(I.memory.geometries>l2)re++;l2=I.memory.geometries;}
  const revive={freed,peak,end,frames:q,ready2,loadsAfter:re};
  const ms=slow.map(x=>x[0]).sort((a,b)=>a-b);
  return {diffs,names,revive,readyFrames:n,readyMs:ready,before:at,after:last,jumps:jumps.length,first:jumps.slice(0,8),maps,mid:ms[ms.length>>1],slowest:slow.sort((a,b)=>b[0]-a[0]).slice(0,5)}},[+lvl,process.env.GFX||'ultra',to,to2])));
 await b.close();srv.close();})().catch(e=>{console.log('FAIL',e.message.slice(0,600));process.exit(1)});
