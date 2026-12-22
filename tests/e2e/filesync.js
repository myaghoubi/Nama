// همگام‌سازی فایل‌ها: ارسال خودکار، دریافت فقط با گزینهٔ «دریافت خودکار» یا دکمهٔ «همگام‌سازی» هنگام مشاهدهٔ رکورد
const http=require('http'),fs=require('fs'),path=require('path'),{chromium}=require('playwright');
const ROOT=process.env.ROOT||path.resolve(__dirname,'../..');
const app=http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p==='/')p='/index.html';fs.readFile(path.join(ROOT,p),(e,b)=>{if(e){r.writeHead(404);r.end();}else{r.writeHead(200,{'content-type':{'.js':'text/javascript','.html':'text/html','.css':'text/css'}[path.extname(p)]||'application/octet-stream'});r.end(b);}});});
const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)process.exitCode=1;};
const PNG=Buffer.from('89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000d4944415478da63f8ffff3f0005fe02fea7d6a5d40000000049454e44ae426082','hex');
(async()=>{await new Promise(r=>app.listen(0,r));const b=await chromium.launch();
 const ctx=await b.newContext();const S={up:[],down:[]};
 await ctx.route(/supabase\.co/,async r=>{const u=r.request().url(),m=r.request().method();
   if(/\/storage\/v1\/object\/authenticated\/fb-files\//.test(u)){S.down.push(decodeURIComponent(u.split('/').pop()));return r.fulfill({status:200,contentType:'image/png',body:PNG});}
   if(/\/storage\/v1\/object\/fb-files\//.test(u)&&m==='POST'){S.up.push(decodeURIComponent(u.split('/').pop()));return r.fulfill({status:200,contentType:'application/json',body:'{}'});}
   return r.fulfill({status:200,contentType:'application/json',body:'[]'});});
 const pg=await ctx.newPage();const errs=[];pg.on('pageerror',e=>errs.push(String(e)));
 await pg.goto(`http://localhost:${app.address().port}/`);await pg.waitForFunction(()=>typeof KV_READY!=='undefined'&&KV_READY);
 await pg.evaluate(async()=>{localStorage.setItem('fb.sample','1');DB.set('auth',{on:false});
   Store.forms=[{id:'fA',title:'مدارک',fields:[{id:'doc',label:'پیوست',type:'file'}]}];
   const R=Store.records;R.fA=[{id:'r1',createdAt:Date.now(),data:{doc:[{id:'mine',name:'من.png',size:68,type:'image/png'}]}},
     {id:'r2',createdAt:Date.now(),data:{doc:[{id:'other1',name:'دیگری۱.png',size:68,type:'image/png'},{id:'other2',name:'دیگری۲.png',size:68,type:'image/png'}]}},
     {id:'r3',createdAt:Date.now(),data:{doc:[{id:'other3',name:'دیگری۳.png',size:68,type:'image/png'}]}}];Store.records=R;
   const bl=new Blob([new Uint8Array([137,80,78,71])],{type:'image/png'});await FS.put({id:'mine',name:'من.png',type:'image/png',size:bl.size,blob:bl});
   DB.set('supabase',{url:'https://fake.supabase.co',anon:'k',on:true,session:{access_token:'t',refresh_token:'r',expires_at:Date.now()+36e5,email:'a@b.c'}});});
 await pg.evaluate(()=>fsyRun());await pg.waitForTimeout(300);
 ok(S.up.join()==='mine'&&!S.down.length,'files created on this device are uploaded automatically; others are NOT downloaded by default');
 // صفحهٔ همگام‌سازی: گزینهٔ دریافت خودکار
 await pg.evaluate(()=>{location.hash='#/sync';});await pg.waitForSelector('text=دریافت خودکار فایل‌ها و تصاویر رکوردها');
 ok(await pg.evaluate(()=>{const l=[...document.querySelectorAll('label.chk')].find(x=>/دریافت خودکار فایل‌ها/.test(x.textContent));return l&&!l.querySelector('input').checked;}),'sync page has the "auto-download files" checkbox, off by default');
 // مشاهدهٔ رکورد: دکمهٔ همگام‌سازی
 await pg.evaluate(()=>{const v=Store.records.fA[1];document.querySelector('#app').replaceChildren(h('div',{class:'card rec-view'},valueNode({type:'file',id:'doc'},v.data.doc)));});
 await pg.waitForSelector('.rec-view .fsy-get');await pg.waitForTimeout(150);
 const btns=await pg.evaluate(()=>[...document.querySelectorAll('.fsy-get')].map(b=>b.textContent.trim()+'|'+b.closest('.fitem').textContent));console.log(JSON.stringify(btns));
 ok(btns.length===2&&btns.every(x=>/^همگام‌سازی/.test(x)&&/روی سرور؛ برای دریافت همگام‌سازی کنید/.test(x)),'viewing a record shows a «همگام‌سازی» button for each file not on this device');
 await pg.click('.fsy-get');await pg.waitForFunction(()=>!document.querySelector('.fsy-get'),null,{timeout:15000}).catch(()=>{});await pg.waitForFunction(()=>document.querySelectorAll('.rec-view .facts a[download]').length===2,null,{timeout:10000}).catch(()=>{});
 ok(S.down.sort().join()==='other1,other2'&&await pg.evaluate(()=>document.querySelectorAll('.rec-view .facts a[download]').length===2),'clicking it downloads just that record\'s files and shows them');
 ok(!S.down.includes('other3'),'files of other records are not downloaded');
 // گزینهٔ دریافت خودکار
 await pg.evaluate(()=>{location.hash='#/sync';route();});await pg.waitForSelector('text=دریافت خودکار فایل‌ها و تصاویر رکوردها');
 await pg.evaluate(()=>{const l=[...document.querySelectorAll('label.chk')].find(x=>/دریافت خودکار فایل‌ها/.test(x.textContent));l.querySelector('input').click();});
 await pg.waitForTimeout(600);ok(S.down.includes('other3')&&await pg.evaluate(()=>sbCfg().filesDown===true),'turning on auto-download fetches the remaining files');
 console.log(errs);ok(!errs.length,'no page errors');await b.close();app.close();})();
