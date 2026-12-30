const {chromium}=require('playwright');
const part=process.argv[2];const ok=(c,m)=>console.log(c?'ok  ':'FAIL',part,m);
const args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--autoplay-policy=no-user-gesture-required'];
(async()=>{const b=await chromium.launch({args});
 const mk=async(o={},set={})=>{const c=await b.newContext({viewport:{width:420,height:640},...o});const p=await c.newPage();
  p.on('console',m=>{if(['error','warning'].includes(m.type())&&!/ERR_|GPU stall/.test(m.text()))console.log('  console:',m.text())});p.on('pageerror',e=>console.log('  PAGEERR',e.stack));
  await c.route(u=>!u.href.includes('localhost'),r=>r.abort());
  await p.addInitScript(s=>{if(!localStorage.getItem('dancingline.settings'))localStorage.setItem('dancingline.settings',JSON.stringify(s))},{shadows:false,...set});
  await p.goto('http://localhost:8123/');return[c,p]};
 const open=async(p,i)=>{await p.click(`[data-level="${i}"]`);await p.waitForFunction(()=>dancingLine.game?.song!==undefined);await p.waitForTimeout(200)};
 const vis=(p,id)=>p.waitForSelector(`#${id}:not(.hidden)`,{timeout:20000});
 const st=p=>p.evaluate(()=>dancingLine.game.state);
 if(part==='flow'){
  const[c,p]=await mk();await open(p,1);
  ok(await st(p)==='ready','ready after load');ok(await p.isVisible('#start'),'start screen');
  await p.mouse.click(200,400);ok(await st(p)==='playing','tap starts');
  await vis(p,'deathModal');ok(await p.isHidden('#reviveModal'),'no lantern: death screen, no revive');
  console.log('   ',await p.textContent('#deathPercent'),await p.textContent('#deathNote'));
  await p.waitForTimeout(300);await p.screenshot({path:'shots/death.png'});
  await p.keyboard.press('Enter');await p.waitForTimeout(100);ok(await st(p)==='ready','Enter on Try again restarts to ready');
  // continue from a lantern
  await p.evaluate(()=>{const g=dancingLine.game;g.lit=new Set([0]);g.checkpoint={index:0,gems:new Set([0,1])};g.toLantern();g.tap()});
  await vis(p,'reviveModal');await p.waitForTimeout(300);await p.screenshot({path:'shots/revive.png'});
  await p.click('[data-act=revive]');await p.waitForTimeout(100);
  ok(await st(p)==='ready'&&await p.evaluate(()=>Math.abs(dancingLine.game.time-dancingLine.game.level.lanterns[0].beat*dancingLine.game.level.spb)<0.01&&dancingLine.game.gemsTaken.size===0),'revive returns to the lantern');
  ok(await p.isVisible('#start'),'start screen at a crown');
  await p.keyboard.press('Space');await vis(p,'reviveModal');await p.click('[data-act=giveup]');await vis(p,'deathModal');ok(true,'End run goes to death screen');
  await p.click('#deathModal [data-act=home]');await p.waitForTimeout(300);ok(await p.isVisible('#levelList')&&!(await p.evaluate(()=>dancingLine.game.running)),'home, loop stopped');
  const best=await p.textContent('[data-level="1"] .level-stats');ok(!/Best 0%/.test(best),'record saved: '+best.replace(/\s+/g,' ').trim());
 }
 if(part==='pause'){const press=1;
  const[c,p]=await mk({}, {autoplay:true,shadows:false});await open(p,0);await p.keyboard.press('F2');await p.waitForTimeout(2500);
  const d=await p.evaluate(()=>{const g=dancingLine.game;return [g.time,g.audio.time()]});ok(Math.abs(d[0]-d[1])<.06,'line and music in step: '+d.map(x=>x.toFixed(3)));
  await p.keyboard.press('Escape');await vis(p,'pauseModal');const t=await p.evaluate(()=>dancingLine.game.time);await p.waitForTimeout(600);
  ok(await p.evaluate(()=>dancingLine.game.time)===t,'time stops while paused');await p.screenshot({path:'shots/pause.png'});
  await p.click('#pauseModal [data-act=settings]');await vis(p,'settingsModal');await p.waitForTimeout(300);await p.screenshot({path:'shots/settings.png'});
  await p.keyboard.press('Escape');await p.waitForTimeout(300);ok(!(await p.isHidden('#pauseModal')),'Escape closes settings, back to pause');
  await p.click('[data-act=resume]');await p.waitForTimeout(700);ok(await st(p)==='paused','countdown first');await p.waitForTimeout(1500);ok(await st(p)==='playing','then resumes');
  const e=await p.evaluate(()=>{const g=dancingLine.game;return [g.time,g.audio.time()]});ok(Math.abs(e[0]-e[1])<.08,'still in step: '+e.map(x=>x.toFixed(3)));
  await p.waitForSelector('#completeModal:not(.hidden)',{timeout:45000});await p.waitForTimeout(300);await p.screenshot({path:'shots/complete.png'});
  ok(/doesn't count/.test(await p.textContent('#completeNote')),'autoplay not recorded');
  await p.click('#nextBtn');await p.waitForFunction(()=>dancingLine.game.level.def.id==='dazzling'&&dancingLine.game.state==='ready');ok(true,'Next level opens');
 }
 if(part==='offline'){
  const[c,p]=await mk({serviceWorkers:'allow'});await p.evaluate(()=>navigator.serviceWorker.ready);await p.waitForTimeout(800);
  const k=await p.evaluate(async()=>{const o={};for(const k of await caches.keys())o[k]=(await(await caches.open(k)).keys()).length;return o});ok(Object.values(k)[0]>=55,'cached '+JSON.stringify(k));
  await p.reload();await c.setOffline(true);await p.reload();ok(await p.isVisible('.level-card'),'home loads offline');
  ok(await p.evaluate(()=>[...document.images].every(i=>i.complete&&i.naturalWidth)),'images load offline');
  await open(p,0);await p.keyboard.press('Space');await p.waitForTimeout(500);ok(await st(p)==='playing'&&await p.evaluate(()=>!!dancingLine.game.song),'plays with music offline');
 }
 if(part==='theme'){
  const[c,p]=await mk();
  const lum=`(c)=>{const f=v=>{v/=255;return v<=.03928?v/12.92:((v+.055)/1.055)**2.4};return .2126*f(c[0])+.7152*f(c[1])+.0722*f(c[2])}`;
  const r=await p.evaluate(async(lum)=>{const L=eval(lum);const cv=document.createElement('canvas');cv.width=cv.height=1;const x=cv.getContext('2d',{willReadFrequently:true});
   const bgOf=el=>{const s=[];for(let e=el;e;e=e.parentElement)s.push(getComputedStyle(e).backgroundColor);x.fillStyle='#fff';x.fillRect(0,0,1,1);s.reverse().forEach(b=>{x.fillStyle=b;x.fillRect(0,0,1,1)});return [...x.getImageData(0,0,1,1).data]};
   const fgOn=(el,bg)=>{x.fillStyle=`rgb(${bg.slice(0,3)})`;x.fillRect(0,0,1,1);x.fillStyle=getComputedStyle(el).color;x.fillRect(0,0,1,1);return [...x.getImageData(0,0,1,1).data]};
   const st=document.createElement('style');st.textContent='*{transition:none!important}';document.head.append(st);
   document.querySelectorAll('.modal-backdrop').forEach(m=>m.classList.remove('hidden'));
   const bad={};let min=99,n=0;
   for(const playing of [0,1])for(const m of ['light','dark'])for(const b of document.querySelectorAll('.swatch')){b.click();document.documentElement.dataset.mode=m;document.body.classList.toggle('playing',!!playing);
    const w=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);while(w.nextNode()){const t=w.currentNode;if(!t.data.trim()||/SCRIPT|STYLE|NOSCRIPT/.test(t.parentElement.tagName))continue;const el=t.parentElement;if(!el.getClientRects().length)continue;
     if(playing&&!el.closest('.modal,.hud,.hint'))continue;
     const bg=bgOf(el),fg=fgOn(el,bg);const a=L(fg),c=L(bg);const q=(Math.max(a,c)+.05)/(Math.min(a,c)+.05);n++;min=Math.min(min,q);if(q<4.5)bad[`${m} ${b.dataset.themeId} play${playing} ${el.tagName}.${el.className} "${t.data.trim().slice(0,20)}"`]=q.toFixed(2)}}
   return{min,n,bad:Object.entries(bad).slice(0,14),count:Object.keys(bad).length}},lum);
  ok(!r.count,`contrast over ${r.n} text pairs, lowest ${r.min.toFixed(2)}`);console.log(r.bad);
  const[c2,p2]=await mk({viewport:{width:1280,height:900}});await p2.screenshot({path:'shots/home-light.png'});
  await p2.click('#themeBtn');await p2.waitForTimeout(300);await p2.click('[data-mode=dark].mode-btn');await p2.waitForTimeout(300);await p2.screenshot({path:'shots/theme-dark.png'});
  await p2.reload();ok(await p2.evaluate(()=>document.documentElement.dataset.mode==='dark'),'dark survives reload');
  const[c3,p3]=await mk({viewport:{width:360,height:740}});await p3.screenshot({path:'shots/home-phone.png',fullPage:true});ok(await p3.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'no sideways scroll at 360');
 }
 await b.close();})().catch(e=>{console.log('FAIL',part,e.message);process.exit(1)});
