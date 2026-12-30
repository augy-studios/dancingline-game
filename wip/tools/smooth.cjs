// node smooth.cjs <idx> <start>: camera movement per frame, without drawing. Reports the biggest jerks outside cuts.
const {chromium}=require('playwright');const fs=require('fs'),http=require('http'),path=require('path');
const root=process.env.ROOT||'/home/user/dancingline-game/main-site';const T={'.js':'text/javascript','.html':'text/html'};
(async()=>{
 const [,,lvl,start]=process.argv;
 const srv=http.createServer((q,r)=>{const p=q.url.split('?')[0];if(p==='/')return r.writeHead(200,{'content-type':'text/html'}),r.end('<!doctype html><body><canvas id=c style="width:320px;height:180px"></canvas>');
  const f=path.join(root,p);if(!fs.existsSync(f)){r.writeHead(404);return r.end();}r.writeHead(200,{'content-type':T[path.extname(f)]||'x/y'});r.end(fs.readFileSync(f));}).listen(0);
 const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const p=await b.newPage({viewport:{width:320,height:180}});p.on('pageerror',e=>console.log('PAGEERR',e.stack));
 await p.goto('http://localhost:'+srv.address().port+'/');
 const rows=await p.evaluate(async([lvl])=>{
  const {LEVELS}=await import('/js/levels/index.js');const {compileLevel}=await import('/js/game/level.js');const {World}=await import('/js/game/world.js');const {Run}=await import('/js/game/run.js');
  const level=compileLevel(LEVELS[lvl]);const world=new World(document.getElementById('c'));world.setGraphics('low');world.build(level,'cube');world.resize(320,180);
  const run=new Run(level);run.setAutoplay(true);run.fx=()=>{};run.state='playing';world.renderer.render=()=>{};
  let t=level.begin||0;performance.now=()=>t*1000;const out=[];
  while(t<level.beats*level.spb){t+=1/60;while(run.state==='playing'&&run.time<t)run.step();
   world.update(1/60,{player:run.player,beat:run.time/level.spb,state:run.state,gemsTaken:run.gemsTaken,gemsSpent:new Set(),used:new Set(),lit:run.lit,showGuides:false,showBoxes:false,ghosts:[],others:[],company:[]});
   const c=world.camera,e=c.matrixWorld.elements;c.updateMatrixWorld();const h=run.player,v=c.position.clone().set(h.x,h.y,h.z).project(c);
   out.push([run.time/level.spb,c.position.x,c.position.y,c.position.z,-e[8],-e[9],-e[10],v.x,v.y]);}
  return out;},[+lvl]);
 await b.close();srv.close();
 const S=+start,res=[];
 for(let i=2;i<rows.length;i++){const [a,b2,c]=[rows[i-2],rows[i-1],rows[i]];
  const vel=(p,q)=>[1,2,3].map(k=>(q[k]-p[k])*60),v1=vel(a,b2),v2=vel(b2,c);
  const acc=Math.hypot(...v2.map((x,k)=>x-v1[k]))*60;
  const turn=Math.acos(Math.min(1,[4,5,6].reduce((t,k)=>t+b2[k]*c[k],0)))*57.3*60;
  res.push({b:c[0]-S,acc,turn,speed:Math.hypot(...v2),x:c[7],y:c[8]});}
 for(let w=-2;w<rows.at(-1)[0]-S;w+=8){const q=res.filter(r=>r.b>=w&&r.b<w+8);if(!q.length)continue;const m=(k)=>{let t=q[0];for(const r of q)if(r[k]>t[k])t=r;return `${t[k].toFixed(0)}@${t.b.toFixed(2)}`};
  const X=q.map(r=>r.x),Y=q.map(r=>r.y);console.log(String(w).padStart(4),'acc',m('acc').padEnd(12),'turn/s',m('turn').padEnd(12),'speed',m('speed').padEnd(12),'head x',((Math.min(...X)+1)/2).toFixed(2),((Math.max(...X)+1)/2).toFixed(2),'y',((1-Math.max(...Y))/2).toFixed(2),((1-Math.min(...Y))/2).toFixed(2));}
})();
