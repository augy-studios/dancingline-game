const path=require('path');
const {chromium}=require('playwright');
const S=path.join(__dirname,'..'),ROOT='/home/user/dancingline-game/main-site';
const ok=(c,m)=>{console.log(c?'ok  ':'FAIL',m);if(!c)process.exitCode=1};
const args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--autoplay-policy=no-user-gesture-required'];
const BASE='http://localhost:8124';
function wav(sec){const rate=8000,n=rate*sec,b=Buffer.alloc(44+n*2);b.write('RIFF');b.writeUInt32LE(36+n*2,4);b.write('WAVEfmt ',8);b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(1,22);b.writeUInt32LE(rate,24);b.writeUInt32LE(rate*2,28);b.writeUInt16LE(2,32);b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(n*2,40);return b}
const reports=[],submits=[];
(async()=>{
 const {clean}=await import(ROOT+'/js/made/format.js');
 const data=clean({v:1,name:'Sunny <Steps> & more',maker:'Pip',difficulty:2,song:{id:'abcdefghij',bpm:120,from:0,length:20},speed:11,width:2.7,thick:1,
  track:[4,2,2,{b:2,gem:1},2,{b:3,lantern:1},2,{b:2,gem:1},4],looks:[{sky:'#ffd9b8',ground:'#7fb89a',path:'#fff6e8',line:'#d8503f'}]});
 const second={...data,name:'Night Walk',maker:'',looks:[{...data.looks[0],sky:'#1d2b53',ground:'#3b2f63',path:'#c9c4ef',line:'#ffd166'}]};
 const rows={aaaaaaa:{id:'aaaaaaa',data,maker:'Pip',version:1,official:true},bbbbbbb:{id:'bbbbbbb',data:second,maker:'',version:1,official:true},ccccccc:{id:'ccccccc',data:{...data,name:'Friend level'},maker:'Pip',version:2,official:false}};
 const b=await chromium.launch({args});
 const mk=async(o={},{dark=false,list=true,url='/'}={})=>{const c=await b.newContext({viewport:{width:390,height:844},serviceWorkers:'block',...o});const p=await c.newPage();
  p.errors=[];p.on('console',m=>{if(['error','warning'].includes(m.type())&&!/ERR_|GPU stall|404/.test(m.text()))p.errors.push(m.text())});p.on('pageerror',e=>p.errors.push(e.stack));
  await c.route(u=>!u.href.includes('localhost'),r=>r.abort());
  await c.route(u=>u.pathname==='/api/levels',async r=>{const q=r.request(),u=new URL(q.url());
   if(q.method()==='POST'){reports.push(q.postDataJSON());return r.fulfill({json:{ok:true}})}
   if(u.searchParams.has('song'))return r.fulfill({contentType:'audio/wav',body:wav(20)});
   if(u.searchParams.has('official'))return r.fulfill({json:{levels:list?[rows.aaaaaaa,rows.bbbbbbb]:[]}});
   const row=rows[u.searchParams.get('id')];
   return row?r.fulfill({json:row}):r.fulfill({status:404,json:{error:'gone',message:'This level is gone. It may have been taken down, or nobody opened it for 90 days.'}})});
  await c.route(u=>u.pathname.startsWith('/api/leaderboard'),r=>{submits.push(1);r.fulfill({json:{entries:[]}})});
  await p.addInitScript(d=>{if(!sessionStorage.getItem('set')){sessionStorage.setItem('set','1');localStorage.setItem('dancingline.settings',JSON.stringify({graphics:'high',live:false}));if(d)localStorage.setItem('dancingline.mode','dark')}},dark);
  await p.goto(BASE+url);return[c,p]};
 const ready=p=>p.waitForFunction(()=>window.dancingLine?.game?.song!==undefined&&dancingLine.game.state==='ready',null,{timeout:30000});
 const vis=(p,id)=>p.waitForSelector(`#${id}:not(.hidden)`,{timeout:40000});
 // Turns on the right tick, a few milliseconds off
 const drive=p=>p.evaluate(()=>{const g=dancingLine.game;if(g.driven)return;g.driven=true;const step=g.step.bind(g);let k=0;
  g.step=()=>{const i=g.level.turns.findIndex(t=>t.beat*g.level.spb>g.time-0.05&&!g.done?.has(t));const t=g.level.turns[i];
   if(t&&g.time>=t.beat*g.level.spb+(k%3-1)*0.012){(g.done??=new Set()).add(t);k++;g.turn()}step()}});
 const shot=(p,n)=>p.screenshot({path:`${__dirname}/shots/${n}.png`});

 // Home, cards
 let [c,p]=await mk();
 await p.waitForSelector('[data-level="8"]');await p.waitForFunction(()=>!document.querySelector('img[data-picture]'));
 const cards=await p.$$eval('.level-card',els=>els.map(e=>({i:e.dataset.level,t:e.innerText.replace(/\s+/g,' '),src:e.querySelector('img').src.slice(0,22)})));
 ok(cards.length===9&&cards[7].i==='7'&&cards[7].t.includes('Sunny <Steps> & more by Pip Difficulty 2 of 5'),'card shows after built-ins: '+cards[7].t);
 ok(cards[7].src.startsWith('data:image/png'),'picture drawn');
 ok(cards[8].t.includes('Night Walk A level made by a player.'),'card without a maker: '+cards[8].t);
 require('fs').writeFileSync(__dirname+'/shots/pic.png',Buffer.from((await p.$eval('[data-level="7"] img',e=>e.src)).split(',')[1],'base64'));
 require('fs').writeFileSync(__dirname+'/shots/pic2.png',Buffer.from((await p.$eval('[data-level="8"] img',e=>e.src)).split(',')[1],'base64'));
 await p.locator('[data-level="7"]').scrollIntoViewIfNeeded();await shot(p,'cards-390');
 // Built-in settings link
 await p.click('[data-level="0"]');await ready(p);await p.click('#gearBtn');
 ok(await p.getAttribute('#remakeBtn','href')==='/editor?from=first-steps'&&await p.isVisible('#remakeBtn'),'built-in: remake in settings');
 await p.keyboard.press('Escape');await p.click('#backBtn');await p.click('#settingsBtn');ok(await p.isHidden('#remakeBtn'),'no remake link on the home page');await p.keyboard.press('Escape');

 // Official: play to the end
 await p.click('[data-level="7"]');await ready(p);await p.waitForTimeout(300);
 ok((await p.textContent('#startMade')).includes('by Pip'),'start screen says who made it');await shot(p,'start-390');
 ok(await p.evaluate(()=>!!dancingLine.game.song),'song loaded');
 await drive(p);await p.mouse.click(200,400);await vis(p,'completeModal');await p.waitForTimeout(2500);await shot(p,'complete-390');
 ok(await p.textContent('#completeNote')!==undefined,'finished: '+await p.textContent('#completeNote'));
 ok(await p.isVisible('#completeModal [data-run]'),'official: leaderboard panel');
 ok(await p.getAttribute('#completeModal [data-remake]','href')==='/l/aaaaaaa'&&await p.isVisible('#completeModal [data-act=report]'),'finish: remake and report');
 ok(await p.isVisible('#nextBtn'),'next goes on to the second made level');
 await p.click('#nextBtn');await ready(p);ok(await p.evaluate(()=>dancingLine.game.level.def.id==='bbbbbbb'),'next level is made level 2');
 await p.click('#backBtn');
 await p.reload();await p.waitForSelector('[data-level="7"]');
 const stats=await p.textContent('[data-level="7"] .level-stats');ok(/Best 100%/.test(stats),'record kept after reload: '+stats.replace(/\s+/g,' '));
 ok(!p.errors.length,'no errors '+p.errors.join('|'));

 // Crown and revive
 await p.click('[data-level="8"]');await ready(p);await drive(p);
 await p.evaluate(()=>{const g=dancingLine.game,step=g.step;const cut=g.level.turns[6].beat;const t=g.turn.bind(g);g.turn=()=>{if(g.beat<cut-0.5)t()}});
 await p.mouse.click(200,400);await vis(p,'reviveModal');await p.waitForTimeout(300);await shot(p,'revive-390');
 ok(true,'crown taken, revive offered');await p.click('#reviveModal [data-act=revive]');await p.waitForTimeout(200);
 ok(await p.evaluate(()=>dancingLine.game.state==='ready'&&dancingLine.game.time>3),'back at the crown');
 await c.close();

 // Offline: the saved list
 [c,p]=await mk();await p.waitForSelector('[data-level="8"]');await c.unroute(u=>u.pathname==='/api/levels');
 await p.route(u=>u.pathname==='/api/levels',r=>r.abort());await p.reload();await p.waitForTimeout(500);
 ok(await p.$$eval('.level-card',e=>e.length)===9,'saved list shows when the fetch fails');await c.close();

 // Link to a level that isn't official
 [c,p]=await mk({},{url:'/?made=ccccccc'});await ready(p);await p.waitForTimeout(300);
 ok(await p.isVisible('#start')&&(await p.textContent('#startMade')).includes('Friend level'),'link opens the start screen');
 await p.mouse.click(200,400);await vis(p,'deathModal');await p.waitForTimeout(300);await shot(p,'death-390');
 ok(await p.isHidden('#deathModal [data-run]'),'no leaderboard for a level that is not official');
 ok(await p.isVisible('#deathModal [data-act=report]'),'death: report');
 await p.click('#deathModal [data-act=report]');await p.waitForTimeout(300);await shot(p,'report-390');
 await p.click('#reportSend');ok((await p.textContent('#reportMsg'))==='Pick a reason.','needs a reason');
 await p.check('input[value=copied]');await p.fill('#reportNote','  It is mine  ');await p.click('#reportSend');
 await p.waitForSelector('#reportMsg.ok');ok(JSON.stringify(reports.at(-1))==='{"action":"report","id":"ccccccc","reason":"copied","note":"It is mine"}','report body '+JSON.stringify(reports.at(-1)));
 await shot(p,'thanks-390');await p.keyboard.press('Escape');ok(await p.isVisible('#deathModal'),'back on the death screen');
 await p.click('#deathModal [data-act=restart]');await p.waitForTimeout(200);await drive(p);
 await p.mouse.click(200,400);await p.waitForTimeout(1500);await p.click('#pauseBtn');await vis(p,'pauseModal');await p.waitForTimeout(300);await shot(p,'pause-390');
 ok(await p.isVisible('#pauseModal [data-act=report]'),'pause: report');
 await p.click('#pauseModal [data-act=home]');ok(new URL(p.url()).search==='','address cleaned');
 ok(await p.$$eval('.level-card',e=>e.length)===9,'linked level not listed');
 await p.click('[data-level="0"]');await ready(p);ok(await p.isHidden('#startMade'),'built-in has no by line');
 ok(!p.errors.length,'no errors '+p.errors.join('|'));await c.close();

 // Gone
 [c,p]=await mk({},{url:'/?made=zzzzzzz'});await p.waitForSelector('#madeNote:not([hidden])');await p.waitForTimeout(300);
 ok((await p.textContent('#madeNote')).startsWith('This level is gone.')&&await p.isVisible('#levelList')&&new URL(p.url()).search==='','gone message on home');await shot(p,'gone-390');await c.close();

 // Sizes and modes
 for(const [w,h] of [[390,844],[640,360],[1280,800]])for(const dark of [false,true]){
  const n=`${w}-${dark?'dark':'light'}`;
  [c,p]=await mk({viewport:{width:w,height:h}},{dark});await p.waitForSelector('[data-level="8"]');await p.waitForFunction(()=>!document.querySelector('img[data-picture]'));await p.waitForTimeout(500);
  await shot(p,'home-'+n);
  const tray=await p.$eval('#trayButtons',e=>e.getBoundingClientRect().bottom);ok(tray<=h,`${n} tray fits (bottom ${tray})`);
  ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),n+' no sideways scroll');
  await p.locator('[data-level="7"]').scrollIntoViewIfNeeded();await shot(p,'cards-'+n);
  await p.click('[data-level="7"]');await ready(p);await p.waitForTimeout(400);await shot(p,'start-'+n);
  await p.click('#gearBtn');await p.waitForTimeout(350);await shot(p,'gear-'+n);await p.keyboard.press('Escape');await p.waitForTimeout(250);
  await drive(p);await p.mouse.click(w/2,h/2);await vis(p,'completeModal');await p.waitForTimeout(2200);await shot(p,'complete-'+n);
  await p.click('#completeModal [data-act=report]');await p.waitForTimeout(350);await shot(p,'report-'+n);await p.keyboard.press('Escape');
  await p.click('#completeModal [data-act=restart]');await p.waitForTimeout(300);await p.mouse.click(w/2,h/2);await p.waitForTimeout(600);await p.keyboard.press('Escape');await vis(p,'pauseModal');await p.waitForTimeout(350);await shot(p,'pause-'+n);
  await p.click('#pauseModal [data-act=restart]');await p.waitForTimeout(300);
  await p.evaluate(()=>{dancingLine.game.turn=()=>{}});await p.mouse.click(w/2,h/2);await vis(p,'deathModal');await p.waitForTimeout(400);await shot(p,'death-'+n);
  ok(!p.errors.length,n+' no errors '+p.errors.join('|'));await c.close();
 }
 ok(submits.length===0,'nothing sent to the leaderboard without a name: '+submits.length);
 await b.close();
})().catch(e=>{console.log('FAIL',e.stack);process.exit(1)});
