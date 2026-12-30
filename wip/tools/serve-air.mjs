import http from 'http';import fs from 'fs';import path from 'path';
const root='/tmp/claude-0/s/758853651028/scratchpad/wt/air/main-site';const T={'.html':'text/html','.wasm':'application/wasm','.js':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.webp':'image/webp','.ico':'image/x-icon'};
http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split('?')[0]);
 if(p==='/')p='/index.html';if(p==='/editor'||p.startsWith('/l/'))p='/editor.html';let f=path.join(root,p);
 if(!fs.existsSync(f)||fs.statSync(f).isDirectory()){r.writeHead(404);return r.end();}
 r.writeHead(200,{'content-type':T[path.extname(f)]||'application/octet-stream','cache-control':'no-cache'});r.end(fs.readFileSync(f));}).listen(8141);
