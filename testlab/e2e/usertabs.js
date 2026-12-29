// زبانه‌های «کاربران و نقش‌ها» (1.35.0): زبانه به جای دکمه، انتساب نقش و جایگاه سازمانی در زبانه‌های جدا با جستجو، تنظیمات ورود و مشترکین پیام‌رسان
const http=require('http'),fs=require('fs'),path=require('path'),{chromium}=require('playwright');
const ROOT=process.env.ROOT||path.resolve(__dirname,'../..'),SHOTS=process.env.SHOTS||require('os').tmpdir();
const app=http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p==='/')p='/index.html';fs.readFile(path.join(ROOT,p),(e,b)=>{if(e){r.writeHead(404);r.end();}else{r.writeHead(200,{'content-type':{'.js':'text/javascript','.html':'text/html','.css':'text/css','.xml':'application/xml'}[path.extname(p)]||'application/octet-stream'});r.end(b);}});});
const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)process.exitCode=1;};
(async()=>{await new Promise(r=>app.listen(0,r));const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:1300,height:950}});
 const pg=await ctx.newPage();const errs=[];pg.on('pageerror',e=>errs.push(String(e)));pg.on('dialog',d=>d.accept());
 await pg.goto(`http://localhost:${app.address().port}/`);await pg.evaluate(()=>{localStorage.setItem('fb.sample','1');DB.set('auth',{on:false});});await pg.reload();await pg.waitForTimeout(500);
 // داده: ۱۲ نقش (برای جستجوی نقش)، یک دامنهٔ سازمانی با ۳ واحد، ۳ کاربر، ۲ مشترک
 await pg.evaluate(()=>{const rs=DB.get('roles',[]);for(let i=1;i<=12;i++)rs.push({id:'rt'+i,name:'نقش آزمون '+i,perms:['records']});DB.set('roles',rs);
   DB.set('users',[...DB.get('users',[]),{id:'ua1',name:'علی رضایی',username:'ali',active:true,roles:[]},{id:'ua2',name:'مریم احمدی',username:'maryam',active:true,roles:['نقش آزمون 3']},{id:'ua3',name:'سارا کریمی',username:'sara',active:true,roles:[]}]);
   DB.set('tgsubs',[{id:11,name:'مشترک یک',username:'one',roles:[]},{id:12,name:'مشترک دو',roles:[]}]);});
 await pg.evaluate(()=>{location.hash='#/domains/new';});await pg.waitForTimeout(400);
 const orgOk=await pg.evaluate(()=>{const d={id:'dorg',name:'واحدهای آزمون',org:true,items:[{key:'u1',value:'مالی'},{key:'u2',value:'فنی'},{key:'u3',value:'اداری'}]};const ds=DB.get('domains',[]);ds.push(d);DB.set('domains',ds);if(typeof domIsOrg==='function'&&!domIsOrg(domById('dorg'))){d.kind='org';DB.set('domains',ds.map(x=>x.id==='dorg'?{...x,kind:'org',type:'org'}:x));}return orgUnits().length;});
 console.log('org units',orgOk);
 await pg.evaluate(()=>{location.hash='#/users';});await pg.waitForTimeout(700);
 const tabs=await pg.$$eval('.us-tabs .fl-tab',a=>a.map(x=>x.textContent.trim()));console.log(tabs.join(' | '));
 ok(tabs.length===7&&/^کاربران$/.test(tabs[0])&&tabs[2]==='پروفایل نقش'&&tabs[3]==='نقش کاربر در جایگاه سازمانی'&&tabs[4]==='پروفایل کاربر'&&tabs[5]==='تنظیمات ورود به سیستم'&&/مشترکین پیام‌رسان/.test(tabs[6]),'seven tabs at the top of the page (not buttons; role/user profile tabs from 1.51.0)');
 ok(await pg.locator('.us-tabs .fl-tab.on').textContent()==='کاربران'&&!(await pg.locator('.us-tabs .btn').count()),'active tab marked, styled like form-designer tabs');
 ok(!/فعال‌سازی ورود به سیستم|ورود و ثبت‌نام با گوگل|مشترک یک/.test(await pg.textContent('#app')),'users tab no longer shows login cards or subscribers');
 // فرم کاربر بدون نقش و جایگاه
 await pg.click('button:has-text("کاربر جدید")');await pg.waitForSelector('dialog[open]');
 const dl=await pg.locator('dialog[open]').innerText();ok(!/نقش‌ها \(یک یا چند نقش\)|جایگاه سازمانی/.test(dl),'user form has no role or org-position fields');
 await pg.fill('dialog[open] input >> nth=0','کاربر تازه');await pg.fill('dialog[open] input >> nth=1','newu');await pg.fill('dialog[open] input[type=password]','secret12');
 await pg.click('dialog[open] button:has-text("ذخیره")');await pg.waitForTimeout(600);
 if(await pg.locator('dialog[open]').count())console.log('DLG',(await pg.locator('dialog[open]').innerText()).slice(0,600));
 const nu=await pg.evaluate(()=>DB.get('users',[]).find(u=>u.username==='newu'));ok(nu&&Array.isArray(nu.roles)&&!nu.roles.length,'new user saved without a role');
 // نقش کاربر در جایگاه سازمانی (1.147.0)
 await pg.click('.us-tabs .fl-tab:has-text("نقش کاربر در جایگاه")');await pg.waitForTimeout(700);
 ok(await pg.evaluate(()=>location.hash)==='#/users/uposts'&&await pg.locator('.up-form select').count()===3,'one tab with user, role and position');
 const P=id=>pg.evaluate(id=>{const u=DB.get('users',[]).find(u=>u.id===id);return JSON.stringify([u.posts,u.roles,u.units]);},id),pick=async(u,r,n)=>{if(u)await pg.selectOption('.up-form [data-k=user]',u);if(r)await pg.selectOption('.up-form [data-k=role]',r);if(n)await pg.selectOption('.up-form [data-k=unit]',n);await pg.click('.up-save');await pg.waitForTimeout(500);};
 const n0=await pg.evaluate(()=>JSON.stringify(DB.get('users',[])));await pg.selectOption('.up-form [data-k=user]','ua1');await pg.click('.up-save');await pg.waitForTimeout(150);ok(n0===await pg.evaluate(()=>JSON.stringify(DB.get('users',[]))),'all three must be chosen');
 await pick('ua1','نقش آزمون 1','dorg:u1');await pick('ua1','نقش آزمون 2','dorg:u2');await pick('ua3','نقش آزمون 3','dorg:u2');await pick('ua2','نقش آزمون 1','-');
 let v=await P('ua1');ok(v===JSON.stringify([[{role:'نقش آزمون 1',unit:'dorg:u1'},{role:'نقش آزمون 2',unit:'dorg:u2'}],['نقش آزمون 1','نقش آزمون 2'],['dorg:u1','dorg:u2']]),'two roles in two positions are kept as pairs '+v);
 v=await P('ua2');ok(/"unit":""/.test(v)&&/نقش آزمون 3/.test(v),'role without a position; the earlier role stays '+v);
 ok(await pg.locator('.tabulator-row').count()>=5,'one grid row for every combination');
 await pick('ua1','نقش آزمون 1','dorg:u1');ok((await P('ua1')).match(/"role"/g).length===2,'a repeated combination is refused');
 ok(await pg.evaluate(()=>{const c={startedBy:{id:'ua3'},vars:{},tasks:[]},n=r=>({roles:[r],assign:'starter'});const x=taskCands(c,n('نقش آزمون 2')),y=taskCands(c,n('نقش آزمون 1'));return x.list.map(u=>u.id).join()==='ua1'&&x.restrict===true&&!!y.fallback;}),'task assignment uses the pair: role 1 is held in another unit');
 await pg.screenshot({path:SHOTS+'/usertabs_posts.png'});
 // ویرایش و حذف
 await pg.locator('.tabulator-row:has-text("علی"):has-text("فنی") .up-edit').click();await pg.waitForTimeout(400);ok(await pg.inputValue('.up-form [data-k=unit]')==='dorg:u2','edit loads the combination');await pg.selectOption('.up-form [data-k=unit]','dorg:u3');await pg.click('.up-save');await pg.waitForTimeout(500);
 v=await P('ua1');ok(/dorg:u3/.test(v)&&!/dorg:u2/.test(v),'position changed '+v);
 await pg.locator('.tabulator-row:has-text("علی"):has-text("اداری") .up-del').click();await pg.waitForTimeout(500);v=await P('ua1');ok(!/نقش آزمون 2|dorg:u3/.test(v),'removing a combination removes the role and the unit it carried '+v);
 // سازگاری: دادهٔ قبلی، تغییر از راه دیگر، حذف واحد
 const S=await pg.evaluate(()=>{const f=(u)=>userPosts({roles:['آ','ب'],units:['dorg:u1','dorg:u2'],...u}).map(p=>p.role+'@'+p.unit.replace('dorg:','')).join();return [f({}),f({posts:[{role:'آ',unit:'dorg:u1'},{role:'ب',unit:'dorg:u2'}]}),f({units:['dorg:u2'],posts:[{role:'آ',unit:'dorg:u1'},{role:'ب',unit:'dorg:u2'}]}),f({roles:['آ','ب','پ'],posts:[{role:'آ',unit:'dorg:u1'},{role:'ب',unit:'dorg:u2'}]}),f({units:[]}),f({roles:[]})];});
 ok(S.join(' | ')==='آ@u1,آ@u2,ب@u1,ب@u2 | آ@u1,ب@u2 | آ@,ب@u2 | آ@u1,ب@u2,پ@u1,پ@u2 | آ@,ب@ | @u1,@u2','earlier data and outside changes: '+S.join(' | '));
 ok(await pg.evaluate(()=>{const o=aclCtx,u={id:'z',roles:['همه‌بین','محدود'],units:['dorg:u1','dorg:u2'],posts:[{role:'محدود',unit:'dorg:u1'},{role:'همه‌بین',unit:'dorg:u2'}]};const c={m:new Map(),u,roles:[{id:'1',name:'محدود',recScope:'unit'},{id:'2',name:'همه‌بین',recScope:'own'}]};const c2={m:new Map(),u:{...u,posts:undefined},roles:c.roles};
  window.aclCtx=()=>c;const x=[...myScopeUnits()].join();window.aclCtx=()=>c2;const y=[...myScopeUnits()].join();window.aclCtx=o;return x+' '+y;})==='dorg:u1 dorg:u1,dorg:u2','unit record scope follows the position of the role that has it; earlier data unchanged');
 await pg.evaluate(()=>{location.hash='#/users/uunits';});await pg.waitForTimeout(400);ok(await pg.locator('.up-form').count()===1,'old address opens the new tab');
 // ویرایش کاربر نقش و جایگاه را پاک نمی‌کند
 await pg.evaluate(()=>{location.hash='#/users';});await pg.waitForTimeout(600);
 await pg.evaluate(()=>{const u=DB.get('users',[]).find(x=>x.id==='ua3');});
 const before=await pg.evaluate(()=>JSON.stringify([DB.get('users',[]).find(x=>x.id==='ua1').units,DB.get('users',[]).find(x=>x.id==='ua3').roles]));
 await pg.locator('.tabulator-row:has-text("سارا") button:has-text("ویرایش")').first().click();await pg.waitForSelector('dialog[open]');await pg.click('dialog[open] button:has-text("ذخیره")');await pg.waitForTimeout(500);
 await pg.locator('.tabulator-row:has-text("علی") button:has-text("ویرایش")').first().click();await pg.waitForSelector('dialog[open]');await pg.click('dialog[open] button:has-text("ذخیره")');await pg.waitForTimeout(500);
 ok(before===await pg.evaluate(()=>JSON.stringify([DB.get('users',[]).find(x=>x.id==='ua1').units,DB.get('users',[]).find(x=>x.id==='ua3').roles])),'editing a user keeps roles and org positions');
 // نام کاربری تکراری: فقط هنگام ساخت کاربر یا تغییر نام کاربری (1.37.0)
 await pg.evaluate(()=>{DB.set('users',[...DB.get('users',[]),{id:'ud1',name:'رضا قدیمی',username:'reza',active:true,roles:[]},{id:'ud2',name:'رضا دوم',username:'reza',active:true,roles:[]}]);location.hash='#/users/uposts';});await pg.waitForTimeout(200);
 await pg.evaluate(()=>{location.hash='#/users';});await pg.waitForTimeout(600);
 const toastOf=async()=>{await pg.waitForTimeout(300);return await pg.evaluate(()=>[...document.querySelectorAll('.toast,#toast')].map(t=>t.textContent).join(' '));};
 await pg.locator('.tabulator-row:has-text("رضا قدیمی") button:has-text("ویرایش")').first().click();await pg.waitForSelector('dialog[open]');
 await pg.fill('dialog[open] input >> nth=2','09120000000');await pg.click('dialog[open] button:has-text("ذخیره")');await pg.waitForTimeout(500);
 ok(!(await pg.locator('dialog[open]').count())&&await pg.evaluate(()=>DB.get('users',[]).find(x=>x.id==='ud1').phone==='09120000000'),'editing an existing user saves without a duplicate-username error');
 await pg.locator('.tabulator-row:has-text("سارا") button:has-text("ویرایش")').first().click();await pg.waitForSelector('dialog[open]');
 await pg.fill('dialog[open] input >> nth=1','Ali');await pg.click('dialog[open] button:has-text("ذخیره")');const t1=await toastOf();
 ok(await pg.locator('dialog[open]').count()===1&&/تکراری/.test(t1),'changing a username to an existing one is refused');
 await pg.locator('dialog[open] button:has-text("انصراف")').first().click().catch(()=>pg.keyboard.press('Escape'));await pg.waitForTimeout(300);
 await pg.click('button:has-text("کاربر جدید")');await pg.waitForSelector('dialog[open]');
 await pg.fill('dialog[open] input >> nth=0','تکراری');await pg.fill('dialog[open] input >> nth=1','SARA');await pg.fill('dialog[open] input[type=password]','secret12');
 await pg.click('dialog[open] button:has-text("ذخیره")');const t2=await toastOf();
 ok(await pg.locator('dialog[open]').count()===1&&/تکراری/.test(t2)&&!(await pg.evaluate(()=>DB.get('users',[]).some(u=>u.name==='تکراری'))),'creating a user with an existing username is refused');
 await pg.keyboard.press('Escape');await pg.waitForTimeout(300);
 // تنظیمات ورود
 await pg.click('.us-tabs .fl-tab:has-text("تنظیمات ورود")');await pg.waitForTimeout(500);
 const lt=await pg.textContent('#app');ok(/فعال‌سازی ورود به سیستم/.test(lt)&&/ورود و ثبت‌نام با گوگل/.test(lt),'login settings tab has both cards');
 // مشترکین
 await pg.click('.us-tabs .fl-tab:has-text("مشترکین")');await pg.waitForTimeout(500);
 ok(/مشترک یک/.test(await pg.textContent('#app'))&&/مشترک دو/.test(await pg.textContent('#app'))&&await pg.textContent('.us-tabs .badge.cnt')==='۲','messenger subscribers tab lists subscribers');
 await pg.screenshot({path:SHOTS+'/usertabs_subs.png'});
 console.log('errs',errs);ok(!errs.length,'no page errors');await b.close();app.close();})();
