const {chromium}=require('playwright');const fs=require('fs');const S='/tmp/claude-0/s/758853651028/scratchpad/';
exports.OUT=S+'pc/';
exports.open=async(id,w=1280,h=800,keep)=>{const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--autoplay-policy=no-user-gesture-required']});
const c=await b.newContext({serviceWorkers:'block',viewport:{width:w,height:h}});const p=await c.newPage();p.on('pageerror',e=>console.log('PAGEERR',e.stack.slice(0,900)));p.on('console',m=>{if(['error','warning'].includes(m.type())&&!/ERR_FAILED|404|GPU stall|GL Driver/.test(m.text()))console.log('CONSOLE',m.text().slice(0,500))});
await c.route(u=>!u.href.includes('localhost'),r=>r.abort());await c.route('**/api/**',r=>{const f=new URL(r.request().url()).searchParams.get('file');const P=S+'dancingline-audio/'+f+'.mp3';if(f&&fs.existsSync(P))return r.fulfill({contentType:'audio/mpeg',body:fs.readFileSync(P)});return r.fulfill({status:404,json:{error:'x'}})});
await p.goto('http://localhost:8127/editor?from='+id);await p.waitForFunction(()=>window.levelEditor?.view.level||document.querySelector('.wrong')?.textContent,null,{timeout:50000});
return {b,p};};
