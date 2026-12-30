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
  const run1=(beat)=>{const s=beat*level.spb;while(t<s){t+=1/20;while(run.state==='playing'&&run.time<t)run.step();
    world.update(1/20,{player:run.player,beat:run.time/level.spb,state:run.state,gemsTaken:run.gemsTaken,gemsSpent:new Set(),used:new Set(),lit:run.lit,showGuides:guides==="1",showBoxes:guides==="1",ghosts:[],others:[],company:[]});}};
  const V=world.camera.position.constructor;
  window.snap=(m,fx,size)=>{const mk=world.marks[m];if(world.post&&fx)Object.assign(world.post.strength,fx);
    R.render=real;world.root.updateMatrixWorld(true);if(world.legible)mk.mesh.material.opacity=.9*(mk.mesh.material.opacity/.9);world.draw(1,false);R.render=()=>{};
    const cv=R.domElement,p=mk.mesh.getWorldPosition(new V()),d=p.distanceTo(world.camera.position),q=p.clone().project(world.camera);
    const x=(q.x*.5+.5)*cv.width,y=(.5-q.y*.5)*cv.height,o=document.createElement('canvas');o.width=o.height=300;const c=o.getContext('2d');c.imageSmoothingEnabled=false;c.drawImage(cv,x-size/2,y-size/2,size,size,0,0,300,300);
    return [o.toDataURL('image/png'),d.toFixed(0),x.toFixed(0),y.toFixed(0),cv.width,cv.height,world.scene.fog.near.toFixed(0),world.scene.fog.far.toFixed(0),mk.mesh.material.color.getHexString(),mk.mesh.material.opacity]};
  window.to=(m,off)=>{const b=world.marks[m]?.spot.beat??level.part((m+1)/10);run1(b+off)};
  world.frees=true;window.idx=()=>world.marks.length;
 },[+lvl,line,guides,process.env.DEF||'{}',process.env.GFX||'ultra']);
 const FX=process.env.ONE?{full:{bloom:.55,shade:.42,beams:.45,grade:1}}:process.env.STRIPE?{full:{bloom:.55,shade:.42,beams:.45,grade:1},noshade:{bloom:.55,shade:0,beams:.45,grade:1}}:{full:{bloom:.55,shade:.42,beams:.45,grade:1},noshade:{bloom:.55,shade:0,beams:.45,grade:1},nobloom:{bloom:0,shade:.42,beams:0,grade:1}};
 const list=beats.split(',').map(Number);
 for(const m of list)for(const off of (process.env.OFFS||'-10,-5,-1').split(',').map(Number)){try{await p.evaluate(([m,o])=>to(m,o),[m,off]);const size=+process.env.SIZE||100;
  for(const [k,fx] of Object.entries(process.env.GFX==='high'?{high:null}:FX)){const r=await p.evaluate(([m,fx,size])=>snap(m,fx,size),[m,fx,size]);if(+r[2]<0||+r[2]>+w||+r[3]<0||+r[3]>+h)break;fs.writeFileSync(`shots/${out}-${m}-${off}-${k}.png`,Buffer.from(r[0].split(',')[1],'base64'));if(+r[2]<0||+r[2]>+w||+r[3]<0||+r[3]>+h)break;if(k==='full'||k==='high')console.log(m,off,k,r.slice(1).join(' '));}}catch(e){console.log('ERR',m,off,e.message.slice(0,200))}}
 await b.close();srv.close();
})();
