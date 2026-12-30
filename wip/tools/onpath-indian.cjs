// node onpath-indian.cjs 7 cube 400 700 from-to x: scenery standing in the line's way (video beats)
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
  world.snapCamera(run.player);world.trailStart?.(run.player.x,run.player.y,run.player.z);
  const R=world.renderer,real=R.render.bind(R);R.render=()=>{};
  let t=level.begin||0;const now=performance.now.bind(performance);performance.now=()=>t*1000;
  window.L=level;window.W=world;window.go=(beat)=>{const s=beat*level.spb;while(t<s){t+=1/60;while(run.state==='playing'&&run.time<t)run.step();
    world.update(1/60,{player:run.player,beat:run.time/level.spb,state:run.state,gemsTaken:run.gemsTaken,gemsSpent:new Set(),used:new Set(),lit:run.lit,showGuides:guides==="1",showBoxes:guides==="1",ghosts:[],others:[],company:[]});}
    real(world.scene,world.camera);return [run.state,run.gemsTaken.size,run.lit.size,R.info.render.triangles,R.info.render.calls,document.getElementById('c').toDataURL('image/jpeg',.9)]};
 },[+lvl,line,guides,process.env.DEF||'{}',process.env.GFX||'ultra']);
 const out2=await p.evaluate(async([b0,b1])=>{
  const {pointAt}=await import('/js/game/level.js');const F=2.813;const hits=new Map();
  const seg=(o,d,len,m,V)=>{const a=[V[3]-V[0],V[4]-V[1],V[5]-V[2]],f=[V[6]-V[0],V[7]-V[1],V[8]-V[2]];
   const h=[d[1]*f[2]-d[2]*f[1],d[2]*f[0]-d[0]*f[2],d[0]*f[1]-d[1]*f[0]];const det=a[0]*h[0]+a[1]*h[1]+a[2]*h[2];if(Math.abs(det)<1e-9)return false;
   const s=[o[0]-V[0],o[1]-V[1],o[2]-V[2]];const u=(s[0]*h[0]+s[1]*h[1]+s[2]*h[2])/det;if(u<0||u>1)return false;
   const q=[s[1]*a[2]-s[2]*a[1],s[2]*a[0]-s[0]*a[2],s[0]*a[1]-s[1]*a[0]];const v=(d[0]*q[0]+d[1]*q[1]+d[2]*q[2])/det;if(v<0||u+v>1)return false;
   const k=(f[0]*q[0]+f[1]*q[1]+f[2]*q[2])/det;return k>=0&&k<=len;};
  for(let b=b0;b<b1;b+=0.16){go(b+F);
   const p=pointAt(L,b+F),n=pointAt(L,b+F+0.16);
   const dx=n.x-p.x,dz=n.z-p.z,l=Math.hypot(dx,dz)||1,ux=dx/l,uz=dz/l;
   const rays=[];for(const h of [0.45,1.3])for(const s of [-0.85,0,0.85])rays.push([[p.x-uz*s,p.y+h,p.z+ux*s],[ux,(n.y-p.y)/l,uz],l]);
   for(const h of [0.45,1.3])rays.push([[p.x+uz*0.95,p.y+h,p.z-ux*0.95],[-uz,0,ux],1.9]);
   const box=[Math.min(p.x,n.x)-1,Math.max(p.x,n.x)+1,Math.min(p.z,n.z)-1,Math.max(p.z,n.z)+1];
   const g=W.stage.group;g.updateMatrixWorld(true);
   const see=(o,e)=>{const P=o.geometry.attributes.position,I=o.geometry.index,num=I?I.count:P.count,V=new Float64Array(9);
    for(let i=0;i<num;i+=3){for(let j=0;j<3;j++){const q=I?I.getX(i+j):i+j;const x=P.getX(q),y=P.getY(q),z=P.getZ(q);V[j*3]=e[0]*x+e[4]*y+e[8]*z+e[12];V[j*3+1]=e[1]*x+e[5]*y+e[9]*z+e[13];V[j*3+2]=e[2]*x+e[6]*y+e[10]*z+e[14];}
     if(Math.min(V[0],V[3],V[6])>box[1]||Math.max(V[0],V[3],V[6])<box[0]||Math.min(V[2],V[5],V[8])>box[3]||Math.max(V[2],V[5],V[8])<box[2])continue;
     if(Math.min(V[1],V[4],V[7])>p.y+1.5||Math.max(V[1],V[4],V[7])<p.y+0.4)continue;
     if(rays.some(r=>seg(r[0],r[1],r[2],null,V))){const k=(o.isInstancedMesh?'inst ':'')+Math.round((V[0]+V[3]+V[6])/9)*3+','+Math.round((V[1]+V[4]+V[7])/3)+','+Math.round((V[2]+V[5]+V[8])/9)*3+' #'+(o.material.color?o.material.color.getHexString():'');const h=hits.get(k)||[b,b,0];h[1]=b;h[2]++;hits.set(k,h);}}};
   const walk=(o)=>{if(!o.visible)return;if(o.geometry&&o.geometry.attributes.position&&!o.material.transparent){if(o.isInstancedMesh){const M=o.matrixWorld.clone(),T=o.matrixWorld.clone();for(let i=0;i<o.count;i++){o.getMatrixAt(i,M);T.multiplyMatrices(o.matrixWorld,M);const e=T.elements;if(e[0]*e[0]+e[1]*e[1]+e[2]*e[2]<1e-6)continue;if(Math.hypot(e[12]-p.x,e[14]-p.z)>14)continue;see(o,e);}}else see(o,o.matrixWorld.elements);}o.children.forEach(walk)};walk(g);}
  return [...hits].map(([k,[a,c,n]])=>a.toFixed(2)+'-'+c.toFixed(2)+' '+k+' x'+n);
 },[+beats.split('-')[0],+beats.split('-')[1]]);
 console.log(out2.join('\n')||'clear');
 await b.close();srv.close();
})();
