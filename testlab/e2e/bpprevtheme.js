// 1.108.1: پیش‌نمایش مدل‌ها در فهرست فرایندها با تغییر تم، رنگ تم تازه را می‌گیرد (رنگ‌های سفارشی دست نمی‌خورند)
const http=require('http'),fs=require('fs'),path=require('path'),{chromium}=require('playwright');
const ROOT=process.env.ROOT||path.resolve(__dirname,'../..');
const app=http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p==='/')p='/index.html';fs.readFile(path.join(ROOT,p),(e,b)=>{if(e){r.writeHead(404);r.end();}else{r.writeHead(200,{'content-type':{'.js':'text/javascript','.html':'text/html','.css':'text/css','.svg':'image/svg+xml','.png':'image/png'}[path.extname(p)]||'application/octet-stream'});r.end(b);}});});
const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)process.exitCode=1;};
(async()=>{await new Promise(r=>app.listen(0,r));const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:1300,height:900}});
 await ctx.route('**/fonts.googleapis.com/**',r=>r.abort());await ctx.route('**/rest/v1/**',r=>r.abort());
 const pg=await ctx.newPage();const errs=[];pg.on('pageerror',e=>errs.push(String(e)));pg.on('dialog',d=>d.accept());
 await pg.goto(`http://localhost:${app.address().port}/`);await pg.evaluate(()=>{DB.set('auth',{on:false});DB.set('settings',{theme:'روشن'});});await pg.reload();await pg.waitForTimeout(600);
 await pg.evaluate(()=>installSample());const pid=await pg.evaluate(()=>{const ps=DB.get('processes',[]);ps[0].status='draft';delete ps[0].svg;DB.set('processes',ps);return ps[0].id;});
 await pg.evaluate(id=>{location.hash='#/process/'+id;},pid);await pg.waitForSelector('.djs-container',{timeout:20000});await pg.waitForTimeout(2500);
 await pg.evaluate(()=>{location.hash='#/process';});await pg.waitForTimeout(900);
 const svgOk=await pg.evaluate(id=>{const p=DB.get('processes',[]).find(x=>x.id===id);return !!(p.svg||(p.draft&&p.draft.svg));},pid);
 ok(svgOk,'opening the model stored a preview SVG');
 // یک رنگ سفارشی کاربر در SVG ذخیره‌شده
 await pg.evaluate(id=>{const ps=DB.get('processes',[]);const p=ps.find(x=>x.id===id);const k=p.svg?'svg':null;if(k)p.svg=p.svg.replace(/<\/svg>\s*$/,'<rect data-custom="1" x="0" y="0" width="5" height="5" fill="rgb(255, 0, 0)"/></svg>');DB.set('processes',ps);location.hash='#/x';location.hash='#/process';},pid);await pg.waitForTimeout(900);
 const col=()=>pg.evaluate(()=>{const s=document.querySelector('.bp-prev svg');if(!s)return null;const r=[...s.querySelectorAll('rect')].find(x=>!x.dataset.custom&&getComputedStyle(x).fill!=='none'&&x.getBBox().width>40);const t=s.querySelector('text');const ln=[...s.querySelectorAll('path,polyline')].find(x=>getComputedStyle(x).stroke!=='none');
   const cv=n=>{const i=document.createElement('i');i.style.color=`var(${n})`;document.body.append(i);const c=getComputedStyle(i).color;i.remove();return c;};
   const cu=s.querySelector('[data-custom]');return {rect:r&&getComputedStyle(r).fill,text:t&&getComputedStyle(t).fill,line:ln&&getComputedStyle(ln).stroke,card:cv('--card'),fg:cv('--fg'),muted:cv('--muted'),custom:cu&&getComputedStyle(cu).fill};});
 const a=await col();ok(a&&a.rect===a.card&&a.text===a.fg&&(a.line===a.fg||a.line===a.muted),'light theme: preview uses the current card/fg colours '+JSON.stringify(a));
 await pg.evaluate(()=>{DB.set('settings',{...DB.get('settings',{}),theme:'تیره'});applySettings&&applySettings();});await pg.waitForTimeout(400);
 const c=await col();ok(c&&c.card!==a.card,'theme switched to dark');
 ok(c&&c.rect===c.card&&c.text===c.fg&&(c.line===c.fg||c.line===c.muted)&&c.line!==a.line,'dark theme: the open list preview follows the new theme without reload '+JSON.stringify(c));
 ok(c&&c.custom==='rgb(255, 0, 0)','user-coloured element keeps its own colour');
 ok(!errs.length,'no page errors '+errs.join('|'));await b.close();app.close();})().catch(e=>{console.error(e);process.exit(1);});
