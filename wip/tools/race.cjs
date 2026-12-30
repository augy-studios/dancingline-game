// Two or three real pages, real WebRTC, local broker. part: main | relay | misc
const {chromium}=require('playwright');const fs=require('fs');const {PeerServer}=require('./peer/node_modules/peer');
const part=process.argv[2],PORT={main:9101,relay:9102,misc:9103,party:9104,live:9105}[part];const ok=(c,m)=>console.log(c?'ok  ':'FAIL',part,m);
const lib=fs.readFileSync(__dirname+'/peer/node_modules/peerjs/dist/peerjs.min.js','utf8')+`;{const P=window.Peer;window.ICE=[];window.Peer=class extends P{constructor(id,o){if(typeof id==='object'){o=id;id=undefined}window.ICE.push(JSON.stringify(o.config.iceServers));super(id,{...o,config:window.BLOCK?.(window.ICE.length)?{iceServers:[],iceTransportPolicy:'relay'}:{iceServers:[]},host:'127.0.0.1',port:${PORT},path:'/',secure:false})}}}`;
PeerServer({port:PORT,path:'/',host:'127.0.0.1'});
(async()=>{const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--autoplay-policy=no-user-gesture-required','--disable-features=WebRtcHideLocalIpsWithMdns']});
let turnCalls=0;
const mk=async(url='/',o={})=>{const c=await b.newContext({serviceWorkers:'block',viewport:{width:360,height:640},...o});const p=await c.newPage();p.on('pageerror',e=>console.log('PAGEERR',e.stack));
 await c.route(u=>!/localhost|127\.0\.0\.1/.test(u.href),r=>r.request().url().includes('peerjs')?r.fulfill({contentType:'text/javascript',body:lib}):r.abort());
 if(process.env.STUB)await c.route('**/js/live/live-level.js',r=>r.fulfill({contentType:'text/javascript',body:fs.readFileSync(__dirname+'/liveStub.js','utf8')}));
 await c.route('**/api/**',r=>{if(r.request().url().includes('/turn')){turnCalls++;return o.turn?r.fulfill({json:{iceServers:[{urls:['turn:relay.invalid:3478'],username:'u',credential:'c'}],ttl:14400}}):r.fulfill({status:503,json:{error:'unavailable'}})}r.fulfill({json:{entries:[]}})});
 await p.addInitScript(()=>localStorage.setItem('dancingline.settings',JSON.stringify({shadows:false})));if(o.init)await p.addInitScript(o.init);await p.goto('http://localhost:8125'+url);return p};
const code=async h=>{await h.click('#raceBtn');await h.fill('#raceName','Host');await h.click('#raceHost');await h.waitForFunction(()=>/^[A-Z0-9]{6}$/.test(document.querySelector('#raceCode').textContent)&&dancingLine.race.status==='waiting');return h.textContent('#raceCode')};
const st=(p)=>p.evaluate(()=>({phase:dancingLine.race.state?.phase,status:dancingLine.race.status,time:dancingLine.game?.time,g:dancingLine.game?.state,msg:dancingLine.race.message}));
// Taps like a person: near each corner, through the real input path
const bot=(p,corners)=>p.evaluate(n=>{let done=0;const f=()=>{const g=dancingLine.game;if(g?.state==='playing'&&done<n){const l=g.toCorner();if(l!==null&&l<=0.12&&g.player.grounded){g.tap();done++}}if(g?.state!=='dead')setTimeout(f,4)};f()},corners);
if(part==='main'){
 const h=await mk();const c=await code(h);await h.waitForTimeout(200);await h.screenshot({path:'shots/r-lobby.png'});
 const g=await mk('/join?id='+c.toLowerCase());ok(await g.inputValue('#raceInput')===c&&new URL(g.url()).pathname==='/','link opens the window with the code filled in');
 await g.fill('#raceName','<b>Guest</b>');await g.click('#raceJoinForm button');await g.waitForFunction(()=>dancingLine.race.state);
 await h.waitForFunction(()=>!document.querySelector('#raceGo').disabled);ok(/<b>Guest/.test(await h.textContent('#racePlayers')),'guest listed, name shown as text');
 ok((await g.evaluate(()=>ICE)).every(i=>!/turn/.test(i))&&turnCalls===0,'direct join, STUN only, no relay call');
 const n=await g.evaluate(async()=>{let n=0;const f=()=>n++;dancingLine.race.addEventListener('state',f);await new Promise(r=>setTimeout(r,1500));dancingLine.race.removeEventListener('state',f);return n/1.5});ok(n>14,'snapshots a second: '+n.toFixed(1));
 await h.click('[data-race-level="first-steps"]');await h.click('#raceGo');await bot(h,2);await bot(g,30);
 await g.waitForFunction(()=>dancingLine.game?.state==='playing',null,{timeout:30000});
 await h.waitForFunction(()=>dancingLine.game?.state==='playing');await h.waitForTimeout(700);
 const [a,d]=await Promise.all([h.evaluate(()=>[Date.now()/1000-dancingLine.game.time]),g.evaluate(()=>[Date.now()/1000-dancingLine.game.time])]);ok(Math.abs(a[0]-d[0])<0.15,'started together, apart by '+Math.round(Math.abs(a[0]-d[0])*1000)+' ms');
 await h.keyboard.press('F2');ok(!await h.evaluate(()=>dancingLine.game.autoplay),'autoplay refused in a race');
 await h.screenshot({path:'shots/r-play.png'});ok(await h.evaluate(()=>[...dancingLine.game.world.ghosts.values()].filter(g=>g.head.visible&&g.pieces).length)===1&&await g.evaluate(()=>[...dancingLine.game.world.ghosts.values()].filter(g=>g.head.visible).length)===1,'each sees the other line');
 await h.waitForFunction(()=>dancingLine.game.state==='dead',null,{timeout:30000});ok((await st(h)).phase==='playing','host is out, race goes on');
 await h.waitForTimeout(2500);ok(await h.evaluate(()=>dancingLine.game.watching),'host watches the guest');ok(!await h.isVisible('#deathModal .modal'),'no death screen');await h.screenshot({path:'shots/r-watch.png'});
 await g.waitForFunction(()=>dancingLine.race.state?.phase==='results',null,{timeout:45000});await g.waitForTimeout(400);
 const rows=await g.$$eval('#racePlayers li',l=>l.map(e=>e.textContent));console.log('   ',rows);ok(/1\. <b>Guest/.test(rows[0])&&/Host/.test(rows[1])&&/points/.test(rows[0]),'results ranked');await g.screenshot({path:'shots/r-results.png'});
 ok(await h.isVisible('#raceGo')&&!await g.isVisible('#raceGo'),'only the host can go again');
 await h.click('#raceBack');await g.waitForFunction(()=>dancingLine.race.state.phase==='lobby');ok(!await g.evaluate(()=>dancingLine.game.running),'back in the lobby');
 await h.click('#raceGo');await g.waitForFunction(()=>dancingLine.game.state==='playing',null,{timeout:20000});ok(true,'second race starts');
 await g.click('#pauseBtn');ok(await g.isVisible('#raceQuitModal .modal')&&await g.evaluate(()=>dancingLine.game.state)==='playing','no pausing');await g.click('[data-act=raceQuit]');await h.waitForTimeout(500);
 ok(/Left/.test(JSON.stringify(await h.evaluate(()=>dancingLine.race.state.players))),'leaving counts as left');
}
if(part==='relay'){
 const h=await mk();const c=await code(h);
 // First attempt can't find a path; the second is given the relay list
 const g=await mk('/join?id='+c,{turn:true,init:()=>{window.BLOCK=n=>n===1}});const seen=[];await g.exposeFunction('note',s=>seen.push(s));
 await g.evaluate(()=>dancingLine.race.addEventListener('change',()=>note(dancingLine.race.status+(dancingLine.race.relay?'+relay':''))));
 const t=Date.now();await g.click('#raceJoinForm button');await g.waitForTimeout(16500);const mid=await g.textContent('#raceStatus');
 await g.waitForFunction(()=>dancingLine.race.status==='connected',null,{timeout:25000});ok(true,`joined on the second try after ${((Date.now()-t)/1000).toFixed(1)} s, status then "${mid}"`);
 ok(!seen.some(s=>/unreachable|error/.test(s)),'never showed unreachable in between: '+[...new Set(seen)]);const ice=await g.evaluate(()=>ICE);ok(!/turn:/.test(ice[0])&&/turn:/.test(ice[1])&&/stun:/.test(ice[1])&&turnCalls===1,'relay list only on the second try, one call');
}
if(part==='misc'){
 const h=await mk();const c=await code(h);
 const w=await mk('/join?id=BBBBBB');await w.click('#raceJoinForm button');await w.waitForFunction(()=>document.querySelector('#raceError').textContent);console.log('    says:',await w.textContent('#raceError'),'turn calls',turnCalls);ok(/Nobody is hosting/.test(await w.textContent('#raceError'))&&turnCalls===0,'wrong code message, no relay call');
 await w.fill('#raceInput','AB');await w.click('#raceJoinForm button');await w.waitForTimeout(200);ok(/6 characters/.test(await w.textContent('#raceError')),'short code message');
 await w.fill('#raceInput',c);await w.click('#raceJoinForm button');await w.waitForFunction(()=>dancingLine.race.state);
 // Junk straight onto the channel
 await w.evaluate(()=>{for(const m of[{type:'nope'},{type:'pos',race:'x',pos:[]},{type:'finish',report:{legs:{}}},{type:'loaded'},{type:'hello',v:1,race:{}}])dancingLine.race.net.send(m)});await h.waitForTimeout(400);ok((await st(h)).status==='connected','host ignores junk');
 await w.reload();await w.click('#raceBtn');ok(await w.inputValue('#raceInput')===c,'guest reload remembers the code');await w.click('#raceJoinForm button');await w.waitForFunction(()=>dancingLine.race.state);await h.waitForTimeout(500);
 ok((await h.evaluate(()=>dancingLine.race.state.players.length))===2,'same seat after a reload');
 await h.reload();await h.waitForTimeout(300);await h.click('#raceBtn');await h.click('#raceHost');await h.waitForFunction(()=>['waiting','connected'].includes(dancingLine.race.status),null,{timeout:15000});const c2=await h.textContent('#raceCode');console.log('    host code after reload',c2===c?'same':'fresh');
 const x=await mk('/join?id='+c2);await x.click('#raceJoinForm button');await x.waitForFunction(()=>dancingLine.race.state);
 await h.click('#raceLeave');await x.waitForFunction(()=>/host ended/i.test(document.querySelector('#raceError').textContent),null,{timeout:8000});ok(true,'guest told the host ended it');
 const off=await mk();await off.context().route(u=>u.href.includes('peerjs'),r=>r.abort());await off.click('#raceBtn');await off.click('#raceHost');await off.waitForFunction(()=>/load pairing/.test(document.querySelector('#raceError').textContent));ok(true,'library blocked: clear message');await off.click('#raceClose');await off.click('[data-level="0"]');await off.waitForFunction(()=>dancingLine.game?.song!==undefined);ok(true,'solo still works');
}
if(part==='party'){
 const h=await mk();const c=await code(h);ok(await h.isDisabled('#raceGo'),'alone: cannot start');await h.selectOption('#raceBots','3');await h.waitForFunction(()=>document.querySelectorAll('#racePlayers li').length===4);ok(!await h.isDisabled('#raceGo'),'alone with 3 bots: can start');
 await h.screenshot({path:'shots/p-lobby.png'});await h.click('[data-race-level="first-steps"]');await bot(h,60);await h.click('#raceGo');await h.waitForFunction(()=>dancingLine.game?.state==='playing',null,{timeout:20000});await h.waitForTimeout(3000);
 ok(await h.evaluate(()=>dancingLine.race.ghosts(5).length)===3,'three bot lines');ok(!await h.isVisible('#chatBtn'),'no chat button while playing');
 const g=await mk('/join?id='+c);await g.fill('#raceName','Late');await g.click('#raceJoinForm button');await g.waitForFunction(()=>dancingLine.game?.watching,null,{timeout:15000});ok(await g.evaluate(()=>dancingLine.game.state)==='ready','joined halfway and watches');
 ok(await g.isVisible('#chatBtn'),'watcher can chat');await g.click('#chatBtn');await g.fill('#chatInput','go go <i>shit</i>');await g.press('#chatInput','Enter');await h.waitForFunction(()=>document.querySelector('#chatNews p'));const n=await h.textContent('#chatNews');ok(/Late: go go <i>s\*+<\/i>/.test(n),'chat arrives over the game, censored, as text: '+n);
 await h.screenshot({path:'shots/p-play.png'});await g.screenshot({path:'shots/p-chat.png'});await g.click('#chatModal [data-close-modal]');await g.waitForTimeout(300);await g.screenshot({path:'shots/p-watch.png'});
 await h.waitForFunction(()=>dancingLine.race.state.phase==='results',null,{timeout:60000});await g.waitForTimeout(400);ok(await g.isVisible('#racePlayers')&&(await g.$$('#racePlayers li')).length===4,'watcher sees the results');console.log('   ',await h.$$eval('#racePlayers li',l=>l.map(e=>e.textContent)));await h.screenshot({path:'shots/p-results.png'});
 await h.click('#raceSession .chat-open');ok(/Late/.test(await h.textContent('#chatLog')),'host opens the chat from the results');await h.click('#chatLog button.chat-name');ok(/muted Late/.test(await h.textContent('#chatLog')),'mute');await h.keyboard.press('Escape');ok(await h.isVisible('#raceGo'),'Escape closes only the chat');
 await h.click('#raceGo');await g.waitForFunction(()=>dancingLine.race.me?.racing&&dancingLine.game.state==='playing',null,{timeout:20000});ok(true,'the late one is in the next race');
}
if(part==='live'){
 const p=await mk('/',{init:()=>{window.STRANGERS=true}});await p.click('[data-level="0"]');await p.waitForFunction(()=>dancingLine.game?.song!==undefined);await p.waitForTimeout(300);
 ok(await p.isVisible('#raceOrder')&&/Mei/.test(await p.textContent('#raceOrder')),'strangers listed');await p.click('#stage');await p.waitForTimeout(1500);await p.evaluate(()=>LIVE.cb.onSay('aaaaaaaaaaaa','Mei','hello there'));await p.waitForTimeout(100);await p.screenshot({path:'shots/l-play.png'});
 await p.click('#chatBtn');ok(await p.evaluate(()=>dancingLine.game.state)==='paused'&&await p.isVisible('#chatForm'),'chat pauses the game');ok(/Mei/.test(await p.textContent('#chatLog')),'message is in the box');await p.fill('#chatInput','hi p f2');await p.press('#chatInput','Enter');ok((await p.evaluate(()=>LIVE.said))[0]==='hi p f2','said');await p.screenshot({path:'shots/l-chat.png'});
 await p.keyboard.press('Escape');ok(await p.isVisible('#pauseModal .modal'),'back to the pause screen');await p.screenshot({path:'shots/l-pause.png'});await p.click('#pauseModal [data-act=settings]');await p.click('[data-setting=live]');await p.screenshot({path:'shots/l-set.png'});await p.click('#settingsModal [data-close-modal]');ok(!await p.isVisible('#raceOrder')&&!await p.isVisible('#pauseModal .chat-open'),'switching it off hides everyone');
 await p.click('#pauseModal [data-act=home]');console.log('   ',await p.evaluate(()=>LIVE.calls));
 const q=await mk('/',{init:()=>{window.STRANGERS=true},viewport:{width:740,height:340}});await q.click('[data-level="0"]');await q.waitForFunction(()=>dancingLine.game?.song!==undefined);await q.waitForTimeout(300);await q.click('#chatBtn').catch(()=>{});await q.waitForTimeout(200);await q.screenshot({path:'shots/l-land.png'});
}
await b.close();process.exit(0)})().catch(e=>{console.log('FAIL',part,e.message.slice(0,400));process.exit(1)});
