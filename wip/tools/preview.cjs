// node preview.cjs <idx> <line> <beats,...> [w] [h]: draws a level with the finish on, twice as big and brought down, to shots/pv-<idx>-<beat>.png
const {chromium}=require('playwright');const fs=require('fs'),http=require('http'),path=require('path');
const root=process.env.ROOT;const T={'.js':'text/javascript','.html':'text/html'};
(async()=>{const [,,lvl,line,beats,w=1280,h=960]=process.argv,W=+w,H=+h;
 const srv=http.createServer((q,r)=>{const p=q.url.split('?')[0];if(p==='/')return r.writeHead(200,{'content-type':'text/html'}),r.end(`<!doctype html><body style="margin:0"><canvas id=c style="width:${W}px;height:${H}px;display:block"></canvas>`);
  const f=path.join(root,p);if(!fs.existsSync(f)){r.writeHead(404);return r.end();}r.writeHead(200,{'content-type':T[path.extname(f)]||'x/y'});r.end(fs.readFileSync(f));}).listen(0);
 const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const p=await b.newPage({viewport:{width:W,height:H}});p.on('pageerror',e=>console.log('PAGEERR',e.stack));
 await p.goto('http://localhost:'+srv.address().port+'/');
 await p.evaluate(async([lvl,line,W,H])=>{
  const {LEVELS}=await import('/js/levels/index.js');const {compileLevel}=await import('/js/game/level.js');const {World}=await import('/js/game/world.js');const {Run}=await import('/js/game/run.js');const {Game}=await import('/js/game/game.js');
  const level=compileLevel(LEVELS[lvl]);const world=new World(document.getElementById('c'));world.setGraphics('ultra',true);
  const a=new Proxy({},{get:()=>()=>null});const g=Object.create(Game.prototype);Object.assign(g,{world,level,audio:a,options:{guides:false},emit(){},legs:[{from:-1}]});
  world.build(level,line);world.resize(W,H);const run=new Run(level);run.setAutoplay(true);run.fx=(n,p,d)=>{try{g.fx.call(Object.assign(g,{player:run.player}),n,p,d)}catch(e){}};run.state='playing';
  world.snapCamera(run.player);world.trailTo(run.player.x,run.player.y,run.player.z,0);await new Promise(r=>setTimeout(r,1500));
  const R=world.renderer,draw=world.draw.bind(world),dummy=0;world.draw=()=>{};world.post.watch=()=>{};
  let t=level.begin||0;performance.now=()=>t*1000;
  window.go=async(beat)=>{while(t<beat*level.spb){t+=1/60;while(run.state==='playing'&&run.time<t)run.step();
    world.update(1/60,{player:run.player,beat:run.time/level.spb,state:run.state,gemsTaken:run.gemsTaken,gemsSpent:new Set(),used:new Set(),lit:run.lit,showGuides:false,ghosts:[]})}
   draw(1/60,false);return document.getElementById('c').toDataURL('image/png')};
 },[+lvl,line,W,H]);
 for(const x of beats.split(',')){const d=await p.evaluate(x=>go(x),+x);fs.writeFileSync(`shots/pv-${lvl}-${x}.png`,Buffer.from(d.split(',')[1],'base64'))}
 await b.close();srv.close();})().catch(e=>{console.log('FAIL',e.message.slice(0,600));process.exit(1)});
