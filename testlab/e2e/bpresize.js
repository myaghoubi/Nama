// 1.98.0: تغییر اندازهٔ وظیفه در طراح مدل فرایند با دستگیره‌های وسط چهار لبه (مثل دستگیرهٔ قطعهٔ فلش‌ها) و گوشه‌ها — با موس واقعی؛
// و اینکه جابه‌جایی شکل، انتخاب، فلش‌ها، واگرد، ذخیره و رویدادها/دروازه‌ها خراب نشده باشند.
const http=require('http'),fs=require('fs'),path=require('path'),{chromium}=require('playwright');
const ROOT=process.env.ROOT||path.resolve(__dirname,'../..'),SHOTS=process.env.SHOTS||require('os').tmpdir();
const MIME={'.js':'text/javascript','.html':'text/html','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.woff2':'font/woff2','.woff':'font/woff'};
const app=http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p==='/')p='/index.html';fs.readFile(path.join(ROOT,p),(e,b)=>{if(e){r.writeHead(404);r.end();}else{r.writeHead(200,{'content-type':MIME[path.extname(p)]||'application/octet-stream'});r.end(b);}});});
const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)process.exitCode=1;};
(async()=>{await new Promise(r=>app.listen(0,r));const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:1400,height:950}});
 await ctx.route('**/fonts.googleapis.com/**',rt=>rt.abort());
 const pg=await ctx.newPage();const errs=[];pg.on('pageerror',e=>errs.push(String(e)));pg.on('dialog',d=>d.accept());
 await pg.goto(`http://localhost:${app.address().port}/`);await pg.evaluate(()=>{localStorage.setItem('fb.sample','1');DB.set('auth',{on:false});});await pg.reload();await pg.waitForFunction(()=>typeof KV_READY!=='undefined'&&KV_READY);
 await pg.evaluate(()=>{installSample();const all=DB.get('processes',[]);const x=all.find(y=>y.id==='smp_leave');x.status='draft';DB.set('processes',all);location.hash='#/process/smp_leave';});
 await pg.waitForFunction(()=>window.__bpEd&&window.__bpEd.get('elementRegistry').filter(e=>e.type==='bpmn:UserTask').length,null,{timeout:20000});await pg.waitForTimeout(600);
 const B=id=>pg.evaluate(id=>{const e=window.__bpEd.get('elementRegistry').get(id);return {x:e.x,y:e.y,w:e.width,h:e.height};},id);
 const tid=await pg.evaluate(()=>{const bp=window.__bpEd,reg=bp.get('elementRegistry');const t=reg.filter(e=>e.type==='bpmn:UserTask'&&e.incoming.length&&e.outgoing.length)[0];bp.get('canvas').zoom(1);bp.get('canvas').scrollToElement(t);bp.get('selection').select(t);return t.id;});
 await pg.waitForTimeout(200);
 const hs=await pg.evaluate(id=>({edge:[...document.querySelectorAll('.fb-edge-resizer.djs-resizer-'+id)].map(g=>g.dataset.dir).sort().join(),corner:document.querySelectorAll(`.djs-resizer.djs-resizer-${id}:not(.fb-edge-resizer)`).length}),tid);
 ok(hs.edge==='e,n,s,w'&&hs.corner===4,'وظیفهٔ انتخاب‌شده چهار دستگیرهٔ لبه (بالا/پایین/چپ/راست) و چهار دستگیرهٔ گوشه دارد '+JSON.stringify(hs));
 const handle=async d=>{const bb=await (await pg.$(`.fb-edge-resizer.djs-resizer-${tid}[data-dir="${d}"] .djs-resizer-hit`)).boundingBox();return {x:bb.x+bb.width/2,y:bb.y+bb.height/2};};
 const drag=async(p,dx,dy)=>{await pg.mouse.move(p.x,p.y);await pg.mouse.down();await pg.mouse.move(p.x+dx/2,p.y+dy/2,{steps:5});await pg.mouse.move(p.x+dx,p.y+dy,{steps:5});await pg.mouse.up();await pg.waitForTimeout(150);};
 const conn=()=>pg.evaluate(id=>{const s=window.__bpEd.get('elementRegistry').get(id);const on=(p)=>p.x>=s.x-2&&p.x<=s.x+s.width+2&&p.y>=s.y-2&&p.y<=s.y+s.height+2&&(Math.abs(p.x-s.x)<3||Math.abs(p.x-s.x-s.width)<3||Math.abs(p.y-s.y)<3||Math.abs(p.y-s.y-s.height)<3);
   return s.incoming.every(c=>on(c.waypoints[c.waypoints.length-1]))&&s.outgoing.every(c=>on(c.waypoints[0]));},tid);
 const b0=await B(tid);
 await drag(await handle('e'),60,0);const b1=await B(tid);
 ok(Math.abs(b1.w-b0.w-60)<=2&&b1.x===b0.x&&b1.h===b0.h&&b1.y===b0.y,`کشیدن دستگیرهٔ لبهٔ راست ⇒ فقط عرض بیشتر شد (${b0.w}→${b1.w})`);
 ok(await conn(),'فلش‌های ورودی و خروجی پس از تغییر اندازه دوباره به لبهٔ شکل وصل‌اند');
 ok(await pg.evaluate(id=>{const g=document.querySelector(`.fb-edge-resizer.djs-resizer-${id}[data-dir="e"]`),s=window.__bpEd.get('elementRegistry').get(id);return g&&g.getAttribute('transform')===`translate(${s.x+s.width},${s.y+s.height/2})`;},tid),'دستگیره‌ها پس از تغییر اندازه با لبهٔ تازه جابه‌جا شدند');
 await drag(await handle('n'),0,-40);const b2=await B(tid);
 ok(Math.abs(b2.h-b1.h-40)<=2&&Math.abs(b2.y-(b1.y-40))<=2&&b2.y+b2.h===b1.y+b1.h&&b2.w===b1.w,'دستگیرهٔ بالا ⇒ لبهٔ بالا بالا رفت و لبهٔ پایین ثابت ماند');
 await drag(await handle('s'),0,30);const b3=await B(tid);ok(Math.abs(b3.h-b2.h-30)<=2&&b3.y===b2.y,'دستگیرهٔ پایین ⇒ ارتفاع بیشتر');
 await drag(await handle('w'),-50,0);const b4=await B(tid);ok(Math.abs(b4.w-b3.w-50)<=2&&b4.x+b4.w===b3.x+b3.w,'دستگیرهٔ چپ ⇒ لبهٔ چپ جابه‌جا و لبهٔ راست ثابت');
 ok(await conn(),'فلش‌ها پس از چهار تغییر اندازه همچنان به لبه‌ها وصل‌اند');
 // حداقل اندازه
 await drag(await handle('e'),-600,0);const b5=await B(tid);ok(b5.w>=120&&b5.w<=130&&b5.x===b4.x,'کوچک‌ترین عرض وظیفهٔ کاربر ۱۲۰ است (با چسبیدن به شبکه: '+b5.w+')');
 // گوشه هم کار می‌کند
 const cbb=await (await pg.$(`.djs-resizer.djs-resizer-${tid}.djs-resizer-se .djs-resizer-hit`)).boundingBox();await drag({x:cbb.x+cbb.width/2,y:cbb.y+cbb.height/2},80,20);const b6=await B(tid);
 ok(Math.abs(b6.w-b5.w-80)<=3&&Math.abs(b6.h-b5.h-20)<=3,'دستگیرهٔ گوشه هم عرض و ارتفاع را با هم تغییر می‌دهد');
 // واگرد
 await pg.evaluate(()=>window.__bpEd.get('commandStack').undo());const b7=await B(tid);ok(b7.w===b5.w&&b7.h===b5.h,'«برگرداندن» تغییر اندازه را برمی‌گرداند');
 // جابه‌جایی شکل با کشیدن بدنه خراب نشده
 const sb=await pg.evaluate(id=>{const r=document.querySelector(`.djs-element[data-element-id="${id}"] .djs-hit`).getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height*0.3};},tid);
 await drag(sb,70,40);const b8=await B(tid);ok(Math.abs(b8.x-b7.x-70)<=12&&Math.abs(b8.y-b7.y-40)<=12&&b8.w===b7.w&&b8.h===b7.h,'جابه‌جایی وظیفه با کشیدن بدنه همچنان کار می‌کند و اندازه را عوض نمی‌کند');
 ok(await conn(),'فلش‌ها پس از جابه‌جایی وصل‌اند');
 // فلش: دستگیرهٔ لبه ندارد و دستگیرهٔ قطعه‌اش هست
 const cs=await pg.evaluate(id=>{const bp=window.__bpEd,s=bp.get('elementRegistry').get(id),c=s.outgoing[0];bp.get('selection').select(c);
   return {edge:document.querySelectorAll('.fb-edge-resizer').length,cid:c.id};},tid);
 await pg.waitForTimeout(150);
 const seg=await pg.evaluate(cid=>{const g=document.querySelector(`.djs-element[data-element-id="${cid}"]`);g.dispatchEvent(new MouseEvent('mouseover',{bubbles:true}));return document.querySelectorAll('.djs-segment-dragger,.djs-bendpoint').length;},cs.cid);
 ok(cs.edge===0&&seg>0,'انتخاب فلش: دستگیرهٔ تغییر اندازه نیست و دستگیره‌های قطعه/خم فلش همچنان هستند');
 // جابه‌جایی قطعهٔ فلش (سازوکار مرجع) هنوز کار می‌کند
 const wp0=await pg.evaluate(cid=>JSON.stringify(window.__bpEd.get('elementRegistry').get(cid).waypoints.map(p=>[p.x,p.y])),cs.cid);
 const sd=await pg.$(`.djs-segment-dragger`);if(sd){const bb=await sd.boundingBox();if(bb){await drag({x:bb.x+bb.width/2,y:bb.y+bb.height/2},0,30);}}
 const wp1=await pg.evaluate(cid=>JSON.stringify(window.__bpEd.get('elementRegistry').get(cid).waypoints.map(p=>[p.x,p.y])),cs.cid);
 ok(!sd||wp1!==wp0,'جابه‌جایی قطعهٔ فلش با دستگیره‌اش همچنان کار می‌کند');
 // رویداد و دروازه: بدون دستگیرهٔ تغییر اندازه (مثل قبل)
 const ev=await pg.evaluate(()=>{const bp=window.__bpEd,reg=bp.get('elementRegistry');const r={};for(const t of ['bpmn:StartEvent','bpmn:ExclusiveGateway']){const e=reg.filter(x=>x.type===t)[0];if(!e)continue;bp.get('selection').select(e);r[t]=document.querySelectorAll('.djs-resizer').length;}return r;});
 ok(Object.values(ev).length&&Object.values(ev).every(n=>n===0),'رویدادها و دروازه‌ها مثل قبل دستگیرهٔ تغییر اندازه ندارند '+JSON.stringify(ev));
 // پنل ویژگی و نمایش فرم/نقش داخل وظیفه با اندازهٔ تازه
 const inner=await pg.evaluate(id=>{const s=window.__bpEd.get('elementRegistry').get(id);const ts=[...document.querySelectorAll(`.djs-element[data-element-id="${id}"] .djs-visual text`)];return ts.length&&ts.every(t=>+t.getAttribute('x')<=s.width);},tid);
 ok(inner,'متن‌های فرم/نقش داخل وظیفه با عرض تازه چیده می‌شوند');
 // ماندگاری: XML مدل اندازهٔ تازه را دارد و پس از باز کردن دوباره همان است
 await pg.waitForTimeout(1500);
 const xml=await pg.evaluate(async()=>(await window.__bpEd.saveXML()).xml);ok(new RegExp(`bpmnElement="${tid}"[^>]*>\\s*<dc:Bounds[^>]*width="${b7.w}"`).test(xml),'XML مدل اندازهٔ تازهٔ وظیفه را دارد');
 await pg.screenshot({path:path.join(SHOTS,'bpresize.png')});
 await pg.evaluate(()=>{location.hash='#/process';});await pg.waitForTimeout(500);await pg.evaluate(()=>{location.hash='#/process/smp_leave';});
 await pg.waitForFunction(id=>window.__bpEd&&window.__bpEd.get('elementRegistry').get(id),tid,{timeout:20000});await pg.waitForTimeout(500);
 const b9=await B(tid);ok(b9.w===b7.w&&b9.h===b7.h,'پس از بستن و باز کردن دوبارهٔ طراح، اندازهٔ وظیفه همان است ('+b9.w+'×'+b9.h+')');
 ok(!errs.length,'بدون خطای صفحه: '+errs.slice(0,2).join(' | '));
 await b.close();process.exit();
})().catch(e=>{console.log('FAIL exception',e&&e.stack||e);process.exit(1);});
