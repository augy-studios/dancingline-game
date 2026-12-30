// like sw.cjs but writes with|without pictures at the given beats
const fs=require('fs');let s=fs.readFileSync(__dirname+'/sw.cjs','utf8');
s=s.replace("const [,,lvl,w='195',h='422']=process.argv;const at=[];","const [,,lvl,list,tag]=process.argv;const at=list.split(',').map(Number),w=195,h=422;")
.replace("if(n<W*H*0.001)continue;","if(n<W*H*0.001)continue;const bt=+(run.time/level.spb).toFixed(2);let pic;if(at.includes(bt)){const c=document.createElement('canvas');c.width=W*2+6;c.height=H;const g=c.getContext('2d');[A,B].forEach((px,i)=>{const im=g.createImageData(W,H);for(let y=0;y<H;y++)im.data.set(px.subarray((H-1-y)*W*4,(H-y)*W*4),y*W*4);g.putImageData(im,i*(W+6),0)});pic=c.toDataURL('image/png')}")
.replace("out.push({beat:+(run.time/level.spb).toFixed(2),","out.push({pic,beat:bt,")
.replace("for(const o of got)console","for(const o of got)if(o.pic)fs.writeFileSync(`${__dirname}/shots/${tag}-${o.beat}.png`,Buffer.from(o.pic.split(',')[1],'base64'));\n for(const o of got)console");
fs.writeFileSync(__dirname+'/.diffat-run.cjs',s);require(__dirname+'/.diffat-run.cjs');
