// فرایند: مهلت (SLA) در طراح، سررسید، یادآوری و ارجاع با پیام بله، جانشین، نشان دیرکرد و صفحهٔ تحلیل فرایندها
const http=require('http'),fs=require('fs'),path=require('path'),{chromium}=require('playwright');
const ROOT=process.env.ROOT||path.resolve(__dirname,'../..'),LANG=process.env.LANG2||'fa',SHOTS=process.env.SHOTS||require('os').tmpdir();
const app=http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p==='/')p='/index.html';fs.readFile(path.join(ROOT,p),(e,b)=>{if(e){r.writeHead(404);r.end();}else{r.writeHead(200,{'content-type':{'.js':'text/javascript','.html':'text/html','.css':'text/css','.xml':'application/xml'}[path.extname(p)]||'application/octet-stream'});r.end(b);}});});
const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)process.exitCode=1;};
(async()=>{await new Promise(r=>app.listen(0,r));const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:1300,height:950}});
 const sent=[];await ctx.route(/tapi\.bale\.ai\/|\/functions\/v1\/bale-relay\//,async r=>{const body=Object.fromEntries(new URLSearchParams(r.request().postData()||''));sent.push(body);await r.fulfill({status:200,contentType:'application/json',body:JSON.stringify({ok:true,result:{message_id:1}})});});
 const pg=await ctx.newPage();const errs=[];pg.on('pageerror',e=>errs.push(String(e)));pg.on('dialog',d=>d.accept());
 await pg.goto(`http://localhost:${app.address().port}/`);await pg.evaluate(l=>{localStorage.setItem('fb.sample','1');DB.set('auth',{on:false});localStorage.setItem('fbx.lang',l);},LANG);await pg.reload();await pg.waitForTimeout(500);
 await pg.evaluate(()=>{
   DB.set('roles',[{id:'r1',name:'کارشناس',perms:['records','process']},{id:'r2',name:'مدیر',perms:['records','process']}]);
   DB.set('users',[{id:'u1',name:'علی',username:'ali',roles:['کارشناس'],active:true,bale:'111'},{id:'u2',name:'سارا',username:'sara',roles:['کارشناس'],active:true,bale:'222'},{id:'m1',name:'مدیر بخش',username:'boss',roles:['مدیر'],active:true,bale:'999'}]);
   DB.set('bale',{enabled:true,token:'T:K'});
   const f={id:'fq',title:'بررسی',fields:[{id:'ok',label:'نظر',type:'text'}]};Store.forms=[...Store.forms,f];
   DB.set('processes',[{id:'pq',name:'درخواست آزمون',status:'active',version:1,nodes:[{id:'s',type:'start'},{id:'t1',type:'task',label:'بررسی کارشناس',formId:'fq',roles:['کارشناس'],assign:'',sla:2,escH:1,escRole:'مدیر'},{id:'e',type:'end'}],edges:[{id:'a',from:'s',to:'t1'},{id:'b',from:'t1',to:'e'}]}]);});
 // ۱) ایجاد وظیفه ⇒ مهلت و پیام وظیفهٔ تازه به هر دو کارشناس
 const c1=await pg.evaluate(()=>{const c=startCase(DB.get('processes',[])[0],userById('u1'));return c.id;});await pg.waitForTimeout(500);
 let t=await pg.evaluate(id=>casesAll().find(c=>c.id===id).tasks[0],c1);
 ok(t.due&&Math.abs(t.due-t.createdAt-2*36e5)<5000,'task due = created + 2h');
 ok(sent.filter(x=>/وظیفهٔ تازه/.test(x.text)).map(x=>x.chat_id).sort().join()==='111,222','new-task message to both role users');
 // ۲) گذشت ۲ ساعت ⇒ یادآوری یک‌باره
 sent.length=0;await pg.evaluate(()=>slaTick(Date.now()+2.1*36e5));await pg.waitForTimeout(400);
 t=await pg.evaluate(id=>casesAll().find(c=>c.id===id).tasks[0],c1);
 ok(t.remAt&&sent.filter(x=>/مهلت وظیفه گذشت/.test(x.text)).length===2,'overdue reminder sent once to responsible users');
 await pg.evaluate(()=>slaTick(Date.now()+2.2*36e5));await pg.waitForTimeout(300);ok(sent.length===2,'reminder not repeated');
 // ۳) یک ساعت دیرکرد ⇒ ارجاع به «مدیر»
 sent.length=0;await pg.evaluate(()=>slaTick(Date.now()+3.2*36e5));await pg.waitForTimeout(400);
 t=await pg.evaluate(id=>casesAll().find(c=>c.id===id).tasks[0],c1);
 ok(t.escAt&&sent.length===1&&sent[0].chat_id==='999'&&/ارجاع/.test(sent[0].text)&&/دیرکرد/.test(sent[0].text),'escalation message to manager role');
 const hist=await pg.evaluate(id=>casesAll().find(c=>c.id===id).history.map(h=>h.text||h.msg||'').join(' | '),c1);ok(/ارجاع شد/.test(hist)&&/یادآوری شد/.test(hist),'case history records reminder and escalation');
 // ۴) نشان دیرکرد در کارتابل (تاریخ سررسید را به گذشته می‌بریم)
 await pg.evaluate(id=>{const cs=DB.get('cases',[]);const c=cs.find(x=>x.id===id);c.tasks[0].due=Date.now()-5*36e5;DB.set('cases',cs);try{sessionStorage.setItem('fb.actAs','u1');}catch{}location.hash='#/cases/pool';},c1);await pg.waitForTimeout(800);
 ok(await pg.locator('.due-late').count()>=1,'overdue badge in pool');await pg.screenshot({path:SHOTS+`/sla_pool_${LANG}.png`});
 // ۵) جانشین: سارا غایب، جانشین علی
 await pg.evaluate(()=>{const us=DB.get('users',[]);Object.assign(us.find(u=>u.id==='u2'),{away:true,sub:'u1'});DB.set('users',us);
   const ps=DB.get('processes',[]);ps[0].nodes[1].assign='initiator';DB.set('processes',ps);});
 const c2=await pg.evaluate(()=>startCase(DB.get('processes',[])[0],userById('u2')).id);
 const t2=await pg.evaluate(id=>casesAll().find(c=>c.id===id).tasks[0],c2);
 ok(t2.assignee==='u1','task of away user goes to substitute');
 const can=await pg.evaluate(()=>{const t={assignee:'u2',roles:[],status:'open'};return [canAct(t,userById('u1')),canAct(t,userById('m1'))];});ok(can[0]&&!can[1],'substitute can act on away user\'s task');
 // ۶) طراح فرایند: فیلد مهلت در پنل ویژگی‌های وظیفه
 await pg.evaluate(()=>{const ps=DB.get('processes',[]);DB.set('processes',ps);installSample();const s=DB.get('processes',[]).find(x=>x.id!=='pq'&&x.nodes.some(n=>n.type==='task'));window.__pdId=s.id;const all=DB.get('processes',[]);const x=all.find(y=>y.id===s.id);x.status='draft';DB.set('processes',all);location.hash='#/process/'+s.id;});
 await pg.waitForTimeout(2500);
 const hasTask=await pg.evaluate(()=>!!document.querySelector('.djs-element[data-element-id] .djs-visual rect'));
 let designerOk=false;
 if(hasTask){const id=await pg.evaluate(()=>{const e=[...document.querySelectorAll('.djs-shape')].find(x=>x.querySelector('.djs-visual rect[rx]'));return e&&e.getAttribute('data-element-id');});
   if(id){await pg.evaluate(id=>{const bp=window.__bpEd,el=bp.get('elementRegistry').get(id);bp.get('selection').select(el);},id);await pg.waitForTimeout(600);designerOk=await pg.locator('.field .lbl',{hasText:LANG==='fa'?'مهلت انجام (SLA)':'Due time (SLA)'}).count()>0;}}
 let slaVal=designerOk?await pg.evaluate(()=>{const f=[...document.querySelectorAll('.field')].find(x=>/SLA/.test(x.textContent));return f&&f.querySelector('input').value;}):null;
 console.log('designer task present:',hasTask,'sla field:',designerOk,slaVal);ok(designerOk&&slaVal==='','designer shows (empty) SLA field for a task');
 if(designerOk){const inp=pg.locator('.field',{hasText:'SLA'}).locator('input').first();await inp.fill('5');await inp.dispatchEvent('change');await pg.waitForTimeout(1500);
   const n=await pg.evaluate(()=>{const p=DB.get('processes',[]).find(x=>x.id===window.__pdId);const t=(p.draft||p).nodes.find(x=>x.type==='task');return t&&t.sla;});console.log('saved sla',n);ok(n===5,'SLA edited in designer is saved to the model');}
 await pg.screenshot({path:SHOTS+`/sla_designer_${LANG}.png`});
 // ۷) تحلیل فرایندها
 await pg.evaluate(id=>{const cs=DB.get('cases',[]);const c=cs.find(x=>x.id===id);c.tasks[0].status='done';c.tasks[0].doneAt=c.tasks[0].createdAt+3*36e5;c.status='done';c.finishedAt=c.startedAt+4*36e5;DB.set('cases',cs);location.hash='#/pstats';},c1);
 await pg.waitForTimeout(1500);
 const ps=await pg.evaluate(()=>({cards:document.querySelectorAll('.ps-card').length,kpis:[...document.querySelectorAll('.ps-card .ps-kpi b')].map(x=>x.textContent),rows:document.querySelectorAll('.ps-tbl tbody tr').length,chart:!!document.querySelector('.ps-card .cjs')}));
 console.log(JSON.stringify(ps));ok(ps.cards===1&&ps.rows===1&&ps.chart,'process analytics card with step table and chart');
 await pg.screenshot({path:SHOTS+`/pstats_${LANG}.png`,fullPage:true});
 console.log('errs',errs);ok(!errs.length,'no page errors');await b.close();app.close();})();
