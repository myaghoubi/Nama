// کانکتورها (1.57.0): کاتالوگ، اعتبارنامه، ساخت درخواست، اجرای اقدام درون‌برنامه‌ای، نود کانکتور در طراح و موتور
const http=require('http'),fs=require('fs'),path=require('path'),{chromium}=require('playwright');
const ROOT=process.env.ROOT||path.resolve(__dirname,'../..'),SHOTS=process.env.SHOTS||require('os').tmpdir();
const app=http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p==='/')p='/index.html';fs.readFile(path.join(ROOT,p),(e,b)=>{if(e){r.writeHead(404);r.end();}else{r.writeHead(200,{'content-type':{'.js':'text/javascript','.html':'text/html','.css':'text/css','.xml':'application/xml'}[path.extname(p)]||'application/octet-stream'});r.end(b);}});});
const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)process.exitCode=1;};
(async()=>{await new Promise(r=>app.listen(0,r));const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:1300,height:950}});
 const pg=await ctx.newPage();const errs=[];pg.on('pageerror',e=>errs.push(String(e)));pg.on('dialog',d=>d.accept());
 await pg.goto(`http://localhost:${app.address().port}/`);await pg.evaluate(()=>{DB.set('auth',{on:false});});await pg.reload();await pg.waitForTimeout(400);

 // ۱) کاتالوگ
 const cat=await pg.evaluate(()=>CONNECTORS.map(c=>c.id));
 ok(['http','bale','telegram','sms','internal'].every(x=>cat.includes(x)),'catalog has http, bale, telegram, sms, internal');
 ok(await pg.evaluate(()=>connById('bale').net===true&&connById('internal').net===false),'bale is network, internal is local');

 // ۲) انبار اعتبارنامه
 const cr=await pg.evaluate(()=>{connCredSave({id:'c1',name:'ربات من',conn:'bale',kind:'token',data:{token:'AAA:BBB'}});
   connCredSave({id:'c2',name:'کلید پیامک',conn:'sms',kind:'sms',data:{base:'https://api.kavenegar.com/v1',key:'KV',from:'3000'}});
   return {bale:connCredsFor('bale').length,byId:(connCredById('c1')||{}).name,sms:connCredsFor('sms').length};});
 ok(cr.bale===1&&cr.byId==='ربات من'&&cr.sms===1,'credential store: save / list by connector / fetch by id');
 ok(await pg.evaluate(()=>{connCredDrop('c1');return connCredById('c1')===null&&connCredsFor('bale').length===0;}),'credential store: delete');
 await pg.evaluate(()=>connCredSave({id:'c1',name:'ربات من',conn:'bale',kind:'token',data:{token:'AAA:BBB'}}));

 // ۳) اعتبارسنجی نود کانکتور
 const v1=await pg.evaluate(()=>connValidate({label:'پیام',conn:{c:'bale',op:'send',cred:'c1',in:{}}}).length);
 ok(v1>0,'validate: bale node without chat/text is rejected');
 const v2=await pg.evaluate(()=>connValidate({label:'پیام',conn:{c:'bale',op:'send',cred:'c1',in:{chat:'123',text:'سلام'}}}));
 ok(v2.length===0,'validate: complete bale node passes');
 const v3=await pg.evaluate(()=>connValidate({label:'پیام',conn:{c:'bale',op:'send',cred:'',in:{chat:'1',text:'x'}}}).some(x=>/اعتبارنامه/.test(x)));
 ok(v3,'validate: network node without a credential is rejected');

 // ۴) ساخت درخواست (توکن در مسیر، جای‌گذاری {متغیر} در بدنه)
 const req=await pg.evaluate(()=>{const op=connOp('bale','send'),cred=connCredById('c1');
   const V=connResolveInputs(op,{chat:'{شناسه}',text:'سلام {نام}'},{'شناسه':'555','نام':'مهدی'});
   const r=op.req(V,cred);return {url:r.url,chat:r.body.chat_id,text:r.body.text,method:r.method};});
 ok(req.url.includes('/botAAA:BBB/sendMessage')&&req.method==='POST','bale request: bot token injected into the path');
 ok(req.chat==='555'&&req.text==='سلام مهدی','bale request: {var} substituted in chat_id and text');
 // پیامک: کلید در مسیر، گیرنده در query
 const sreq=await pg.evaluate(()=>{const op=connOp('sms','send'),cred=connCredById('c2');
   const V=connResolveInputs(op,{to:'{موبایل}',text:'کد {کد}'},{'موبایل':'0912','کد':'77'});const r=op.req(V,cred);return r.url;});
 ok(sreq.includes('/KV/sms/send.json')&&/receptor=0912/.test(sreq)&&/sender=3000/.test(sreq),'sms request: key in path, receptor and sender in query');

 // ۵) اجرای اقدام درون‌برنامه‌ای (محلی، بدون شبکه)
 const loc=await pg.evaluate(async()=>{const n={label:'تنظیم',conn:{c:'internal',op:'set',in:{set:'وضعیت = تأییدشده\nمبلغ = {پایه} * 2'}}};
   const res=await connRun(n,{'پایه':50},{id:'x',log:[]});return res;});
 ok(loc&&loc['وضعیت']==='تأییدشده'&&Number(loc['مبلغ'])===100,'internal set: computes and returns case variables locally');

 // ۶) اعتبارسنجی مدل با نود کانکتور (نود svc که conn دارد نباید خطای «آدرس سرویس» بدهد)
 const parsed=await pg.evaluate(()=>{
   const m={id:'P',nodes:[{id:'S',type:'start'},
     {id:'V',type:'svc',label:'اعلان',conn:{c:'bale',op:'send',cred:'c1',in:{chat:'1',text:'hi'}}},
     {id:'T',type:'task',label:'کار',formId:'',roles:[]},{id:'E',type:'end'}],
     edges:[{from:'S',to:'V'},{from:'V',to:'T'},{from:'T',to:'E'}]};
   const val=validateModel(m);
   return {errors:val.errors};
 });
 ok(parsed.errors&&!parsed.errors.some(e=>/آدرس سرویس/.test(e)),'validateModel: connector node does not trigger a raw-URL error');
 const badConn=await pg.evaluate(()=>{
   const m={id:'P',nodes:[{id:'S',type:'start'},
     {id:'V',type:'svc',label:'اعلان',conn:{c:'bale',op:'send',cred:'c1',in:{}}},
     {id:'T',type:'task',label:'کار',formId:'',roles:[]},{id:'E',type:'end'}],
     edges:[{from:'S',to:'V'},{from:'V',to:'T'},{from:'T',to:'E'}]};
   return validateModel(m).errors.some(e=>/اعلان/.test(e));
 });
 ok(badConn,'validateModel: an incomplete connector node surfaces its own errors');

 // ۷) برچسب سرویس برای نود کانکتور
 ok(await pg.evaluate(()=>svcLabel({conn:{c:'telegram',op:'send'},url:'conn:telegram/send'})==='تلگرام'),'svcLabel: shows connector name for connector nodes');

 // ۸) تنظیم واسط (پراکسی)
 ok(await pg.evaluate(()=>{connProxySet(true);const a=connProxyOn();connProxySet(false);return a===true&&connProxyOn()===false;}),'proxy toggle persists and reads back');

 // ۹) مسیر نقطه‌دار در {متغیر} (scopeGet/svcTpl) و تقدم کلید تخت
 ok(await pg.evaluate(()=>svcTpl('{پاسخ.کد}',{'پاسخ':{کد:'7'}})==='7'&&svcTpl('{x}',{x:'y'})==='y'),'svcTpl: dotted path resolves (jget), flat key still works');
 ok(await pg.evaluate(()=>svcTpl('{a.b}',{'a.b':'flat','a':{b:'nested'}})==='flat'),'svcTpl: a flat dotted key wins over the nested path');
 ok(await pg.evaluate(()=>{const o=calcRun('ج = {پاسخ.n} * 2',{'پاسخ':{n:4}});return Number(o['ج'])===8;}),'calc: dotted path works inside expressions');

 // ۱۰) اجرای آزمایشی — اسکن متغیر، ماسک رمز، مسیرهای پاسخ
 ok(await pg.evaluate(()=>{const vs=connScanVars({c:'bale',op:'send',in:{chat:'{شناسه}',text:'سلام {نام}'}});return vs.includes('شناسه')&&vs.includes('نام')&&vs.length===2;}),'connScanVars: collects {vars} referenced in field values');
 ok(await pg.evaluate(()=>{const m=connMasker({kind:'token',data:{token:'SECRET123'}});return m('bot SECRET123 /x').indexOf('SECRET123')<0&&/•••/.test(m('SECRET123'));}),'connMasker: hides credential secrets in displayed text');
 ok(await pg.evaluate(()=>{const ps=connPaths({result:{message_id:9,arr:[{id:1}]}}).map(x=>x.path);return ps.includes('result.message_id')&&ps.includes('result.arr.0.id');}),'connPaths: lists leaf paths incl. array index');

 // ۱۱) trace: اقدام محلی و ساخت درخواست شبکه‌ای پیش از فراخوانی
 const tr=await pg.evaluate(async()=>{const trace={};const out=await connRun({label:'t',conn:{c:'internal',op:'set',in:{set:'وضعیت = ثبت\nمبلغ = {پایه}*2'}}},{'پایه':5},{id:'t',vars:{},history:[]},trace);return {local:trace.local,v:out['وضعیت'],m:Number(out['مبلغ'])};});
 ok(tr.local===true&&tr.v==='ثبت'&&tr.m===10,'connRun trace: local action reports local=true and computed vars');
 const trq=await pg.evaluate(async()=>{connCredSave({id:'c3',name:'b',conn:'bale',kind:'token',data:{token:'TOK:EN'}});const trace={};try{await connRun({label:'t',conn:{c:'bale',op:'send',cred:'c3',in:{chat:'{id}',text:'hi {nm}'}}},{id:'55',nm:'X'},{id:'t',vars:{},history:[]},trace);}catch(e){}return trace.request?{m:trace.request.method,url:trace.request.url,body:trace.request.body}:null;});
 ok(trq&&trq.m==='POST'&&/\/botTOK:EN\/sendMessage/.test(trq.url)&&/"chat_id":"55"/.test(trq.body)&&/hi X/.test(trq.body),'connRun trace: request (method/url/body) is built before the network call');

 // ۱۲) کانکتورهای تازه (1.59.0): Gmail، Moodle، وب‌سرویس چندمنظوره
 ok(await pg.evaluate(()=>['gmail','moodle','ws'].every(x=>CONNECTORS.some(c=>c.id===x))),'catalog has gmail, moodle, ws');
 // Gmail ارسال: raw به‌صورت base64url و شامل گیرنده/موضوع/متن
 const gm=await pg.evaluate(()=>{const op=connOp('gmail','send');const V=connResolveInputs(op,{to:'a@b.com',subject:'سلام {x}',text:'متن {y}'},{x:'۱',y:'ز'});const r=op.req(V,{kind:'bearer',data:{token:'TKN'}});
   const raw=r.body.raw;const mime=decodeURIComponent(escape(atob(raw.replace(/-/g,'+').replace(/_/g,'/'))));return {url:r.url,auth:r.headers.Authorization,b64url:!/[+/=]/.test(raw),hasTo:/To: a@b\.com/.test(mime),hasText:/متن/.test(mime)};});
 ok(gm.url.endsWith('/messages/send')&&gm.auth==='Bearer TKN','gmail send: endpoint + bearer auth header');
 ok(gm.b64url&&gm.hasTo&&gm.hasText,'gmail send: body.raw is base64url MIME with recipient and body');
 ok(await pg.evaluate(()=>{const op=connOp('gmail','list');const r=op.req({max:'5',q:'is:unread'},{kind:'bearer',data:{token:'T'}});return /maxResults=5/.test(r.url)&&/q=is%3Aunread/.test(r.url);}),'gmail list: maxResults and url-encoded q');
 // Moodle: بدنهٔ فرم شامل توکن، تابع و پارامتر
 const mo=await pg.evaluate(()=>{const op=connOp('moodle','call');const V=connResolveInputs(op,{fn:'core_user_get_users_by_field',params:'field = email\nvalues[0] = {ایمیل}'},{'ایمیل':'u@x.com'});
   const r=op.req(V,{kind:'moodle',data:{base:'https://lms.example.com/',token:'MTOK'}});return {url:r.url,ct:r.headers['content-type'],body:r.body};});
 ok(mo.url==='https://lms.example.com/webservice/rest/server.php'&&/x-www-form-urlencoded/.test(mo.ct),'moodle: REST endpoint + form content-type (trailing slash trimmed)');
 ok(/wstoken=MTOK/.test(mo.body)&&/wsfunction=core_user_get_users_by_field/.test(mo.body)&&/moodlewsrestformat=json/.test(mo.body)&&/field=email/.test(mo.body)&&/values%5B0%5D=u%40x\.com/.test(mo.body),'moodle: form body has token, wsfunction, format and bracketed array param');
 // وب‌سرویس: JSON-WSP و SOAP
 const jw=await pg.evaluate(()=>{const op=connOp('ws','jsonwsp');const V=connResolveInputs(op,{url:'https://s/x',mname:'getItem',args:'id = {n}'},{n:7});const r=op.req(V,{});const b=r.body;return {t:b.type,m:b.methodname,id:b.args.id};});
 ok(jw.t==='jsonwsp/request'&&jw.m==='getItem'&&Number(jw.id)===14/2,'ws jsonwsp: builds {type,methodname,args} (arg computed from {n})');
 const so=await pg.evaluate(()=>{const op=connOp('ws','soap');const V=connResolveInputs(op,{url:'https://s/x',action:'urn:svc#M',xml:'<e>{v}</e>'},{v:'VAL'});const r=op.req(V,{});return {ct:r.headers['content-type'],act:r.headers.SOAPAction,body:r.body};});
 ok(/text\/xml/.test(so.ct)&&so.act==='"urn:svc#M"'&&so.body==='<e>VAL</e>','ws soap: text/xml content-type, quoted SOAPAction, templated XML body');
 // اعتبارسنجی: نود gmail بدون اعتبارنامه رد می‌شود (auth فقط bearer، بدون none)
 ok(await pg.evaluate(()=>connValidate({label:'g',conn:{c:'gmail',op:'send',cred:'',in:{to:'a@b.com',text:'x'}}}).some(e=>/اعتبارنامه/.test(e))),'validate: gmail node without credential is rejected');

 // ۱۳) رگرسیون دیالوگ اجرای آزمایشی: connRun باید نود {conn:obj} بگیرد، نه خود پیکربندی (باگ «کانکتور undefined»)
 const dlg=await pg.evaluate(async()=>{
   document.querySelectorAll('dialog.dlg').forEach(d=>d.remove());
   connTestDialog({c:'internal',op:'set',in:{set:'وضعیت = ثبت'}});
   await new Promise(r=>setTimeout(r,80));
   const run=[...document.querySelectorAll('.dlg-foot button')].find(b=>/اجرا/.test(b.textContent));
   if(!run)return {noBtn:true};
   run.click();
   await new Promise(r=>setTimeout(r,300));
   const txt=(document.querySelector('.conn-test-out')||{}).textContent||'';
   return {undef:/کانکتور/.test(txt)&&/undefined|ناشناخته/.test(txt),result:/ثبت/.test(txt)};
 });
 ok(dlg&&!dlg.noBtn&&!dlg.undef&&dlg.result,'test-run dialog: runs connRun with a proper node (no "connector undefined"), shows local result');

 await pg.screenshot({path:path.join(SHOTS,'connectors.png')}).catch(()=>{});
 ok(errs.length===0,'no page errors'+(errs.length?': '+errs.slice(0,3).join(' | '):''));
 await b.close();app.close();
})();
