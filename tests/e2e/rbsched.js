// ارسال زمان‌بندی‌شدهٔ گزارش به بله (متن + تصویر نمودار)، عدم ارسال تکراری، محاسبهٔ موعد و دکمهٔ ارسال آزمایشی
const http=require('http'),fs=require('fs'),path=require('path'),{chromium}=require('playwright');
const ROOT=process.env.ROOT||path.resolve(__dirname,'../..'),LANG=process.env.LANG2||'fa',SHOTS=process.env.SHOTS||require('os').tmpdir();
const app=http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p==='/')p='/index.html';fs.readFile(path.join(ROOT,p),(e,b)=>{if(e){r.writeHead(404);r.end();}else{r.writeHead(200,{'content-type':{'.js':'text/javascript','.html':'text/html','.css':'text/css'}[path.extname(p)]||'application/octet-stream'});r.end(b);}});});
const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)process.exitCode=1;};
(async()=>{await new Promise(r=>app.listen(0,r));const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:1280,height:950}});
 const calls=[];await ctx.route(/tapi\.bale\.ai\/|\/functions\/v1\/bale-relay\//,async r=>{const u=r.request().url(),m=u.split('/').pop(),pd=r.request().postDataBuffer()||Buffer.alloc(0);
   calls.push({u,ct:r.request().headers()['content-type']||'',m,len:pd.length,text:m==='sendMessage'?new URLSearchParams(pd.toString()).get('text'):'',png:pd.includes(Buffer.from([0x89,0x50,0x4e,0x47]))});
   const cid=m==='sendMessage'?new URLSearchParams(pd.toString()).get('chat_id'):'';
   if(m==='getMe')return r.fulfill({status:200,contentType:'application/json',body:JSON.stringify({ok:true,result:{id:1114507060,is_bot:true,username:'demobot'}})});
   if(cid==='777'||cid==='1114507060')return r.fulfill({status:403,contentType:'application/json',body:JSON.stringify({ok:false,error_code:403,description:"Forbidden: bot can't initiate conversation with a user"})});
   await r.fulfill({status:200,contentType:'application/json',body:JSON.stringify({ok:true,result:{}})});});
 const pg=await ctx.newPage();const errs=[];pg.on('pageerror',e=>errs.push(String(e)));
 await pg.goto(`http://localhost:${app.address().port}/`);await pg.evaluate(l=>{localStorage.setItem('fb.sample','1');DB.set('auth',{on:false});localStorage.setItem('fbx.lang',l);},LANG);await pg.reload();await pg.waitForTimeout(500);
 await pg.evaluate(()=>{DB.set('bale',{enabled:true,token:'T:K',chatId:'555'});
   const f={id:'fs',title:'فروش',fields:[{id:'k',label:'شعبه',type:'select',options:['شمال','جنوب']}]};Store.forms=[...Store.forms,f];
   const R=Store.records;R.fs=['شمال','شمال','جنوب'].map((k,i)=>({id:'s'+i,createdAt:Date.now(),data:{k}}));Store.records=R;
   DB.set('reports',[{...rbNew(),id:'rs',title:'فروش هر شعبه',base:'fs',dims:[{col:'t0.k',bucket:''}],chart:'bar',sched:{on:true,freq:'daily',hour:0,plat:'bale',img:true,last:0}}]);});
 // موعدها
 const due=await pg.evaluate(()=>{const now=new Date(2026,11,2,10,30).getTime();return {
   d:new Date(rbSchedDue({freq:'daily',hour:8},now)).toString(),d2:new Date(rbSchedDue({freq:'daily',hour:12},now)).toString(),
   w:new Date(rbSchedDue({freq:'weekly',hour:8,dow:0},now)).getDay(),m:(()=>{const t=rbSchedDue({freq:'monthly',hour:8,dom:1},now);const j=J.toJ(new Date(t).getFullYear(),new Date(t).getMonth()+1,new Date(t).getDate());return j.jd;})()};});
 console.log(due);ok(/Dec 02 2026 08:00/.test(due.d)&&/Dec 01 2026 12:00/.test(due.d2)&&due.w===6&&due.m===1,'due times (daily, weekly on Saturday, monthly on day 1)');
 // ارسال خودکار
 const n=await pg.evaluate(()=>rbSchedTick());await pg.waitForTimeout(300);
 console.log(calls.map(c=>c.m+':'+c.len+(c.png?':png':'')));
 ok(n===1&&calls.some(c=>c.m==='sendPhoto'&&c.png)&&calls.some(c=>c.m==='sendMessage'&&/فروش هر شعبه/.test(c.text)&&/شمال/.test(c.text)),'scheduled send: chart photo + text table');
 ok(await pg.evaluate(()=>DB.get('reports',[])[0].sched.last>0),'last send time stored in report');
 calls.length=0;const n2=await pg.evaluate(()=>rbSchedTick());ok(n2===0&&!calls.length,'no duplicate send in the same period');
 const txt=await pg.evaluate(()=>rbSchedText(DB.get('reports',[])[0]));console.log(txt);
 // سازنده: بخش زمان‌بندی و ارسال آزمایشی
 await pg.evaluate(()=>location.hash='#/report/rs');await pg.waitForTimeout(1200);
 ok(await pg.locator('.rb-sub',{hasText:LANG==='fa'?'ارسال زمان‌بندی‌شده':'Scheduled sending'}).count()===1,'schedule section in builder');
 calls.length=0;await pg.locator('button',{hasText:LANG==='fa'?'ارسال آزمایشی اکنون':'Send a test now'}).click();await pg.waitForTimeout(1500);
 ok(calls.some(c=>c.m==='sendMessage'),'test send from builder');
 ok(calls.filter(c=>c.m==='sendMessage').every(c=>/^application\/x-www-form-urlencoded/.test(c.ct)),'bot API calls are CORS-simple (form-urlencoded, no JSON preflight)');
 ok(calls.length&&calls.every(c=>/\/functions\/v1\/bale-relay\/bot/.test(c.u)),'Bale calls go through the main-DB relay (bale-relay), not tapi.bale.ai directly');
 await pg.locator('.rb-co',{hasText:LANG==='fa'?'ارسال زمان‌بندی‌شده':'Scheduled sending'}).screenshot({path:SHOTS+`/rbsched_${LANG}.png`});
 // خطای «ربات نمی‌تواند اولین پیام را بفرستد» به پیام روشن فارسی
 const em=await pg.evaluate(async()=>{const out={};await botCall('bale','getMe');for(const id of ['777','1114507060']){try{await botCall('bale','sendMessage',{chat_id:id,text:'x'});out[id]='ok';}catch(e){out[id]=e.message;}}return out;});console.log(JSON.stringify(em));
 ok(/اولین پیام/.test(em['777'])&&/@demobot/.test(em['777'])&&/شروع/.test(em['777'])&&/can't initiate/.test(em['777']),'"can\'t initiate conversation" explained in Persian with the fix (start the bot), original kept');
 ok(/شناسهٔ خود ربات است/.test(em['1114507060']),'using the bot\'s own id as chat id is detected');
 console.log('errs',errs);ok(!errs.length,'no page errors');await b.close();app.close();})();
