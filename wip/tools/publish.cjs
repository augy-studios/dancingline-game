// node publish.cjs <w> <h>: a maker makes a link, publishes, is declined, publishes again and is approved, with the real API over a small stand-in database
const {chromium}=require('playwright');const fs=require('fs'),http=require('http'),path=require('path'),crypto=require('crypto');const root=process.env.ROOT;const T={'.js':'text/javascript','.html':'text/html','.css':'text/css','.webp':'image/webp','.png':'image/png'};
process.env.SUPABASE_URL='http://db.invalid';process.env.SUPABASE_SERVICE_KEY='k';
const MAKER='m'.repeat(40),BOSS='b'.repeat(40),hash=t=>crypto.createHash('sha256').update(t).digest('hex');
const users={[hash(MAKER)]:{id:'u1',username:'maker',is_approved:true,is_admin:false},[hash(BOSS)]:{id:'u0',username:'augy',is_approved:true,is_admin:true}};
const db={dancingline_levels:[],dancingline_songs:[],dancingline_edits:[],dancingline_reports:[]};
globalThis.fetch=async(a,init={})=>{const u=new URL(a),body=init.body&&JSON.parse(init.body),send=(d,s=200)=>new Response(d===undefined?null:JSON.stringify(d),{status:s}),t=u.pathname.split('/').at(-1);
 if(u.pathname.includes('/rpc/'))return send(t==='dancingline_hit'?true:t==='dancingline_open_level'?db.dancingline_levels.filter(l=>l.id===body.p_id&&++l.opens):[]);
 if(t==='dancingline_sessions'){const f=users[u.searchParams.get('token_hash')?.slice(3)];return send(f?[{user:f}]:[])}
 const rows=(db[t]??[]).filter(r=>[...u.searchParams].every(([k,v])=>{if(['select','order','limit','open_reports.closed_at'].includes(k))return true;const[op,...x]=v.split('.');const w=x.join('.');return op==='eq'?String(r[k])===w:op==='is'?(w==='null'?r[k]==null:String(r[k])===w):op==='gt'?r[k]>+w:op==='in'?w.includes(r[k]):true}));
 const now=new Date().toISOString();
 if(init.method==='POST'){db[t].push({version:1,opens:0,official:false,review:null,review_note:'',reports:0,edit_hash:null,created_at:now,updated_at:now,opened_at:now,...body});return send(undefined,201)}
 if(init.method==='PATCH'){rows.forEach(r=>Object.assign(r,body));return send(rows)}
 return send(rows.map(r=>({...r,open_reports:[]})))};
