// اسکنر بارکد (1.85.0): سناریوی دوربین واقعی — بارکد QR ساخته‌شده با خود برنامه به‌صورت ویدیوی دوربین ساختگی Chromium پخش می‌شود
// (--use-file-for-fake-video-capture) و اسکنر باید آن را واقعاً رمزگشایی کند:
//  • صفحهٔ «عضویت در سازمان» (#/join): بدون BarcodeDetector ⇒ jsQR؛ BarcodeDetector خراب (detect همیشه رد) ⇒ برگشت به jsQR؛ BarcodeDetector سالم ⇒ بومی
//  • صفحهٔ «مدیریت سازمان» روی دستگاه مدیر: «اسکن بارکد دستگاه» ⇒ تأیید عضویت دستگاه بدون دوربین (fb_org_join_peek / approve_dev)
//  • انتخاب تصویر بارکد، ورود دستی کد، و بی‌دوربین (اجازه داده نشد)
const http=require('http'),fs=require('fs'),path=require('path'),os=require('os'),{chromium}=require('playwright');
const ROOT=process.env.ROOT||path.resolve(__dirname,'../..'),SHOTS=process.env.SHOTS||os.tmpdir();
const MIME={'.js':'text/javascript','.html':'text/html','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.woff2':'font/woff2'};
const app=http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p==='/')p='/index.html';fs.readFile(path.join(ROOT,p),(e,b)=>{if(e){r.writeHead(404);r.end();}else{r.writeHead(200,{'content-type':MIME[path.extname(p)]||'application/octet-stream'});r.end(b);}});});
const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)process.exitCode=1;};
const TMP=fs.mkdtempSync(path.join(os.tmpdir(),'scan-'));
const REQ='3f2a9c1e-7b4d-4e8a-9c21-5d6e7f809a1b',JOIN={o:'acme',t:1765000000,s:'ab'.repeat(32)};
const boot=async pg=>{await pg.waitForFunction(()=>typeof KV_READY!=='undefined'&&KV_READY,null,{timeout:20000});await pg.waitForTimeout(250);};
(async()=>{await new Promise(r=>app.listen(0,r));const base=`http://localhost:${app.address().port}`;

 // ۰) ساختن تصویر QR با qrSvg خود برنامه و ویدیوی y4m برای دوربین ساختگی
 const b0=await chromium.launch();const p0=await b0.newPage();await p0.goto(base+'/');await boot(p0);
 // تصویر QR روی بوم ۶۴۰×۴۸۰ سفید؛ هم PNG (برای «انتخاب تصویر») و هم پیکسل‌های RGBA (برای ساختن ویدیوی y4m بدون ffmpeg)
 const mk=async text=>{const o=await p0.evaluate(async t=>{await loadQr();const svg=qrSvg(t,360);const img=new Image();
   img.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg);await img.decode();const c=document.createElement('canvas');c.width=640;c.height=480;
   const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,640,480);x.drawImage(img,140,60,360,360);
   const d=x.getImageData(0,0,640,480).data;let bin='';for(let i=0;i<d.length;i+=8192)bin+=String.fromCharCode.apply(null,d.subarray(i,i+8192));
   return {png:c.toDataURL('image/png').split(',')[1],rgba:btoa(bin)};},text);return {png:Buffer.from(o.png,'base64'),rgba:Buffer.from(o.rgba,'base64')};};
 const joinTxt=await p0.evaluate(q=>orgJoinLink(q),JOIN),reqTxt=await p0.evaluate(r=>orgReqLink(r),REQ);
 const J=await mk(joinTxt),Q=await mk(reqTxt);
 const png={join:path.join(TMP,'join.png'),req:path.join(TMP,'req.png')};fs.writeFileSync(png.join,J.png);fs.writeFileSync(png.req,Q.png);await b0.close();
 // YUV4MPEG2 (4:2:0) — قالبی که Chromium برای --use-file-for-fake-video-capture می‌خواند
 const y4m=(k,rgba)=>{const W=640,H=480,Y=Buffer.alloc(W*H),U=Buffer.alloc(W*H/4),V=Buffer.alloc(W*H/4);
   for(let y=0;y<H;y++)for(let x=0;x<W;x++){const i=(y*W+x)*4,r=rgba[i],g=rgba[i+1],bl=rgba[i+2];Y[y*W+x]=Math.max(0,Math.min(255,Math.round(0.257*r+0.504*g+0.098*bl+16)));
     if(!(y&1)&&!(x&1)){const j=(y/2)*(W/2)+x/2;U[j]=Math.max(0,Math.min(255,Math.round(-0.148*r-0.291*g+0.439*bl+128)));V[j]=Math.max(0,Math.min(255,Math.round(0.439*r-0.368*g-0.071*bl+128)));}}
   const fr=Buffer.concat([Buffer.from('FRAME\n'),Y,U,V]),out=path.join(TMP,k+'.y4m');
   fs.writeFileSync(out,Buffer.concat([Buffer.from(`YUV4MPEG2 W${W} H${H} F10:1 Ip A1:1 C420jpeg\n`),...Array(20).fill(fr)]));return out;};
 const vid={join:y4m('join',J.rgba),req:y4m('req',Q.rgba)};
 ok(fs.statSync(vid.join).size>100000&&fs.statSync(vid.req).size>100000,'ویدیوی دوربین ساختگی با بارکد QR واقعی ساخته شد');

 const launch=v=>chromium.launch({args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream','--use-file-for-fake-video-capture='+v]});
 const newPg=async(br,init)=>{const ctx=await br.newContext({permissions:['camera'],viewport:{width:900,height:900}});
   await ctx.addInitScript(init||(()=>{delete window.BarcodeDetector;}));
   const R=[];await ctx.route('**/rest/v1/rpc/**',async rt=>{const fn=rt.request().url().split('/').pop();let a={};try{a=JSON.parse(rt.request().postData()||'{}');}catch{}R.push([fn,a]);
     const H={fb_org_enroll:()=>({error:'invalid'}),fb_org_join_peek:()=>({name:'لپ‌تاپ اتاق ۳'}),fb_org_join_approve_dev:()=>({name:'لپ‌تاپ اتاق ۳',device:'d9'}),
       fb_org_info_dev:()=>({id:'acme',name:'شرکت آزمون',status:'active',me:{admin:true},db:{kind:'shared'}}),fb_org_qr_dev:()=>({o:'acme',t:JOIN.t,s:JOIN.s,ttl:600,name:'شرکت آزمون'})};
     const body=H[fn]?H[fn](a):(/list/.test(fn)?[]:null);await rt.fulfill({status:200,contentType:'application/json',body:JSON.stringify(body)});});
   await ctx.route('**/fonts.googleapis.com/**',rt=>rt.abort());
   const pg=await ctx.newPage();const errs=[];pg.on('pageerror',e=>errs.push(String(e)));pg.on('dialog',d=>d.accept());pg.R=R;pg.errs=errs;
   await pg.goto(base+'/#/join');await boot(pg);return pg;};
 const scanJoin=async(pg,label)=>{
   ok(await pg.$('text=اسکن بارکد با دوربین')!==null,label+': دکمهٔ «اسکن بارکد با دوربین» در صفحهٔ عضویت هست');
   await pg.click('text=اسکن بارکد با دوربین');
   await pg.waitForFunction(()=>!document.querySelector('dialog.scan-dlg')&&/بارکد معتبر نیست/.test(document.querySelector('#app .err')?.textContent||''),null,{timeout:20000}).catch(()=>{});
   const enr=pg.R.find(x=>x[0]==='fb_org_enroll');
   return {enr,err:await pg.evaluate(()=>document.querySelector('#app .err')?.textContent||'')};};

 // ۱) صفحهٔ عضویت — مرورگر بدون BarcodeDetector (iOS، ویندوز/لینوکس) ⇒ jsQR روی فریم‌های دوربین
 const B1=await launch(vid.join);
 {const pg=await newPg(B1);await pg.click('text=اسکن بارکد با دوربین');await pg.waitForSelector('dialog.scan-dlg[data-engine]',{timeout:15000});
  const eng=await pg.$eval('dialog.scan-dlg',d=>d.dataset.engine);await pg.screenshot({path:path.join(SHOTS,'scan-join.png')});
  await pg.waitForFunction(()=>!document.querySelector('dialog.scan-dlg')&&/بارکد معتبر نیست/.test(document.querySelector('#app .err')?.textContent||''),null,{timeout:20000}).catch(()=>{});
  const enr=pg.R.find(x=>x[0]==='fb_org_enroll');
  ok(eng==='jsqr','بدون BarcodeDetector موتور jsQR انتخاب شد');
  ok(enr&&enr[1].o===JOIN.o&&enr[1].t===JOIN.t&&enr[1].s===JOIN.s,'صفحهٔ عضویت: بارکد واقعی از دوربین خوانده و fb_org_enroll با o/t/s درست صدا زده شد');
  ok(/بارکد معتبر نیست/.test(await pg.evaluate(()=>document.querySelector('#app .err')?.textContent||'')),'پاسخ سرور (بارکد نامعتبر) روی صفحه نمایش داده شد');
  ok(!pg.errs.length,'بدون خطای جاوااسکریپت'+(pg.errs.length?': '+pg.errs.join(' | '):''));await pg.context().close();}
 // ۲) BarcodeDetector هست ولی همیشه رد می‌شود (اندروید بدون سرویس‌های گوگل) ⇒ برگشت خودکار به jsQR
 {const pg=await newPg(B1,()=>{window.BarcodeDetector=class{static async getSupportedFormats(){return ['qr_code'];}async detect(){window.__rej=(window.__rej||0)+1;throw new DOMException('Barcode detection service unavailable.','NotSupportedError');}};});
  const r=await scanJoin(pg,'تشخیص‌گر خراب');
  ok(r.enr&&r.enr[1].o===JOIN.o&&await pg.evaluate(()=>window.__rej>=3),'تشخیص‌گر بومی خراب: پس از ۳ خطا به jsQR برگشت و بارکد خوانده شد');await pg.context().close();}
 // ۳) BarcodeDetector بدون پشتیبانی qr_code ⇒ jsQR
 {const pg=await newPg(B1,()=>{window.BarcodeDetector=class{static async getSupportedFormats(){return ['ean_13'];}async detect(){window.__used=1;return [];}};});
  const r=await scanJoin(pg,'بدون qr_code');ok(r.enr&&!(await pg.evaluate(()=>window.__used)),'BarcodeDetector بدون qr_code کنار گذاشته شد و jsQR خواند');await pg.context().close();}
 // ۴) BarcodeDetector سالم ⇒ همان بومی استفاده می‌شود
 {const pg=await newPg(B1,()=>{window.BarcodeDetector=class{static async getSupportedFormats(){return ['qr_code'];}async detect(v){window.__nat=(window.__nat||0)+1;return window.__nat>2&&v.videoWidth?[{rawValue:window.__JT}]:[];}};});
  await pg.evaluate(t=>{window.__JT=t;},joinTxt);await pg.click('text=اسکن بارکد با دوربین');await pg.waitForSelector('dialog.scan-dlg[data-engine]',{timeout:15000});
  const eng=await pg.$eval('dialog.scan-dlg',d=>d.dataset.engine).catch(()=>'');
  await pg.waitForFunction(()=>!document.querySelector('dialog.scan-dlg')&&/بارکد معتبر نیست/.test(document.querySelector('#app .err')?.textContent||''),null,{timeout:15000}).catch(()=>{});
  ok(eng==='native'&&pg.R.some(x=>x[0]==='fb_org_enroll'),'BarcodeDetector سالم: موتور بومی خواند');await pg.context().close();}
 // ۵) انتخاب تصویر بارکد (بدون دوربین) و بی‌اجازهٔ دوربین
 {const pg=await newPg(B1,()=>{delete window.BarcodeDetector;navigator.mediaDevices.getUserMedia=()=>Promise.reject(new DOMException('denied','NotAllowedError'));});
  await pg.click('text=اسکن بارکد با دوربین');await pg.waitForSelector('dialog.scan-dlg .scan-wrap.scan-off',{timeout:10000});
  ok(/اجازهٔ دوربین داده نشد/.test(await pg.$eval('dialog.scan-dlg .scan-msg',e=>e.textContent))&&await pg.$('dialog.scan-dlg')!==null,'بی‌اجازهٔ دوربین: پیام روشن و پنجره باز می‌ماند (نه بسته شدن بی‌صدا)');
  await pg.setInputFiles('dialog.scan-dlg input[type=file]',png.join);
  await pg.waitForFunction(()=>!document.querySelector('dialog.scan-dlg')&&/بارکد معتبر نیست/.test(document.querySelector('#app .err')?.textContent||''),null,{timeout:15000}).catch(()=>{});
  ok(pg.R.some(x=>x[0]==='fb_org_enroll'&&x[1].s===JOIN.s),'«انتخاب تصویر بارکد»: بارکد از عکس خوانده شد');await pg.context().close();}
 await B1.close();

 // ۶) صفحهٔ مدیریت سازمان (دستگاه مدیر): «اسکن بارکد دستگاه» ⇒ بارکد درخواست دستگاه بدون دوربین ⇒ تأیید عضویت
 const B2=await launch(vid.req);
 {const pg=await newPg(B2);
  await pg.evaluate(()=>{DB.set('auth',{on:false});orgPut({id:'acme',name:'شرکت آزمون',dev:'dv1',tok:'tk1'});ORG_ID='acme';location.hash='#/org/qr';});await pg.waitForTimeout(800);
  const btn=await pg.waitForSelector('text=اسکن بارکد دستگاه',{timeout:10000}).catch(()=>null);
  ok(!!btn,'صفحهٔ مدیریت سازمان: دکمهٔ «اسکن بارکد دستگاه» هست');
  if(btn){await btn.click();await pg.waitForSelector('dialog.scan-dlg[data-engine]',{timeout:15000});await pg.screenshot({path:path.join(SHOTS,'scan-org.png')});
   await pg.waitForSelector('text=تأیید عضویت دستگاه',{timeout:20000}).catch(()=>{});
   const peek=pg.R.find(x=>x[0]==='fb_org_join_peek');
   ok(peek&&peek[1].r===REQ,'بارکد درخواست دستگاه از دوربین خوانده شد و fb_org_join_peek با شناسهٔ درست رفت');
   ok(/لپ‌تاپ اتاق ۳/.test(await pg.evaluate(()=>[...document.querySelectorAll('dialog[open]')].pop()?.textContent||'')),'پنجرهٔ تأیید نام دستگاه را نشان داد');
   await pg.evaluate(()=>[...[...document.querySelectorAll('dialog[open]')].pop().querySelectorAll('button')].find(b=>/عضو شود/.test(b.textContent)).click());await pg.waitForTimeout(500);
   const ap=pg.R.find(x=>x[0]==='fb_org_join_approve_dev');
   ok(ap&&ap[1].r===REQ&&ap[1].d==='dv1'&&ap[1].tok==='tk1','تأیید عضویت با گواهی دستگاه مدیر (fb_org_join_approve_dev) ارسال شد');}
  // ورود دستی کد در همان پنجره
  pg.R.length=0;await pg.evaluate(()=>{navigator.mediaDevices.getUserMedia=()=>Promise.reject(new DOMException('no','NotFoundError'));});
  await pg.click('text=اسکن بارکد دستگاه');await pg.waitForSelector('dialog.scan-dlg .scan-man',{timeout:10000});
  await pg.fill('dialog.scan-dlg .scan-man',REQ);await pg.click('dialog.scan-dlg >> text=ادامه با کد');await pg.waitForTimeout(500);
  ok(pg.R.some(x=>x[0]==='fb_org_join_peek'&&x[1].r===REQ),'ورود دستی کد در پنجرهٔ اسکنر (وقتی دوربین نیست)');
  ok(!pg.errs.length,'بدون خطای جاوااسکریپت'+(pg.errs.length?': '+pg.errs.join(' | '):''));}
 await B2.close();app.close();fs.rmSync(TMP,{recursive:true,force:true});
})().catch(e=>{console.error(e);process.exit(1);});
