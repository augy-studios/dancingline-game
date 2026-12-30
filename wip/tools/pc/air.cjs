const {chromium}=require('playwright');const S='/tmp/claude-0/s/758853651028/scratchpad/';
const W=+process.argv[2]||390,H=+process.argv[3]||844;
(async()=>{const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--autoplay-policy=no-user-gesture-required']});
const c=await b.newContext({serviceWorkers:'block',viewport:{width:W,height:H},hasTouch:W<500});const p=await c.newPage();p.on('pageerror',e=>console.log('PAGEERR',e.stack.slice(0,900)));p.on('console',m=>{if(['error','warning'].includes(m.type())&&!/ERR_FAILED|404|GPU stall|GL Driver/.test(m.text()))console.log('CONSOLE',m.text().slice(0,500))});
await c.route(u=>!u.href.includes('localhost'),r=>r.abort());await c.route('**/api/**',r=>r.fulfill({status:404,json:{error:'x'}}));
await p.goto('http://localhost:8141/editor?from=first-steps');await p.waitForFunction(()=>window.levelEditor?.view.level,null,{timeout:60000});
await p.evaluate(async()=>{const ed=window.levelEditor;const {clean}=await import('/js/made/format.js');const {toScore}=await import('/js/editor/path.js');
 const spb=60/ed.data.song.bpm,upb=11*spb;
 ed.data=clean({v:1,name:'Air test',song:{...ed.data.song},speed:11,width:2.7,thick:1,ground:-7,track:[4,4,4,{b:8,jump:[2,3]},4,4,4],
  things:[{id:1,kind:'tree',at:[5*upb+4,0,4*upb-4]},{id:2,kind:'tree',at:[9*upb+2.5,0,6*upb-2.5]},{id:3,kind:'tree',at:[9*upb-3,0,7*upb+3]}],cameras:[{beat:0,over:0,kind:'3d',yaw:45,pitch:48,dist:34,lead:6}]});
 ed.score=toScore(ed.data.track,ed.data.dir,ed.data.start);ed.info={...ed.info,offset:0};
 const from=ed.data.song.from;ed.songRow.taps=[4,8,12,15.5,20,24,28].map(x=>from+x*spb);
 ed.past=[JSON.stringify(ed.data)];ed.now=0;ed.rebuild();ed.time.scroll=-1;ed.time.zoom=W0();function W0(){return innerWidth<500?11:26}ed.time.setBeat(0);ed.setTab('path')});
await p.waitForTimeout(1500);
const tag=`air-${W}`;const shot=n=>p.screenshot({path:S+'shots/'+tag+'-'+n+'.png'});
const info=()=>p.evaluate(()=>{const ed=window.levelEditor;return JSON.stringify({rows:ed.rows.map(r=>r.beat+':'+r.use),problem:ed.problem,air:ed.data.air,moves:ed.data.moves.length,things:ed.data.things.map(t=>t.at.map(Math.round).join(','))})});
console.log(await info());await shot('1');
// tap a mark on the timeline
const at=beat=>p.evaluate(beat=>{const t=window.levelEditor.time,r=t.canvas.getBoundingClientRect();return [r.left+t.x(beat),r.top+t.middle(0)]},beat);
let [x,y]=await at(8);await p.mouse.click(x,y);await p.waitForTimeout(800);await shot('2');
await p.click('.uses button:nth-child(3)');await p.waitForTimeout(1500);console.log('off',await info());await shot('3');
await p.click('#undoBtn');await p.waitForTimeout(800);console.log('undo',await info());
[x,y]=await at(15.5);await p.mouse.click(x,y);await p.waitForTimeout(600);await p.click('.uses button:nth-child(2)');await p.waitForTimeout(1500);console.log('air',await info());await shot('4');
await p.evaluate(()=>{document.getElementById('panel').scrollTop=999});await shot('4b');
await p.click('text=Animate something');await p.waitForTimeout(500);
await p.evaluate(()=>{const ed=window.levelEditor;ed.select([3]);ed.drawPanel()});
await p.click('text=Drop in and bounce');await p.waitForTimeout(1500);console.log('anim',await info());await shot('5');
await p.click('#panel >> text=Done');await p.waitForTimeout(800);await shot('6');
// stretch: slide along the taps
[x,y]=await at(4);let [x2]=await at(12);await p.mouse.move(x,y);await p.mouse.down();await p.mouse.move(x2,y,{steps:8});await p.mouse.up();await p.waitForTimeout(600);console.log('picked',await p.evaluate(()=>[...window.levelEditor.picks]));await shot('7');
await p.click('.uses button:nth-child(3)');await p.waitForTimeout(1500);console.log('stretch off',await info());await shot('8');
await p.click('#undoBtn');await p.waitForTimeout(800);
// test play: tap at the right moments
const play=async(hit)=>{await p.evaluate(()=>{const ed=window.levelEditor;ed.select();ed.view.setBeat(0);ed.view.game.options.guides=true;ed.play(0)});await p.waitForTimeout(500);
 const res=await p.evaluate(async(hit)=>{const v=window.levelEditor.view,g=v.game;const {TICK}=await import('/js/game/run.js');g.running=false;g.start();const out={};const level=g.level;
  const shoot=(n)=>{g.draw(1/60);out[n]=g.world.renderer.domElement.toDataURL('image/jpeg',.9)};
  const corners=level.turns.slice(0,-1).map(t=>t.beat);let i=0,done=false;const stops=[13.6,15.3,15.75,16.3,21];let prev=0;
  while(g.state==='playing'&&stops.length){while(i<corners.length&&g.beat>=corners[i]-1e-6&&g.player.grounded){g.turn();i++}
   if(hit&&!done&&g.beat>=15.45){g.press();done=true}
   g.step();if(g.tick%4===0){g.world.update(4*TICK,{player:g.player,beat:g.beat,state:g.state,gemsTaken:g.gemsTaken,gemsSpent:g.spent,lit:g.lit,used:g.used,air:g.air,showGuides:true,ghosts:[]})}
   if(g.beat>=stops[0]){shoot(stops[0]);stops.shift()}}
  out.state=g.state;out.hit=[...g.air];return out},hit);
 console.log('play',hit,res.state,JSON.stringify(res.hit));for(const[k,val]of Object.entries(res))if(typeof val==='string'&&val.startsWith('data:'))require('fs').writeFileSync(S+'shots/'+tag+(hit?'-hit-':'-miss-')+k+'.jpg',Buffer.from(val.split(',')[1],'base64'));
 await p.evaluate(()=>window.levelEditor.view.stop())};
await play(true);await play(false);
await b.close();})();
