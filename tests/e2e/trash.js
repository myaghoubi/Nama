// سطل بازیافت (حذف، بازگردانی از اعلان و از صفحه، پاک‌سازی ۳۰ روزه با فایل پیوست) و تاریخچهٔ تغییرات رکورد
const http=require('http'),fs=require('fs'),path=require('path'),{chromium}=require('playwright');
const ROOT=process.env.ROOT||path.resolve(__dirname,'../..'),LANG=process.env.LANG2||'fa',SHOTS=process.env.SHOTS||require('os').tmpdir();
const app=http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p==='/')p='/index.html';fs.readFile(path.join(ROOT,p),(e,b)=>{if(e){r.writeHead(404);r.end();}else{r.writeHead(200,{'content-type':{'.js':'text/javascript','.html':'text/html','.css':'text/css'}[path.extname(p)]||'application/octet-stream'});r.end(b);}});});
const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)process.exitCode=1;};
const T=(fa,en)=>LANG==='fa'?fa:en;
(async()=>{await new Promise(r=>app.listen(0,r));const b=await chromium.launch();const pg=await (await b.newContext({viewport:{width:1200,height:900}})).newPage();const errs=[];pg.on('pageerror',e=>errs.push(String(e)));pg.on('dialog',d=>d.accept());
 await pg.goto(`http://localhost:${app.address().port}/`);await pg.evaluate(l=>{localStorage.setItem('fb.sample','1');DB.set('auth',{on:false});localStorage.setItem('fbx.lang',l);},LANG);await pg.reload();await pg.waitForTimeout(500);
 await pg.evaluate(async()=>{await TRK.clear();
   const f={id:'ft',title:'تجهیزات',fields:[{id:'name',label:'نام',type:'text'},{id:'qty',label:'تعداد',type:'number'},{id:'att',label:'پیوست',type:'file'}]};Store.forms=[...Store.forms,f];
   const R=Store.records;R.ft=[1,2,3,4].map(i=>({id:'t'+i,createdAt:Date.now()-i*1000,data:{name:'قلم '+i,qty:i,att:i===1?[{id:'fileabc123',name:'a.txt',type:'text/plain',size:3}]:[]}}));Store.records=R;
   await FS.put({id:'fileabc123',name:'a.txt',type:'text/plain',size:3,blob:new Blob(['abc'])});
   location.hash='#/records/ft';});
 await pg.waitForTimeout(800);
 const nrec=()=>pg.evaluate(()=>recordsOf('ft').length);
 // ۱) حذف تکی ⇒ اعلان «بازگردانی»
 await pg.locator('details.rec').first().click();await pg.locator('details.rec[open] button.btn.danger').first().click();await pg.waitForTimeout(300);
 await pg.locator('dialog[open] .dlg-foot .btn.danger').click();await pg.waitForTimeout(800);
 ok(await nrec()===3,'record deleted');
 ok(await pg.locator('#toast.show .toast-undo').count()===1,'undo toast shown');
 await pg.screenshot({path:SHOTS+`/trash_toast_${LANG}.png`});
 await pg.locator('#toast .toast-undo').click();await pg.waitForTimeout(800);
 ok(await nrec()===4,'undo from toast restores record');
 ok(await pg.evaluate(async()=>(await TRK.all()).length===0),'restored entry removed from trash');
 // ۲) حذف جمعی ۲ رکورد، سپس حذف آبشاری فرم
 await pg.evaluate(()=>delDialog({area:'forms',need:2,leg:['records'],type:'records',fid:'ft',bulk:true,title:'حذف جمعی رکوردها',items:recordsOf('ft').map(r=>({id:r.id,label:r.data.name})),onDone:()=>route()}));await pg.waitForTimeout(300);
 for(const n of ['قلم 2','قلم 3'])await pg.locator('.del-it',{hasText:n}).locator('input').check();
 await pg.locator('dialog[open] .dlg-foot .btn.danger').click();await pg.waitForTimeout(700);ok(await nrec()===2,'bulk delete of 2 records');
 await pg.evaluate(()=>delDialog({area:'forms',need:3,type:'forms',title:'حذف فرم',items:[{id:'ft',label:'تجهیزات'}],onDone:()=>route()}));await pg.waitForTimeout(300);
 await pg.locator('.del-modes label').last().click();await pg.waitForTimeout(200);await pg.locator('dialog[open] .dlg-foot .btn.danger').click();await pg.waitForTimeout(800);
 ok(await pg.evaluate(()=>!getForm('ft')),'form deleted (cascade)');
 const ents=await pg.evaluate(async()=>(await TRK.all()).map(e=>({t:e.title,c:trCounts(e.diff)})));console.log(JSON.stringify(ents));ok(ents.length===2,'two trash entries');
 // ۳) صفحهٔ سطل بازیافت
 await pg.evaluate(()=>location.hash='#/trash');await pg.waitForTimeout(900);
 ok(await pg.locator('.tr-item').count()===2,'trash page lists entries');
 ok(await pg.evaluate(()=>!!document.querySelector('#drawer a[href="#/trash"]')),'trash in menu');
 await pg.screenshot({path:SHOTS+`/trash_page_${LANG}.png`});
 // بازگردانی فرم (جدیدتر اول)
 await pg.locator('.tr-item',{hasText:T('حذف فرم','Delete form')}).locator('button.primary').click();await pg.waitForTimeout(900);
 ok(await pg.evaluate(()=>!!getForm('ft')&&recordsOf('ft').length===2),'form + its 2 records restored');
 await pg.evaluate(()=>location.hash='#/trash');await pg.waitForTimeout(700);
 await pg.locator('.tr-item').first().locator('button.primary').click();await pg.waitForTimeout(800);
 ok(await nrec()===4,'bulk-deleted records restored');
 // ۴) بازگردانی دوباره‌ای که با دادهٔ موجود برخورد دارد نادیده گرفته می‌شود
 const sk=await pg.evaluate(()=>{const e={title:'x',diff:{records:{rem:[['ft/t1',{id:'t1',data:{name:'تکراری'}}]],chg:[]}}};return trRestore(e);});
 ok(sk.ok===0&&sk.skip===1&&await pg.evaluate(()=>recordsOf('ft').find(r=>r.id==='t1').data.name==='قلم 1'),'restore never overwrites existing data');
 // ۵) پاک‌سازی پس از ۳۰ روز همراه فایل پیوست
 await pg.evaluate(()=>delDialog({area:'forms',need:2,leg:['records'],type:'records',fid:'ft',title:'حذف رکورد',items:[{id:'t1',label:'قلم 1'}],onDone:()=>route()}));await pg.waitForTimeout(300);
 await pg.locator('dialog[open] .dlg-foot .btn.danger').click();await pg.waitForTimeout(700);
 const pr=await pg.evaluate(async()=>{const a=await TRK.all();for(const e of a){e.at=Date.now()-31*864e5;await TRK.put(e);}const before=!!(await FS.get('fileabc123'));const n=await trPurge();return {before,n,after:!!(await FS.get('fileabc123')),left:(await TRK.all()).length};});
 console.log(pr);ok(pr.before&&pr.n===1&&!pr.after&&pr.left===0,'30-day purge removes entry and its attachment');
 // ۶) gcFiles فایل‌های رکوردهای داخل سطل را نگه می‌دارد
 const gc=await pg.evaluate(async()=>{await FS.put({id:'filekeep999',name:'k.txt',type:'text/plain',size:1,at:Date.now()-5*864e5,blob:new Blob(['k'])});
   const R=Store.records;R.ft.push({id:'t9',createdAt:Date.now(),data:{name:'قلم 9',att:[{id:'filekeep999',name:'k.txt',type:'text/plain',size:1}]}});Store.records=R;
   const snap=trSnap();R.ft=R.ft.filter(r=>r.id!=='t9');Store.records=R;await trAdd('آزمون',['قلم 9'],false,trDiff(snap,trSnap()));await gcFiles();return !!(await FS.get('filekeep999'));});
 ok(gc,'gcFiles keeps attachments of trashed records');
 // ۷) تاریخچهٔ تغییرات رکورد
 await pg.evaluate(()=>location.hash='#/fill/ft/t2');await pg.waitForTimeout(700);
 await pg.fill('input[type=number]','25');await pg.locator('.btn.primary',{hasText:T('ذخیرهٔ تغییرات','Save changes')}).click();await pg.waitForTimeout(700);
 const hist=await pg.evaluate(()=>recordsOf('ft').find(r=>r.id==='t2').hist);console.log(JSON.stringify(hist));
 ok(hist&&hist.length===1&&hist[0].ch.length===1&&hist[0].ch[0][0]==='qty'&&hist[0].ch[0][1]==='2'&&hist[0].ch[0][2]==='25','field change recorded in history');
 await pg.evaluate(()=>location.hash='#/fill/ft/t2');await pg.waitForTimeout(600);await pg.locator('.btn.primary',{hasText:T('ذخیرهٔ تغییرات','Save changes')}).click();await pg.waitForTimeout(600);
 ok(await pg.evaluate(()=>recordsOf('ft').find(r=>r.id==='t2').hist.length===1),'saving without changes adds no history');
 await pg.locator('details.rec',{hasText:'قلم 2'}).click();await pg.locator('details.rec[open] .rec-hist summary').click();await pg.waitForTimeout(200);
 ok(await pg.locator('details.rec[open] .rec-hist li').count()===1,'history shown on records page');
 await pg.locator('details.rec[open]').screenshot({path:SHOTS+`/rec_hist_${LANG}.png`});
 console.log('errs',errs);ok(!errs.length,'no page errors');await b.close();app.close();})();
