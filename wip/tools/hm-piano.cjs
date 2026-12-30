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
let last=null;
  const g=world.stage.group.children.filter(m=>m.isInstancedMesh);
  const cnt={};g.forEach(m=>cnt[m.count]=(cnt[m.count]||0)+1);const nH=+Object.keys(cnt).find(k=>cnt[k]===4);const hs=g.filter(m=>m.count===nH);
  const up=()=>Array.from({length:nH},(_,i)=>hs[0].instanceMatrix.array[i*16+5]!==0||hs[0].instanceMatrix.array[i*16]!==0||hs[0].instanceMatrix.array[i*16+1]!==0);
  const out=[];let prev=up();
  while(run.state==='playing'&&run.time/level.spb<level.beats){
   step(1/20);const now=up();const ch=now.map((v,i)=>v!==prev[i]?i:-1).filter(i=>i>=0);const born=ch.filter(i=>now[i]),died=ch.filter(i=>!now[i]);prev=now;
   for(const [list,kind] of [[born,'in'],[died,'out']]){ if(!list.length)continue;
    // draw with and without the ones that just switched
    const arr=hs.map(m=>m.instanceMatrix.array.slice());
    const set=(i,full)=>hs.forEach((m,k)=>{const e=m.instanceMatrix.array;for(let j=0;j<16;j++)e[i*16+j]=full?full[k][i*16+j]:0;m.instanceMatrix.needsUpdate=true});
    let full=arr; if(kind==='out'){ full=hs.map(m=>m.instanceMatrix.array.slice()); 
      // rebuild the pose they last had
      for(const i of list) for(const [k,m] of hs.entries()) for(let j=0;j<16;j++) full[k][i*16+j]=last[k][i*16+j]; }
    for(const i of list)set(i,full);const A=shot(cam);for(const i of list)set(i,null);const B=shot(cam);
    for(const i of list)hs.forEach((m,k)=>{for(let j=0;j<16;j++)m.instanceMatrix.array[i*16+j]=arr[k][i*16+j];m.instanceMatrix.needsUpdate=true});
    let n=0,mx=0;for(let p=0;p<A.length;p+=4){const d=Math.abs(A[p]-B[p])+Math.abs(A[p+1]-B[p+1])+Math.abs(A[p+2]-B[p+2]);if(d>mx)mx=d;if(d>=12)n++}
    if(n>20)out.push({beat:+(run.time/level.spb).toFixed(2),kind,list:list.join('/'),px:n,max:mx});
   }
   last=hs.map(m=>m.instanceMatrix.array.slice());
  }
  return out;
 },[+lvl,at,process.env.GFX||'low']);
 for(const o of got)console.log(JSON.stringify(o));console.log('total',got.length);
 await b.close();srv.close();
})().catch(e=>{console.log('FAIL',e.message.slice(0,400));process.exit(1)});
