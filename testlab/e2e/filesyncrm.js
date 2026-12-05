// همگام‌سازی فایل‌ها با پایگاه شخصی (جدول fb_files، تکه‌های base64) — شبیه‌ساز Turso روی node:sqlite
process.removeAllListeners('warning');const {DatabaseSync}=require('node:sqlite');
const http=require('http'),fs=require('fs'),path=require('path'),{chromium}=require('playwright');
const ROOT=process.env.ROOT||path.resolve(__dirname,'../..');
const app=http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p==='/')p='/index.html';fs.readFile(path.join(ROOT,p),(e,b)=>{if(e){r.writeHead(404);r.end();}else{r.writeHead(200,{'content-type':{'.js':'text/javascript','.html':'text/html','.css':'text/css'}[path.extname(p)]||'application/octet-stream'});r.end(b);}});});
const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)process.exitCode=1;};
const SQL=new DatabaseSync(':memory:');let reads=0;
const tursoRoute=async rt=>{const b=rt.request().postDataJSON();const results=[];
  for(const rq of b.requests){if(rq.type!=='execute'){results.push({type:'ok',response:{type:'close'}});continue;}
    const args=(rq.stmt.args||[]).map(a=>a.type==='null'?null:a.type==='integer'?Number(a.value):a.type==='float'?Number(a.value):a.value);
    if(/fb_files/.test(rq.stmt.sql)&&/^\s*select/i.test(rq.stmt.sql))reads++;
    try{const st=SQL.prepare(rq.stmt.sql);let rows=[],cols=[],ch=0;
      if(/^\s*(select|with|pragma)/i.test(rq.stmt.sql)){const all=st.all(...args);cols=all.length?Object.keys(all[0]):[];rows=all.map(o=>cols.map(c=>o[c]==null?{type:'null'}:typeof o[c]==='number'?(Number.isInteger(o[c])?{type:'integer',value:String(o[c])}:{type:'float',value:o[c]}):{type:'text',value:String(o[c])}));}
      else ch=Number(st.run(...args).changes||0);
      results.push({type:'ok',response:{type:'execute',result:{cols:cols.map(name=>({name})),rows,affected_row_count:ch}}});}
    catch(e){results.push({type:'error',error:{message:String(e.message)}});}}
  await rt.fulfill({status:200,headers:{'content-type':'application/json','access-control-allow-origin':'*'},body:JSON.stringify({results})});};
