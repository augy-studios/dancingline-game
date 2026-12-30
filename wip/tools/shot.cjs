// node shot.cjs <level name> <beats,...> <w> <h> <scale> <out>: pictures of the live page while a level is played, up to each beat
const {chromium}=require('playwright');const [,,name,beats,w,h,k,out]=process.argv;const base=process.env.BASE||'https://dlf.uwuapps.org';
(async()=>{const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'],...(base.startsWith('https')&&{proxy:{server:process.env.HTTPS_PROXY}})});
const c=await b.newContext({viewport:{width:+w,height:+h},deviceScaleFactor:+k,serviceWorkers:'block'});const p=await c.newPage();p.setDefaultTimeout(240000);p.on('requestfailed',r=>console.log('failed',r.url(),r.failure().errorText));p.on('response',r=>r.status()>=400&&console.log(r.status(),r.url()));p.on('pageerror',e=>console.log('ERR',e.message));
await p.route(/\/script\.js/,async r=>{const res=await r.fetch();await r.fulfill({response:res,body:await res.text()+'\nglobalThis.__game=()=>game;'})});
// The counter would show how slow this machine is, not the game
await p.addInitScript(()=>{localStorage.setItem('dancingline.settings',JSON.stringify({graphics:'ultra',post:true,fps:false}))});
await p.goto(base+'/',{waitUntil:'domcontentloaded'});await p.waitForSelector('.level-card',{timeout:60000}).catch(async e=>{await p.screenshot({path:'shots/fail.png'});console.log(await p.evaluate(()=>[document.readyState,document.querySelectorAll('.level-card').length,document.body.className]));throw e});await p.locator('.level-card',{hasText:name}).first().click();
await p.waitForFunction(()=>__game()?.state==='ready'&&!__game().loading&&!document.querySelector('.loading:not([hidden]):not(.hidden)'),null,{timeout:240000,polling:500});await p.waitForTimeout(1500);
for(const beat of beats.split(',')){await p.evaluate(async beat=>{const g=__game(),w=g.world,r=w.renderer;g.running=false;g.advance=()=>{};
 if(g.state==='ready'){g.setAutoplay(true);g.audio.play=()=>{};g.start();g.audio.stop(0)}
 const real=r.render;r.render=()=>{};const auto=w.post&&w.post.render;if(auto)w.post.render=()=>{};
 let n=0;while(g.beat<beat&&g.state==='playing'){for(let i=0;i<4;i++)g.step();g.draw(4/240*1);if(++n%200===0)await new Promise(q=>setTimeout(q))}
 r.render=real;if(auto)w.post.render=auto;w.sharp=devicePixelRatio;w.resize(...w.size);w.post?.resize?.(...w.size);g.carry=0;for(let i=0;i<3;i++)g.draw(0);g.emit('frame',g);g.draw(0)},+beat);
 await p.waitForTimeout(600);await p.evaluate(()=>{__game().draw(0)});await p.screenshot({path:`shots/${out}-${beat}.png`,timeout:240000});console.log(name,beat,await p.evaluate(()=>[__game().state,__game().world.level.def.id,document.querySelector('canvas').width,document.querySelector('canvas').height,__game().world.post?.targets?.main?.width]))}
await b.close()})().catch(e=>{console.log('FAIL',e.message.slice(0,500));process.exit(1)});
