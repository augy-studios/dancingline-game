// node black.cjs <level> <from> <to>: plays with the full finish and reports frames whose picture is (nearly) all black, and errors
const {chromium}=require('playwright');const fs=require('fs'),http=require('http'),path=require('path');
const root=process.env.ROOT;const T={'.js':'text/javascript'};
(async()=>{const [,,lvl,from,to,fps='12',lose='0']=process.argv;
 const srv=http.createServer((q,r)=>{const p=q.url.split('?')[0];if(p==='/')return r.writeHead(200,{'content-type':'text/html'}),r.end('<!doctype html><body style="margin:0"><canvas id=c style="width:100vw;height:100vh;display:block"></canvas>');
  const f=path.join(root,p);if(!fs.existsSync(f)){r.writeHead(404);return r.end();}r.writeHead(200,{'content-type':T[path.extname(f)]||'x/y'});r.end(fs.readFileSync(f));}).listen(0);
 const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const p=await b.newPage({viewport:{width:384,height:216}});p.on('pageerror',e=>console.log('PAGEERR',e.stack));p.on('console',m=>{if(!/GPU stall|404/.test(m.text()))console.log(m.type(),m.text().slice(0,300))});
 await p.goto('http://localhost:'+srv.address().port+'/');
 console.log(lvl,from,to,JSON.stringify(await p.evaluate(async([lvl,gfx,from,to,fps,lose])=>{
  // The clock the finish judges speed by
  let clock=0;const real=performance.now.bind(performance);if(fps)performance.now=()=>clock;
  const {LEVELS}=await import('/js/levels/index.js');const {compileLevel}=await import('/js/game/level.js');const {World}=await import('/js/game/world.js');const {Run}=await import('/js/game/run.js');
  const level=compileLevel(LEVELS[lvl]);const world=new World(document.getElementById('c'));world.frees=true;world.setGraphics(gfx,gfx==='ultra');world.build(level,'stalagmite');world.resize(innerWidth,innerHeight);
  const run=new Run(level);run.setAutoplay(true);run.fx=()=>{};run.state='playing';while(run.time/level.spb<from)run.step();world.snapCamera(run.player);
  const go=(state,dt)=>world.update(dt,{player:run.player,beat:run.time/level.spb,state,gemsTaken:run.gemsTaken,gemsSpent:new Set(),used:new Set(),lit:run.lit,showGuides:true,ghosts:[]});
  const gl=world.renderer.getContext();const W=gl.drawingBufferWidth,H=gl.drawingBufferHeight,px=new Uint8Array(W*H*4);
  const dark=()=>{gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.readPixels(0,0,W,H,gl.RGBA,gl.UNSIGNED_BYTE,px);let n=0,sum=0;for(let i=0;i<px.length;i+=16){const v=px[i]+px[i+1]+px[i+2];sum+=v;if(v<12)n++}return [n/(px.length/16),sum/(px.length/16)/3]};
  for(let i=0;i<4;i++)go('ready',1/60);const LOSE=+(lose||0),ext=gl.getExtension('WEBGL_lose_context');let state=0,lostAt=0;
  const out=[];let t=run.time,last=null,frames=0,min=[1e9,0];
  while(run.time/level.spb<to&&run.state==='playing'){t+=1/fps;clock+=1000/fps;const bb=run.time/level.spb;if(LOSE&&!state&&bb>LOSE){ext.loseContext();state=1;lostAt=frames;await new Promise(r=>setTimeout(r,60))}else if(state===1&&frames-lostAt>10){ext.restoreContext();state=2;await new Promise(r=>setTimeout(r,60))}while(run.state==='playing'&&run.time<t)run.step();go('playing',1/fps);frames++;const [d,m]=dark();const e=gl.getError();const s=(d>0.25?'BLACK ':'')+(world.post?(world.post.off?'off ':'on ')+(world.post.narrow?'narrow':'wide'):'nopost')+(e?' err'+e:'')+(gl.isContextLost()?' LOST':'');if(m<min[0])min=[+m.toFixed(1),+(run.time/level.spb).toFixed(2)];if(s!==last){out.push([+(run.time/level.spb).toFixed(2),s,+d.toFixed(2),Math.round(m)]);last=s}}
  return {frames,min,out:out.slice(0,30)}},[+lvl,process.env.GFX||'ultra',+from,+to,+fps,lose])));
 await b.close();srv.close();})().catch(e=>{console.log('FAIL',e.message.slice(0,600));process.exit(1)});
