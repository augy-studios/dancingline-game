// node page.cjs <w> <h> <line> <level id> <tag>: the real page, home screen and the start of a level
const {chromium}=require('playwright');const fs=require('fs'),http=require('http'),path=require('path');const root=process.env.ROOT;const T={'.js':'text/javascript','.html':'text/html','.css':'text/css','.png':'image/png','.json':'application/json'};
(async()=>{const [,,w,h,line,level,tag]=process.argv;const srv=http.createServer((q,r)=>{const u=q.url.split('?')[0];let f=path.join(root,u==='/'?'index.html':u);if(!fs.existsSync(f)||fs.statSync(f).isDirectory()){r.writeHead(404);return r.end('{}')}r.writeHead(200,{'content-type':T[path.extname(f)]||'x/y'});r.end(fs.readFileSync(f))}).listen(0);
const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});const c=await b.newContext({viewport:{width:+w,height:+h},serviceWorkers:'block'});const p=await c.newPage();p.on('pageerror',e=>console.log('ERR',e.message));p.on('console',m=>m.type()==='error'&&!/404|ERR_|Failed to load/.test(m.text())&&console.log(m.text().slice(0,200)));
await p.addInitScript(l=>localStorage.setItem('dancingline.settings',JSON.stringify({line:l})),line);
await p.goto('http://localhost:'+srv.address().port+'/',{waitUntil:'domcontentloaded'});await p.waitForTimeout(2500);
await p.locator('#lineList').scrollIntoViewIfNeeded().catch(()=>{});await p.waitForTimeout(500);await p.screenshot({path:`shots/pg-${tag}-lines.png`});
await p.evaluate(()=>scrollTo(0,0));await p.waitForTimeout(300);await p.screenshot({path:`shots/pg-${tag}-home.png`});
await p.locator('#levelList [data-level]',{hasText:level}).first().click();await p.waitForTimeout(9000);await p.screenshot({path:`shots/pg-${tag}-wait.png`});
await b.close();srv.close()})().catch(e=>{console.log('FAIL',e.message.slice(0,500));process.exit(1)});
