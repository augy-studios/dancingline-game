// node look.cjs <level index> <line> <w> <h> <beats,...> <out prefix> [guides 0/1]: draws World directly, no page UI
const {chromium}=require('playwright');const fs=require('fs'),http=require('http'),path=require('path');
const root=process.env.ROOT||'/home/user/dancingline-game/main-site';const T={'.js':'text/javascript','.html':'text/html'};
(async()=>{
 const [,,lvl,line,w,h,beats,out,guides='1']=process.argv;
 const srv=http.createServer((q,r)=>{const p=q.url.split('?')[0];if(p==='/')return r.writeHead(200,{'content-type':'text/html'}),r.end('<!doctype html><body style="margin:0"><canvas id=c style="width:100vw;height:100vh;display:block"></canvas>');
  const f=path.join(root,p);if(!fs.existsSync(f)){r.writeHead(404);return r.end();}r.writeHead(200,{'content-type':T[path.extname(f)]||'x/y'});r.end(fs.readFileSync(f));}).listen(0);
 const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const p=await b.newPage({viewport:{width:+w,height:+h}});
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
  world.snapCamera(run.player);world.trailTo(run.player.x,run.player.y,run.player.z,0);
  const R=world.renderer,real=R.render.bind(R);R.render=()=>{};
  let t=level.begin||0;const now=performance.now.bind(performance);performance.now=()=>t*1000;
  let died=null;window.dieAt=(beat,after)=>{const step=()=>{t+=1/60;while(run.state==='playing'&&run.time<t)run.step();if(run.state==='dead'&&!run.player.crashed){run.player.vy-=30/60;run.player.y+=run.player.vy/60}
     g.cause=run.cause;world.update(1/60,{player:run.player,beat:run.time/level.spb,state:run.state,gemsTaken:run.gemsTaken,gemsSpent:new Set(),used:new Set(),lit:run.lit,showGuides:false,showBoxes:false,ghosts:[],others:[],company:[]})};
   if(died===null){while(t<beat*level.spb)step();run.setAutoplay(false);let n=0;while(run.state==='playing'&&n++<600)step();died=t}
   while(t<died+after)step();real(world.scene,world.camera);return [run.state,run.cause,after,0,0,document.getElementById('c').toDataURL('image/jpeg',.9)]};
  window.go=(beat)=>{const s=beat*level.spb;while(t<s){t+=1/60;while(run.state==='playing'&&run.time<t)run.step();
    world.update(1/60,{player:run.player,beat:run.time/level.spb,state:run.state,gemsTaken:run.gemsTaken,gemsSpent:new Set(),used:new Set(),lit:run.lit,showGuides:guides==="1",showBoxes:guides==="1",ghosts:[],others:[],company:[]});}
    real(world.scene,world.camera);return [run.state,run.gemsTaken.size,run.lit.size,R.info.render.triangles,R.info.render.calls,document.getElementById('c').toDataURL('image/jpeg',.9)]};
 },[+lvl,line,guides,process.env.DEF||'{}',process.env.GFX||'ultra']);
 for(const x of beats.split(',').map(Number)){const r=await p.evaluate(([x,d])=>d?dieAt(d,x):go(x),[x,+process.env.DIE||0]);fs.writeFileSync(`shots/${out}-${x}.jpg`,Buffer.from(r[5].split(',')[1],'base64'));console.log(x,r.slice(0,5).join(' '));}
 await b.close();srv.close();
})();
