// node skins.cjs: draws the preview picture of every line from the game's own models into shots/skin-<id>.png (ROOT= the site)
const {chromium}=require('playwright');const fs=require('fs'),http=require('http'),path=require('path');const root=process.env.ROOT;
(async()=>{const srv=http.createServer((q,r)=>{const u=q.url.split('?')[0];if(u==='/')return r.writeHead(200,{'content-type':'text/html'}),r.end('<!doctype html><canvas id=c width=1024 height=1024></canvas>');const f=path.join(root,u);if(!fs.existsSync(f)){r.writeHead(404);return r.end()}r.writeHead(200,{'content-type':'text/javascript'});r.end(fs.readFileSync(f))}).listen(0);
const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});const p=await b.newPage();p.on('pageerror',e=>console.log('ERR',e.message));await p.goto('http://localhost:'+srv.address().port+'/');
const got=await p.evaluate(async()=>{const T=await import('/vendor/three.min.js');const {LINES}=await import('/js/game/lines.js');const {Light}=await import('/js/game/light.js');
 const R=new T.WebGLRenderer({canvas:document.getElementById('c'),antialias:true,preserveDrawingBuffer:true});R.setSize(1024,1024,false);R.shadowMap.enabled=true;const out={};
 for(const l of LINES){const s=new T.Scene();s.background=new T.Color('#f3cf97');
  const sun=new T.DirectionalLight('#fff4e0',2.5);sun.position.set(-3,9,3.4);s.add(sun,new T.HemisphereLight('#ffffff','#a8683a',1.5));
  const m=new T.MeshLambertMaterial({color:'#b96f38'});const add=(g,x,y,z,k=1,ky=k,rx=0,ry=0,rz=0)=>{const o=new T.Mesh(g,m);o.position.set(x,y,z);o.scale.set(k,ky,k);o.rotation.set(rx,ry,rz);s.add(o)};
  let view=2.3,cy=.3; // half the height shown
  // The path: along +z towards the corner, then along +x to the head
  const A=3.4,B=2.6,way=(d)=>d<A?[0,A-d<0?0:d-A+0]:[d-A,0];
  const cam=new T.OrthographicCamera(-1,1,1,-1,.1,60);const aim=(v,x,y,z)=>{cam.left=-v;cam.right=v;cam.top=v;cam.bottom=-v;cam.position.set(x+12,y+11,z+12);cam.lookAt(x,y,z);cam.updateProjectionMatrix();cam.updateMatrixWorld()};
  if(l.id==='cube'){add(l.head(),0,.45,0);aim(1.45,0,.45,0)}
  else if(l.id==='stalagmite'){add(l.head(),0,.3,0);let n=0;for(let i=0;i<5;i++){const d=-i*.42,k=1+((((n+1)*37)%10)/10-.5)*.5;add(l.stamp(),0,.2,d,k,k,0,n*1.3,0);n++}
    [[0,1.75,.1,.1],[-.2,1.35,.35,-.35],[.25,1.5,-.15,.3],[.3,.95,.4,.45],[-.25,1.05,-.5,-.3],[.05,1.3,-.8,0],[.3,.8,-1,.35],[-.15,.9,-1.35,-.15]].forEach(([x,t,z,a])=>add(l.spike(),x,0,z,.75+t*.3,t,a*.4,0,-a));aim(1.75,0,.55,-.45)}
  else if(l.id==='slither'){const q=l.every,mats=l.body.map(c=>new T.MeshLambertMaterial({color:c}));let n=0;const put=(x,z)=>{const o=new T.Mesh(l.stamp(),mats[n++%3]);o.position.set(x,l.lift,z);s.add(o)};for(let i=9;i>0;i--)put(0,-i*q);for(let i=0;i<7;i++)put(i*q,0);const h=new T.Mesh(l.head(),new T.MeshLambertMaterial({vertexColors:true}));h.position.set(7*q+.1,l.headLift,0);h.rotation.y=Math.PI/2;s.add(h);aim(2.6,1.3,.4,-1.4)}
  else if(l.id==='ribbon'){const bar=(x,z,w,d)=>{const o=new T.Mesh(new T.BoxGeometry(w,l.height,d),m);o.position.set(x,l.height/2,z);s.add(o)};bar(0,-1.5,l.size,3+l.size);bar(1.25,0,2.5,l.size);add(l.head(),2.5,l.lift,0);aim(2.4,1,.2,-1)}
  else {const L=new Light();s.add(L.head,L.glow);L.turn=.62;aim(2.2,1,.3,-1.1);const pts=[];let t=0;const V=5.2;L.lay(0,.36,-5.4);
    for(let d=0;d<8.2;d+=V/120){const x=Math.max(0,d-5.4),z=Math.min(0,d-5.4);L.head.position.set(x,.36,z);L.lay(x,.36,z);L.update(1/120,cam,false)}}
  R.render(s,cam);out[l.id]=R.domElement.toDataURL('image/png')}
 return out});
for(const [k,v] of Object.entries(got))fs.writeFileSync(`shots/skin-${k}.png`,Buffer.from(v.split(',')[1],'base64'));await b.close();srv.close()})().catch(e=>{console.log('FAIL',e.message.slice(0,600));process.exit(1)});
