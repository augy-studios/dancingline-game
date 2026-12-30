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
 await p.goto('http://localhost:'+srv.address().port+'/?s='+(process.env.S||0));
 await p.evaluate(async([lvl,line,guides,extra,gfx])=>{
  const {LEVELS}=await import('/js/levels/index.js');const {compileLevel}=await import('/js/game/level.js');const {Game}=await import('/js/game/game.js');
  const a=new Proxy({},{get:()=>()=>null});
  window.G=null;const {World}=await import('/js/game/world.js');const {Run}=await import('/js/game/run.js');
  const D={...LEVELS[lvl],...JSON.parse(extra)};const level=compileLevel(D);const world=new World(document.getElementById('c'));world.setGraphics(gfx,gfx==='ultra');world.renderer.shadowMap.enabled=false;world.sun.castShadow=false;
  const g=Object.create(Game.prototype);Object.assign(g,{world,level,audio:a,options:{guides:guides==='1'},emit(){},events:{}});
  world.build(level,line);world.resize?.(innerWidth,innerHeight);
  const run=new Run(level);run.setAutoplay(true);run.fx=(n,p,d)=>{try{g.fx.call(Object.assign(g,{player:run.player}),n,p,d)}catch(e){console.error(n+' '+e.stack)}};run.state='playing';
  world.trailStart?.(run.player.x,run.player.y,run.player.z);
  const R=world.renderer,real=R.render.bind(R);R.render=()=>{};window.__real=real;
  let t=0;const now=performance.now.bind(performance);performance.now=()=>t*1000;
  window.G2={world,level,real};window.SH=+(new URLSearchParams(location.search).get('s')||0);window.go=(beat)=>{const s=beat*level.spb;while(t<s){t+=1/60;while(run.state==='playing'&&run.time<t)run.step();
    world.update(1/60,{player:run.player,beat:run.time/level.spb,state:run.state,gemsTaken:run.gemsTaken,gemsSpent:new Set(),used:new Set(),lit:run.lit,showGuides:guides==="1",showBoxes:guides==="1",ghosts:[],others:[],company:[]});}
    world.camera.updateMatrixWorld();return [run.state,run.gemsTaken.size,run.lit.size]};
 },[+lvl,line,guides,process.env.DEF||'{}',process.env.GFX||'ultra']);
 await new Promise(r=>setTimeout(r,1500));
 const res=await p.evaluate(async([b0,b1,step])=>{
  const {world,level}=G2;const {Vector3}=await import('/vendor/three.min.js');const R=world.renderer;const gl=R.getContext();const W=gl.drawingBufferWidth,H=gl.drawingBufferHeight;
  const out=[];const px=new Uint8Array(4);
  const read=(pts)=>{G2.real(world.scene,world.camera);return pts.map(p=>{gl.readPixels(p[0],p[1],1,1,gl.RGBA,gl.UNSIGNED_BYTE,px);return [px[0],px[1],px[2]]})};
  const seg=(b)=>level.segments.findLast(s=>s.beat<=b)??level.segments[0];
  for(let b=+b0;b<+b1;b+=+step){const run=go(b);const pts=[],names=[];
   const add=(x,y,z,n)=>{const v=new Vector3(x,y,z).project(world.camera);if(Math.abs(v.x)<0.97&&Math.abs(v.y)<0.97&&v.z<1){pts.push([Math.round((v.x+1)/2*W),Math.round((v.y+1)/2*H)]);names.push(n)}};
   const h=world.head.position;add(h.x,h.y+0.15,h.z,'H');
   for(let d=0.25;d<=3;d+=0.25){const q=b+d;if(q>=level.pyramid.beat-1)break;const s=seg(q);const k=(q-s.beat)*level.upb;const x=s.x+(s.dir===0?k:0),z=s.z+(s.dir===1?k:0),y=s.heightAt?s.heightAt(k):0;
     const t=level.tiles.find(t=>x>t.x0+0.3&&x<t.x1-0.3&&z>t.z0+0.3&&z<t.z1-0.3&&Math.abs(t.top-y)<0.3);if(t)add(x,t.top+0.02,z,d)}
   world.stage.group.visible=true;const a=read(pts);world.stage.group.visible=false;const c=read(pts);world.stage.group.visible=true;
   const bad=names.filter((n,i)=>Math.abs(a[i][0]-c[i][0])+Math.abs(a[i][1]-c[i][1])+Math.abs(a[i][2]-c[i][2])>40);
   if(bad.includes('H')||bad.length>1)out.push(b.toFixed(2)+' ['+bad.join(' ')+']')}
  return out;},[...beats.split('-'),process.env.STEP||0.5]);
 console.log(res.join('\n')||'clear');
 await b.close();srv.close();
})();
