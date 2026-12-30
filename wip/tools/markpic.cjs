// node markpic.cjs <level> <name@beat,...> <out> [px]: a close picture of a mark (m1..m9) or crown mark (c1..c3) at a beat
const {chromium}=require('playwright');const fs=require('fs'),http=require('http'),path=require('path');
const root=process.env.ROOT||__dirname+'/wt/main/main-site';const T={'.js':'text/javascript','.html':'text/html'};
(async()=>{const [,,lvl,what,out,px='420']=process.argv;
 const srv=http.createServer((q,r)=>{const p=q.url.split('?')[0];if(p==='/')return r.writeHead(200,{'content-type':'text/html'}),r.end('<!doctype html><body style="margin:0"><canvas id=c style="width:100vw;height:100vh;display:block"></canvas>');
  const f=path.join(root,p);if(!fs.existsSync(f)){r.writeHead(404);return r.end();}r.writeHead(200,{'content-type':T[path.extname(f)]||'x/y'});r.end(fs.readFileSync(f));}).listen(0);
 const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const p=await b.newPage({viewport:{width:1400,height:1000}});p.on('pageerror',e=>console.log('PAGEERR',e.stack));await p.goto('http://localhost:'+srv.address().port+'/');
 const got=await p.evaluate(async([lvl,what,px,gfx])=>{
  const {LEVELS}=await import('/js/levels/index.js');const {compileLevel}=await import('/js/game/level.js');const {World}=await import('/js/game/world.js');const {Run}=await import('/js/game/run.js');
  const level=compileLevel(LEVELS[lvl]);const world=new World(document.getElementById('c'));world.setGraphics(gfx,false);world.build(level,'cube');world.resize(innerWidth,innerHeight);
  const run=new Run(level);run.setAutoplay(true);run.fx=()=>{};run.state='playing';world.snapCamera(run.player);
  const R=world.renderer,real=R.render.bind(R);let t=level.begin||0;performance.now=()=>t*1000;R.render=()=>{};
  const step=(dt)=>{t+=dt;while(run.state==='playing'&&run.time<t)run.step();world.update(dt,{player:run.player,beat:run.time/level.spb,state:run.state,gemsTaken:run.gemsTaken,gemsSpent:new Set(),used:new Set(),lit:run.lit,showGuides:false,showBoxes:false,ghosts:[],others:[],company:[]})};
  const out=[],V=world.camera.position.constructor;
  for(const it of what.split(',')){const [n,beat]=it.split('@');while(run.time/level.spb<+beat&&run.state==='playing')step(1/20);
   const m=n[0]==='m'?world.marks.find(m=>m.spot===world.markSpots[n[1]-1])??world.words[n[1]-1]:world.crowns[n[1]-1];const mesh=m.mesh??m.outline;if(!mesh){out.push([it,null]);continue}
   real(world.scene,world.camera);const v=mesh.getWorldPosition(new V()).project(world.camera),cv=R.domElement;const x=(v.x*.5+.5)*cv.width,y=(.5-v.y*.5)*cv.height;
   const o=document.createElement('canvas');o.width=o.height=400;const c=o.getContext('2d');c.drawImage(cv,x-px/2,y-px/2,px,px,0,0,400,400);c.strokeStyle='#f0f';c.beginPath();c.arc(200,200,6,0,7);c.stroke();out.push([it,o.toDataURL('image/jpeg',.9),x|0,y|0])}
  return out},[+lvl,what,+px,process.env.GFX||'high']);
 for(const [n,d,x,y] of got){if(!d){console.log(n,'none');continue}fs.writeFileSync(`shots/${out}-${lvl}-${n}.jpg`,Buffer.from(d.split(',')[1],'base64'))}
 await b.close();srv.close()})().catch(e=>{console.log('FAIL',e.message.slice(0,500));process.exit(1)});
