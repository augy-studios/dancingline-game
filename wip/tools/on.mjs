import {readFileSync} from 'fs';const [,,song,bpm,start,late,...rs]=process.argv;const spb=60/bpm;
const o=JSON.parse(readFileSync((process.env.S??"/tmp/claude-0/s/189119938073/scratchpad")+'/songs/'+song+'.json')).onsets.map(o=>[((o.time-late)/spb+ +start),o.strength]);
for(const r of rs){const [a,b]=r.split(':').map(Number);console.log(r,o.filter(x=>x[0]>=a&&x[0]<=b).map(x=>x[0].toFixed(2)+'('+(x[1]*100).toFixed(0)+')').join(' '))}
