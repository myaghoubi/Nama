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

 await pg.screenshot({path:path.join(SHOTS,'connectors.png')}).catch(()=>{});
 ok(errs.length===0,'no page errors'+(errs.length?': '+errs.slice(0,3).join(' | '):''));
 await b.close();app.close();
})();
