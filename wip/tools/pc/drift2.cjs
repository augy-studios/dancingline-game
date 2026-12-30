const {open}=require('./lib.cjs');
(async()=>{const id=process.argv[2];const {b,p}=await open(id);
await p.evaluate(()=>levelEditor.change('path',d=>{d.pieces=[]}));await p.waitForFunction(()=>levelEditor.view.world.dressing?.size>0);
console.log(id,JSON.stringify(await p.evaluate(()=>{
 const e=levelEditor,v=e.view,w=v.world,P=w.dressing;v.on=false;
 const keys=P.keys().filter(k=>P.info(k).pick);
 // follow only pieces that are not inside one another, so each is moved once
 const inst=keys.filter(k=>P.info(k).i!==undefined),whole=keys.filter(k=>P.info(k).node),part=keys.filter(k=>P.info(k).tris);
 const every=(a,n)=>a.filter((_,i)=>i%Math.max(1,Math.floor(a.length/n))===0).slice(0,n);
 const pickd=[...every(inst,150),...whole.slice(0,100),...every(part,100)];
 const changes=pickd.map(k=>({key:k,at:[3,2,-1],turn:[0,0,0],size:[1,1,1],colour:null}));
 const view={player:v.spot(0),beat:0,state:'playing',gemsTaken:new Set,gemsSpent:new Set,lit:new Set,used:new Set,ghosts:[]};
 const stage=w.stage;const L=w.level;
 const read=()=>pickd.map(k=>{const it=P.info(k);if(it.i!==undefined){const a=it.mesh.instanceMatrix.array,o=it.i*16;return [a[o+12],a[o+13],a[o+14],Math.hypot(a[o],a[o+1],a[o+2])]}if(it.node){it.node.updateWorldMatrix(true,false);const m=it.node.matrixWorld.elements;return [m[12],m[13],m[14],Math.hypot(m[0],m[1],m[2])]}const a=it.mesh.geometry.attributes.position;const n=it.tris[0]*3,ix=it.mesh.geometry.index,j=ix?ix.getX(n):n;return [a.getX(j),a.getY(j),a.getZ(j),1]});
 let worst=0,twice=0,left=0,moved=new Set,checks=0,offMoved=0;const first={};let claimedExtra=0;
 for(let beat=L.start;beat<L.beats;beat+=6.37){
  view.beat=beat;
  P.set([]);stage.update(beat,w.colours,0,view);const plain=read();
  P.set(changes);P.update(beat,w.colours,view);const a1=read();P.update(beat,w.colours,view);const a2=read();
  pickd.forEach((k,i)=>{if([...plain[i],...a1[i]].some(Number.isNaN)||a1[i].includes(undefined)){(window.BAD??={})[k]??=[beat,plain[i],a1[i],Object.keys(P.info(k)).join(),P.info(k).box]}});pickd.forEach((k,i)=>{const it=P.info(k);
    a1[i].forEach((x,n)=>{twice=Math.max(twice,Math.abs(x-a2[i][n]))});
    if(!it.tris && plain[i][3]>1e-4){const d=[0,1,2].map(n=>a1[i][n]-plain[i][n]);const err=Math.abs(Math.hypot(...d)-Math.hypot(3,2,1));
     // wholes move in their parent's frame
     if(it.i!==undefined){checks++;if(err>0.01){offMoved++;worst=Math.max(worst,err)}}
     else {checks++;if(err>0.01){offMoved++;worst=Math.max(worst,err)}}
     if(first[k]){if(first[k].some((x,n)=>Math.abs(x-plain[i][n])>0.05))moved.add(k)}else first[k]=plain[i]}
  });
  P.set([]);stage.update(beat,w.colours,0,view);P.update(beat,w.colours,view);const back=read();
  back.forEach((r,i)=>r.forEach((x,n)=>{left=Math.max(left,Math.abs(x-plain[i][n]))}));
 }
 return {bad:window.BAD,edited:pickd.length,checks,wrong:offMoved,worst:+worst.toFixed(3),twice:+twice.toFixed(5),leftAfterReset:+left.toFixed(5),animated:moved.size,whole:whole.length}
})));await b.close()})().catch(e=>{console.log('FAIL',e.message.slice(0,600));process.exit(1)});
