// 1.120.0: دستیار هوشمند — تشخیص CORS از قطعی، و ارسال از طریق سرور برنامه (fb-conn)
const http=require('http'),fs=require('fs'),path=require('path'),{chromium}=require('playwright');
const ROOT=process.env.ROOT||path.resolve(__dirname,'../..');
const app=http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p==='/')p='/index.html';fs.readFile(path.join(ROOT,p),(e,b)=>{if(e){r.writeHead(404);r.end();}else{r.writeHead(200,{'content-type':{'.js':'text/javascript','.html':'text/html','.css':'text/css'}[path.extname(p)]||'application/octet-stream'});r.end(b);}});});
const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)process.exitCode=1;};
// سرویس بدون CORS
let hits=[];const svc=http.createServer((q,r)=>{hits.push(q.method+' '+q.url);r.writeHead(q.method==='OPTIONS'?404:200,{'content-type':'application/json'});r.end('{}');});
(async()=>{await new Promise(r=>app.listen(0,r));await new Promise(r=>svc.listen(0,r));const SV=`http://localhost:${svc.address().port}/ai/v1`,b=await chromium.launch(),errs=[],R=[];let mode='ok';
 const cx=await b.newContext({viewport:{width:1200,height:900}});await cx.route('**/fonts.googleapis.com/**',r=>r.abort());await cx.route('**/rest/v1/**',r=>r.abort());await cx.addInitScript(()=>{try{localStorage.setItem('fb.sample','1');}catch{}});
 await cx.route('https://dead.example/**',r=>r.abort());
 const H={'access-control-allow-origin':'*','access-control-allow-headers':'*'};
 await cx.route('**/functions/v1/fb-conn',async rt=>{const q=rt.request();if(q.method()==='OPTIONS')return rt.fulfill({status:204,headers:H});const s=JSON.parse(q.postData());R.push(s);
   const J=(st,o)=>rt.fulfill({status:st,headers:H,contentType:'application/json',body:JSON.stringify(o)});
   if(mode==='big')return J(413,{error:'payload too large'});if(mode==='dead')return J(502,{error:'upstream fetch failed: dns error'});if(mode==='slow')return J(502,{error:'upstream fetch failed: upstream timeout'});if(mode==='401')return J(200,{status:401,body:{error:{message:'bad key'}}});
   if(/\/models$/.test(s.url))return J(200,{status:200,body:{data:[{id:'gemini-x'},{id:'gpt-y'}]}});return J(200,{status:200,body:{choices:[{message:{content:'آماده‌ام'},finish_reason:'stop'}],usage:{}}});});
 const pg=await cx.newPage();pg.on('pageerror',e=>errs.push(String(e)));await pg.goto(`http://localhost:${app.address().port}/`);await pg.waitForFunction(()=>KV_READY);await pg.evaluate(()=>{DB.set('auth',{on:false});});await pg.reload();await pg.waitForFunction(()=>KV_READY);
 // تشخیص علت
 const why=async base=>pg.evaluate(async b=>{try{await aiModels({kind:'compat',base:b,key:'k'});return 'ok';}catch(e){return e.message;}},base);
 let m=await why(SV);ok(/CORS/.test(m)&&/در دسترس است/.test(m)&&!hits.some(x=>x==='GET /ai/v1/chat'),'سرویس بدون CORS: علت دقیق گفته می‌شود');
 m=await why('https://dead.example/v1');ok(/نمی‌توان وصل شد/.test(m)&&/سرور برنامه/.test(m),'سرویس خارج از دسترس: پیام جدا');m=await why('');ok(/نشانی پایه/.test(m),'نشانی پایهٔ خالی');
 // پنجرهٔ مدل
 await pg.evaluate(()=>{location.hash='#/ai/settings';});await pg.waitForSelector('button:has-text("افزودن مدل")');await pg.click('button:has-text("افزودن مدل")');const D='dialog[open] ';await pg.waitForSelector(D+'.ai-relay',{state:'attached'});
 await pg.locator(D+'select').first().selectOption('compat');await pg.fill(D+'input[type=url]','https://dead.example/ai/v1/chat/completions/');await pg.fill(D+'input[type=password]','sk-1');
 await pg.click(D+'button:has-text("دریافت فهرست مدل‌ها")');await pg.waitForSelector(D+'.ai-relay-try');ok(!await pg.isVisible(D+'label.row:has-text("num_ctx")')&&await pg.locator(D+'.ai-relay-try').evaluate(e=>{const r=e.getBoundingClientRect();return document.elementFromPoint(r.x+9,r.y+9)===e;}),'خطا و دکمه در دید؛ گزینهٔ Ollama پنهان');if(process.env.SHOT)await pg.screenshot({path:process.env.SHOT+'/ai1.png'});
 ok(!R.length&&!await pg.isChecked(D+'.ai-relay'),'بدون خواست کاربر چیزی از سرور برنامه نمی‌گذرد');
 await pg.click(D+'.ai-relay-try');await pg.waitForFunction(()=>/۲ مدل پیدا شد/.test(document.querySelector('dialog[open]').textContent));
 ok(R[0].url==='https://dead.example/ai/v1/models'&&R[0].headers.authorization==='Bearer sk-1'&&await pg.isChecked(D+'.ai-relay'),'از طریق سرور: فهرست مدل‌ها، نشانی پاک‌سازی‌شده و گزینه روشن');
 ok(await pg.locator(D+'.aim-l:visible button').count()===2,'فهرست مدل‌ها خودش باز می‌شود، حتی وقتی کادر مدل پر است');await pg.fill(D+'.ai-model','نیست-اصلا');ok(await pg.locator(D+'.aim-l button').count()===0,'جستجو در فهرست');await pg.fill(D+'.ai-model','');await pg.locator(D+'.aim-l button').first().click();ok(await pg.inputValue(D+'.ai-model')!==''&&!await pg.isVisible(D+'.aim-l'),'انتخاب از فهرست');await pg.click(D+'.aim-b');ok(await pg.locator(D+'.aim-l button').count()===2,'بازگشایی همهٔ مدل‌ها با وجود مقدار');
 await pg.fill(D+'.ai-model','gemini-x');await pg.keyboard.press('Escape');ok(await pg.isVisible(D+'.ai-model'),'Escape فقط فهرست را می‌بندد');await pg.click(D+'button:has-text("آزمایش اتصال")');await pg.waitForFunction(()=>/پاسخ مدل: آماده‌ام/.test(document.querySelector('dialog[open]').textContent));
 ok(R.at(-1).timeout===120000&&JSON.parse(R.at(-1).body).model==='gemini-x','آزمایش گفتگو از طریق سرور');
 for(const [k,re] of [['401',/HTTP 401: bad key/],['dead',/هم نتوانست/],['slow',/مهلت/],['big',/بزرگ است/]]){mode=k;await pg.click(D+'button:has-text("آزمایش اتصال")');await pg.waitForFunction(s=>new RegExp(s).test(document.querySelector('dialog[open]').textContent),re.source,{timeout:5000}).then(()=>ok(true,'پیام خطا: '+k)).catch(()=>ok(false,'پیام خطا: '+k));}
 mode='ok';await pg.click(D+'button.primary:has-text("ذخیره")');await pg.waitForTimeout(300);ok(await pg.evaluate(()=>aiCfg().providers[0].relay===true)&&/از طریق سرور برنامه/.test(await pg.textContent('.ai-prov')),'ذخیره با مدل');
 ok(await pg.evaluate(async()=>{const c=new AbortController();c.abort();try{await aiCall(aiProv(aiCfg()),{system:'x',messages:[],signal:c.signal});return '';}catch(e){return e.name;}})==='AbortError','توقف کاربر');
 ok(!errs.length,'بدون خطای صفحه '+errs.join(' | '));await b.close();app.close();svc.close();})().catch(e=>{console.error('FAIL',e);process.exit(1);});
