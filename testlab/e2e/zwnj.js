// 1.161.2: نیم‌فاصله در پاسخ دستیار هوشمند
const http=require('http'),fs=require('fs'),path=require('path'),{chromium}=require('playwright');const ROOT=process.env.ROOT||path.resolve(__dirname,'../..'),SH=process.env.SHOTS||require('os').tmpdir();
const ok=(c,m,x)=>{console.log((c?'PASS ':'FAIL ')+m+(c?'':' '+JSON.stringify(x===undefined?'':x).slice(0,900)));if(!c)process.exitCode=1;};
const app=http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p==='/')p='/index.html';fs.readFile(path.join(ROOT,p),(e,b)=>{if(e){r.writeHead(404);r.end();}else{r.writeHead(200,{'content-type':{'.js':'text/javascript','.html':'text/html','.css':'text/css'}[path.extname(p)]||'application/octet-stream'});r.end(b);}});});
(async()=>{await new Promise(r=>app.listen(0,r));const b=await chromium.launch(),pg=await b.newPage(),errs=[];pg.on('pageerror',e=>errs.push(String(e)));await pg.goto(`http://localhost:${app.address().port}/`);await pg.waitForFunction(()=>typeof KV_READY!=='undefined'&&KV_READY);const J=(f,a)=>pg.evaluate(f,a),Z='\u200c';
 const fix=L=>J(L=>L.map(aiZw).map(s=>s.replace(/\u200c/g,'_')),L);
 let r=await fix(['داده\u200bها','می\u00adشود','فرم¬ها','می&zwnj;توان','گزارش\\u200cها','نمی\u2060شود']);ok(r.join()==='داده_ها,می_شود,فرم_ها,می_توان,گزارش_ها,نمی_شود','other forms of the half-space',r);
 r=await fix(['دادهها ذخیره میشوند و نمیتوان گزارشهای قبلی را دید.','کاربران ثبتنام کردهاند؛ همگامسازی انجام شدهاست','صفحهای تازه، کتابهایم، پیشفرض','میخواهید فرآیندها را میبینید']);
 ok(r[0]==='داده_ها ذخیره می_شوند و نمی_توان گزارش_های قبلی را دید.'&&/ثبت_نام کرده_اند؛ همگام_سازی/.test(r[1])&&r[2]==='صفحه_ای تازه، کتاب_هایم، پیش_فرض'&&r[3]==='می_خواهید فرآیندها را می_بینید','lost half-spaces come back',r);
 const same='میان میز و میدان، میلیون میلیارد میزان میزبان میهمان؛ تنها تنهایی نهایی رهایی انتها انتهای انتهایی بها بهای منتها اشتها فقها شبها شبهات سها طاها خواهد درها فردا برنامه نامه نقشه آمده داده شده بنده شنبه مرداد شهرداری امید خواهند دانشگاه';r=await fix([same,'داده‌ها می‌شود شده‌اند','English users & <b>','`دادهها` و\n```\nمیشود\n```']);
 ok(r[0]===same||r[0].replace(/شب_ها|در_ها/g,m=>m.replace('_',''))===same,'ordinary words stay',r[0]);ok(r[1]==='داده_ها می_شود شده_اند'&&r[2]==='English users & <b>'&&r[3]==='`دادهها` و\n```\nمیشود\n```','right text and code stay',r);
 // نمایش و دستورالعمل
 r=await J(async()=>{const d=aiMd('## دادهها\n- میشود **گزارشها**\n\n| فرمها |\n|---|\n| نمیشود |');const s=await aiSystem(1,'x',{});return [d.textContent.replace(/\u200c/g,'_'),/U\+200C/.test(s)];});ok(r[0]==='داده_هامی_شود گزارش_هافرم_هانمی_شود'&&r[1],'headings, lists and tables; model is told',r);
 r=await J(()=>{const t=performance.now();aiZw('دادهها میشود و کاربران میتوانند گزارشهای خود را ببینند. '.repeat(2000));return performance.now()-t;});ok(r<400,'fast on long text',r);
 ok(!errs.length,'no page errors '+errs[0]);await b.close();app.close();})().catch(e=>{console.error(e);process.exit(1);});