(async()=>{const [,,w,h]=process.argv;const lv=(await import(root+'/api/levels.js')).default,ad=(await import(root+'/api/admin/levels.js')).default;const {clean}=await import(root+'/js/made/format.js');
db.dancingline_levels.push({id:'abcdefg',data:clean({v:1,name:'Paper Boats',maker:'Mia',seed:3,song:{id:null,base:'the-journey',bpm:120,from:0,length:140},speed:10,width:3,dir:0,thick:1.2,ground:-7,track:Array(20).fill(2),rise:[],looks:[],cameras:[],things:[],moves:[]}),name:'Paper Boats',maker:'Mia',owner_id:'u1',song_id:null,version:1,opens:2,official:false,review:null,review_note:'',reports:0,edit_hash:null,created_at:new Date().toISOString(),updated_at:new Date().toISOString(),opened_at:new Date().toISOString()});
const srv=http.createServer(async(q,r)=>{const u=new URL(q.url,'http://x');const J=(s,o)=>{r.writeHead(s,{'content-type':'application/json'});r.end(JSON.stringify(o))};
 if(u.pathname==='/api/levels'||u.pathname==='/api/admin/levels'){let b='';for await(const d of q)b+=d;const res={headersSent:false,setHeader(){},status(c){this.c=c;return this},json(d){this.headersSent=true;J(this.c??200,d)}};return (u.pathname.includes('admin')?ad:lv)({method:q.method,body:b?JSON.parse(b):{},query:Object.fromEntries(u.searchParams),headers:q.headers},res)}
 if(u.pathname==='/api/auth/me')return J(200,{user:users[hash((q.headers.authorization??'').slice(7))]??null});
 if(u.pathname==='/api/audio'){r.writeHead(200,{'content-type':'audio/mpeg'});return r.end(fs.readFileSync(__dirname+'/songs/the-journey.mp3'))}
 if(u.pathname.startsWith('/api/'))return J(200,{});
 let f=path.join(root,u.pathname==='/'?'index.html':u.pathname==='/editor'||u.pathname.startsWith('/l/')?'editor.html':u.pathname);if(!fs.existsSync(f)||fs.statSync(f).isDirectory()){r.writeHead(404);return r.end()}r.writeHead(200,{'content-type':T[path.extname(f)]||'x/y'});r.end(fs.readFileSync(f))}).listen(0);
const base='http://localhost:'+srv.address().port;const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const as=async tok=>{const c=await b.newContext({viewport:{width:+w,height:+h},serviceWorkers:'block'});await c.addInitScript(t=>{localStorage.setItem('dancingline.session',t);localStorage.setItem('dancingline.settings',JSON.stringify({graphics:'low',post:false}))},tok);const p=await c.newPage();p.on('pageerror',e=>console.log('ERR',e.stack));return p};
let n=0;const shot=(p,name)=>p.screenshot({path:`shots/pb-${w}-${++n}-${name}.png`});
const m=await as(MAKER),a=await as(BOSS);
const share=async()=>{await m.click('#shareBtn');await m.waitForFunction(()=>document.querySelector('#shareBody .publish'),null,{timeout:20000}).catch(()=>{});await m.waitForTimeout(400)};
const end=async p=>{await p.evaluate(()=>{const s=document.querySelector('#shareBody .publish');s?.scrollIntoView({block:'center'})});await p.waitForTimeout(200)};
await m.goto(base+'/editor');await m.waitForTimeout(1200);await m.click('#sharedList button:has-text("Open")');await m.waitForSelector('#shareBtn:visible',{timeout:60000});await m.waitForTimeout(1500);
await share();await shot(m,'share');await end(m);await shot(m,'publish');
await m.click('.publish button:has-text("Publish")');await m.waitForSelector('.publish button:has-text("Take it back")',{timeout:20000});await end(m);await shot(m,'waiting');
const lvl=async()=>{await a.goto(base+'/admin.html');await a.waitForTimeout(900);await a.click('#adminTabs [data-tab=levels]');await a.waitForTimeout(700)};
await lvl();await shot(a,'queue');await a.click('button:has-text("Decline")');await a.fill('.level-list input','The song is very quiet');await shot(a,'why');await a.click('button:has-text("Decline")');await a.waitForTimeout(500);console.log(db.dancingline_levels.map(l=>[l.review,l.review_note,l.official,l.version]));
await m.reload();await m.waitForTimeout(1200);await shot(m,'mine');await m.locator('#sharedList button:has-text("Open")').click();await m.waitForSelector('#shareBtn:visible',{timeout:60000});await m.waitForTimeout(1200);await share();await end(m);await shot(m,'declined');
await m.click('.publish button:has-text("Publish again")');await m.waitForSelector('.publish button:has-text("Take it back")',{timeout:20000});
await lvl();await a.click('button:has-text("Approve")');await a.click('button:has-text("Really approve")');await a.waitForTimeout(600);await shot(a,'approved');console.log(db.dancingline_levels.map(l=>[l.review,l.official,l.version]),await a.textContent('#adminMsg'));
await m.goto(base+'/');await m.waitForTimeout(1500);await shot(m,'home');await m.click('[data-tab=community]');await m.waitForTimeout(900);await shot(m,'community');await m.fill('#levelSearch','skyline');console.log(await m.textContent('#levelNone'));console.log('wide',await m.evaluate(()=>document.documentElement.scrollWidth));
await b.close();srv.close();process.exit(0)})().catch(e=>{console.log('FAIL',e.message.slice(0,700));process.exit(1)});
