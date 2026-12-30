// node floats.cjs <level index>: for every percentage and crown mark, how much of it has something right under it while it can be seen
const {chromium}=require('playwright');const fs=require('fs'),http=require('http'),path=require('path');
const root=process.env.ROOT||__dirname+'/wt/main/main-site';const T={'.js':'text/javascript','.html':'text/html'};
(async()=>{const [,,lvl,w='420',h='760']=process.argv;
 const srv=http.createServer((q,r)=>{const p=q.url.split('?')[0];if(p==='/')return r.writeHead(200,{'content-type':'text/html'}),r.end('<!doctype html><body style="margin:0"><canvas id=c style="width:100vw;height:100vh;display:block"></canvas>');
  const f=path.join(root,p);if(!fs.existsSync(f)){r.writeHead(404);return r.end();}r.writeHead(200,{'content-type':T[path.extname(f)]||'x/y'});r.end(fs.readFileSync(f));}).listen(0);
 const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const p=await b.newPage({viewport:{width:+w,height:+h}});p.on('pageerror',e=>console.log('PAGEERR',e.stack));
 await p.goto('http://localhost:'+srv.address().port+'/');
 const got=await p.evaluate(async([lvl,gfx])=>{
  const {LEVELS}=await import('/js/levels/index.js');const {compileLevel}=await import('/js/game/level.js');const {World}=await import('/js/game/world.js');const {Run}=await import('/js/game/run.js');const T3=await import('/vendor/three.min.js');
  const level=compileLevel(LEVELS[lvl]);const world=new World(document.getElementById('c'));world.setGraphics(gfx,false);world.build(level,'cube');world.resize(innerWidth,innerHeight);
  const run=new Run(level);run.setAutoplay(true);run.fx=()=>{};run.state='playing';world.snapCamera(run.player);
  const R=world.renderer,real=R.render.bind(R),gl=R.getContext(),W=gl.drawingBufferWidth,H=gl.drawingBufferHeight;let t=level.begin||0;performance.now=()=>t*1000;R.render=()=>{};
  const step=(dt)=>{t+=dt;while(run.state==='playing'&&run.time<t)run.step();world.update(dt,{player:run.player,beat:run.time/level.spb,state:run.state,gemsTaken:run.gemsTaken,gemsSpent:new Set(),used:new Set(),lit:run.lit,showGuides:false,showBoxes:false,ghosts:[],others:[],company:[]})};
  // The mark's own camera, looking straight down at it
  const cam=world.camera.clone();cam.layers.mask=world.camera.layers.mask;const V=cam.position.constructor,q=new cam.quaternion.constructor();
  const up=new V(),at=new V();
  const under=(mesh,wide,deep,far)=>{
   mesh.updateWorldMatrix(true,false);const m=mesh.matrixWorld;at.setFromMatrixPosition(m);const X=new V().setFromMatrixColumn(m,0).normalize(),Y=new V().setFromMatrixColumn(m,1).normalize(),Z=new V().setFromMatrixColumn(m,2).normalize();
   // camera axes: x = X, y = -Z, z = Y
   const e=0.12,c=new T3.OrthographicCamera(-wide/2,wide/2,deep/2,-deep/2,0.001,e+far);
   c.matrixAutoUpdate=false;c.matrix.makeBasis(X,Z.clone().negate(),Y).setPosition(at.clone().addScaledVector(Y,e));c.matrixWorld.copy(c.matrix);c.matrixWorldInverse.copy(c.matrix).invert();c.updateProjectionMatrix();c.updateMatrixWorld=()=>{};
   const bg=world.scene.background,f=world.scene.fog,n=f.near,r=f.far;world.scene.background=new T3.Color(1,0,1);f.near=1e6;f.far=1e7;
   real(world.scene,c);const px=new Uint8Array(W*H*4);gl.readPixels(0,0,W,H,gl.RGBA,gl.UNSIGNED_BYTE,px);world.scene.background=bg;f.near=n;f.far=r;
   let k=0,tot=0;for(let i=0;i<px.length;i+=4*7){tot++;if(!(px[i]>250&&px[i+1]<5&&px[i+2]>250))k++}return k/tot};
  const list=[...world.marks.map((m,i)=>({n:Math.round(((m.spot.pct??0)||0))||'mark'+i,mesh:m.mesh,sign:m.sign,spot:m.spot,wide:2.2*m.size,deep:1.0*m.size,op:()=>m.mesh.material.opacity})),
   ...world.crowns.filter(c=>c.sign).map((c,i)=>({n:'crown'+(i+1),mesh:c.outline,sign:c.sign,spot:c.spot,wide:1.5*(c.spot.size??1),deep:1.5*(c.spot.size??1),op:()=>1})),
   ...world.words.map((m,i)=>({n:'word'+i,mesh:m.mesh,sign:m.mesh,spot:{bare:true,x:0,y:0,z:0},wide:2.2*m.size,deep:1*m.size,op:()=>m.mesh.material.opacity}))];
  const out=list.map(()=>[]);const s=new V();let last=-99;
  while(run.state==='playing'){step(1/20);const beat=run.time/level.spb;if(beat-last<1.5)continue;last=beat;
   list.forEach((m,i)=>{if(!m.sign.visible||m.op()<0.05)return;m.mesh.getWorldPosition(s);const d=s.distanceTo(world.camera.position);s.project(world.camera);if(Math.abs(s.x)>1||Math.abs(s.y)>1||s.z>1||s.z<-1||d>world.scene.fog.far)return;
    m.sign.visible=false;const near=under(m.mesh,m.wide,m.deep,0.35),any=near>0.97?1:under(m.mesh,m.wide,m.deep,60);m.sign.visible=true;out[i].push([+beat.toFixed(1),+near.toFixed(2),+any.toFixed(2)])})}
  return list.map((m,i)=>({n:m.n,bare:Boolean(m.spot.bare),at:[m.spot.x,m.spot.y,m.spot.z].map(v=>+v.toFixed(1)),held:!!m.spot.held&&m.spot.held.piece>=0,beat:m.spot.beat,seen:out[i]}));
 },[+lvl,process.env.GFX||'high']);
 for(const m of got){const worst=m.seen.reduce((a,s)=>Math.min(a,s[1]),2);console.log(lvl,m.n,m.bare?'painted':m.held?'held':'plate',m.at.join(','),m.seen.length?`seen ${m.seen[0][0]}-${m.seen.at(-1)[0]} worst ${worst} `+m.seen.filter(s=>s[1]<0.9).map(s=>s.join('/')).slice(0,60).join(' '):'never seen')}
 await b.close();srv.close()})().catch(e=>{console.log('FAIL',e.message.slice(0,600));process.exit(1)});
