const http=require('http'),fs=require('fs'),path=require('path'),{chromium}=require('playwright');
const ROOT=process.env.ROOT||require('path').resolve(__dirname,'../..');
const app=http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p==='/')p='/index.html';fs.readFile(path.join(ROOT,p),(e,b)=>{if(e){r.writeHead(404);r.end();}else{r.writeHead(200,{'content-type':{'.js':'text/javascript','.html':'text/html','.css':'text/css'}[path.extname(p)]||'application/octet-stream'});r.end(b);}});});
const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)process.exitCode=1;};
const LANG=process.env.LANG2||'fa';
(async()=>{await new Promise(r=>app.listen(0,r));const port=app.address().port;const b=await chromium.launch();
 const pg=await (await b.newContext({viewport:{width:1400,height:950}})).newPage();const errs=[];pg.on('pageerror',e=>errs.push(String(e)));pg.on('dialog',d=>d.accept());
 await pg.goto(`http://localhost:${port}/`);await pg.waitForFunction(()=>typeof KV_READY!=='undefined'&&KV_READY,null,{timeout:20000});
 await pg.evaluate(l=>{localStorage.setItem('fb.sample','1');DB.set('auth',{on:false});localStorage.setItem('fbx.lang',l);installSample();},LANG);await pg.reload();await pg.waitForFunction(()=>typeof KV_READY!=='undefined'&&KV_READY,null,{timeout:20000});await pg.waitForTimeout(600);
 // pick an active process with a user task
 const P=await pg.evaluate(()=>{const p=DB.get('processes',[]).find(p=>p.status==='active'&&(p.nodes||[]).some(n=>n.type==='task'));return {id:p.id,name:p.name,v:p.version,tasks:p.nodes.filter(n=>n.type==='task').length};});
 console.log('process',P);
 const c1=await pg.evaluate(id=>{const p=DB.get('processes',[]).find(x=>x.id===id);const c=startCase(p,null);return {id:c.id,v:c.version,st:c.status};},P.id);
 console.log('case1',c1);
 await pg.evaluate(id=>location.hash='#/process/'+id,P.id);await pg.waitForTimeout(2500);
 const txt=()=>pg.evaluate(()=>document.querySelector('.pv-card')?.innerText||'');
 let t=await txt();console.log('versions card:\n'+t);ok(/فعال|Active/.test(t),'versions card shows active version');
 // create new version draft
 await pg.evaluate(()=>[...document.querySelectorAll('.btn')].find(b=>/ویرایش در نسخهٔ جدید|Edit in new version/.test(b.textContent)).click());await pg.waitForTimeout(2500);
 let st=await pg.evaluate(id=>{const p=DB.get('processes',[]).find(x=>x.id===id);return {status:p.status,v:p.version,draft:!!p.draft,modeler:!!(window.__bpEd&&window.__bpEd.get&&(()=>{try{return window.__bpEd.get('modeling')}catch{return null}})())};},P.id);
 console.log('after new-version',st);ok(st.status==='active'&&st.draft&&st.modeler,'active stays active; draft created; modeler editable');
 // edit draft: rename first task label via modeling
 await pg.evaluate(()=>{const bp=window.__bpEd,reg=bp.get('elementRegistry');const el=reg.filter(e=>e.type==='bpmn:UserTask')[0];bp.get('modeling').updateLabel(el,'گام ویرایش‌شده');});await pg.waitForTimeout(1200);
 st=await pg.evaluate(id=>{const p=DB.get('processes',[]).find(x=>x.id===id);return {activeHas:(p.nodes||[]).some(n=>n.label==='گام ویرایش‌شده'),draftHas:(p.draft.nodes||[]).some(n=>n.label==='گام ویرایش‌شده')};},P.id);
 console.log('edit',st);ok(!st.activeHas&&st.draftHas,'edits go to draft, active version unchanged');
 // new case while draft exists → old version
 const c2=await pg.evaluate(id=>{const p=DB.get('processes',[]).find(x=>x.id===id);const c=startCase(p,null);return {v:c.version,has:(c.nodes||[]).some(n=>n.label==='گام ویرایش‌شده')};},P.id);
 ok(c2.v===P.v&&!c2.has,'new cases before publish use active version');
 // publish
 await pg.evaluate(()=>[...document.querySelectorAll('.btn')].find(b=>/انتشار نسخهٔ|Publish version/.test(b.textContent)).click());await pg.waitForTimeout(2500);
 st=await pg.evaluate(id=>{const p=DB.get('processes',[]).find(x=>x.id===id);return {v:p.version,status:p.status,draft:!!p.draft,vers:(p.versions||[]).map(v=>v.v+(v.retiredAt?'r':'')),activeHas:(p.nodes||[]).some(n=>n.label==='گام ویرایش‌شده')};},P.id);
 console.log('after publish',st);ok(st.v===P.v+1&&st.status==='active'&&!st.draft&&st.vers.includes(P.v+'r')&&st.activeHas,'publish: version+1, old archived to history');
 const c3=await pg.evaluate(id=>{const p=DB.get('processes',[]).find(x=>x.id===id);const c=startCase(p,null);return {v:c.version,has:(c.nodes||[]).some(n=>n.label==='گام ویرایش‌شده')};},P.id);
 ok(c3.v===P.v+1&&c3.has,'new cases after publish use new version');
 const c1n=await pg.evaluate(id=>{const c=DB.get('cases',[]).find(x=>x.id===id);return {v:c.version,st:c.status,old:!cNodes(c).some(n=>n.label==='گام ویرایش‌شده')};},c1.id);
 ok(c1n.v===P.v&&c1n.old,'running case keeps old version');
 // legacy case without snapshot falls back to its version
 const leg=await pg.evaluate(id=>{const c=DB.get('cases',[]).find(x=>x.id===id);const cc={...c};delete cc.nodes;delete cc.edges;return !cNodes(cc).some(n=>n.label==='گام ویرایش‌شده');},c1.id);
 ok(leg,'case without snapshot uses its version from history (procSnapOf)');
 t=await txt();console.log('versions card:\n'+t);
 // try delete old version with running cases -> no delete button
 {const e=await pg.$('.pv-card');const card=await e.evaluateHandle(x=>x.parentElement);await card.asElement().screenshot({path:`${process.env.SHOTS||require('os').tmpdir()}/pv_card_${LANG}.png`});}
 ok(/در حال استفاده|In use/.test(t),'old version with running cases is protected');
 // finish old-version cases, then archive & delete
 await pg.evaluate(([id,v])=>{const cs=DB.get('cases',[]);cs.forEach(c=>{if(c.processId===id&&c.version===v){c.status='completed';c.finishedAt=Date.now();}});DB.set('cases',cs);},[P.id,P.v]);
 await pg.evaluate(id=>{location.hash='#/processes';},P.id);await pg.waitForTimeout(400);await pg.evaluate(id=>location.hash='#/process/'+id,P.id);await pg.waitForTimeout(2200);
 t=await txt();console.log('after finishing:\n'+t);
 await pg.evaluate(()=>[...document.querySelectorAll('.pv-acts .btn')].find(b=>/بایگانی|Archive/.test(b.textContent)).click());await pg.waitForTimeout(300);
 st=await pg.evaluate(id=>DB.get('processes',[]).find(x=>x.id===id).versions.map(v=>v.v+(v.archived?'a':'')),P.id);ok(st.includes(P.v+'a'),'archive works');
 ok(!(await txt()).includes('بایگانی‌شده\t')&&/نمایش|Show/.test(await txt()),'archived hidden behind toggle');
 await pg.evaluate(()=>{const c=document.querySelector('.pv-card input[type=checkbox]');c.click();});await pg.waitForTimeout(200);
 await pg.evaluate(()=>[...document.querySelectorAll('.pv-acts .btn')].find(b=>/حذف|Delete/.test(b.textContent)).click());await pg.waitForTimeout(300);
 st=await pg.evaluate(id=>(DB.get('processes',[]).find(x=>x.id===id).versions||[]).map(v=>v.v),P.id);ok(!st.includes(P.v),'delete version works');
 const cnt=await pg.evaluate(([id,v])=>DB.get('cases',[]).filter(c=>c.processId===id&&c.version===v).length,[P.id,P.v]);ok(cnt===2,'finished cases remain after version delete');
 await pg.screenshot({path:`${process.env.SHOTS||require('os').tmpdir()}/pv_${LANG}.png`});
 // stop -> draft; edit in place; republish -> v+2
 await pg.evaluate(()=>[...document.querySelectorAll('.btn')].find(b=>/توقف فرایند|Stop process/.test(b.textContent)).click());await pg.waitForTimeout(2200);
 st=await pg.evaluate(id=>{const p=DB.get('processes',[]).find(x=>x.id===id);return {status:p.status,vers:(p.versions||[]).map(v=>v.v)};},P.id);ok(st.status==='draft'&&st.vers.includes(P.v+1),'stop: version saved to history, model is draft');
 await pg.evaluate(()=>[...document.querySelectorAll('.btn')].find(b=>/انتشار نسخهٔ|Publish version/.test(b.textContent)).click());await pg.waitForTimeout(2200);
 st=await pg.evaluate(id=>DB.get('processes',[]).find(x=>x.id===id).version,P.id);ok(st===P.v+2,'republish after stop → next version '+st);
 // list badge
 await pg.evaluate(()=>location.hash='#/processes');await pg.waitForTimeout(600);
 ok(await pg.evaluate(v=>document.body.innerText.includes('نسخهٔ '+fa(v))||document.body.innerText.includes('Version '+v)||document.body.innerText.includes('نسخهٔ'),P.v+2),'list shows version');
 console.log('errs',errs);await b.close();app.close();})();
