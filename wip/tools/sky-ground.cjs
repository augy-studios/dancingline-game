// ROOT=... node ground.cjs <out file>: writes skyline-ground.js from the tops the scenery builds
const {chromium}=require('playwright');const fs=require('fs'),http=require('http'),path=require('path');
const root=process.env.ROOT;const T={'.js':'text/javascript'};
(async()=>{
 const srv=http.createServer((q,r)=>{const p=q.url.split('?')[0];if(p==='/')return r.writeHead(200,{'content-type':'text/html'}),r.end('<!doctype html><canvas id=c></canvas>');
  const f=path.join(root,p);if(!fs.existsSync(f)){r.writeHead(404);return r.end();}r.writeHead(200,{'content-type':T[path.extname(f)]||'x/y'});r.end(fs.readFileSync(f));}).listen(0);
 const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const p=await b.newPage();p.on('pageerror',e=>console.log('PAGEERR',e.stack));
 await p.goto('http://localhost:'+srv.address().port+'/');
 const tops=await p.evaluate(async()=>{
  const {LEVELS}=await import('/js/levels/index.js');const {compileLevel}=await import('/js/game/level.js');const {World}=await import('/js/game/world.js');
  const world=new World(document.getElementById('c'));world.setGraphics('ultra');world.build(compileLevel(LEVELS[4]),'cube');
  return world.stage.group.userData.tops;
 });
 const n=(v)=>Math.round(v*100)/100;
 const rows=tops.map(t=>'  ['+JSON.stringify(t.pts.map(q=>q.map(n)))+','+[t.top,t.bottom,t.from<-90?-99:t.from,t.to].map(n).join(',')+'],');
 const head=fs.readFileSync(process.argv[3],'utf8'),a=head.indexOf('const TOPS = [\n')+15,z=head.indexOf('\n];',a);
 fs.writeFileSync(process.argv[2],head.slice(0,a)+rows.join('\n')+head.slice(z));console.log(tops.length);
 await b.close();srv.close();
})();
