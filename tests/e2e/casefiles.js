// فایل‌های پرونده (1.41.0): پیوند دانلود و کاشی تصویر کوچک در کارتابل و پرونده، همگام‌سازی پیش از دانلود، نوار پیشرفت، فایل‌ها در ربات
const http=require('http'),fs=require('fs'),path=require('path'),{chromium}=require('playwright');
const ROOT=process.env.ROOT||path.resolve(__dirname,'../..'),SHOTS=process.env.SHOTS||require('os').tmpdir();
const app=http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p==='/')p='/index.html';fs.readFile(path.join(ROOT,p),(e,b)=>{if(e){r.writeHead(404);r.end();}else{r.writeHead(200,{'content-type':{'.js':'text/javascript','.html':'text/html','.css':'text/css','.xml':'application/xml'}[path.extname(p)]||'application/octet-stream'});r.end(b);}});});
const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)process.exitCode=1;};
(async()=>{await new Promise(r=>app.listen(0,r));const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:1300,height:950}});
 const pg=await ctx.newPage();const errs=[];pg.on('pageerror',e=>errs.push(String(e)));pg.on('dialog',d=>d.accept());
 await pg.goto(`http://localhost:${app.address().port}/`);await pg.evaluate(()=>{localStorage.setItem('fb.sample','1');DB.set('auth',{on:false});});await pg.reload();await pg.waitForTimeout(500);
 const R0=await pg.evaluate(async()=>{
   const F=(id,t,fs)=>({id,title:t,fields:fs});
   DB.set('forms',[...DB.get('forms',[]),F('cf1','فرم مدارک',[{id:'a',label:'مدارک',type:'file',multiple:true},{id:'b',label:'شرح',type:'text'}]),F('cf2','فرم بررسی',[{id:'c',label:'نظر',type:'text'}])]);
   const p={id:'cfp',name:'فرایند مدارک',status:'active',version:1,nodes:[{id:'S',type:'start'},{id:'t1',type:'task',label:'ثبت مدارک',formId:'cf1',roles:[]},{id:'t2',type:'task',label:'بررسی مدارک',formId:'cf2',roles:['کارشناس']},{id:'E',type:'end'}],
     edges:[{id:'e1',from:'S',to:'t1'},{id:'e2',from:'t1',to:'t2'},{id:'e3',from:'t2',to:'E'}]};
   DB.set('processes',[...DB.get('processes',[]),p]);
   const cv=document.createElement('canvas');cv.width=400;cv.height=300;const g=cv.getContext('2d');g.fillStyle='#e11';g.fillRect(0,0,400,300);g.fillStyle='#11e';g.fillRect(100,80,200,140);
   const png=await new Promise(r=>cv.toBlob(r,'image/png'));const f=getForm('cf1').fields[0];
   const img=await putBlob(f,png,'نقشه.png','image/png',true),pdf=await putBlob(f,new Blob(['%PDF-1.4 test'],{type:'application/pdf'}),'گزارش.pdf','application/pdf',false);
   const remote={id:'rem1',name:'عکس-سرور.jpg',type:'image/jpeg',size:5000,th:img.th}; // روی سرور، نه این دستگاه
   const c=startCase(p,null);const cc=casesAll().find(x=>x.id===c.id);completeTask(cc,cc.tasks.find(t=>t.nodeId==='t1'),null,{a:[img,pdf,remote],b:'آزمون'});
   const c2=casesAll().find(x=>x.id===c.id);return {cid:c.id,tid:c2.tasks.find(t=>t.nodeId==='t2').id,th:(img.th||'').slice(0,30),thLen:(img.th||'').length,pdfTh:!!pdf.th,var:Array.isArray(c2.vars['مدارک'])};});
 console.log(JSON.stringify(R0));
 ok(/^data:image\/jpeg/.test(R0.th)&&R0.thLen<24000&&!R0.pdfTh,'image files keep a small thumbnail in their metadata (not PDFs)');
 // صفحهٔ وظیفه: اطلاعات پرونده
 await pg.evaluate(([c,t])=>{location.hash=`#/task/${c}/${t}`;},[R0.cid,R0.tid]);await pg.waitForTimeout(700);
 await pg.click('details.card summary');await pg.waitForTimeout(300);
 let F=await pg.evaluate(()=>{const d=document.querySelector('details.card');const its=[...d.querySelectorAll('.ffiles .fitem')];return {n:its.length,txt:d.textContent.includes('قلم'),
   items:its.map(x=>({kind:x.dataset.kind,link:!!x.querySelector('a.fname[download]'),tile:((x.querySelector('.ftile')||{style:{}}).style.backgroundImage||'').slice(0,20),sync:!!x.querySelector('.fsy-get'),icon:!!x.querySelector('.fkind svg')}))};});
 console.log(JSON.stringify(F));
 ok(F.n===3&&!F.txt,'task page: case files listed (not «3 items»)');
 ok(F.items[0].kind==='image'&&F.items[0].link&&/url\("(blob|data)/.test(F.items[0].tile)&&F.items[1].kind==='text'&&F.items[1].link&&F.items.every(x=>x.icon),'local files: download link, kind icon, image tile');
 ok(/url\("data:image\/jpeg/.test(F.items[2].tile)&&!F.items[2].link,'file not on this device: tile from the stored thumbnail, no link yet');
 // پرونده با فایل روی سرور: دکمهٔ همگام‌سازی و نوار پیشرفت
 await pg.evaluate(()=>{DB.set('supabase',{url:'https://sb.invalid',anon:'k',session:{access_token:'t',user:{id:'u'}},on:true,filesDown:false,auto:false});
   window.fsyRun=async({ids})=>{for(let k=1;k<=4;k++){await new Promise(r=>setTimeout(r,250));ids.forEach(id=>document.dispatchEvent(new CustomEvent('fsy-prog',{detail:{id,done:k*1250,total:5000}})));}
     for(const id of ids){await FS.put({id,name:'عکس-سرور.jpg',type:'image/jpeg',size:5,blob:new Blob(['abcde'],{type:'image/jpeg'})});document.dispatchEvent(new CustomEvent('fsy-file',{detail:id}));}};});
 await pg.evaluate(c=>{location.hash='#/case/'+c;},R0.cid);await pg.waitForTimeout(900);
 const row=pg.locator('.card:has(h3:has-text("اطلاعات پرونده")) .fitem').nth(2);
 ok(await row.locator('.fsy-get').count()===1&&/همگام‌سازی کنید/.test(await row.textContent()),'case page: «sync» button shown before download');
 await row.locator('.fsy-get').click();await pg.waitForTimeout(600);
 const pr=await row.evaluate(x=>{const p=x.querySelector('.fprog');return p&&!p.hidden?p.firstChild.style.width:'';});console.log('progress',pr);
 ok(/^(25|50|75)%$/.test(pr),'thin progress bar shows download percentage');
 await pg.waitForTimeout(1000);
 const after=await pg.evaluate(()=>{const it=[...document.querySelectorAll('.card .ffiles .fitem')].find(x=>/عکس-سرور/.test(x.textContent));return it&&{link:!!it.querySelector('a.fname[download]'),prog:!it.querySelector('.fprog')||it.querySelector('.fprog').hidden};});
 ok(after&&after.link&&after.prog,'after sync the file becomes a download link');
 await pg.screenshot({path:SHOTS+'/casefiles.png'});
 // دریافت از بله با پیشرفت
 await pg.evaluate(()=>{DB.set('bale',{enabled:true,token:'B'});
   botCall=async(p,m,b)=>m==='getFile'?{file_path:'x/y.pdf'}:{message_id:1};
   const of=window.fetch;window.fetch=async(u,o)=>{if(/\/file\/botB\//.test(String(u))){const chunks=[new Uint8Array(400),new Uint8Array(400),new Uint8Array(200)];let i=0;
     const st=new ReadableStream({async pull(c){await new Promise(r=>setTimeout(r,200));if(i<chunks.length)c.enqueue(chunks[i++]);else c.close();}});return new Response(st,{headers:{'content-length':'1000','content-type':'application/pdf'}});}return of(u,o);};
   const host=document.createElement('div');host.id='tgf';document.querySelector('#app').prepend(host);host.append(fileNode({id:'tq',name:'نامه.pdf',type:'application/pdf',size:1000,tgOnly:true,tg:{file_id:'b:FID'}}));});
 await pg.waitForTimeout(300);
 const dlP=pg.waitForEvent('download');await pg.click('#tgf .facts button:has-text("دریافت")');await pg.waitForTimeout(450);
 const pr2=await pg.evaluate(()=>{const p=document.querySelector('#tgf .fprog');return p&&!p.hidden?p.firstChild.style.width:'';});
 const dl=await dlP;console.log('bale progress',pr2,dl.suggestedFilename());
 ok(/^(40|80)%$/.test(pr2)&&['نامه.pdf','download'].includes(dl.suggestedFilename())&&/در بله/.test(await pg.textContent('#tgf')),'messenger file download shows progress (Bale)');
 // ربات: فایل‌های پرونده در کارت و ارسال آن‌ها
 const B=await pg.evaluate(async([cid,tid])=>{window.__c=[];DB.set('roles',[...DB.get('roles',[]),{id:'rk',name:'کارشناس',perms:['records']}]);DB.set('tgsubs',[{id:'b:9',name:'نسرین',roles:['کارشناس'],active:true}]);
   botCall=async(p,m,b)=>{__c.push({p,m,b});return m==='getFile'?{file_path:'x'}:{message_id:1};};
   const of=window.fetch;window.fetch=async(u,o)=>{if(/\/bot[^/]+\/send(Photo|Document)$/.test(String(u))){__c.push({up:String(u).split('/').pop(),file:o.body.get('photo')||o.body.get('document')});return new Response(JSON.stringify({ok:true,result:{message_id:2}}),{headers:{'content-type':'application/json'}});}return of(u,o);};
   await onCallback({id:'q1',data:`kt:${cid}:${tid}`,from:{id:9,first_name:'نسرین'},message:{message_id:1,chat:{id:'b:9',type:'private'}}});
   const card=__c.filter(x=>x.m==='sendMessage').pop();
   await onCallback({id:'q2',data:'kF:'+cid,from:{id:9,first_name:'نسرین'},message:{message_id:1,chat:{id:'b:9',type:'private'}}});
   return {text:card.b.text,kb:card.b.reply_markup.inline_keyboard.flat().map(x=>x.callback_data),ups:__c.filter(x=>x.up).map(x=>[x.up,x.file&&x.file.name]),last:__c.filter(x=>x.m==='sendMessage').pop().b.text};},[R0.cid,R0.tid]);
 console.log(JSON.stringify(B));
 ok(/📎 نقشه\.(jpg|png)/.test(B.text)&&/گزارش\.pdf/.test(B.text)&&!/قلم/.test(B.text)&&B.kb.includes('kF:'+R0.cid),'bot task card lists file names with a «get files» button');
 ok(B.ups.length===3&&B.ups[0][0]==='sendPhoto'&&B.ups[1][0]==='sendDocument'&&/۳ فایل فرستاده شد/.test(B.last),'bot sends the case files (images as photos)');
 console.log('errs',errs);ok(!errs.length,'no page errors');await b.close();app.close();})();
