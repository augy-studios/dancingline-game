import {readFileSync,writeFileSync} from 'fs';import * as B from '/home/user/dancingline-game/main-site/js/editor/beats.js';
const [,,song,out]=process.argv;const b=readFileSync(song);const n=(b.length-78)>>1;const s=new Float32Array(n);for(let i=0;i<n;i++)s[i]=b.readInt16LE(78+i*2)/32768;
const f=B.analyse??B.analyze??B.findBeats;const r=f(s,44100);writeFileSync(out,JSON.stringify(r));console.log(song,Object.keys(r),r.bpm,r.onsets.length,JSON.stringify(r.onsets.slice(0,3)));
