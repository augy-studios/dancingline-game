// node loads.cjs <idx> [cube] [gfx]: gets a level ready, plays all of it, and reports what was still sent to the graphics card while playing (shaders, textures, new shapes)
const {chromium}=require('playwright');const fs=require('fs'),http=require('http'),path=require('path');
const root=process.env.ROOT;const T={'.js':'text/javascript','.html':'text/html'};
(async()=>{const [,,lvl,line='cube',gfx='ultra']=process.argv;
 const srv=http.createServer((q,r)=>{const p=q.url.split('?')[0];if(p==='/')return r.writeHead(200,{'content-type':'text/html'}),r.end('<!doctype html><body><canvas id=c style="width:195px;height:422px"></canvas>');
  const f=path.join(root,p);if(!fs.existsSync(f)){r.writeHead(404);return r.end();}r.writeHead(200,{'content-type':T[path.extname(f)]||'x/y'});r.end(fs.readFileSync(f));}).listen(0);
 const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const p=await b.newPage({viewport:{width:195,height:422}});p.on('pageerror',e=>console.log('PAGEERR',e.stack));p.on('console',m=>['error','warning'].includes(m.type())&&!/GPU stall|404/.test(m.text())&&console.log(m.text().slice(0,300)));
 await p.addInitScript(()=>{window.N={};window.gl_src=(p,gl)=>{const s=gl.getAttachedShaders(p).map(x=>gl.getShaderSource(x)).join('\n');return (s.match(/#define SHADER_NAME.*|#define USE_\w+/g)||[]).join(' ').slice(0,280)};const P=WebGL2RenderingContext.prototype;for(const f of ['linkProgram','texImage2D','texStorage2D','texSubImage2D','bufferData','createFramebuffer','generateMipmap']){const o=P[f];P[f]=function(...a){N[f]=(N[f]||0)+1;if(window.PLAY&&f==='linkProgram')console.warn('LINK '+gl_src(a[0],this));return o.apply(this,a)}}});
 await p.goto('http://localhost:'+srv.address().port+'/');
 const out=await p.evaluate(async([lvl,line,gfx])=>{
  const {LEVELS}=await import('/js/levels/index.js');const {compileLevel}=await import('/js/game/level.js');const {World}=await import('/js/game/world.js');const {Run}=await import('/js/game/run.js');const {Game}=await import('/js/game/game.js');
  const level=compileLevel(LEVELS[lvl]);const world=new World(document.getElementById('c'));world.frees=true;world.setGraphics(gfx,gfx==='ultra');
  const a=new Proxy({},{get:()=>()=>null});const g=Object.create(Game.prototype);Object.assign(g,{world,level,audio:a,options:{guides:false},emit(){},legs:[{from:-1}]});
  const real=performance.now.bind(performance);let b0=real();world.build(level,line);const built=real()-b0;world.resize?.(195,422);
  const run=new Run(level);run.setAutoplay(true);run.fx=(n,p,d)=>{try{g.fx.call(Object.assign(g,{player:run.player}),n,p,d)}catch(e){console.error(n+' '+e.message)}};
  const view=()=>({player:run.player,beat:run.time/level.spb,state:run.state,gemsTaken:run.gemsTaken,gemsSpent:new Set(),used:new Set(),lit:run.lit,showGuides:true,ghosts:[]});
  world.snapCamera(run.player);world.trailTo(run.player.x,run.player.y,run.player.z,0);
  b0=real();const steps=[];
  if(world.prepare){await world.prepare(true,(k)=>{if(k>=(steps.length+1)*.2)steps.push([+k.toFixed(2),Math.round(real()-b0)])},()=>true);world.clearTrail()}
  else for(let i=0;i<120;i++){world.update(1/60,view());if(i%10===0)await new Promise(r=>setTimeout(r,30))}
  const ready=real()-b0,first={...N};
  world.snapCamera(run.player);run.state='playing';window.PLAY=1;let t=level.begin||0;const rows=[];performance.now=()=>t*1000;let before={...N},n=0,slow=[];
  while(t<level.beats*level.spb&&run.state==='playing'){t+=1/30;while(run.state==='playing'&&run.time<t)run.step();
   const s=real();world.update(1/30,view());const ms=real()-s;if(ms>120)slow.push([(+(run.time/level.spb).toFixed(1)),Math.round(ms)]);
   const d={};let any=false;for(const k in N){const x=N[k]-(before[k]||0);if(x&&k!=='texSubImage2D'){d[k]=x;any=true}}before={...N};if(any)rows.push([+(run.time/level.spb).toFixed(2),d]);if(n++%60===0)await new Promise(r=>setTimeout(r))}
  return {built,ready,steps,first,rows,slow,end:run.time/level.spb,state:run.state}},[+lvl,line,gfx]);
 const sum={};for(const [,d] of out.rows)for(const k in d)sum[k]=(sum[k]||0)+d[k];
 console.log('level',lvl,'built',Math.round(out.built),'ms, ready',Math.round(out.ready),'ms',JSON.stringify(out.steps),'before play',JSON.stringify(out.first));
 console.log(' during play to beat',out.end.toFixed(0),out.state,':',JSON.stringify(sum),'in',out.rows.length,'frames');for(const [b,d] of out.rows.filter(([,d])=>d.linkProgram||d.texImage2D||d.texStorage2D).slice(0,14))console.log('   ',b,JSON.stringify(d));
 console.log(' new shapes at',out.rows.filter(([,d])=>d.bufferData).map(([b,d])=>b+'x'+d.bufferData).slice(0,40).join(' '));console.log(' slow',JSON.stringify(out.slow.slice(0,12)));
 await b.close();srv.close();})().catch(e=>{console.log('FAIL',e.message.slice(0,600));process.exit(1)});
