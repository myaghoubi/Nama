// 1.101.1: طراح مدل فرایند در حالت تمام‌صفحهٔ واقعی (Fullscreen API) — فهرست‌های کشویی (با کادر جستجو) پنل ویژگی‌ها و اعلان‌ها
// باید درون عنصر تمام‌صفحه باز شوند؛ وگرنه بیرون از آن هستند و دیده نمی‌شوند.
const http=require('http'),fs=require('fs'),path=require('path'),{chromium}=require('playwright');
const ROOT=process.env.ROOT||path.resolve(__dirname,'../..'),SHOTS=process.env.SHOTS||require('os').tmpdir();
const MIME={'.js':'text/javascript','.html':'text/html','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.woff2':'font/woff2','.woff':'font/woff'};
const app=http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p==='/')p='/index.html';fs.readFile(path.join(ROOT,p),(e,b)=>{if(e){r.writeHead(404);r.end();}else{r.writeHead(200,{'content-type':MIME[path.extname(p)]||'application/octet-stream'});r.end(b);}});});
const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)process.exitCode=1;};
(async()=>{await new Promise(r=>app.listen(0,r));const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:1400,height:900}});
 await ctx.route('**/fonts.googleapis.com/**',rt=>rt.abort());
 const pg=await ctx.newPage();const errs=[];pg.on('pageerror',e=>errs.push(String(e)));pg.on('dialog',d=>d.accept());
 await pg.goto(`http://localhost:${app.address().port}/`);await pg.evaluate(()=>{localStorage.setItem('fb.sample','1');DB.set('auth',{on:false});});await pg.reload();await pg.waitForFunction(()=>typeof KV_READY!=='undefined'&&KV_READY);
 await pg.evaluate(()=>{installSample();const all=DB.get('processes',[]);const x=all.find(y=>y.id==='smp_leave');x.status='draft';DB.set('processes',all);location.hash='#/process/smp_leave';});
 await pg.waitForFunction(()=>window.__bpEd&&window.__bpEd.get('elementRegistry').filter(e=>e.type==='bpmn:UserTask').length,null,{timeout:20000});await pg.waitForTimeout(500);
 // ورود به تمام‌صفحه با دکمهٔ خود طراح (حرکت کاربر)
 await pg.click('button:has-text("تمام‌صفحه")');await pg.waitForFunction(()=>!!document.fullscreenElement,null,{timeout:5000}).catch(()=>{});
 const fsOn=await pg.evaluate(()=>!!document.fullscreenElement&&document.fullscreenElement.classList.contains('bp-fs'));
 ok(fsOn,'طراح با دکمهٔ «تمام‌صفحه» به حالت تمام‌صفحهٔ واقعی مرورگر رفت');
 await pg.evaluate(()=>{const bp=window.__bpEd,t=bp.get('elementRegistry').filter(e=>e.type==='bpmn:UserTask')[0];bp.get('selection').select(t);});await pg.waitForTimeout(300);
 const sel=await pg.evaluateHandle(()=>[...document.querySelectorAll('.bp-props select')].find(s=>s.options.length>=2&&!s.disabled&&s.offsetParent));
 ok(!!(await sel.asElement()),'پنل ویژگی‌ها در تمام‌صفحه یک فهرست کشویی دارد');
 const bb=await sel.asElement().boundingBox();await pg.mouse.click(bb.x+bb.width/2,bb.y+bb.height/2);await pg.waitForSelector('.selq-pop',{timeout:5000});
 const vis=await pg.evaluate(()=>{const p=document.querySelector('.selq-pop'),f=document.fullscreenElement,r=p.getBoundingClientRect(),hit=document.elementFromPoint(r.left+r.width/2,r.top+Math.min(40,r.height/2));
   return {inside:!!f&&f.contains(p),seen:!!hit&&p.contains(hit),opts:p.querySelectorAll('.selq-opt').length};});
 ok(vis.inside&&vis.seen&&vis.opts>=2,'فهرست کشویی درون عنصر تمام‌صفحه باز می‌شود و دیده می‌شود ('+vis.opts+' گزینه)');
 // انتخاب گزینه کار می‌کند
 const pick=await pg.evaluate(()=>{const p=document.querySelector('.selq-pop');const o=[...p.querySelectorAll('.selq-opt')].find(x=>!x.classList.contains('on')&&!x.classList.contains('dis'));if(!o)return null;const t=o.textContent;o.dispatchEvent(new MouseEvent('mousedown',{bubbles:true}));return t;});
 ok(pick!==null&&!(await pg.$('.selq-pop')),'انتخاب گزینه از فهرست در تمام‌صفحه انجام و فهرست بسته شد');
 // اعلان
 await pg.evaluate(()=>toast('آزمون اعلان'));ok(await pg.evaluate(()=>{const t=document.getElementById('toast');return !!document.fullscreenElement&&document.fullscreenElement.contains(t);}),'اعلان‌ها هم درون عنصر تمام‌صفحه نمایش داده می‌شوند');
 // خروج از تمام‌صفحه: فهرست دوباره در body
 await pg.evaluate(()=>document.exitFullscreen());await pg.waitForTimeout(400);
 const sel2=await pg.evaluateHandle(()=>[...document.querySelectorAll('.bp-props select')].find(s=>s.options.length>=2&&!s.disabled&&s.offsetParent));const bb2=await sel2.asElement().boundingBox();
 await pg.mouse.click(bb2.x+bb2.width/2,bb2.y+bb2.height/2);await pg.waitForSelector('.selq-pop',{timeout:5000});
 ok(await pg.evaluate(()=>document.querySelector('.selq-pop').parentElement===document.body),'بیرون از تمام‌صفحه فهرست مثل قبل در خود صفحه باز می‌شود');
 ok(!errs.length,'بدون خطای صفحه: '+errs.slice(0,2).join(' | '));
 await b.close();process.exit();
})().catch(e=>{console.log('FAIL exception',e&&e.stack||e);process.exit(1);});
