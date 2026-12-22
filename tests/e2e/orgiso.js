// چندسازمانی — جداسازی داده‌ها روی دستگاه: هر سازمان localStorage/sessionStorage/IndexedDB جدا دارد، سازمان پیش‌فرض همان داده‌های قدیمی است،
// کلیدهای سازمان‌های دیگر در شمارش localStorage دیده نمی‌شوند و orgWipe داده‌های یک سازمان را کامل پاک می‌کند
const http=require('http'),fs=require('fs'),path=require('path'),{chromium}=require('playwright');
const ROOT=process.env.ROOT||path.resolve(__dirname,'../..');
const app=http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p==='/')p='/index.html';fs.readFile(path.join(ROOT,p),(e,b)=>{if(e){r.writeHead(404);r.end();}else{r.writeHead(200,{'content-type':{'.js':'text/javascript','.html':'text/html','.css':'text/css'}[path.extname(p)]||'application/octet-stream'});r.end(b);}});});
const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)process.exitCode=1;};
(async()=>{await new Promise(r=>app.listen(0,r));const url=`http://localhost:${app.address().port}/`;const b=await chromium.launch();
 const ctx=await b.newContext({viewport:{width:1200,height:900}});const pg=await ctx.newPage();const errs=[];pg.on('pageerror',e=>errs.push(String(e)));
 const boot=async()=>{await pg.waitForFunction(()=>typeof KV_READY!=='undefined'&&KV_READY);await pg.waitForTimeout(300);};
 await pg.goto(url);await boot();
 await pg.evaluate(()=>{localStorage.setItem('fb.sample','1');Store.forms=[{id:'fa',title:'فرم سازمان پیش‌فرض',fields:[{id:'a',label:'الف',type:'text'}]}];
   const R=Store.records;R.fa=[{id:'r1',createdAt:1,data:{a:'x'}}];Store.records=R;sessionStorage.setItem('fb.actAs','u9');localStorage.setItem('fbx.lang','fa');
   orgSave([{id:'',name:'پیش‌فرض'},{id:'acme',name:'آکمه'}]);});
 await pg.waitForTimeout(300);
 await pg.evaluate(()=>orgSwitch('acme'));await pg.waitForLoadState();await boot();
 let st=await pg.evaluate(()=>({org:ORG_ID,forms:Store.forms.map(f=>f.title),act:sessionStorage.getItem('fb.actAs'),lang:localStorage.getItem('fbx.lang'),list:orgList().length,
   keys:Array.from({length:localStorage.length},(_,i)=>localStorage.key(i))}));
 console.log(JSON.stringify(st));
 ok(st.org==='acme'&&!st.forms.includes('فرم سازمان پیش‌فرض'),'new org starts without default org data');
 ok(st.act===null,'sessionStorage separated per org');
 ok(st.lang==='fa'&&st.list===2,'device-wide keys (language, org list) shared');
 ok(!st.keys.some(k=>k.startsWith('o~')),'enumeration hides physical prefixes');
 const sa=await pg.evaluate(()=>{const opts=[...sysFilterBar(()=>{}).querySelectorAll('option')].map(o=>o.value);return {active:sysActive().map(x=>x.id),opts};});console.log(JSON.stringify(sa));
 ok(sa.active.length===0&&sa.opts.join()===',-','new org: information-system dropdowns show only this org\'s systems (none yet)');
 await pg.evaluate(()=>{localStorage.setItem('fb.sample','1');DB.set('syscustom',[{id:'s_acme',name:'سامانهٔ آکمه'}]);sysLoadCustom();Store.forms=[{id:'fb',title:'فرم آکمه',fields:[],sys:'s_acme'}];});
 await pg.waitForTimeout(300);
 await pg.reload();await boot();
 ok(await pg.evaluate(()=>Store.forms.map(f=>f.title).join())==='فرم آکمه','org data persists across reload');
 ok(await pg.evaluate(()=>sysActive().map(x=>x.id).join())==='s_acme','org\'s own custom system listed');
 const dbs=await pg.evaluate(async()=>(await indexedDB.databases()).map(d=>d.name));console.log(dbs);
 ok(dbs.includes('fbdata@acme')&&dbs.includes('fbdata'),'IndexedDB databases separated (fbdata / fbdata@acme)');
 await pg.evaluate(()=>orgSwitch(''));await pg.waitForLoadState();await boot();
 st=await pg.evaluate(()=>({org:ORG_ID,forms:Store.forms.map(f=>f.title),recs:(Store.records.fa||[]).length,act:sessionStorage.getItem('fb.actAs'),
   keys:Array.from({length:localStorage.length},(_,i)=>localStorage.key(i))}));
 console.log(JSON.stringify(st));
 ok(st.org===''&&st.forms.join()==='فرم سازمان پیش‌فرض'&&st.recs===1&&st.act==='u9','default org data intact after switching back');
 ok(!st.keys.some(k=>k.startsWith('o~')),'default org does not see other orgs keys');
 await pg.evaluate(()=>orgWipe('acme'));
 const left=await pg.evaluate(async()=>{const S=Storage.prototype,n=Object.getOwnPropertyDescriptor(S,'length');const raw=[];for(let i=0;i<10000;i++){}// physical check via switching
   return (await indexedDB.databases()).map(d=>d.name);});
 ok(!left.some(n=>n.endsWith('@acme')),'orgWipe removes org databases');
 await pg.evaluate(()=>orgSwitch('acme'));await pg.waitForLoadState();await boot();
 ok(await pg.evaluate(()=>!Store.forms.some(f=>f.title==='فرم آکمه')),'orgWipe removed org localStorage data');
 console.log(errs);ok(!errs.length,'no page errors');await b.close();app.close();})();
