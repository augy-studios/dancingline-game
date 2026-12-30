// Whole corner lists with the tapped parts in place: wip/paths/corners.json { level: { old, corners } } in level beats
import {readFileSync,readdirSync,writeFileSync} from 'fs';
import {LEVELS} from '/home/user/dancingline-game/main-site/js/levels/index.js';
import {scoreOf} from '/home/user/dancingline-game/main-site/js/admin/draft.js';
const dir='/home/user/dancingline-game/wip/paths/',out={};
for(const f of readdirSync(dir).filter(f=>f.includes('.notes'))){const p=JSON.parse(readFileSync(dir+f)),def=LEVELS.find(l=>l.id===p.level);
 const o=out[p.level]??={old:scoreOf(def).turns.map(t=>+t.b.toFixed(3)),corners:null};o.corners??=[...o.old];o.corners=[...o.corners.filter(b=>b<p.from-1e-6||b>p.to+1e-6),...p.turns].sort((a,b)=>a-b);}
for(const [id,o] of Object.entries(out)){o.corners=o.corners.filter(b=>b===o.old.at(-1)||b<o.old.at(-1)-.15).filter((b,i,a)=>!i||b!==a[i-1]);const def=LEVELS.find(l=>l.id===id),spb=60/def.bpm,last=o.old.at(-1);
 const close=o.corners.filter((b,i)=>i&&b-o.corners[i-1]<.12);const pos=(c)=>{let d=def.dir??0,x=0,z=0,p=def.start??0;for(const b of c){d?z+=b-p:x+=b-p;p=b;d=1-d}return [d,x*def.speed*spb,z*def.speed*spb].map(v=>+v.toFixed(1))};
 console.log(id,'old',o.old.length,'new',o.corners.length,'close',close.join(),'last',o.corners.slice(-4).join(),'| old last',o.old.slice(-3).join(),'| end dir,x,z old',pos(o.old).join(),'new',pos(o.corners).join());}
writeFileSync(dir+'corners.json',JSON.stringify(out));
