// The app icon's own small renderer: flat shaded facets in the old icon's view
import {writeFileSync} from 'fs';
import * as T from '/home/user/dancingline-game/main-site/vendor/three.min.js';
const C=Math.cos(Math.PI/6);
const iso=(v,o,k)=>[o[0]+(v[0]-v[2])*C*k,o[1]+(v[0]+v[2])*.5*k-v[1]*k];
const eye=[1,1,1].map(v=>v/Math.sqrt(3));
const hex=(c)=>'#'+c.map(v=>Math.round(Math.max(0,Math.min(255,v))).toString(16).padStart(2,'0')).join('');
const rgb=(h)=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16));
const mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
const L=(()=>{const l=[.55,1.0,.1];const n=Math.hypot(...l);return l.map(v=>v/n)})();
const shade=(n,ramp)=>{const d=n[0]*L[0]+n[1]*L[1]+n[2]*L[2],t=(d+.6)/1.6*(ramp.length-1),i=Math.max(0,Math.min(ramp.length-2,Math.floor(t)));return hex(mix(rgb(ramp[i]),rgb(ramp[i+1]),Math.max(0,Math.min(1,t-i))))};
const mesh=(geo,m,ramp,o,k)=>{const g=geo.index?geo.toNonIndexed():geo,p=g.attributes.position,v=new T.Vector3(),out=[];
 for(let i=0;i<p.count;i+=3){const a=[0,1,2].map(j=>{v.fromBufferAttribute(p,i+j).applyMatrix4(m);return [v.x,v.y,v.z]});
  const u=a[1].map((q,j)=>q-a[0][j]),w=a[2].map((q,j)=>q-a[0][j]);let n=[u[1]*w[2]-u[2]*w[1],u[2]*w[0]-u[0]*w[2],u[0]*w[1]-u[1]*w[0]];const l=Math.hypot(...n);if(l<1e-9)continue;n=n.map(q=>q/l);
  out.push({a,n,f:n[0]*eye[0]+n[1]*eye[1]+n[2]*eye[2],ramp,o,k});}
 const z=out.reduce((t,q)=>t+q.a.reduce((s,r)=>s+r[0]+r[1]+r[2],0)/3,0)/out.length;for(const q of out)q.z=z;return out};
const draw=(list)=>list.filter(t=>t.f>1e-4).sort((p,q)=>p.z-q.z).map(t=>{const c=shade(t.n,t.ramp);const d=t.a.map(v=>iso(v,t.o,t.k).map(q=>q.toFixed(1)).join(',')).join(' ');return `<polygon points="${d}" fill="${c}" stroke="${c}" stroke-width="1.6" stroke-linejoin="round"/>`}).join('');
export {T,mesh,draw,iso,writeFileSync};
