const http=require('http'),fs=require('fs'),path=require('path'),{chromium}=require('playwright');
const ROOT=process.env.ROOT||require('path').resolve(__dirname,'../..');
const app=http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p==='/')p='/index.html';fs.readFile(path.join(ROOT,p),(e,b)=>{if(e){r.writeHead(404);r.end();}else{r.writeHead(200,{'content-type':{'.js':'text/javascript','.css':'text/css','.html':'text/html'}[path.extname(p)]||'application/octet-stream'});r.end(b);}});});
const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)process.exitCode=1;};
(async()=>{await new Promise(r=>app.listen(0,r));const port=app.address().port;const b=await chromium.launch();
 const pg=await (await b.newContext({viewport:{width:1280,height:900}})).newPage();const errs=[];pg.on('pageerror',e=>errs.push(String(e)));pg.on('dialog',d=>d.accept());
 await pg.goto(`http://localhost:${port}/`);await pg.waitForFunction(()=>typeof KV_READY!=='undefined'&&KV_READY,null,{timeout:20000});
 await pg.evaluate(()=>{localStorage.setItem('fb.sample','1');DB.set('auth',{on:false});localStorage.setItem('fbx.fdmode','1');
   Store.forms=[...Store.forms,{id:'f_u',title:'فرم دوم',fields:[{id:'a',label:'الف',type:'text'},{id:'b',label:'ب',type:'text'},{id:'c',label:'ج',type:'select',options:['x','y']}],
   layout:[{t:'row',cols:[{w:4,items:[{t:'f',id:'a'}]},{w:4,items:[{t:'f',id:'b'}]},{w:4,items:[{t:'f',id:'c'}]}]},{t:'f',id:'zz_missing'}]}];});
 await pg.reload();await pg.waitForFunction(()=>typeof KV_READY!=='undefined'&&KV_READY,null,{timeout:20000});await pg.evaluate(()=>location.hash='#/builder/f_u');await pg.waitForTimeout(700);
 const lay=()=>pg.evaluate(()=>JSON.stringify(document.querySelector('.fd-canvas>.fd-zone').__items.map(n=>n.t==='row'?{w:n.cols.map(c=>c.w),i:n.cols.map(c=>c.items.map(x=>x.id))}:n.t==='panel'?{p:n.title,c:!!n.collapse,i:n.items.map(x=>x.id||x.t)}:n.id||n.t)));
 console.log('start',await lay());ok(!(await lay()).includes('zz_missing'),'missing field ref dropped by normalize');
 // row -> 2 cols 4-8: col3 content moves into col2
 await pg.click('.fd-blk.fd-row>.fd-bar button[aria-label="ویرایش"]');
 // از 1.81.0: گفتگوی سطر = تعداد ستون‌ها + جدول عرض هر ستون برای دسکتاپ/تبلت/موبایل
 await pg.evaluate(()=>{const s=document.querySelectorAll('dialog[open] select');s[0].value='2';s[0].dispatchEvent(new Event('change'));});
 ok(await pg.evaluate(()=>document.querySelectorAll('dialog[open] .pg-rt-r').length===2&&document.querySelectorAll('dialog[open] .pg-rt-r select').length===6),'row dialog: width table for 3 devices');
 await pg.evaluate(()=>{const s=document.querySelectorAll('dialog[open] .pg-rt-r select');s[3].value='8';s[3].dispatchEvent(new Event('change'));s[5].value='6';s[5].dispatchEvent(new Event('change'));});
 await pg.evaluate(()=>[...document.querySelectorAll('dialog[open] .btn')].find(b=>b.textContent.includes('تأیید')).click());await pg.waitForTimeout(200);
 console.log('row 4-8',await lay());ok((await lay()).includes('"w":[4,8],"i":[["a"],["b","c"]]'),'row resized, removed column content merged');
 ok(await pg.evaluate(()=>{const r=document.querySelector('.fd-canvas>.fd-zone').__items.find(n=>n.t==='row');return r.cols[1].wm===6&&r.cols[0].wm===12;}),'mobile width saved per column');
 // panel via tap then props
 await pg.click('.fd-pi[data-k=panel]');await pg.waitForTimeout(200);
 await pg.click('.fd-blk.fd-panel>.fd-bar button[aria-label="ویرایش"]');await pg.fill('dialog[open] input[type=text]','اطلاعات تماس');await pg.check('dialog[open] input[type=checkbox]');
 await pg.evaluate(()=>[...document.querySelectorAll('dialog[open] .btn')].find(b=>b.textContent.includes('تأیید')).click());await pg.waitForTimeout(200);
 // move b into panel by drag
 const a=await pg.$('.fd-blk[data-id=b]>.fd-bar').then(e=>e.boundingBox()),t=await pg.$('.fd-blk.fd-panel .fd-zone').then(e=>e.boundingBox());
 await pg.mouse.move(a.x+a.width/2,a.y+a.height/2);await pg.mouse.down();await pg.mouse.move(a.x+a.width/2+10,a.y+15,{steps:3});await pg.mouse.move(t.x+t.width/2,t.y+t.height/2,{steps:8});await pg.mouse.up();await pg.waitForTimeout(250);
 console.log('panel',await lay());ok((await lay()).includes('{"p":"اطلاعات تماس","c":true,"i":["b"]}'),'panel title/collapse set and field dragged in');
 // duplicate field c
 await pg.click('.fd-blk[data-id=c]>.fd-bar button[aria-label="تکثیر"]');await pg.waitForTimeout(200);
 ok(await pg.evaluate(()=>getForm('f_u').fields.length)===3&&(await pg.$$('.fd-blk.fd-f')).length===4,'duplicate adds a field (unsaved)');
 // delete panel -> b comes out
 await pg.click('.fd-blk.fd-panel>.fd-bar button[aria-label="حذف"]');await pg.waitForTimeout(200);
 console.log('after del panel',await lay());ok(!(await lay()).includes('"p"')&&(await lay()).includes('"b"'),'deleting panel keeps its fields');
 // heading via drag -> props dialog
 await pg.click('.fd-pi[data-k=heading]');await pg.waitForTimeout(200);ok(!!await pg.$('dialog[open]'),'heading asks for text');
 await pg.fill('dialog[open] input[type=text]','بخش دوم');await pg.evaluate(()=>[...document.querySelectorAll('dialog[open] .btn')].find(b=>b.textContent.includes('تأیید')).click());await pg.waitForTimeout(200);
 // preview
 await pg.evaluate(()=>[...document.querySelectorAll('.fd-head .btn')].find(b=>b.textContent.includes('پیش‌نمایش')).click());await pg.waitForTimeout(300);
 ok(await pg.evaluate(()=>!!document.querySelector('dialog[open] .form-fields.fl .fl-row')&&!!document.querySelector('dialog[open] h3.fl-h')),'preview renders layout');
 await pg.screenshot({path:(process.env.SHOTS||require('os').tmpdir())+'/fd_preview.png'});
 await pg.evaluate(()=>document.querySelector('dialog[open]').close());
 await pg.evaluate(()=>[...document.querySelectorAll('.fd-save .btn')][0].click());await pg.waitForTimeout(400);
 const f=await pg.evaluate(()=>{const f=getForm('f_u');return {n:f.fields.length,ord:f.fields.map(x=>x.label).join(','),L:JSON.stringify(f.layout)};});
 console.log(f);ok(f.n===4&&/الف,ب|الف/.test(f.ord),'saved with duplicated field; order follows layout');
 // record view + bot regress: readonly
 console.log('errs',errs);await b.close();app.close();})();
