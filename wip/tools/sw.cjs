// node pops.cjs <level index> [from beat] [to beat] [w] [h]: finds things that pop into (or out of) view in one instant.
// Every 1/20 s it draws the new moment with the camera of the moment before, so only what changed by itself differs.
// Prints: level beat, share of the screen that changed at once, box on screen in %, "in" or "out" or "cut", and the meshes switched on or off.
// Writes before|after pictures of the biggest to shots/pop-<index>-<beat>.png (PICS=n, default 12). ROOT= and GFX= as in look.cjs.
const {chromium}=require('playwright');const fs=require('fs'),http=require('http'),path=require('path');
const root=process.env.ROOT||__dirname+'/wt/main/main-site';const T={'.js':'text/javascript','.html':'text/html'};
(async()=>{
 const [,,lvl,w='195',h='422']=process.argv;const at=[];
 const srv=http.createServer((q,r)=>{const p=q.url.split('?')[0];if(p==='/')return r.writeHead(200,{'content-type':'text/html'}),r.end('<!doctype html><body style="margin:0"><canvas id=c style="width:100vw;height:100vh;display:block"></canvas>');
  const f=path.join(root,p);if(!fs.existsSync(f)){r.writeHead(404);return r.end();}r.writeHead(200,{'content-type':T[path.extname(f)]||'x/y'});r.end(fs.readFileSync(f));}).listen(0);
 const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const p=await b.newPage({viewport:{width:+w,height:+h}});p.on('pageerror',e=>console.log('PAGEERR',e.stack));
 await p.goto('http://localhost:'+srv.address().port+'/');
 const got=await p.evaluate(async([lvl,at,gfx])=>{
  const {LEVELS}=await import('/js/levels/index.js');const {compileLevel}=await import('/js/game/level.js');const {World}=await import('/js/game/world.js');const {Run}=await import('/js/game/run.js');
  const level=compileLevel(LEVELS[lvl]);const world=new World(document.getElementById('c'));world.setGraphics(gfx,gfx==='ultra');world.build(level,'cube');world.resize(innerWidth,innerHeight);
  const run=new Run(level);run.setAutoplay(true);run.fx=()=>{};run.state='playing';world.snapCamera(run.player);
  const R=world.renderer,real=R.render.bind(R),gl=R.getContext(),W=gl.drawingBufferWidth,H=gl.drawingBufferHeight;
  let t=level.begin||0;performance.now=()=>t*1000;R.render=()=>{};
  const cam=world.camera,first=cam.clone();
  const shot=(c)=>{const px=new Uint8Array(W*H*4);real(world.scene,c);gl.readPixels(0,0,W,H,gl.RGBA,gl.UNSIGNED_BYTE,px);return px};
  const seen=()=>{const s=new Map();world.scene.traverseVisible(o=>{if(o.isMesh)s.set(o,1)});return s};
  const name=(m)=>{const g=m.geometry;g.computeBoundingBox();const b=g.boundingBox,c=[b.min.x+b.max.x,b.min.y+b.max.y,b.min.z+b.max.z].map(v=>Math.round(v/2));return `${m.isInstancedMesh?'inst'+m.count+' ':''}${m.name||g.type.replace('Geometry','')}@${c} tris${((g.index?.count??g.attributes.position.count)/3)|0}`};
  const step=(dt)=>{t+=dt;while(run.state==='playing'&&run.time<t)run.step();world.update(dt,{player:run.player,beat:run.time/level.spb,state:run.state,gemsTaken:run.gemsTaken,gemsSpent:new Set(),used:new Set(),lit:run.lit,showGuides:false,showBoxes:false,ghosts:[],others:[],company:[]})};
  const out=[];let prev=seen();step(1/20);prev=seen();
  while(run.state==='playing'&&run.time/level.spb<level.beats+12){
   step(1/20);const now=seen();const on=[...now.keys()].filter(m=>!prev.has(m)),off=[...prev.keys()].filter(m=>!now.has(m));prev=now;
   if(!on.length&&!off.length)continue;
   const A=shot(cam);on.forEach(m=>m.visible=false);const shownOff=off.map(m=>{const chain=[];for(let o=m;o;o=o.parent)if(!o.visible){o.visible=true;chain.push(o)}return chain});
   const B=shot(cam);on.forEach(m=>m.visible=true);shownOff.flat().forEach(o=>o.visible=false);
   let n=0,x0=W,x1=0,y0=H,y1=0;for(let i=0;i<A.length;i+=4){if(Math.abs(A[i]-B[i])+Math.abs(A[i+1]-B[i+1])+Math.abs(A[i+2]-B[i+2])<40)continue;n++;const x=(i/4)%W,y=(i/4/W)|0;x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y)}
   if(n<W*H*0.001)continue;
   out.push({beat:+(run.time/level.spb).toFixed(2),n:+(n/W/H*100).toFixed(2),box:[x0/W,1-y1/H,x1/W,1-y0/H].map(v=>Math.round(v*100)).join(','),on:on.map(name),off:off.map(name)});
  }
  return out;
 },[+lvl,at,process.env.GFX||'low']);
 for(const o of got)console.log(o.beat,o.n+'%',o.box,o.on.length?'on '+o.on.length+': '+o.on.slice(0,4).join(' ; '):'',o.off.length?'off '+o.off.length+': '+o.off.slice(0,4).join(' ; '):'');console.log('total',got.length);
 await b.close();srv.close();
})().catch(e=>{console.log('FAIL',e.message.slice(0,400));process.exit(1)});
