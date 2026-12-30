// node surf.cjs <level> <x,z,beat[,beat2...];...> [reach]: flat places near a point, at every given beat: x,z,height,normal,how flat
const {chromium}=require('playwright');const fs=require('fs'),http=require('http'),path=require('path');
const root=process.env.ROOT;const T={'.js':'text/javascript','.html':'text/html'};
(async()=>{const [,,lvl,what,wide='2.2',deep='1.1',reach='9',min='-99']=process.argv;
 const srv=http.createServer((q,r)=>{const p=q.url.split('?')[0];if(p==='/')return r.writeHead(200,{'content-type':'text/html'}),r.end('<!doctype html><body style="margin:0"><canvas id=c style="width:100vw;height:100vh;display:block"></canvas>');
  const f=path.join(root,p);if(!fs.existsSync(f)){r.writeHead(404);return r.end();}r.writeHead(200,{'content-type':T[path.extname(f)]||'x/y'});r.end(fs.readFileSync(f));}).listen(0);
 const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const p=await b.newPage({viewport:{width:420,height:760}});p.on('pageerror',e=>console.log('PAGEERR',e.stack));await p.goto('http://localhost:'+srv.address().port+'/');
 const got=await p.evaluate(async([lvl,what,wide,deep,reach,min])=>{
  const {LEVELS}=await import('/js/levels/index.js');const {compileLevel}=await import('/js/game/level.js');const {World}=await import('/js/game/world.js');const {Run}=await import('/js/game/run.js');
  const level=compileLevel(LEVELS[lvl]);const world=new World(document.getElementById('c'));world.setGraphics('high',false);world.build(level,'cube');world.resize(innerWidth,innerHeight);
  const run=new Run(level);run.setAutoplay(true);run.fx=()=>{};run.state='playing';world.snapCamera(run.player);const R=world.renderer;let t=level.begin||0;performance.now=()=>t*1000;R.render=()=>{};
  const step=(dt)=>{t+=dt;while(run.state==='playing'&&run.time<t)run.step();world.update(dt,{player:run.player,beat:run.time/level.spb,state:run.state,gemsTaken:run.gemsTaken,gemsSpent:new Set(),used:new Set(),lit:run.lit,showGuides:false,showBoxes:false,ghosts:[],others:[],company:[]})};
  const V=world.camera.position.constructor,M=world.camera.matrixWorld.constructor;
  const tris=(cx,cz,r)=>{const out=[],a=new V(),b=new V(),c=new V(),m=new M();world.scene.updateMatrixWorld(true);
   const skip=new Set();[...world.marks,...world.crowns].forEach(k=>(k.sign??k.group)?.traverse(o=>skip.add(o)));[world.water.mesh,world.water.plain,world.water.bed].forEach(o=>skip.add(o));
   world.scene.traverseVisible(o=>{if(!o.isMesh||skip.has(o)||o.material.transparent&&o.material.opacity<.5)return;const P=o.geometry.attributes.position,I=o.geometry.index,n=I?I.count:P.count;if(!P||n/3*(o.isInstancedMesh?o.count:1)>400000)return;
    for(let k=0;k<(o.isInstancedMesh?o.count:1);k++){if(o.isInstancedMesh){o.getMatrixAt(k,m);m.premultiply(o.matrixWorld)}else m.copy(o.matrixWorld);
     for(let i=0;i<n;i+=3){const g=(v,j)=>v.fromBufferAttribute(P,I?I.getX(j):j).applyMatrix4(m);g(a,i);g(b,i+1);g(c,i+2);if(Math.max(a.x,b.x,c.x)<cx-r||Math.min(a.x,b.x,c.x)>cx+r||Math.max(a.z,b.z,c.z)<cz-r||Math.min(a.z,b.z,c.z)>cz+r)continue;out.push([a.x,a.y,a.z,b.x,b.y,b.z,c.x,c.y,c.z])}}});return out};
  const top=(T,x,z,under=1e9)=>{let h=-1e9;for(const q of T){const d=(q[5]-q[8])*(q[0]-q[6])+(q[6]-q[3])*(q[2]-q[8]);if(Math.abs(d)<1e-9)continue;const u=((q[5]-q[8])*(x-q[6])+(q[6]-q[3])*(z-q[8]))/d,v=((q[8]-q[2])*(x-q[6])+(q[0]-q[6])*(z-q[8]))/d;if(u<-1e-6||v<-1e-6||u+v>1+1e-6)continue;const y=u*q[1]+v*q[4]+(1-u-v)*q[7];if(y>h&&y<under)h=y}return h};
  const res=[];
  for(const part of what.split(';')){const [x,z,...beats]=part.split(',').map(Number);let keep=null;
   for(const beat of beats){while(run.time/level.spb<beat&&run.state==='playing')step(1/20);const T=tris(x,z,reach+3);const next=new Map();
    const cells=keep?[...keep.keys()].map(k=>k.split(',').map(Number)):[];if(!keep)for(let i=-reach;i<=reach;i+=.5)for(let j=-reach;j<=reach;j+=.5)cells.push([+(x+i).toFixed(2),+(z+j).toFixed(2)]);
    // Marks here are read from the south-west: along is (1,-1), down is (1,1)
    for(const [cx,cz] of cells){if(level.tiles.some(t=>cx>t.x0-1.4&&cx<t.x1+1.4&&cz>t.z0-1.4&&cz<t.z1+1.4))continue;const k=Math.SQRT1_2,hs=[];for(const a of [-1,-.5,0,.5,1])for(const d of [-1,0,1]){const u=a*wide/2,v=d*deep/2;hs.push([u,v,top(T,cx+(u+v)*k,cz+(-u+v)*k)])}
     const mid=hs[7][2];if(mid<Math.max(-60,min))continue;const gu=(hs[13][2]-hs[1][2])/wide,gv=(hs[8][2]-hs[6][2])/deep;const off=Math.max(...hs.map(([u,v,h])=>Math.abs(h-(mid+gu*u+gv*v))));if(off>.06||Math.hypot(gu,gv)>.9)continue;
     const old=keep?.get(cx+','+cz);if(old&&Math.abs(old[0]-mid)>.05)continue;
     const C=world.camera.position,blocked=[[0,0],[-.35,0],[.35,0]].some(([e])=>{const px=cx+e*wide*k,pz=cz-e*wide*k,py=mid+gu*e*wide+.06,D=[C.x-px,C.y-py,C.z-pz];return T.some(q=>{const e1=[q[3]-q[0],q[4]-q[1],q[5]-q[2]],e2=[q[6]-q[0],q[7]-q[1],q[8]-q[2]],X=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],O=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];const h=X(D,e2),A=O(e1,h);if(Math.abs(A)<1e-9)return false;const s=[px-q[0],py-q[1],pz-q[2]],u=O(s,h)/A;if(u<0||u>1)return false;const Q=X(s,e1),v=O(D,Q)/A;if(v<0||u+v>1)return false;const w=O(e2,Q)/A;return w>1e-4&&w<1})});if(blocked)continue;
     const c=new V(cx,mid,cz).project(world.camera),dx=(gu+gv)*k,dz=(-gu+gv)*k,L=Math.hypot(dx,1,dz);
     next.set(cx+','+cz,[+mid.toFixed(3),[-dx/L,1/L,-dz/L].map(q=>+q.toFixed(3)).join('/'),+off.toFixed(3),...(old?.[3]!==undefined?old.slice(3):[]),`${beat}:${c.x.toFixed(2)},${c.y.toFixed(2)}`])}
    keep=next}
   const L=[...(keep??[])].filter(([,q])=>q[0]>+min&&q.slice(3).filter(s=>{const[a,b]=s.split(':')[1].split(',').map(Number);return Math.abs(a)<.8&&b<.8&&b>-.8}).length>=2).sort((a,b)=>Math.hypot(...a[0].split(',').map((q,i)=>q-[x,z][i]))-Math.hypot(...b[0].split(',').map((q,i)=>q-[x,z][i])));res.push([part,L.length,L.filter((_,i)=>1).slice(0,14)])}
  return res},[+lvl,what,+wide,+deep,+reach,+min]);
 for(const [w,n,L] of got){console.log('##',w,n);for(const [at,q] of L)console.log(at,JSON.stringify(q))}
 await b.close();srv.close()})().catch(e=>{console.log('FAIL',e.message.slice(0,500));process.exit(1)});
