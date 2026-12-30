// node nans.cjs <idx> <every beats> [line] [from] [to]: draws a level with the finish on and counts broken pixels (not a number, or below zero) in it
const {chromium}=require('playwright');const fs=require('fs'),http=require('http'),path=require('path');
const root=process.env.ROOT;const T={'.js':'text/javascript','.html':'text/html'};
(async()=>{const [,,lvl,every,line='cube',lo='-99',hi='9999']=process.argv,W=+(process.env.W||800),H=+(process.env.H||450);
 const srv=http.createServer((q,r)=>{const p=q.url.split('?')[0];if(p==='/')return r.writeHead(200,{'content-type':'text/html'}),r.end(`<!doctype html><body style="margin:0"><canvas id=c style="width:${W}px;height:${H}px;display:block"></canvas>`);
  const f=path.join(root,p);if(!fs.existsSync(f)){r.writeHead(404);return r.end();}r.writeHead(200,{'content-type':T[path.extname(f)]||'x/y'});r.end(fs.readFileSync(f));}).listen(0);
 const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const p=await b.newPage({viewport:{width:W,height:H}});p.on('pageerror',e=>console.log('PAGEERR',e.stack));
 await p.goto('http://localhost:'+srv.address().port+'/');
 const rows=await p.evaluate(async([lvl,every,line,lo,hi,W,H,ALL])=>{
  const {LEVELS}=await import('/js/levels/index.js');const {compileLevel}=await import('/js/game/level.js');const {World}=await import('/js/game/world.js');const {Run}=await import('/js/game/run.js');const {Game}=await import('/js/game/game.js');
  const level=compileLevel(LEVELS[lvl]);const world=new World(document.getElementById('c'));world.setGraphics('ultra',true);
  const a=new Proxy({},{get:()=>()=>null});const g=Object.create(Game.prototype);Object.assign(g,{world,level,audio:a,options:{guides:false},emit(){},legs:[{from:-1}]});
  world.build(level,line);world.resize(W,H);const run=new Run(level);run.setAutoplay(true);run.fx=(n,p,d)=>{try{g.fx.call(Object.assign(g,{player:run.player}),n,p,d)}catch(e){}};run.state='playing';
  world.snapCamera(run.player);world.trailTo(run.player.x,run.player.y,run.player.z,0);await new Promise(r=>setTimeout(r,1500));
  const R=world.renderer,gl=R.getContext(),draw=world.draw.bind(world),out=[],px=new Float32Array(W*H*4);world.draw=()=>{};world.post.watch=()=>{};
  let t=level.begin||0;performance.now=()=>t*1000;let next=Math.max(lo,t/level.spb);window.shots=[];
  while(next<=Math.min(hi,level.beats)){while(t<next*level.spb){t+=1/60;while(run.state==='playing'&&run.time<t)run.step();
    world.update(1/60,{player:run.player,beat:run.time/level.spb,state:run.state,gemsTaken:run.gemsTaken,gemsSpent:new Set(),used:new Set(),lit:run.lit,showGuides:false,ghosts:[]})}
   draw(1/60,false);const m=world.post.targets?.main;if(!m){out.push(['no post']);break}
   gl.bindFramebuffer(gl.READ_FRAMEBUFFER,R.properties.get(m).__webglFramebuffer);gl.readPixels(0,0,W,H,gl.RGBA,gl.FLOAT,px);let nan=0,neg=0;for(let i=0;i<px.length;i+=4){const s=px[i]+px[i+1]+px[i+2]+px[i+3];if(!Number.isFinite(s))nan++;else if(px[i]<0||px[i+1]<0||px[i+2]<0||px[i+3]<0)neg++}
   R.resetState?.();out.push([+next.toFixed(1),nan,neg]);if(nan&&shots.length<2||ALL)shots.push([next,document.getElementById('c').toDataURL('image/png')]);next+=every;await new Promise(r=>setTimeout(r))}
  return out},[+lvl,+every,line,+lo,+hi,W,H,!!process.env.ALL]);
 const bad=rows.filter(r=>r[1]||r[2]);console.log('level',lvl,line,'looks',rows.length,'with broken pixels',bad.length,'NaN',bad.reduce((s,r)=>s+r[1],0),'below zero',bad.reduce((s,r)=>s+r[2],0),bad.slice(0,10).map(r=>r.join(':')).join(' '),rows[0][0]==='no post'?'NO POST':'');
 for(const [n,d] of await p.evaluate(()=>shots))fs.writeFileSync(`shots/nan-${process.env.TAG||'x'}-${lvl}-${n.toFixed(0)}.png`,Buffer.from(d.split(',')[1],'base64'));
 await b.close();srv.close();})().catch(e=>{console.log('FAIL',e.message.slice(0,600));process.exit(1)});