const N=450000;
(async()=>{await new Promise(r=>app.listen(0,r));const b=await chromium.launch();const errs=[];
 const dev=async()=>{const ctx=await b.newContext();await ctx.route(/turso\.io/,tursoRoute);const pg=await ctx.newPage();pg.on('pageerror',e=>errs.push(String(e)));
   await pg.goto(`http://localhost:${app.address().port}/`);await pg.waitForFunction(()=>typeof KV_READY!=='undefined'&&KV_READY);
   await pg.evaluate(()=>{localStorage.setItem('fb.sample','1');DB.set('auth',{on:false});
     DB.set('remote',{id:'p1',name:'شخصی',type:'sqlite',desc:{k:'turso',conn:'libsql://p-db.turso.io?authToken=T'},session:{uid:'u1',exp:Date.now()+36e5}});
     Store.forms=[{id:'fA',title:'مدارک',fields:[{id:'doc',label:'پیوست',type:'file'}]}];
     const R=Store.records;R.fA=[{id:'r1',createdAt:Date.now(),data:{doc:[{id:'big',name:'بزرگ.bin',size:450000,type:'application/octet-stream'}]}},
       {id:'r2',createdAt:Date.now(),data:{doc:[{id:'small',name:'کوچک.png',size:4,type:'image/png'}]}}];Store.records=R;});
   return pg;};
 const A=await dev();
 await A.evaluate(async n=>{const u=new Uint8Array(n);for(let i=0;i<n;i++)u[i]=(i*31+7)&255;const bl=new Blob([u],{type:'application/octet-stream'});await FS.put({id:'big',name:'بزرگ.bin',type:bl.type,size:n,blob:bl});
   const s=new Blob([new Uint8Array([137,80,78,71])],{type:'image/png'});await FS.put({id:'small',name:'کوچک.png',type:'image/png',size:4,blob:s});},N);
 ok(await A.evaluate(()=>fsyOn()),'file sync is on in personal-DB mode');
 await A.evaluate(()=>fsyRun());
 const rows=SQL.prepare('select id,part,parts,size,length(data) l from fb_files order by id,part').all();console.log(JSON.stringify(rows));
 ok(rows.filter(r=>r.id==='big').length===3&&rows.every(r=>r.id!=='big'||(r.parts===3&&r.size===N))&&rows.some(r=>r.id==='small'),'files uploaded to fb_files in the personal DB (450KB → 3 chunks)');
 ok(await A.evaluate(()=>!!fsyUpSet().big&&!!fsyUpSet().small),'uploaded files are marked as synced');
 const B=await dev();
 await B.evaluate(()=>fsyRun());
 ok(reads===0&&await B.evaluate(async()=>!(await FS.get('big'))),'another device does NOT download by default');
 await B.evaluate(()=>{DB.set('users',[{id:'u1',name:'مدیر',username:'admin',roles:['مدیر کل'],active:true,hash:'x'}]);setSession('u1');location.hash='#/sync';route();});await B.waitForSelector('text=دریافت خودکار فایل‌ها و تصاویر رکوردها');
 ok(await B.evaluate(()=>!!document.querySelector('.card,.pad')&&/پایگاه‌داده‌ی عملیاتی/.test(document.body.textContent)),'personal-DB sync page shows the auto-download option');
 await B.evaluate(()=>{const v=Store.records.fA[0];document.querySelector('#app').replaceChildren(h('div',{class:'card rec-view'},valueNode({type:'file',id:'doc'},v.data.doc)));});
 await B.waitForSelector('.rec-view .fsy-get');await B.click('.fsy-get');
 await B.waitForFunction(()=>!document.querySelector('.fsy-get'),null,{timeout:8000}).catch(()=>{});
 const got=await B.evaluate(async n=>{const r=await FS.get('big');if(!r)return 'none';const u=new Uint8Array(await r.blob.arrayBuffer());if(u.length!==n)return 'len '+u.length;for(let i=0;i<n;i++)if(u[i]!==((i*31+7)&255))return 'byte '+i;return 'ok';},N);
 ok(got==='ok','«همگام‌سازی» on a record downloads the file intact from the personal DB ('+got+')');
 ok(await B.evaluate(async()=>!(await FS.get('small'))),'only that record\'s files are downloaded');
 await B.evaluate(()=>{const l=[...document.querySelectorAll('label.chk')].find(x=>/دریافت خودکار فایل‌ها/.test(x.textContent));if(l)l.querySelector('input').click();else{sbSet({filesDown:true});fsyRun();}});
 await B.waitForTimeout(100);await B.evaluate(async()=>{for(let i=0;i<50&&FSY.busy;i++)await FSY.busy.catch(()=>{});});
 ok(await B.evaluate(async()=>!!(await FS.get('small'))),'auto-download option fetches the rest');
 // فایل کوچک‌تر شده: تکه‌های اضافه پاک می‌شوند
 await A.evaluate(async()=>{const bl=new Blob([new Uint8Array(10)]);await FS.put({id:'big',name:'بزرگ.bin',type:'',size:10,blob:bl});const u=fsyUpSet();delete u.big;DB.set('fsyncUp',u);await fsyRun();});
 ok(SQL.prepare("select count(*) n from fb_files where id='big'").get().n===1,'re-upload of a smaller file leaves no stale chunks');
 console.log(errs);ok(!errs.length,'no page errors');await b.close();app.close();})();
