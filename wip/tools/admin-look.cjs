// Looks at the admin page's Sounds tab with a stand-in for the API and a slow upload
const {chromium}=require('playwright');const fs=require('fs'),http=require('http'),path=require('path');const root=process.env.ROOT;const T={'.js':'text/javascript','.html':'text/html','.css':'text/css','.png':'image/png'};
const J=(r,o)=>{r.writeHead(200,{'content-type':'application/json'});r.end(JSON.stringify(o))};
const {SOUND}={SOUND:["crown-1","crown-2","crown-3","crash","splash","the-piano","the-chaos","the-journey","the-racing","the-indian-journey","kei-morimoto-dazzling","kei-morimoto-skyline","some-new-song"]};
(async()=>{const srv=http.createServer((q,r)=>{const u=q.url.split('?')[0];
  if(u==='/up'){let n=0;q.on('data',d=>{n+=d.length;q.pause();setTimeout(()=>q.resume(),12)});q.on('end',()=>{console.log('received',n);setTimeout(()=>J(r,{}),600)});return}
  if(u==='/api/admin/sounds')return q.method==='POST'?J(r,{upload_url:'/up'}):J(r,{tapped:['the-journey'],sounds:SOUND.map(n=>({name:n,bytes:n==='crash'?29109:2900000,updated_at:'2026-12-01T00:00:00Z'}))});
  if(u.startsWith('/api/'))return J(r,{user:{username:'augy',is_admin:true,is_approved:true},username:'augy',is_admin:true});
  const f=path.join(root,u);if(!fs.existsSync(f)||fs.statSync(f).isDirectory()){r.writeHead(404);return r.end()}r.writeHead(200,{'content-type':T[path.extname(f)]||'x/y'});r.end(fs.readFileSync(f))}).listen(0);
 const b=await chromium.launch();const base='http://localhost:'+srv.address().port;
 fs.writeFileSync('/tmp/big.mp3',Buffer.concat([Buffer.from('ID3'),Buffer.alloc(9.4*1048576)]));fs.writeFileSync('/tmp/huge.mp3',Buffer.concat([Buffer.from('ID3'),Buffer.alloc(10.2*1048576)]));
 for(const [w,h,dark] of [[390,844,0],[1280,720,1]]){const c=await b.newContext({viewport:{width:w,height:h},colorScheme:dark?'dark':'light',serviceWorkers:'block'});const p=await c.newPage();p.on('pageerror',e=>console.log('ERR',e.message));
  await p.addInitScript((d)=>{const s=Storage.prototype.getItem;localStorage.setItem('dancingline_theme',d?'dark':'light');},dark);
  await p.goto(base+'/admin.html');const key=await p.evaluate(async()=>{const t=await (await fetch('/js/session.js')).text();return t.match(/const KEY[A-Z]* = "([^"]+)"/)?.[1]??t.slice(0,900)});if(key.length>60)console.log(key);
  await p.evaluate(k=>{for(const s of [localStorage,sessionStorage])s.setItem(k,'t'.repeat(43))},key);await p.reload();await p.waitForTimeout(1500);
  await p.screenshot({path:`shots/adm-${w}-a.png`});
  for(const x of ['Effects','Unused'])await p.locator('#adminBody .mode-btn',{hasText:x}).click(),await p.screenshot({path:`shots/adm-${w}-${x}.png`});
  const pick=async(f)=>{const [ch]=await Promise.all([p.waitForEvent('filechooser'),p.getByText('Upload tracks').click()]);await ch.setFiles(f)};
  await pick('/tmp/huge.mp3');await p.waitForTimeout(400);console.log(await p.textContent('#adminMsg'));
  await pick('/tmp/big.mp3');await p.waitForTimeout(900);console.log(await p.locator('.upload').textContent());await p.screenshot({path:`shots/adm-${w}-up.png`});await p.waitForTimeout(6000);console.log(await p.textContent('#adminMsg'),await p.locator('.upload').count());await c.close()}
 await b.close();srv.close()})().catch(e=>{console.log('FAIL',e.message.slice(0,600));process.exit(1)});
