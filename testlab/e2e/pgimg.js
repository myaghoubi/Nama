// 1.93.0: تصویرهای رکوردها در پورتال عمومی برای دستگاه غیرعضو — دستگاه مدیر تصویرها را (کوچک‌شده) در fb_portal_files می‌گذارد،
// بازدیدکننده هر تصویر را فقط وقتی در صفحه دیده شود با fb_portal_file_get می‌گیرد (کارت و نمایش ساده).
const http=require('http'),fs=require('fs'),path=require('path'),{chromium}=require('playwright');
const ROOT=process.env.ROOT||path.resolve(__dirname,'../..'),SHOTS=process.env.SHOTS||require('os').tmpdir();
const app=http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p==='/')p='/index.html';fs.readFile(path.join(ROOT,p),(e,b)=>{if(e){r.writeHead(404);r.end();}else{r.writeHead(200,{'content-type':{'.js':'text/javascript','.html':'text/html','.css':'text/css','.svg':'image/svg+xml'}[path.extname(p)]||'application/octet-stream'});r.end(b);}});});
const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)process.exitCode=1;};
(async()=>{await new Promise(r=>app.listen(0,r));const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:1100,height:800}});
 await ctx.route('**/rest/v1/**',rt=>rt.abort());await ctx.route('**/fonts.googleapis.com/**',rt=>rt.abort());
 const pg=await ctx.newPage();const errs=[];pg.on('pageerror',e=>errs.push(String(e)));pg.on('dialog',d=>d.accept());
 await pg.goto(`http://localhost:${app.address().port}/`);await pg.evaluate(()=>{localStorage.setItem('fb.sample','1');DB.set('auth',{on:false});});await pg.reload();await pg.waitForTimeout(600);
 // فرم با فیلد تصویر، ۱۲ رکورد با تصویر رنگی + یک پیوست PDF، کارت با تصویر، صفحهٔ پورتال با محتوای «رکوردهای فرم»
 await pg.evaluate(async()=>{
   const F={id:'fI',title:'محصولات',fields:[{id:'t',label:'نام',type:'text'},{id:'ph',label:'عکس',type:'file',accept:'image'},{id:'doc',label:'کاتالوگ',type:'file'}]};
   Store.forms=[...Store.forms,F];
   const img=async(i)=>{const c=document.createElement('canvas');c.width=640;c.height=420;const g=c.getContext('2d');g.fillStyle=`hsl(${i*30},70%,50%)`;g.fillRect(0,0,640,420);g.fillStyle='#fff';g.font='120px sans-serif';g.fillText(String(i+1),250,260);
     const bl=await new Promise(r=>c.toBlob(r,'image/png'));return putBlob({resize:true},bl,'p'+i+'.png','image/png');};
   const pdf=await putBlob({},new Blob(['%PDF-1.4 x'],{type:'application/pdf'}),'cat.pdf','application/pdf');
   const R=Store.records;R.fI=[];for(let i=0;i<12;i++)R.fI.push({id:'r'+i,createdAt:Date.now()-i*1000,data:{t:'کالا '+(i+1),ph:[await img(i)],...(i===0?{doc:[pdf]}:{})}});Store.records=R;
   DB.set('cards',[{id:'cI',name:'کارت محصول',src:{type:'form',id:'fI'},items:[{id:'i1',type:'img',fid:'ph',shape:'wide'},{id:'i2',type:'val',fid:'t'}]}]);
   const P=portalNewPage('محصولات',true);const bR={id:'bR',t:'recs',formId:'fI',cardId:'cI',fltId:'',sort:'new',limit:20,cols:1,title:'محصولات'};P.blocks.push(bR);P.layout.push({t:'f',id:'bR'});portalSave([P]);
 });
 // ۱) انتشار از دستگاه مدیر با سرور شبیه‌سازی‌شده
 const srv=await pg.evaluate(async()=>{
   window.__SV={portal:null,files:{},puts:0,dels:[]};ORG_ID='o1';orgList=()=>[{id:'o1',dev:'d1',tok:'t1'}];
   dirRpc=async(fn,a)=>{const S=window.__SV;
     if(fn==='fb_portal_set_dev'){S.portal=a.data;return {ok:true};}
     if(fn==='fb_portal_file_ids_dev')return Object.keys(S.files);
     if(fn==='fb_portal_file_put_dev'){S.puts++;S.files[a.fid]={mime:a.mime,data:a.data};return {ok:true};}
     if(fn==='fb_portal_file_del_dev'){S.dels.push(...a.ids);a.ids.forEach(i=>delete S.files[i]);return a.ids.length;}
     throw new Error('x');};
   await portalPushRemote();const S=window.__SV,pub=S.portal.find(p=>p.id==='__pub').pub;
   const sizes=Object.values(S.files).map(f=>f.data.length);
   return {n:Object.keys(S.files).length,puts:S.puts,files:pub.files.length,metaOk:pub.recs.fI.every(r=>r.data.ph&&r.data.ph.length===1&&!r.data.ph[0].th&&r.data.ph[0].id),doc:pub.recs.fI.some(r=>r.data.doc),allImg:Object.values(S.files).every(f=>/^data:image\//.test(f.data)),max:Math.max(...sizes),len:JSON.stringify(S.portal).length};});
 console.log(JSON.stringify(srv));
 ok(srv.n===12&&srv.files===12&&srv.allImg,'publish: the 12 record images are uploaded (data URLs) and listed in the mirror');
 ok(srv.metaOk&&!srv.doc,'mirror keeps only image metas (no inline thumbnail), non-image attachments stay private');
 ok(srv.max<1100000&&srv.len<60000,'images live outside the mirror (mirror '+srv.len+' chars)');
 const again=await pg.evaluate(async()=>{const p0=window.__SV.puts;await portalPushRemote();return window.__SV.puts-p0;});
 ok(again===0,'publishing again does not re-upload images already on the server');
 const del=await pg.evaluate(async()=>{const R=Store.records;R.fI=R.fI.filter(r=>r.id!=='r11');Store.records=R;await portalPushRemote();return {dels:window.__SV.dels.length,n:Object.keys(window.__SV.files).length};});
 ok(del.dels===1&&del.n===11,'a removed record ⇒ its image is deleted from the server');
 // ۲) بازدیدکنندهٔ بدون عضویت
 await pg.evaluate(()=>{const S=window.__SV;Store.forms=[];Store.records={};DB.set('cards',[]);DB.set('portal',[]);ORG_ID=null;window.__GETS=[];
   FS.clear();
   dirRpc=async(fn,a)=>{if(fn==='fb_portal_get')return a.o==='o1'?S.portal:null;if(fn==='fb_portal_file_get'){window.__GETS.push(a.fid);const f=S.files[a.fid];return f?{mime:f.mime,data:f.data}:null;}throw new Error('x');};
   location.hash='#/o1';});
 await pg.waitForSelector('.pg-pub .pg-recs .dcard',{timeout:10000});await pg.waitForTimeout(900);
 const v1=await pg.evaluate(()=>({cards:document.querySelectorAll('.pg-pub .dcard').length,on:document.querySelectorAll('.pg-pub .dc-img.on').length,gets:window.__GETS.length,
   firstVis:(()=>{const e=document.querySelector('.pg-pub .dc-img');const r=e.getBoundingClientRect();return r.top<innerHeight&&e.classList.contains('on')&&/data:image/.test(e.style.backgroundImage);})()}));
 console.log(JSON.stringify(v1));
 ok(v1.cards===11&&v1.firstVis,'visitor: the card image in view is loaded from the server');
 ok(v1.gets>0&&v1.gets<11&&v1.on===v1.gets,'only images that are (nearly) in view are requested ('+v1.gets+' of 11)');
 await pg.screenshot({path:SHOTS+'/pgimg.png'});
 for(let i=0;i<11;i++){await pg.evaluate(i=>document.querySelectorAll('.pg-pub .dc-img')[i].scrollIntoView({block:'center'}),i);await pg.waitForTimeout(200);} // پیمایش تدریجی مانند کاربر
 await pg.waitForTimeout(500);
 const v2=await pg.evaluate(()=>({on:document.querySelectorAll('.pg-pub .dc-img.on').length,gets:window.__GETS.length,uniq:new Set(window.__GETS).size}));
 console.log(JSON.stringify(v2));ok(v2.on===11&&v2.uniq===11&&v2.gets===11,'scrolling loads the rest, each image fetched once');
 // ۳) بدون کارت (نمایش ساده): کاشی تصویر فایل و پنجرهٔ تصویر
 await pg.evaluate(()=>{const S=window.__SV,P=S.portal.find(p=>p.id!=='__pub');const b=P.blocks.find(x=>x.id==='bR');b.cardId='';location.hash='#/o1/x';setTimeout(()=>{location.hash='#/o1';},50);});
 await pg.waitForSelector('.pg-pub .pg-recplain .ftile',{timeout:10000});await pg.waitForTimeout(900);
 const v3=await pg.evaluate(()=>{const t=document.querySelector('.pg-pub .pg-recplain .ftile');return {img:/data:image/.test(t.style.backgroundImage),ph:t.classList.contains('ph')};});
 ok(v3.img&&!v3.ph,'plain record view shows the image tile for the file field');
 await pg.click('.pg-pub .pg-recplain .ftile');await pg.waitForTimeout(300);
 ok(await pg.locator('dialog[open] img.pub-img-full').count()===1,'clicking the tile opens the image');
 await pg.keyboard.press('Escape');
 // ۴) تابع سرور هنوز نیست ⇒ بی‌خطا، جای خالی تصویر
 await pg.evaluate(()=>{const S=window.__SV;_pubImg.clear();dirRpc=async(fn,a)=>{if(fn==='fb_portal_get')return S.portal;throw new Error('Could not find the function');};const P=S.portal.find(p=>p.id!=='__pub');P.blocks.find(x=>x.id==='bR').cardId='cI';location.hash='#/o1/y';setTimeout(()=>{location.hash='#/o1';},50);});
 await pg.waitForSelector('.pg-pub .dc-img',{timeout:10000});await pg.waitForTimeout(800);
 ok(await pg.evaluate(()=>document.querySelector('.pg-pub .dc-img').classList.contains('pub-img-none')&&!document.querySelector('.pg-pub .dc-img.on')),'server function missing ⇒ placeholder, no errors');
 console.log('errs',errs);ok(!errs.length,'no page errors');await b.close();app.close();})().catch(e=>{console.error(e);process.exit(1);});
