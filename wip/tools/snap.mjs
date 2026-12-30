// node snap.mjs: puts every tapped corner on the note nearest to it. Writes wip/paths/<n>-<level>.notes.json
import {readFileSync,readdirSync,writeFileSync} from 'fs';
import {LEVELS} from '/home/user/dancingline-game/main-site/js/levels/index.js';
import {scoreOf,airOf} from '/home/user/dancingline-game/main-site/js/admin/draft.js';
const dir='/home/user/dancingline-game/wip/paths/',songs=(process.env.S??"/tmp/claude-0/s/189119938073/scratchpad")+'/songs/';
const song={'the-journey':'the-journey',dazzling:'kei-morimoto-dazzling',skyline:'kei-morimoto-skyline','the-indian-journey':'the-indian-journey','the-racing':'the-racing','the-chaos':'the-chaos'};
const late={'the-journey':.030,dazzling:.037,skyline:.026,'the-indian-journey':.007,'the-racing':.022,'the-chaos':.026}; // the detector runs this much behind the level's own notes
const grid={dazzling:[2,4],skyline:[2,4],'the-chaos':[4],'the-racing':[4],'the-journey':[2],'the-indian-journey':[2,4,8]};
const lead={'the-indian-journey':.063,'the-chaos':1.625,'the-journey':.633},strict={dazzling:4,skyline:4,'the-indian-journey':8,'the-racing':4};
for(const f of readdirSync(dir).filter(f=>/^\d.*[a-z]\.json$/.test(f)&&!f.includes('.notes'))){const p=JSON.parse(readFileSync(dir+f)),def=LEVELS.find(l=>l.id===p.level),spb=60/def.bpm;
 const ons=JSON.parse(readFileSync(songs+song[p.level]+'.json')).onsets.map(o=>({b:(o.time-late[p.level])/spb+(def.start??0),w:.35+1.3*Math.sqrt(o.strength)}));
 const old=scoreOf(def).turns.map(t=>t.b),air=airOf(def);const near=(b,l)=>l.reduce((m,x)=>Math.abs(x-b)<Math.abs(m-b)?x:m,1e9);
 const cands=p.turns.map(t=>{const c=[];const put=(b,w)=>{if(Math.abs(b-t)*spb>.14)return;if(air.some(([a,z])=>b>a+1e-6&&b<z-1e-6))return;const q=c.find(x=>Math.abs(x.b-b)*spb<.028);if(q){q.w=Math.max(q.w,w)+.5;}else c.push({b,w})};
  for(const o of old)put(o,p.level==='the-chaos'?2.6:1.5);for(const g of grid[p.level]){const a=lead[p.level]??0;const k=Math.round((t-a)*g);for(let i=-3;i<=3;i++)put(a+(k+i)/g,g===2?.5:.25);}
  for(const o of ons){const s=strict[p.level],a=lead[p.level]??0;if(s&&Math.abs((o.b-a)*s-Math.round((o.b-a)*s))*spb/s>.032)continue;put(s?a+Math.round((o.b-a)*s)/s:o.b,o.w)}c.push({b:t,w:-1.5});return c.sort((x,y)=>x.b-y.b)});
 const cost=(i,c)=>((c.b-p.turns[i])*spb/.045)**2-c.w*1.6;
 let D=cands[0].map(c=>cost(0,c));const back=[];
 for(let i=1;i<cands.length;i++){const dT=(p.turns[i]-p.turns[i-1])*spb,prev=cands[i-1],bk=[];D=cands[i].map((c,k)=>{let m=1e9,at=0;prev.forEach((q,j)=>{const d=(c.b-q.b)*spb;if(d<Math.min(.1,dT*.7))return;const v=D[j]+.6*((d-dT)/.05)**2;if(v<m){m=v;at=j}});bk[k]=at;return m+cost(i,c)});back.push(bk)}
 let k=D.indexOf(Math.min(...D));const pick=[k];for(let i=back.length-1;i>=0;i--){k=back[i][k];pick.unshift(k)}
 const out=pick.map((k,i)=>Math.round(cands[i][k].b*1000)/1000);
 const same=out.filter(b=>old.some(o=>Math.abs(o-b)<.002)).length,raw=pick.filter((k,i)=>cands[i][k].w<0).length;
 const dv=out.map((b,i)=>Math.abs(b-p.turns[i])*spb*1000).sort((a,b)=>a-b);
 const gaps=out.slice(1).map((b,i)=>(b-out[i])*spb);
 console.log(p.id,p.level,'turns',out.length,'on an old corner',same,'on a new note',out.length-same-raw,'as tapped',raw,'| moved ms p50/95/max',[.5,.95,1].map(q=>dv[Math.floor(q*(dv.length-1))].toFixed(0)).join('/'),'| least gap s',Math.min(...gaps).toFixed(3),'old least',Math.min(...old.slice(1).map((b,i)=>(b-old[i])*spb)).toFixed(3),'gaps<.15:',gaps.filter(g=>g<.15).length);
 writeFileSync(dir+f.replace('.json','.notes.json'),JSON.stringify({level:p.level,from:p.from_beat,to:p.to_beat,turns:out}));
 if(process.argv[2]==f[0]) out.forEach((b,i)=>{const o=near(b,old);console.log(p.turns[i],'>',b,Math.abs(o-b)<.002?'old':`(old ${o})`)});
}
