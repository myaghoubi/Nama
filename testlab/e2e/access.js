// دسترسی نقش‌ها و دسترسی کاربران (1.39.0): صفحه‌های جدا در منو، جستجوی نقش/کاربر، زبانه‌ها، سطح‌های حذف فرم، گزارش‌ها، منوی سیستم‌ها و اولویت دسترسی کاربر بر نقش
const http=require('http'),fs=require('fs'),path=require('path'),{chromium}=require('playwright');
const ROOT=process.env.ROOT||path.resolve(__dirname,'../..'),SHOTS=process.env.SHOTS||require('os').tmpdir();
const app=http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p==='/')p='/index.html';fs.readFile(path.join(ROOT,p),(e,b)=>{if(e){r.writeHead(404);r.end();}else{r.writeHead(200,{'content-type':{'.js':'text/javascript','.html':'text/html','.css':'text/css','.xml':'application/xml'}[path.extname(p)]||'application/octet-stream'});r.end(b);}});});
const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)process.exitCode=1;};
(async()=>{await new Promise(r=>app.listen(0,r));const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:1300,height:950}});
 const pg=await ctx.newPage();const errs=[];pg.on('pageerror',e=>errs.push(String(e)));pg.on('dialog',d=>d.accept());
 await pg.goto(`http://localhost:${app.address().port}/`);await pg.evaluate(()=>{localStorage.setItem('fb.sample','1');DB.set('auth',{on:false});});await pg.reload();await pg.waitForTimeout(500);
 // داده: دو فرم، دو گزارش، دو نقش، مدیر و کاربر عادی، منوی یک سیستم
 await pg.evaluate(()=>{
   const F=(id,t,fs)=>({id,title:t,fields:fs.map(([i,l])=>({id:i,label:l,type:'text'}))});
   Store.forms=[F('f1','فرم کالا',[['a','نام کالا'],['b','قیمت']]),F('f2','فرم انبار',[['c','محل'],['d','مسئول انبار']])];Store.save&&Store.save();DB.set('forms',Store.forms);
   DB.set('reports',[{id:'r1',title:'گزارش کالا',v:2,base:'f1',joins:[],filters:[],dims:[],measures:[]},{id:'r2',title:'گزارش محرمانه',v:2,base:'f1',joins:[],filters:[],dims:[],measures:[]}]);
   DB.set('roles',[{id:'rm',name:'مدیر',perms:['forms','records','reports','users','process','settings']},{id:'ro',name:'اپراتور',perms:['records','reports']},{id:'rl',name:'قدیمی',perms:['records'],acl:{forms:{f1:'edit'}}}]);
   DB.set('users',[{id:'ua',name:'مدیر سامانه',username:'admin',roles:['مدیر'],active:true,hash:'h'},{id:'ub',name:'علی کاربر',username:'ali',roles:['اپراتور'],active:true,hash:'h'}]);
   const sid=(INFO_SYSTEMS[0]||{}).id;if(sid)DB.set('sysmenus',[{id:sid,groups:[{id:'g1',t:'گروه آزمون',items:[{id:'i1',k:'records',ref:'f1',t:'کالاها'},{id:'i2',k:'report',ref:'r1',t:'گزارش کالا'}]}]}]);
   DB.set('auth',{on:true});setSession('ua');buildDrawer();});
 await pg.reload();await pg.waitForTimeout(700);
 const ids=await pg.evaluate(()=>[...document.querySelectorAll('#drawer .dr-item[data-id]')].map(a=>a.dataset.id));
 const iu=ids.indexOf('users');ok(iu>=0&&ids[iu+1]==='racl'&&ids[iu+2]==='uacl','main menu: «role access» and «user access» right under «users and roles»');
 await pg.evaluate(()=>{location.hash='#/users/roles';});await pg.waitForTimeout(600);
 ok(!(await pg.locator('#app button:has-text("دسترسی‌ها"), #app a:has-text("دسترسی نقش"), #app button:has-text("دسترسی‌های جزئی")').count()),'access section removed from the roles page');
 // دسترسی نقش‌ها
 await pg.evaluate(()=>{location.hash='#/racl';});await pg.waitForTimeout(600);
 console.log(await pg.locator('.acc-items .ua-item').allTextContents());ok(await pg.locator('.acc-q').count()===1&&await pg.locator('.acc-items .ua-item').count()>=3&&/انتخاب کنید/.test(await pg.textContent('.acc-r')),'role access page: role search and list first');
 await pg.fill('.acc-q','اپرا');await pg.waitForTimeout(150);ok(await pg.locator('.acc-items .ua-item').count()===1,'role search filters the list');
 await pg.click('.acc-items .ua-item');await pg.waitForTimeout(500);
 const tabs=await pg.$$eval('.acc-tabs .fl-tab',a=>a.map(x=>x.textContent));console.log(tabs.join(' | '));
 ok(tabs.join('|')==='منوی اصلی|سیستم‌های اطلاعاتی|منوی سیستم‌های اطلاعاتی|فرم‌ها|فیلدها|رکوردها|گزارش‌ها|صفحات پورتال|طراحی|اطلاعات پرونده|هوش مصنوعی'&&!(await pg.locator('dialog[open]').count()),'editor is inside the page with the eleven tabs (no dialog)');
 ok(await pg.evaluate(()=>location.hash)==='#/racl/ro','selected role in the address');
 // فرم‌ها: جستجو و سطح فقط خواندنی؛ فرم انبار «ویرایش و حذف»
 await pg.click('.acc-tabs .fl-tab[data-tab=forms]');await pg.waitForTimeout(200);
 const fopts=await pg.$$eval('.acc-r .acl-row:has-text("فرم کالا") select.acl-sel option',o=>o.map(x=>x.textContent));console.log(fopts.join(' | '));
 ok(['غیرقابل مشاهده','فقط خواندنی','قابل ویرایش','ویرایش و حذف','ویرایش، حذف و حذف جمعی'].every(t=>fopts.includes(t)),'form levels: hidden, read-only, editable, delete, bulk delete');
 await pg.fill('.acc-r .acl-q','انبار');await pg.waitForTimeout(150);ok(await pg.locator('.acc-r .acl-row:not(.acl-def)').count()===1,'form search');
 await pg.selectOption('.acc-r .acl-row:has-text("فرم انبار") select.acl-sel:not(.acl-rs)','del');await pg.fill('.acc-r .acl-q','');await pg.waitForTimeout(150);
 await pg.selectOption('.acc-r .acl-row:has-text("فرم کالا") select.acl-sel:not(.acl-rs)','read');await pg.waitForTimeout(200);
 let R=await pg.evaluate(()=>DB.get('roles',[]).find(r=>r.id==='ro').acl);ok(R&&R.v===2&&R.forms.f1==='read'&&R.forms.f2==='del','form access saved immediately (no save button)');
 // فیلدها: جدا از فرم‌ها با جستجو
 await pg.click('.acc-tabs .fl-tab[data-tab=fields]');await pg.waitForTimeout(200);
 await pg.fill('.acc-r .acl-q','مسئول');await pg.waitForTimeout(150);
 ok(await pg.locator('.acc-r .acl-row').count()===1&&/طبق فرم/.test(await pg.locator('.acc-r .acl-row select').first().locator('option').first().textContent()),'fields tab: separate, searchable');
 const fo=await pg.$$eval('.acc-r .acl-row select option',o=>o.map(x=>x.value));ok(fo.join()===',deny,read,edit','field levels: hidden, read-only, editable');
 await pg.selectOption('.acc-r .acl-row select','deny');await pg.waitForTimeout(150);
 // گزارش‌ها
 await pg.click('.acc-tabs .fl-tab[data-tab=reports]');await pg.waitForTimeout(200);
 await pg.selectOption('.acc-r .acl-row:has-text("گزارش محرمانه") select','deny');await pg.waitForTimeout(150);
 // منوی سیستم‌ها
 await pg.click('.acc-tabs .fl-tab[data-tab=smenu]');await pg.waitForTimeout(200);
 const hasSm=await pg.locator('.acc-r .acl-row:has-text("کالاها")').count();
 if(hasSm){await pg.selectOption('.acc-r .acl-row:has-text("کالاها") select','deny');await pg.waitForTimeout(150);}
 // رکوردها: حذف جمعی رکورد برای نقش
 await pg.click('.acc-tabs .fl-tab[data-tab=rec]');await pg.waitForTimeout(200);
 ok(await pg.locator('.acc-r .acl-ops').count()===3&&!(/گزارش‌ها و نمودارها/.test(await pg.textContent('.acc-r .acc-body'))),'records tab: forms, domains, processes (reports moved to its own tab)');
 await pg.locator('.acc-r .acl-ops >> nth=0').locator('label.opt:has-text("حذف جمعی")').first().click();await pg.waitForTimeout(150);
 for(const t of ['des','ai','menu','sys']){await pg.click(`.acc-tabs .fl-tab[data-tab=${t}]`);await pg.waitForTimeout(120);}
 ok(await pg.locator('.acc-r .acl-row').count()>=2,'all tabs render');
 for(const t of ['menu','sys','smenu','forms','fields','rec','reports','des','ai']){await pg.click(`.acc-tabs .fl-tab[data-tab=${t}]`);await pg.waitForTimeout(80);if(/\bnull\b|undefined/.test(await pg.textContent('.acc-r'))){ok(false,'stray null/undefined text in tab '+t);}}
 await pg.screenshot({path:SHOTS+'/access_role.png'});
 R=await pg.evaluate(()=>DB.get('roles',[]).find(r=>r.id==='ro'));
 ok(R.acl.fields['f2/d']==='deny'&&R.acl.reports.r2==='deny'&&(!hasSm||R.acl.smenu)&&R.ops&&R.ops.del.forms.includes('bulk'),'fields, reports, system menu and delete kinds saved');
 // اعمال برای کاربر «علی»
 const asAli=fn=>pg.evaluate(fn=>{setSession('ub');ACLC={k:null};const r=(new Function('return ('+fn+')()'))();setSession('ua');ACLC={k:null};return r;},String(fn));
 let E=await asAli(()=>({r1:formCanRead('f1'),e1:formCanEdit('f1'),e2:formCanEdit('f2'),d2:formCanDel('f2',false),b2:formCanDel('f2',true),fd:fieldCanRead('f2','d'),fc:fieldCanRead('f2','c'),rp1:reportCanSee('r1'),rp2:reportCanSee('r2'),
   sm:(INFO_SYSTEMS[0]?smenuAcc(INFO_SYSTEMS[0].id,'i1'):'deny'),bulkDel:delAny('forms',2,['records'],true)}));
 console.log(JSON.stringify(E));
 ok(E.r1&&!E.e1&&E.e2&&E.d2&&!E.b2,'form levels enforced: read-only form, edit+delete without bulk delete');
 ok(!E.fd&&E.fc&&E.rp1&&!E.rp2&&E.sm==='deny'&&E.bulkDel,'hidden field, hidden report and hidden system-menu shortcut enforced');
 // نقش قدیمی: «قابل ویرایش» قبلی همچنان شامل حذف است
 ok(await pg.evaluate(()=>{const r=DB.get('roles',[]).find(x=>x.id==='rl');return aclRoleForm(r,Store.forms[0])==='bulk';}),'legacy roles: old «editable» keeps delete rights');
 // دسترسی کاربران
 await pg.evaluate(()=>{location.hash='#/uacl';});await pg.waitForTimeout(600);
 await pg.fill('.acc-q','ali');await pg.waitForTimeout(150);ok(await pg.locator('.acc-items .ua-item').count()===1,'user search');
 await pg.click('.acc-items .ua-item');await pg.waitForTimeout(500);
 ok(/بدون دسترسی خاص/.test(await pg.textContent('.acc-hd'))&&!/null/.test(await pg.textContent('.acc-r'))&&!(await pg.locator('.acc-reset').count()),'user without special access: no reset button');
 await pg.click('.acc-tabs .fl-tab[data-tab=forms]');await pg.waitForTimeout(200);
 const first=await pg.locator('.acc-r .acl-row:has-text("فرم کالا") select.acl-sel:not(.acl-rs)').locator('option').first().textContent();
 ok(first==='طبق نقش (فقط خواندنی)','«by role» option shows the value from the user\'s roles');
 await pg.selectOption('.acc-r .acl-row:has-text("فرم کالا") select.acl-sel:not(.acl-rs)','edit');await pg.waitForTimeout(150);
 await pg.click('.acc-tabs .fl-tab[data-tab=menu]');await pg.waitForTimeout(200);
 await pg.selectOption('.acc-r .acl-row:has-text("گزارش‌ها و نمودارها") select','deny');await pg.waitForTimeout(150);
 await pg.click('.acc-tabs .fl-tab[data-tab=ai]');await pg.waitForTimeout(200);await pg.selectOption('.acc-r .acl-row select','2');await pg.waitForTimeout(150);
 await pg.click('.acc-tabs .fl-tab[data-tab=rec]');await pg.waitForTimeout(200);
 await pg.selectOption('.acc-r .acl-ops >> nth=2 >> select','0');await pg.waitForTimeout(150);
 await pg.screenshot({path:SHOTS+'/access_user.png'});
 const U=await pg.evaluate(()=>DB.get('users',[]).find(u=>u.id==='ub'));console.log(JSON.stringify({acl:U.acl,ops:U.ops}));
 ok(U.acl.forms.f1==='edit'&&U.acl.menu.reports==='deny'&&U.ops.ai===2&&U.ops.process===0&&U.ops.forms==null,'user overrides saved; untouched items stay «by role»');
 E=await asAli(()=>({e1:formCanEdit('f1'),rep:allowedRoute('reports'),proc:opCan('process',1,['records']),forms:opCan('forms',2,['records']),fd:fieldCanRead('f2','d')}));console.log(JSON.stringify(E));
 ok(E.e1&&!E.rep&&!E.proc&&E.forms&&!E.fd,'user access overrides the role (form editable, menu hidden, processes off) while other items follow the role');
 ok(/۴ دسترسی خاص/.test(await pg.textContent('.acc-hd'))&&/۴/.test(await pg.textContent('.acc-items .ua-item.on .ua-n')),'special-access count shown');
 await pg.click('.acc-reset');await pg.waitForTimeout(400);
 const U2=await pg.evaluate(()=>DB.get('users',[]).find(u=>u.id==='ub'));
 E=await asAli(()=>({e1:formCanEdit('f1'),rep:allowedRoute('reports')}));
 ok(!U2.acl&&!U2.ops&&!E.e1&&E.rep&&/بدون دسترسی خاص/.test(await pg.textContent('.acc-hd')),'«remove all special access» returns the user to role access');
 // محافظت: مدیر نمی‌تواند دسترسی منوی کاربران را از آخرین مدیر بگیرد
 await pg.evaluate(()=>{location.hash='#/uacl/ua';});await pg.waitForTimeout(500);await pg.click('.acc-tabs .fl-tab[data-tab=menu]');await pg.waitForTimeout(200);
 await pg.selectOption('.acc-r .acl-row:has-text("کاربران و نقش‌ها") select','deny');await pg.waitForTimeout(400);
 ok(await pg.evaluate(()=>!(DB.get('users',[]).find(u=>u.id==='ua').acl)),'the last admin cannot lose access to users and roles');
 // گزارش پنهان در فهرست گزارش‌های علی دیده نمی‌شود
 const lst=await pg.evaluate(()=>{setSession('ub');ACLC={k:null};location.hash='#/reports';return new Promise(r=>setTimeout(()=>{const t=document.querySelector('#app').textContent;setSession('ua');ACLC={k:null};r({a:t.includes('گزارش کالا'),b:t.includes('گزارش محرمانه')});},800));});
 console.log(JSON.stringify(lst));ok(lst.a&&!lst.b,'hidden report not listed for the user');
 console.log('errs',errs);ok(!errs.length,'no page errors');await b.close();app.close();})();
