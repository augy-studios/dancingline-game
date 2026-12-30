// drives the editor: node ed.cjs [w] [h] [dark]
const {chromium}=require('playwright');const [w,h,mode]=[+(process.argv[2]||1280),+(process.argv[3]||800),process.argv[4]];
const S='/tmp/claude-0/s/189119938073/scratchpad/';const ok=(c,m)=>console.log(c?'ok  ':'FAIL',m);
(async()=>{const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--autoplay-policy=no-user-gesture-required']});
const c=await b.newContext({serviceWorkers:'block',viewport:{width:w,height:h},hasTouch:w<700,colorScheme:mode==='dark'?'dark':'light'});const p=await c.newPage();
p.on('pageerror',e=>console.log('PAGEERR',e.stack.slice(0,900)));p.on('console',m=>{if(m.type()==='error'&&!/ERR_FAILED|404/.test(m.text()))console.log('CONSOLE',m.text().slice(0,600))});
await c.route(u=>!u.href.includes('localhost'),r=>r.abort());await c.route('**/api/**',r=>r.fulfill({status:404,json:{error:'x'}}));
if(mode==='dark')await p.addInitScript(()=>localStorage.setItem('dancingline.mode','dark'));
const shot=n=>p.screenshot({path:S+'shots/ed-'+w+'-'+n+'.png'});
await p.goto('http://localhost:8124/editor');await p.waitForTimeout(500);await shot('home');
await p.click('#newBtn');await shot('song');await p.setInputFiles('.drop input',S+(process.env.SONG||'dancingline-audio/the-racing.mp3'));
await p.waitForSelector('#songBody .btn-primary',{timeout:60000});await shot('ready');
await p.fill('#songBody input[type=number] >> nth=1','40');await p.press('#songBody input[type=number] >> nth=1','Tab');
await p.click('#songBody .btn-primary');await p.waitForFunction(()=>window.levelEditor?.view.level,null,{timeout:30000});await p.waitForTimeout(1500);await shot('open');
globalThis.p=p;await require(S+'ed-steps-'+(process.env.PART||'a')+'.cjs')(p,shot,ok,{w,h});
await b.close()})().catch(e=>{console.log('FAIL',e.message.slice(0,800));process.exit(1)});
