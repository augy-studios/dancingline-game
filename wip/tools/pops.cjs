// node pops.cjs <level index> [from beat] [to beat] [w] [h]: finds things that pop into (or out of) view in one instant.
// Every 1/20 s it draws the new moment with the camera of the moment before, so only what changed by itself differs.
// Prints: level beat, share of the screen that changed at once, box on screen in %, "in" or "out" or "cut", and the meshes switched on or off.
// Writes before|after pictures of the biggest to shots/pop-<index>-<beat>.png (PICS=n, default 12). ROOT= and GFX= as in look.cjs.
const {chromium}=require('playwright');const fs=require('fs'),http=require('http'),path=require('path');
const root=process.env.ROOT||__dirname+'/wt/main/main-site';const T={'.js':'text/javascript','.html':'text/html'};
(async()=>{
 const [,,lvl,from='-99',to='9999',w='195',h='422']=process.argv;
 const srv=http.createServer((q,r)=>{const p=q.url.split('?')[0];if(p==='/')return r.writeHead(200,{'content-type':'text/html'}),r.end('<!doctype html><body style="margin:0"><canvas id=c style="width:100vw;height:100vh;display:block"></canvas>');
  const f=path.join(root,p);if(!fs.existsSync(f)){r.writeHead(404);return r.end();}r.writeHead(200,{'content-type':T[path.extname(f)]||'x/y'});r.end(fs.readFileSync(f));}).listen(0);
 const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const p=await b.newPage({viewport:{width:+w,height:+h}});p.on('pageerror',e=>console.log('PAGEERR',e.stack));
 await p.goto('http://localhost:'+srv.address().port+'/');
 const got=await p.evaluate(async([lvl,from,to,gfx,pics])=>{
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
  const start=Math.max(from-1,(level.begin||0)/level.spb)*level.spb;while(t<start)step(1/20);
  const out=[];let A=null,mA=null;
  while(run.time/level.spb<Math.min(to,level.beats)&&run.state==='playing'){
   first.copy(cam);first.matrixWorld.copy(cam.matrixWorld);A=shot(cam);mA=seen();step(1/20);
   const move=first.position.distanceTo(cam.position);first.updateMatrixWorld=()=>{};
   const B=shot(first);let n=0,x0=W,x1=0,y0=H,y1=0;const cell=new Map();
   for(let i=0;i<A.length;i+=4){const d=Math.abs(A[i]-B[i])+Math.abs(A[i+1]-B[i+1])+Math.abs(A[i+2]-B[i+2]);if(d<70)continue;const x=(i/4)%W,y=(i/4/W)|0;const k=((y/16)|0)*100+((x/16)|0);cell.set(k,(cell.get(k)||0)+1);}
   // only blocks that changed for the most part count, so thin moving edges drop out
   for(const [k,c] of cell){if(c<110)continue;n+=c;const cx=(k%100)*16,cy=((k/100)|0)*16;x0=Math.min(x0,cx);x1=Math.max(x1,cx+16);y0=Math.min(y0,cy);y1=Math.max(y1,cy+16);}
   const share=n/(W*H);if(share<0.004)continue;
   const mB=seen(),on=[...mB.keys()].filter(m=>!mA.has(m)),off=[...mA.keys()].filter(m=>!mB.has(m));
   out.push({beat:+(run.time/level.spb).toFixed(2),share:+(share*100).toFixed(1),box:[x0/W,1-y1/H,x1/W,1-y0/H].map(v=>Math.round(v*100)).join(','),cut:move>6||share>0.7,on:on.slice(0,6).map(name),off:off.slice(0,4).map(name),onN:on.length,offN:off.length,A,B});}
  const top=[...out].sort((a,b)=>b.share-a.share).slice(0,pics);
  const c=document.createElement('canvas');c.width=W*2+6;c.height=H;const g=c.getContext('2d');
  for(const o of top)o.pic=1;
  for(const o of out){if(o.pic){[o.A,o.B].forEach((px,i)=>{const im=g.createImageData(W,H);for(let y=0;y<H;y++)im.data.set(px.subarray((H-1-y)*W*4,(H-y)*W*4),y*W*4);g.putImageData(im,i*(W+6),0)});o.pic=c.toDataURL('image/png')}delete o.A;delete o.B}
  return out;
 },[+lvl,+from,+to,process.env.GFX||'low',+(process.env.PICS||12)]);
 for(const o of got){if(o.pic)fs.writeFileSync(`${__dirname}/shots/pop-${lvl}-${o.beat}.png`,Buffer.from(o.pic.split(',')[1],'base64'));
  console.log(o.beat,o.share+'%',o.box,o.cut?'CUT':'',o.onN?`on ${o.onN}: ${o.on.join(' ; ')}`:'',o.offN?`off ${o.offN}: ${o.off.join(' ; ')}`:'',o.pic?'[pic]':'');}
 console.log('total',got.length);await b.close();srv.close();
})().catch(e=>{console.log('FAIL',e.message.slice(0,400));process.exit(1)});
