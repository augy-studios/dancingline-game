// node look.cjs <level index> <line> <w> <h> <beats,...> <out prefix> [guides 0/1]: draws World directly, no page UI
const {chromium}=require('playwright');const fs=require('fs'),http=require('http'),path=require('path');
const root=process.env.ROOT||'/home/user/dancingline-game/main-site';const T={'.js':'text/javascript','.html':'text/html'};
(async()=>{
 const [,,lvl,line,w,h,beats,out,guides='1']=process.argv;
 const srv=http.createServer((q,r)=>{const p=q.url.split('?')[0];if(p==='/')return r.writeHead(200,{'content-type':'text/html'}),r.end('<!doctype html><body style="margin:0"><canvas id=c style="width:100vw;height:100vh;display:block"></canvas>');
  const f=path.join(root,p);if(!fs.existsSync(f)){r.writeHead(404);return r.end();}r.writeHead(200,{'content-type':T[path.extname(f)]||'x/y'});r.end(fs.readFileSync(f));}).listen(0);
 const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const p=await b.newPage({viewport:{width:+w,height:+h}});
 if(process.env.AUDIT)await p.addInitScript({path:'/tmp/claude-0/s/189119938073/scratchpad/audit.js'});
 if(process.env.FX)await p.addInitScript({content:'window.FX='+process.env.FX});
 p.on('console',m=>{if(['error','warning'].includes(m.type())&&!/GPU stall|404/.test(m.text()))console.log(m.type(),m.text())});p.on('pageerror',e=>console.log('PAGEERR',e.stack));
 await p.goto('http://localhost:'+srv.address().port+'/');
 await p.evaluate(async([lvl,line,guides,extra,gfx])=>{
  const {LEVELS}=await import('/js/levels/index.js');const {compileLevel}=await import('/js/game/level.js');const {Game}=await import('/js/game/game.js');
  const a=new Proxy({},{get:()=>()=>null});
  window.G=null;const {World}=await import('/js/game/world.js');const {Run}=await import('/js/game/run.js');
  const D={...LEVELS[lvl],...JSON.parse(extra)};const level=compileLevel(D);const world=new World(document.getElementById('c'));world.setGraphics(gfx,gfx==='ultra');
  const g=Object.create(Game.prototype);Object.assign(g,{world,level,audio:a,options:{guides:guides==='1'},emit(){},events:{}});
  world.build(level,line);world.resize?.(innerWidth,innerHeight);
  const run=new Run(level);run.setAutoplay(true);run.fx=(n,p,d)=>{try{g.fx.call(Object.assign(g,{player:run.player}),n,p,d)}catch(e){console.error(n+' '+e.stack)}};run.state='playing';
  world.snapCamera(run.player);world.trailStart?.(run.player.x,run.player.y,run.player.z);
  const R=world.renderer,real=R.render.bind(R);R.render=()=>{};
  let t=level.begin||0;const now=performance.now.bind(performance);performance.now=()=>t*1000;
  if(window.WANT_AUDIT!==undefined){}
  if(!window.AUDIT){}
  window.go=(beat)=>{const s=beat*level.spb;while(t<s){t+=1/60;while(run.state==='playing'&&run.time<t)run.step();
    world.update(1/60,{player:run.player,beat:run.time/level.spb,state:run.state,gemsTaken:run.gemsTaken,gemsSpent:new Set(),used:new Set(),lit:run.lit,showGuides:guides==="1",showBoxes:guides==="1",ghosts:[],others:[],company:[]});}
    R.render=real;R.info.autoReset=false;R.info.reset();if(window.FX!==undefined&&world.post){Object.assign(world.post.strength,window.FX);}world.draw(1,false);R.render=()=>{};const box=(world.shadowBox||[60,60]).map(Math.round).join('x')+'@'+world.sun.shadow.mapSize.x;const audit=window.AUDIT?window.AUDIT(world):'';return [run.state,run.gemsTaken.size,run.lit.size,R.info.render.triangles,R.info.render.calls,box,audit,document.getElementById('c').toDataURL('image/jpeg',.9)]};
 },[+lvl,line,guides,process.env.DEF||'{}',process.env.GFX||'ultra']);
 for(const x of beats.split(',').map(Number)){const r=await p.evaluate(x=>go(x),x);fs.writeFileSync(`shots/${out}-${x}.jpg`,Buffer.from(r[7].split(',')[1],'base64'));console.log(x,r.slice(0,6).join(' '),r[6]);}
 await b.close();srv.close();
})();
