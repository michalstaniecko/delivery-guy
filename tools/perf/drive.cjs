let chromium;try{({chromium}=require('playwright'))}catch{({chromium}=require('@playwright/test'))};const http=require('http'),fs=require('fs'),path=require('path');
const [dir,map,prof]=process.argv.slice(2);
const T={html:'text/html',js:'text/javascript',css:'text/css',json:'application/json',svg:'image/svg+xml',webp:'image/webp'};
const s=http.createServer((q,r)=>{let p=path.join(dir,decodeURIComponent(q.url.split('?')[0]));if(p.endsWith('/'))p+='index.html';fs.readFile(p,(e,d)=>{if(e){r.writeHead(404);return r.end()}r.writeHead(200,{'content-type':T[p.split('.').pop()]||'application/octet-stream'});r.end(d)})}).listen(0);
(async()=>{const b=await chromium.launch(process.env.CHANNEL?{channel:process.env.CHANNEL,args:['--enable-gpu','--ignore-gpu-blocklist']}:{});const page=await b.newPage({viewport:{width:1440,height:900},deviceScaleFactor:+process.env.DPR||1});
page.on('pageerror',e=>console.log('ERR',e.message));
await page.addInitScript(()=>{const c=window.__c={draw:0,bufKB:0,texUp:0,fb:0,text:0,link:0,texMs:0,progMs:0};
 const P=WebGLRenderingContext.prototype,w=(o,n,f)=>{const g=o[n];o[n]=function(...a){const t=performance.now();const r=g.apply(this,a);f(a,performance.now()-t);return r}};
 w(P,'drawElements',()=>c.draw++);w(P,'drawArrays',()=>c.draw++);w(P,'bufferData',a=>c.bufKB+=(a[1].byteLength||0)/1024);w(P,'bufferSubData',a=>c.bufKB+=(a[2].byteLength||0)/1024);
 w(P,'texImage2D',(a,t)=>{c.texUp++;c.texMs+=t});w(P,'texSubImage2D',(a,t)=>{c.texUp++;c.texMs+=t});w(P,'linkProgram',(a,t)=>{c.link++;c.progMs+=t});for(const k of ['compileShader','getProgramParameter','getShaderParameter','getUniformLocation','getActiveUniform'])w(P,k,(a,t)=>c.progMs+=t);w(P,'createFramebuffer',()=>c.fb++);
 w(CanvasRenderingContext2D.prototype,'fillText',()=>c.text++);
 window.__f=[];const raf=window.requestAnimationFrame.bind(window);window.requestAnimationFrame=cb=>raf(t=>{const gap=t-(window.__last??t);window.__last=t;const before={...c},t0=performance.now();window.__step?.();cb(t);const cpu=performance.now()-t0;const d={gap,cpu};for(const k in c)d[k]=c[k]-before[k];if(window.__rec)window.__f.push(d)});});
await page.goto(`http://localhost:${s.address().port}/?map=${map}`);await page.waitForFunction(()=>window.__DG__,null,{timeout:60000});
await page.getByRole('button',{name:/Zacznij zmianę|Jedź/}).click();await page.waitForTimeout(500);
const cdp=await page.context().newCDPSession(page);
if(prof){await cdp.send('Profiler.enable');await cdp.send('Profiler.start')}
await page.evaluate(()=>{const g=window.__DG__,{cols,rows}=g.map;let n=0;
 // Walks a rectangle inside the map at 0.12 tiles a frame, about top speed.
 const L=6,R=cols-7,Tp=6,B=rows-7,per=2*(R-L+B-Tp);window.__n=Math.min(1000,Math.ceil(per/0.12));
 g.map.tilesBackToFront;window.__step=()=>{let d=(n++*0.12)%per;let col,row;
 if(d<R-L){col=L+d;row=Tp}else if((d-=R-L)<B-Tp){col=R;row=Tp+d}else if((d-=B-Tp)<R-L){col=R-d;row=B}else{col=L;row=B-(d-(R-L))}
 g.placeCar({col,row},(n*0.02)%6.28,300)};window.__rec=true});
await page.waitForFunction(()=>window.__f.length>=window.__n,null,{timeout:500000,polling:500});
if(prof){const {profile}=await cdp.send('Profiler.stop');const self={};const dt=profile.timeDeltas;const by=new Map(profile.nodes.map(n=>[n.id,n]));profile.samples.forEach((id,i)=>{const n=by.get(id).callFrame;const k=n.functionName+' '+n.url.split('/').pop()+':'+n.lineNumber+':'+n.columnNumber;self[k]=(self[k]||0)+dt[i]/1000});const tot=dt.reduce((a,b)=>a+b)/1000;console.log('total',tot|0);Object.entries(self).sort((a,b)=>b[1]-a[1]).slice(0,30).forEach(([k,v])=>console.log(v|0,k))}
const f=await page.evaluate(()=>window.__f);const out={frames:f.length};
for(const k of Object.keys(f[0])){const v=f.map(x=>x[k]).sort((a,b)=>a-b);out[k]={avg:+(v.reduce((a,b)=>a+b)/v.length).toFixed(2),p50:+v[v.length>>1].toFixed(2),p99:+v[v.length*.99|0].toFixed(2),max:+v.at(-1).toFixed(2)}}
console.log(map,await page.evaluate(()=>{const g=document.createElement('canvas').getContext('webgl');const e=g.getExtension('WEBGL_debug_renderer_info');return g.getParameter(e.UNMASKED_RENDERER_WEBGL)}),'gap>20ms:',f.filter(x=>x.gap>20).length,'gap>50ms:',f.filter(x=>x.gap>50).length);console.table(out);console.log('worst [i,cpu,draw,texUp,fb,bufKB,link,gap]',f.map((x,i)=>[i,+x.cpu.toFixed(1),x.draw,x.texUp,x.fb,+x.bufKB.toFixed(0),x.link,+x.gap.toFixed(0)]).sort((a,b)=>b[1]-a[1]).slice(0,6).join(' | '));
if(process.env.SHOT)await page.screenshot({path:process.env.SHOT});
await b.close();s.close()})();
