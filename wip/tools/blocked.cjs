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
  const D={...LEVELS[lvl],...JSON.parse(extra)};const level=compileLevel(D);const world=new World(document.getElementById('c'));world.setGraphics(gfx,gfx==='ultra');
  const g=Object.create(Game.prototype);Object.assign(g,{world,level,audio:a,options:{guides:guides==='1'},emit(){},events:{}});
  world.build(level,line);world.resize?.(innerWidth,innerHeight);
  const run=new Run(level);run.setAutoplay(true);run.fx=(n,p,d)=>{try{g.fx.call(Object.assign(g,{player:run.player}),n,p,d)}catch(e){console.error(n+' '+e.stack)}};run.state='playing';
  world.trailStart?.(run.player.x,run.player.y,run.player.z);
  const R=world.renderer,real=R.render.bind(R);R.render=()=>{};
  let t=level.begin||0;const now=performance.now.bind(performance);performance.now=()=>t*1000;
  window.G2={world,level};window.SH=+(new URLSearchParams(location.search).get('s')||0);window.go=(beat)=>{const s=beat*level.spb;while(t<s){t+=1/60;while(run.state==='playing'&&run.time<t)run.step();
    world.update(1/60,{player:run.player,beat:run.time/level.spb,state:run.state,gemsTaken:run.gemsTaken,gemsSpent:new Set(),used:new Set(),lit:run.lit,showGuides:guides==="1",showBoxes:guides==="1",ghosts:[],others:[],company:[]});}
    world.camera.updateMatrixWorld();return [run.state,run.gemsTaken.size,run.lit.size]};
 },[+lvl,line,guides,process.env.DEF||'{}',process.env.GFX||'ultra']);
 const res=await p.evaluate(([b0,b1])=>{
  const {world,level}=G2;const out=[];const S0=+b0||0;const at=(b)=>{let i=0;const s=level.segments;while(i<s.length-1&&s[i+1].beat<=b)i++;const g=s[i];const d=[[1,0],[0,1],[Math.SQRT1_2,Math.SQRT1_2]][g.dir];const k=(b-g.beat)*level.upb;return [g.x+d[0]*k,(world.focus.y??0),g.z+d[1]*k]};
  const end=Math.min(level.beats??1e9,+b1);
  for(let b=S0;b<end;b+=0.75){go(b);const c=world.camera.position;const tris=[];
   world.stage.group.updateMatrixWorld(true);
   const targets=[-0.4,0.9,1.8].map(k=>at(b+k)).map(p=>[p[0],p[1]+0.5,p[2]]);
   const hit=[0,0,0],who=['','',''];
   const see=(m,mat,geo)=>{const P=geo.attributes.position,I=geo.index,e=mat.elements,n=I?I.count:P.count;const V=new Float64Array(9);
     for(let i=0;i<n;i+=3){for(let j=0;j<3;j++){const q=I?I.getX(i+j):i+j;const x=P.getX(q),y=P.getY(q),z=P.getZ(q);V[j*3]=e[0]*x+e[4]*y+e[8]*z+e[12];V[j*3+1]=e[1]*x+e[5]*y+e[9]*z+e[13];V[j*3+2]=e[2]*x+e[6]*y+e[10]*z+e[14];}
      for(let t=0;t<3;t++){if(hit[t])continue;const D=[targets[t][0]-c.x,targets[t][1]-c.y,targets[t][2]-c.z];
       const a=[V[3]-V[0],V[4]-V[1],V[5]-V[2]],f=[V[6]-V[0],V[7]-V[1],V[8]-V[2]];
       const h=[D[1]*f[2]-D[2]*f[1],D[2]*f[0]-D[0]*f[2],D[0]*f[1]-D[1]*f[0]];const det=a[0]*h[0]+a[1]*h[1]+a[2]*h[2];if(Math.abs(det)<1e-9)continue;
       const s=[c.x-V[0],c.y-V[1],c.z-V[2]];const u=(s[0]*h[0]+s[1]*h[1]+s[2]*h[2])/det;if(u<0||u>1)continue;
       const q=[s[1]*a[2]-s[2]*a[1],s[2]*a[0]-s[0]*a[2],s[0]*a[1]-s[1]*a[0]];const v=(D[0]*q[0]+D[1]*q[1]+D[2]*q[2])/det;if(v<0||u+v>1)continue;
       const k=(f[0]*q[0]+f[1]*q[1]+f[2]*q[2])/det;if(k>0.02&&k<0.985){hit[t]=1;who[t]=k.toFixed(2)+'@'+V.slice(0,3).map(n=>Math.round(n)).join(',');}}}};
   const walk=(o)=>{if(!o.visible)return;if(o.geometry&&!(o.material.transparent)&&!o.isInstancedMesh)see(o,o.matrixWorld,o.geometry);o.children.forEach(walk)};walk(world.stage.group);
   if(hit[0]||hit[1]+hit[2]===2)out.push((b-SH).toFixed(2)+' '+hit.join('')+' '+who.join(' '));}
  return out;},[beats.split('-')[0],beats.split('-')[1]||1e9]);
 console.log(res.join('\n')||'clear');
 await b.close();srv.close();
})();
