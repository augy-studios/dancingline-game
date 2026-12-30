const r=process.argv[2];const l=await import(r+'/js/game/level.js'),x=await import(r+'/js/levels/index.js'),p=await import(r+'/js/game/points.js');
for(const d of x.LEVELS){const v=l.compileLevel(d);let w=0,n=0;const hs=new Set;for(const s of v.segments){w+=s.h*2*s.beats;n+=s.beats;hs.add((s.h*2).toFixed(2))}
const W=w/n,t=p.tapsPerSecond(d);console.log(d.id.padEnd(20),'taps',t.toFixed(2),'diff',p.difficultyOf(d),'width',W.toFixed(2),'speed',d.speed,'ms half',(W/2/d.speed*1000).toFixed(0),'widths',[...hs].slice(0,6).join())}
