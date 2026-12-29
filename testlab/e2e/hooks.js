// وب‌هوک فرایندها (1.27.0؛ workflowpatterns.com WDP-17/21/25 و 18/22/26) — RPCهای Supabase در آزمون شبیه‌سازی می‌شوند
const http=require('http'),fs=require('fs'),path=require('path'),{chromium}=require('playwright');
const ROOT=process.env.ROOT||path.resolve(__dirname,'../..'),SHOTS=process.env.SHOTS||require('os').tmpdir();
const app=http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p==='/')p='/index.html';fs.readFile(path.join(ROOT,p),(e,b)=>{if(e){r.writeHead(404);r.end();}else{r.writeHead(200,{'content-type':{'.js':'text/javascript','.html':'text/html','.css':'text/css','.xml':'application/xml'}[path.extname(p)]||'application/octet-stream'});r.end(b);}});});
const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)process.exitCode=1;};
(async()=>{await new Promise(r=>app.listen(0,r));const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:1300,height:950}});
 const pg=await ctx.newPage();const errs=[];pg.on('pageerror',e=>errs.push(String(e)));pg.on('dialog',d=>d.accept());
 await pg.goto(`http://localhost:${app.address().port}/`);await pg.evaluate(()=>{localStorage.setItem('fb.sample','1');DB.set('auth',{on:false});});await pg.reload();await pg.waitForTimeout(500);
 await pg.evaluate(()=>{
   window.__hk={keys:[],in:[],out:{}};
   window.dirRpc=async(fn,a)=>{const H=window.__hk;
     if(fn==='fb_hook_register'){if(!/^[0-9a-f]{64}$/.test(a.k))return {error:'invalid'};H.keys.push(a.k);return {ok:true};}
     if(!H.keys.includes(a.k))return {error:'unknown key'};
     if(fn==='fb_hook_take'){const it=H.in.splice(0);return {items:it};}
     if(fn==='fb_hook_put'){H.out[a.name]=a.data;return {ok:true};}
     return {error:'?'};};
   DB.set('roles',[{id:'r1',name:'کارشناس',perms:['records','process']}]);DB.set('users',[{id:'u1',name:'علی',username:'a',roles:['کارشناس'],active:true}]);
   Store.forms=[...Store.forms,{id:'fc',title:'بررسی',fields:[{id:'k',label:'نتیجه',type:'text'}]}];
   const T=(id,label)=>({id,type:'task',label,formId:'fc',roles:['کارشناس']}),E=a=>a.map((x,i)=>({id:'e'+i,from:x[0],to:x[1]}));
   const P=(id,mid)=>({id,name:id,status:'active',version:1,xml:blankXml(id,'x'),nodes:[{id:'s',type:'start'},mid,T('t','پس از آن'),{id:'e',type:'end'}],edges:E([['s','m'],['m','t'],['t','e']])});
   DB.set('processes',[P('pay',{id:'m',type:'sigc',signal:'پرداخت'}),P('late',{id:'m',type:'sigc',signal:'دیر'}),P('pub',{id:'m',type:'svc',url:'hook:وضعیت-{کد}',method:'PUT',body:'کد = {کد}\nمبلغ = {مبلغ}'})]);});
 const st=(pid,vars)=>pg.evaluate(([pid,vars])=>startCase(DB.get('processes',[]).find(p=>p.id===pid),userById('u1'),{vars}).id,[pid,vars||{}]);
 const C=id=>pg.evaluate(id=>JSON.parse(JSON.stringify(casesAll().find(x=>x.id===id))),id);
 const open=(c,l)=>c.tasks.filter(t=>t.status==='open'&&t.label===l).length;
 // راه‌اندازی از کارتابل
 await pg.evaluate(()=>{location.hash='#/cases/all';});await pg.waitForTimeout(800);
 await pg.click('button:has-text("وب‌هوک")');await pg.waitForTimeout(300);await pg.click('dialog[open] button:has-text("راه‌اندازی وب‌هوک")');await pg.waitForTimeout(500);
 const key=await pg.evaluate(()=>hookCfg().key);const dtxt=await pg.textContent('dialog[open]');
 ok(/^[0-9a-f]{64}$/.test(key)&&(await pg.evaluate(()=>__hk.keys.length))===1&&dtxt.includes('functions/v1/fb-hook?k='+key+'&signal='),'setup registers a random key and shows the push/pull URLs');
 await pg.keyboard.press('Escape');
 // WDP-17/21: سیگنال از بیرون به پروندهٔ منتظر
 const id=await st('pay');let c=await C(id);ok(c.status==='open'&&(c.waits||[]).length===1,'case waits for signal');
 await pg.evaluate(()=>__hk.in.push({id:1,signal:'پرداخت',payload:{'مبلغ پرداختی':5000,'کد رهگیری':'TR9'}}));
 let n=await pg.evaluate(()=>hookPoll(true));c=await C(id);
 for(let i=0;i<10&&c.vars['مبلغ پرداختی']==null;i++){await pg.waitForTimeout(200);c=await C(id);} // دریافت دوره‌ای پس‌زمینه ممکن است زودتر برداشته باشد
 if(c.vars['مبلغ پرداختی']===5000)n=1;
 ok(n===1&&c.vars['مبلغ پرداختی']===5000&&c.vars['کد رهگیری']==='TR9'&&open(c,'پس از آن')===1,'external webhook signal delivered with data; case continues (WDP-17/21)');
 // WDP-25: ماندگار تا پروندهٔ بعدی
 await pg.evaluate(()=>__hk.in.push({id:2,signal:'دیر',payload:{x:1}}));await pg.evaluate(()=>hookPoll(true));
 const id2=await st('late');c=await C(id2);ok(c.vars.x===1&&open(c,'پس از آن')===1,'signal arriving before any waiter is kept and consumed later (WDP-25)');
 // throttling
 ok(await pg.evaluate(()=>hookPoll())===0,'polling is throttled (30 s)');
 // WDP-18/22: انتشار برای خواندن از بیرون
 const id3=await st('pub',{'کد':'A7','مبلغ':12});for(let i=0;i<30;i++){c=await C(id3);if(!(c.svcs||[]).length)break;await pg.waitForTimeout(100);}
 const out=await pg.evaluate(()=>__hk.out);ok(out['وضعیت-A7']&&out['وضعیت-A7']['مبلغ']===12&&open(c,'پس از آن')===1,'service task with hook:name publishes case data for external pull (WDP-18/22)');
 // بدون کلید ⇒ خطای روشن
 await pg.evaluate(()=>DB.set('hook',{}));const id4=await st('pub',{'کد':'B'});for(let i=0;i<30;i++){c=await C(id4);if((c.svcs||[]).some(s=>s.err))break;await pg.waitForTimeout(100);}
 ok(c.svcs[0]&&/راه‌اندازی نشده/.test(c.svcs[0].err),'publishing without a webhook key gives a clear error');
 console.log('errs',errs);ok(!errs.length,'no page errors');await b.close();app.close();})();
