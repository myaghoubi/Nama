// انبارهٔ IndexedDB: انتقال از localStorage، ماندگاری پس از بارگذاری دوباره، دادهٔ بزرگ‌تر از سقف localStorage، هماهنگی تب‌ها و حالت بدون IndexedDB
const http=require('http'),fs=require('fs'),path=require('path'),{chromium}=require('playwright');
const ROOT=process.env.ROOT||path.resolve(__dirname,'../..');
const app=http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p==='/')p='/index.html';fs.readFile(path.join(ROOT,p),(e,b)=>{if(e){r.writeHead(404);r.end();}else{r.writeHead(200,{'content-type':{'.js':'text/javascript','.html':'text/html','.css':'text/css'}[path.extname(p)]||'application/octet-stream'});r.end(b);}});});
const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)process.exitCode=1;};
(async()=>{await new Promise(r=>app.listen(0,r));const url=`http://localhost:${app.address().port}/`;const b=await chromium.launch();
 const ctx=await b.newContext({viewport:{width:1200,height:900}});const pg=await ctx.newPage();const errs=[];pg.on('pageerror',e=>errs.push(String(e)));
 // ۱) وضعیت «نسخهٔ قدیمی»: داده در localStorage (یکی فشرده با LZ)
 await pg.goto(url);await pg.waitForTimeout(400);
 await pg.evaluate(async()=>{await new Promise(r=>{const q=indexedDB.deleteDatabase('fbdata');q.onsuccess=q.onerror=q.onblocked=()=>r();});
   localStorage.clear();localStorage.setItem('fb.sample','1');
   localStorage.setItem('fb.forms',JSON.stringify([{id:'old',title:'فرم قدیمی',fields:[{id:'a',label:'الف',type:'text'}]}]));
   const big={old:Array.from({length:3000},(_,i)=>({id:'r'+i,createdAt:1,data:{a:'مقدار '+i}}))};localStorage.setItem('fb.records',LZ_TAG+lzPack(JSON.stringify(big)));});
 const pg2=await ctx.newPage();pg2.on('pageerror',e=>errs.push(String(e)));await pg.close();
 await pg2.goto(url);await pg2.waitForTimeout(1200);
 let st=await pg2.evaluate(async()=>({on:KV_ON,forms:Store.forms.map(f=>f.title),recs:(Store.records.old||[]).length,lsForms:localStorage.getItem('fb.forms'),lsRecs:localStorage.getItem('fb.records'),
   idb:await kvTx('readonly',s=>s.getAllKeys())}));
 console.log(JSON.stringify({...st,idb:st.idb}));
 ok(st.on&&st.forms[0]==='فرم قدیمی'&&st.recs===3000,'data migrated from localStorage (incl. compressed) and readable');
 ok(st.lsForms===null&&st.lsRecs===null&&st.idb.includes('fb.forms')&&st.idb.includes('fb.records/old')&&!st.idb.includes('fb.records'),'moved keys removed from localStorage and stored in IndexedDB');
 // ۲) دادهٔ بزرگ‌تر از سقف localStorage
 const big=await pg2.evaluate(async()=>{const R=Store.records;R.old=Array.from({length:20000},(_,i)=>({id:'b'+i,createdAt:1,data:{a:'x'.repeat(400)+i}}));let err=null;try{Store.records=R;}catch(e){err=e.message;}
   await new Promise(r=>setTimeout(r,1500));return {err,len:JSON.stringify(R).length,pend:KV_PEND};});
 console.log(big);ok(!big.err&&big.len>8e6,'saved ~'+(big.len/1e6).toFixed(1)+'M chars (beyond localStorage quota)');
 await pg2.reload();await pg2.waitForTimeout(1500);
 ok(await pg2.evaluate(()=>(Store.records.old||[]).length===20000),'large data persists after reload');
 // ۲ب) نوشتن و بارگذاری دوبارهٔ فوری (پیش از پایان تراکنش) ⇒ از طریق WAL حفظ می‌شود
 for(let i=0;i<3;i++){await pg2.evaluate(i=>{Store.forms=[...Store.forms,{id:'wal'+i,title:'w',fields:[]}];},i);await pg2.reload();await pg2.waitForTimeout(700);}
 ok(await pg2.evaluate(()=>['wal0','wal1','wal2'].every(id=>Store.forms.some(f=>f.id===id))&&!Object.keys(localStorage).some(k=>k.startsWith('fbwal.'))),'writes survive an immediate reload (WAL applied and cleared)');
 // ۳) هماهنگی دو تب
 const pg3=await ctx.newPage();await pg3.goto(url);await pg3.waitForTimeout(1200);
 await pg2.evaluate(()=>{Store.forms=[...Store.forms,{id:'nw',title:'از تب دیگر',fields:[]}];});await pg3.waitForTimeout(800);
 ok(await pg3.evaluate(()=>Store.forms.some(f=>f.id==='nw')),'other tab sees the change (BroadcastChannel)');
 // ۴) پاک کردن همهٔ داده‌ها
 await pg3.evaluate(()=>{BACKUP_KEYS.concat('meta','syscustom','tgsessions','supabase','fsyncUp').forEach(k=>lsDel('fb.'+k));});await pg3.waitForTimeout(500);
 ok(await pg3.evaluate(async()=>!(await kvTx('readonly',s=>s.getAllKeys())).includes('fb.forms')),'lsDel removes from IndexedDB');
 // ۵) مرورگر بدون IndexedDB ⇒ localStorage
 const ctx2=await b.newContext();await ctx2.addInitScript(()=>{try{Object.defineProperty(window,'indexedDB',{value:undefined,configurable:true});}catch{}});
 const p4=await ctx2.newPage();p4.on('pageerror',e=>errs.push(String(e)));await p4.goto(url);await p4.evaluate(()=>localStorage.setItem('fb.sample','1'));await p4.reload();await p4.waitForTimeout(1000);
 const fb=await p4.evaluate(()=>{Store.forms=[{id:'z',title:'بدون IDB',fields:[]}];return {on:KV_ON,ready:KV_READY,ls:!!localStorage.getItem('fb.forms')};});
 ok(!fb.on&&fb.ready&&fb.ls,'falls back to localStorage without IndexedDB');
 ok(await p4.evaluate(()=>!/خطایی رخ داد/.test(document.body.innerText)),'app works in fallback mode');
 console.log('errs',errs);ok(!errs.filter(e=>!/indexedDB/i.test(e)).length,'no page errors');await b.close();app.close();})();
