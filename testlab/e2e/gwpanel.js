// دروازه‌های انشعاب/تجمیع داده در طراح (1.28.0): نمادها، پنل‌ها، ذخیرهٔ مدل، بارگذاری دوباره؛ و نبودِ متن «null» در پنل ویژگی‌ها
const http=require('http'),fs=require('fs'),path=require('path'),{chromium}=require('playwright');
const ROOT=process.env.ROOT||path.resolve(__dirname,'../..'),SHOTS=process.env.SHOTS||require('os').tmpdir();
const app=http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p==='/')p='/index.html';fs.readFile(path.join(ROOT,p),(e,b)=>{if(e){r.writeHead(404);r.end();}else{r.writeHead(200,{'content-type':{'.js':'text/javascript','.html':'text/html','.css':'text/css','.xml':'application/xml'}[path.extname(p)]||'application/octet-stream'});r.end(b);}});});
const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)process.exitCode=1;};
(async()=>{await new Promise(r=>app.listen(0,r));const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:1300,height:950}});
 const pg=await ctx.newPage();const errs=[];pg.on('pageerror',e=>errs.push(String(e)));pg.on('dialog',d=>d.accept());
 await pg.goto(`http://localhost:${app.address().port}/`);await pg.evaluate(()=>{localStorage.setItem('fb.sample','1');DB.set('auth',{on:false});});await pg.reload();await pg.waitForTimeout(500);
 await pg.evaluate(()=>{installSample();const all=DB.get('processes',[]);const x=all.find(y=>y.id==='smp_purchase')||all[0];x.status='draft';DB.set('processes',all);window.__pid=x.id;location.hash='#/process/'+x.id;});await pg.waitForTimeout(2500);
 const ids=await pg.evaluate(()=>{const bp=window.__bpEd,ef=bp.get('elementFactory'),md=bp.get('modeling'),root=bp.get('canvas').getRootElement();
   const a=md.createShape(ef.createShape({type:'bpmn:ComplexGateway'}),{x:900,y:500},root),b=md.createShape(ef.createShape({type:'bpmn:ComplexGateway'}),{x:1050,y:500},root);
   md.updateProperties(a,{'fb:kind':'split',name:'انشعاب اقلام'});md.updateProperties(b,{'fb:kind':'join',name:'تجمیع اقلام'});return [a.id,b.id];});
 await pg.waitForTimeout(500);
 const sym=await pg.evaluate(ids=>ids.map(id=>{const g=document.querySelector(`[data-element-id="${id}"] .djs-visual`);return [...g.querySelectorAll('path')].map(p=>p.getAttribute('d')).join('|');}),ids);
 ok(sym[0].includes('M')&&sym[1].includes('M')&&sym[0]!==sym[1],'split/join custom symbols rendered and different: '+sym.map(s=>s.slice(0,40)).join(' / '));
 // پنل انشعاب
 await pg.evaluate(id=>{const bp=window.__bpEd;bp.get('selection').select(bp.get('elementRegistry').get(id));},ids[0]);await pg.waitForTimeout(500);
 let txt=await pg.textContent('#app');ok(/فیلد تفکیک \(زیرفرم، Lookup یا فیلد چندمقداری\)/.test(txt)&&/تعداد ثابت نسخه‌ها/.test(txt),'split panel shows subform field and fixed-count option');
 await pg.locator('.field:has(.lbl:text-matches("تعداد ثابت")) input').fill('3');await pg.locator('.field:has(.lbl:text-matches("تعداد ثابت")) input').dispatchEvent('change');await pg.waitForTimeout(500);
 await pg.evaluate(id=>{const bp=window.__bpEd;bp.get('selection').select(bp.get('elementRegistry').get(id));},ids[1]);await pg.waitForTimeout(500);
 txt=await pg.textContent('#app');ok(!/\bnull\b/.test(await pg.textContent('.bp-props'))&&/کپی‌هایی که تجمیع می‌شوند/.test(txt)&&/تجمیع جزئی/.test(txt),'join panel intact');
 await pg.waitForTimeout(1500);
 const nd=await pg.evaluate(ids=>{const p=DB.get('processes',[]).find(x=>x.id===window.__pid);const N=(p.draft||p).nodes;return ids.map(id=>N.find(n=>n.id===id));},ids);
 ok(nd[0]&&nd[0].type==='dsplit'&&nd[0].count===3&&nd[1]&&nd[1].type==='djoin'&&nd[1].scope==='same','model: dsplit(count=3) / djoin(same) saved');
 // دوباره باز کردن: نمادها پس از بارگذاری XML
 await pg.evaluate(()=>{location.hash='#/cases';});await pg.waitForTimeout(500);await pg.evaluate(()=>{location.hash='#/process/'+window.__pid;});await pg.waitForTimeout(2500);
 const sym2=await pg.evaluate(ids=>ids.map(id=>{const g=document.querySelector(`[data-element-id="${id}"] .djs-visual`);return g?[...g.querySelectorAll('path')].map(p=>p.getAttribute('d')).join('|'):null;}),ids);
 ok(sym2[0]===sym[0]&&sym2[1]===sym[1],'symbols identical after reload');
 // پنل‌های دیگر: متن null نباشد
 for(const ty of ['bpmn:ServiceTask','bpmn:ScriptTask','bpmn:ParallelGateway','bpmn:CallActivity','bpmn:UserTask']){
   await pg.evaluate(ty=>{const bp=window.__bpEd,ef=bp.get('elementFactory'),md=bp.get('modeling'),root=bp.get('canvas').getRootElement();const e=md.createShape(ef.createShape({type:ty}),{x:700,y:650},root);bp.get('selection').select(e);},ty);await pg.waitForTimeout(400);
   ok(!/\bnull\b/.test(await pg.textContent('.bp-props')),'no "null" text in the '+ty+' panel');}
 console.log('errs',errs);ok(!errs.length,'no page errors');await b.close();app.close();})();
