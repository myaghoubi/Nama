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
 ok(tabs.length===8&&/^کاربران$/.test(tabs[0])&&tabs[2]==='پروفایل نقش'&&tabs[3]==='نقش کاربر'&&tabs[4]==='جایگاه سازمانی کاربر'&&tabs[5]==='پروفایل کاربر'&&tabs[6]==='تنظیمات ورود به سیستم'&&/مشترکین پیام‌رسان/.test(tabs[7]),'eight tabs at the top of the page (not buttons; role/user profile tabs from 1.51.0)');
 ok(await pg.locator('.us-tabs .fl-tab.on').textContent()==='کاربران'&&!(await pg.locator('.us-tabs .btn').count()),'active tab marked, styled like form-designer tabs');
 ok(!/فعال‌سازی ورود به سیستم|ورود و ثبت‌نام با گوگل|مشترک یک/.test(await pg.textContent('#app')),'users tab no longer shows login cards or subscribers');
 // فرم کاربر بدون نقش و جایگاه
 await pg.click('button:has-text("کاربر جدید")');await pg.waitForSelector('dialog[open]');
 const dl=await pg.locator('dialog[open]').innerText();ok(!/نقش‌ها \(یک یا چند نقش\)|جایگاه سازمانی/.test(dl),'user form has no role or org-position fields');
 await pg.fill('dialog[open] input >> nth=0','کاربر تازه');await pg.fill('dialog[open] input >> nth=1','newu');await pg.fill('dialog[open] input[type=password]','secret12');
 await pg.click('dialog[open] button:has-text("ذخیره")');await pg.waitForTimeout(600);
 if(await pg.locator('dialog[open]').count())console.log('DLG',(await pg.locator('dialog[open]').innerText()).slice(0,600));
 const nu=await pg.evaluate(()=>DB.get('users',[]).find(u=>u.username==='newu'));ok(nu&&Array.isArray(nu.roles)&&!nu.roles.length,'new user saved without a role');
 // نقش کاربر
 await pg.click('.us-tabs .fl-tab:has-text("نقش کاربر")');await pg.waitForTimeout(500);
 ok(await pg.evaluate(()=>location.hash)==='#/users/uroles','role-assignment tab route');
 const nRoles=await pg.locator('.ua-item').count();ok(nRoles>10&&await pg.locator('.ua-l .ua-q').count()===1,'more than 10 roles ⇒ role search shown');
 await pg.fill('.ua-l .ua-q','آزمون 3');await pg.waitForTimeout(150);ok(await pg.locator('.ua-item').count()===1,'role search filters the list');
 await pg.click('.ua-item');await pg.waitForTimeout(150);
 ok(/نقش آزمون 3/.test(await pg.textContent('.ua-head'))&&/۱ کاربر/.test(await pg.textContent('.ua-head')),'selected role shows its member count');
 await pg.fill('.ua-qu','sara');await pg.waitForTimeout(150);ok(await pg.locator('.ua-user').count()===1,'user search by username');
 await pg.click('.ua-user input');await pg.waitForTimeout(200);
 ok(await pg.evaluate(()=>DB.get('users',[]).find(u=>u.id==='ua3').roles.includes('نقش آزمون 3')),'checking a user assigns the role');
 await pg.fill('.ua-qu','');await pg.selectOption('.ua-show','in');await pg.waitForTimeout(150);ok(await pg.locator('.ua-user').count()===2,'filter: only assigned users');
 await pg.click('.ua-user:has-text("مریم") input');await pg.waitForTimeout(200);
 ok(await pg.evaluate(()=>!DB.get('users',[]).find(u=>u.id==='ua2').roles.includes('نقش آزمون 3')),'unchecking removes the role');
 await pg.screenshot({path:SHOTS+'/usertabs_roles.png'});
 // جایگاه سازمانی کاربر
 await pg.click('.us-tabs .fl-tab:has-text("جایگاه سازمانی کاربر")');await pg.waitForTimeout(500);
 if(orgOk){const ni=await pg.locator('.ua-item').count();ok(ni===orgOk&&await pg.locator('.ua-l .ua-q').count()===(ni>10?1:0),'org positions listed (search only when more than 10)');
   await pg.click('.ua-item:has-text("فنی")');await pg.fill('.ua-qu','علی');await pg.waitForTimeout(150);await pg.click('.ua-user input');await pg.waitForTimeout(200);
   ok(await pg.evaluate(()=>{const u=DB.get('users',[]).find(u=>u.id==='ua1');return userUnits(u).length===1&&/فنی/.test(unitLabel(userUnits(u)[0]));}),'checking a user assigns the org position');}
 else ok(/ساختار سازمانی تعریف نشده/.test(await pg.textContent('#app')),'no org structure ⇒ guidance shown');
 // نمایش درختی / لیستی جایگاه‌ها (1.36.0)
 await pg.evaluate(()=>{const ds=DB.get('domains',[]);ds.push({id:'dorg2',name:'گروه‌های آزمون',parent:'dorg',items:[{key:'g1',value:'گروه نرم‌افزار',parents:['u2']},{key:'g2',value:'گروه شبکه',parents:['u2']},{key:'g3',value:'حسابداری',parents:['u1']}]});DB.set('domains',ds);
   for(let i=4;i<=12;i++)ds.find(d=>d.id==='dorg').items.push({key:'x'+i,value:'واحد '+i});DB.set('domains',ds);location.hash='#/users/uroles';});
 await pg.waitForTimeout(300);await pg.evaluate(()=>{location.hash='#/users/uunits';});await pg.waitForTimeout(500);
 ok(await pg.locator('.ua-view .ua-vb').count()===2&&await pg.locator('.ua-view .ua-vb svg, .ua-view .ua-vb .ic').count()>=2&&!(await pg.locator('.ua-view').innerText()).trim()&&await pg.getAttribute('.ua-vb[data-view=list]','aria-pressed')==='true'&&await pg.locator('.ua-l .ua-q').count()===1,'list view by default; icon-only list/tree buttons; search shown for more than 10 positions');
 await pg.click('.ua-vb[data-view=tree]');await pg.waitForTimeout(200);
 const tr=await pg.evaluate(()=>[...document.querySelectorAll('.ua-tree .ua-row')].map(r=>[parseInt(r.style.paddingInlineStart||'0'),r.querySelector('.ua-item span').firstChild.textContent]));console.log(JSON.stringify(tr.slice(0,8)));
 const ix=n=>tr.findIndex(x=>x[1]===n);
 ok(await pg.getAttribute('.ua-vb[data-view=tree]','aria-pressed')==='true'&&await pg.getAttribute('.ua-vb[data-view=tree]','title')==='نمایش درختی'&&tr.length===15&&tr[ix('فنی')][0]===0&&tr[ix('گروه نرم‌افزار')][0]===18&&ix('گروه نرم‌افزار')===ix('فنی')+1&&tr[ix('حسابداری')][0]===18&&ix('حسابداری')===ix('مالی')+1,'tree view nests positions under their parent values');
 await pg.click('.ua-row:has(.ua-item:has-text("فنی")) .ua-tg');await pg.waitForTimeout(150);
 ok(await pg.locator('.ua-tree .ua-row').count()===13,'collapsing a node hides its children');
 await pg.fill('.ua-l .ua-q','شبکه');await pg.waitForTimeout(150);
 ok(await pg.locator('.ua-tree .ua-row').count()===2,'tree search keeps matching items with their ancestors');
 await pg.click('.ua-item:has-text("گروه شبکه")');await pg.waitForTimeout(150);ok(/فنی ‹ گروه شبکه|گروه شبکه ‹ فنی/.test(await pg.textContent('.ua-head')),'selecting a tree node shows its full path');
 await pg.screenshot({path:SHOTS+'/usertabs_tree.png'});
 await pg.fill('.ua-l .ua-q','');await pg.click('.ua-vb[data-view=list]');await pg.waitForTimeout(150);
 ok(await pg.locator('.ua-tree').count()===0&&await pg.locator('.ua-item').count()===15,'switching back to list view');
 // ویرایش کاربر نقش و جایگاه را پاک نمی‌کند
 await pg.evaluate(()=>{location.hash='#/users';});await pg.waitForTimeout(600);
 await pg.evaluate(()=>{const u=DB.get('users',[]).find(x=>x.id==='ua3');});
 const before=await pg.evaluate(()=>JSON.stringify([DB.get('users',[]).find(x=>x.id==='ua1').units,DB.get('users',[]).find(x=>x.id==='ua3').roles]));
 await pg.locator('.tabulator-row:has-text("سارا") button:has-text("ویرایش")').first().click();await pg.waitForSelector('dialog[open]');await pg.click('dialog[open] button:has-text("ذخیره")');await pg.waitForTimeout(500);
 await pg.locator('.tabulator-row:has-text("علی") button:has-text("ویرایش")').first().click();await pg.waitForSelector('dialog[open]');await pg.click('dialog[open] button:has-text("ذخیره")');await pg.waitForTimeout(500);
 ok(before===await pg.evaluate(()=>JSON.stringify([DB.get('users',[]).find(x=>x.id==='ua1').units,DB.get('users',[]).find(x=>x.id==='ua3').roles])),'editing a user keeps roles and org positions');
 // نام کاربری تکراری: فقط هنگام ساخت کاربر یا تغییر نام کاربری (1.37.0)
 await pg.evaluate(()=>{DB.set('users',[...DB.get('users',[]),{id:'ud1',name:'رضا قدیمی',username:'reza',active:true,roles:[]},{id:'ud2',name:'رضا دوم',username:'reza',active:true,roles:[]}]);location.hash='#/users/uroles';});await pg.waitForTimeout(200);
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
 ok(/مشترک یک/.test(await pg.textContent('#app'))&&/مشترک دو/.test(await pg.textContent('#app'))&&/\(۲\)/.test(await pg.textContent('.us-tabs')),'messenger subscribers tab lists subscribers');
 await pg.screenshot({path:SHOTS+'/usertabs_subs.png'});
 console.log('errs',errs);ok(!errs.length,'no page errors');await b.close();app.close();})();
