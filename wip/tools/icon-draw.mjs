import {T,mesh,draw,writeFileSync} from './icon.mjs';
const GOLD=['#a86f08','#c98e0e','#e8b81a','#f7d42e','#ffe968'],LEMON=['#b59a08','#dcc514','#f3e323','#fbf14e','#fffaa0'];
const m4=(x,y,z,rx=0,ry=0,rz=0)=>new T.Matrix4().compose(new T.Vector3(x,y,z),new T.Quaternion().setFromEuler(new T.Euler(rx,ry,rz)),new T.Vector3(1,1,1));
const P=(pts,c)=>`<polygon points="${pts.map(p=>p.join(',')).join(' ')}" fill="${c}"/>`;
const down=(a,b,h)=>[a,b,[b[0],b[1]+h],[a[0],a[1]+h]];
const TOP='#fff6df',LEFT='#e8b878',RIGHT='#f6d49c',RT='#ff7f72',RL='#c9453f',RR='#e65c52';
// The path
const p={a:[416,839],b:[1110.7,438],c:[1419,616],d:[1033,839],e:[1516,1118],f:[821,1520],g:[513,1342],h:[898,1118]};
const sides=[P(down(p.a,p.h,214),LEFT),P(down(p.c,p.d,214),RIGHT),P(down(p.g,p.f,214),LEFT),P(down(p.e,p.f,214),RIGHT)].join('');
const path=sides+P([p.a,p.b,p.c,p.d,p.e,p.f,p.g,p.h],TOP);
// The line: up from the front, a corner, a corner, and on towards the crown
const END=+(process.env.END??70); // how far the line runs past its second corner
const s=(x,y,d)=>[x+d,y-d/Math.sqrt(3)];
const l={a:[609,1318],b:[726,1386],c:[1326,1040],i:[1088,1040],q:[607,761]};
const e1=s(...l.q,END),e2=[e1[0]+117.5,e1[1]+67.8],in2=s(842,897-.0,0);
const inner=[l.q[0]+235,l.q[1]+0]; // the inside of the second corner lies level with the outside
const line=P(down(l.q,l.i,79),RL)+P(down(l.a,l.b,79),RL)+P(down(l.b,l.c,79),RR)+(END>118?P(down(inner,e2,79),RR):'')+
 P(END>118?[l.a,l.b,l.c,inner,e2,e1,l.q,l.i]:[l.a,l.b,l.c,[e2[0]+0,e2[1]],e1,l.q,l.i],RT);
// The crown as in the game, bigger
const crown=(o,k,turn)=>{let t=[];const G=new T.Matrix4().makeRotationY(turn);const add=(g,m,r=GOLD)=>t.push(...mesh(g,G.clone().multiply(m),r,o,k));
 add(new T.CylinderGeometry(.62,.52,.3,15,1),m4(0,0,0));
 for(let i=0;i<5;i++){const a=i/5*Math.PI*2;add(new T.ConeGeometry(.2,.62,4),m4(Math.cos(a)*.58,.38,Math.sin(a)*.58,Math.sin(a)*.25,-a,-Math.cos(a)*.25));add(new T.IcosahedronGeometry(.15,2),m4(Math.cos(a)*.67,.715,Math.sin(a)*.68));}
 return draw(t)};
const gem=(o,k,turn)=>draw(mesh(new T.IcosahedronGeometry(.62,0),new T.Matrix4().makeRotationY(turn),LEMON,o,k));
const E={cx:+(process.env.CX??861),cy:+(process.env.CY??690),ck:+(process.env.CK??235),ct:+(process.env.CT??.31),gx:1168,gy:+(process.env.GY??345),gk:+(process.env.GK??215),gt:+(process.env.GT??.5)};
const drop='<filter id="s" x="-20%" y="-20%" width="150%" height="150%"><feDropShadow dx="22" dy="22" stdDeviation="16" flood-color="#2f6b46" flood-opacity=".5"/></filter>';
const dia=(x,y,w)=>P([[x,y-w/1.732],[x+w,y],[x,y+w/1.732],[x-w,y]],'#e8d6ae');
const svg=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1932 1932"><defs>${drop}</defs><rect width="1932" height="1932" fill="#ccffcc"/><g filter="url(#s)">${path}</g>${dia(1168,583,112)}${process.env.RING==='0'?'':`<ellipse cx="${E.cx}" cy="${+(process.env.SY??761)}" rx="${E.ck*.66}" ry="${E.ck*.38}" fill="#e8d6ae"/>`}${line}<g filter="url(#s)">${gem([E.gx,E.gy],E.gk,E.gt)}</g><g>${crown([E.cx,E.cy],E.ck,E.ct)}</g></svg>`;
writeFileSync(process.argv[2],svg);
