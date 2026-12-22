// تحلیل وابستگی پیش از حذف: فیلد (قاعده/فیلد پدر/گزارش/شرط فرایند/داده)، نقش (کاربران/وظیفه‌ها/فیلد انتخاب کاربر)، مقدار دامنه، و میانبرهای منو در حذف فرم/گزارش
const http=require('http'),fs=require('fs'),path=require('path'),{chromium}=require('playwright');
const ROOT=process.env.ROOT||path.resolve(__dirname,'../..');
const app=http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p==='/')p='/index.html';fs.readFile(path.join(ROOT,p),(e,b)=>{if(e){r.writeHead(404);r.end();}else{r.writeHead(200,{'content-type':{'.js':'text/javascript','.html':'text/html','.css':'text/css'}[path.extname(p)]||'application/octet-stream'});r.end(b);}});});
const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)process.exitCode=1;};
(async()=>{await new Promise(r=>app.listen(0,r));const b=await chromium.launch();const SH=process.env.SHOTS;
 const pg=await (await b.newContext({viewport:{width:1280,height:860}})).newPage();const errs=[];pg.on('pageerror',e=>errs.push(String(e)));
 await pg.goto(`http://localhost:${app.address().port}/`);await pg.waitForFunction(()=>typeof KV_READY!=='undefined'&&KV_READY);
 await pg.evaluate(()=>{localStorage.setItem('fb.sample','1');DB.set('auth',{on:false});
   DB.set('domains',[{id:'dCity',name:'شهر',items:[{key:'01',value:'تبریز'},{key:'02',value:'ارومیه'}]}]);
   Store.forms=[{id:'fA',title:'درخواست خرید',fields:[{id:'amt',label:'مبلغ',type:'number'},{id:'why',label:'توضیح',type:'text',rules:{show:'مبلغ > 1000'}},{id:'free',label:'یادداشت',type:'text'},
     {id:'city',label:'شهر',type:'select',domainId:'dCity',options:['تبریز','ارومیه']},{id:'boss',label:'تأییدکننده',type:'user',userRoles:['مدیر مالی']}]}];
   const R=Store.records;R.fA=[{id:'r1',createdAt:Date.now(),data:{amt:5,free:'x',city:'تبریز'}},{id:'r2',createdAt:Date.now(),data:{amt:9}}];Store.records=R;
   DB.set('reports',[{id:'rp1',title:'جمع مبالغ',v:2,base:'fA',joins:[],filters:[],comb:'and',dims:[],measures:[{agg:'sum',col:'t0.amt'}],cols:[],chart:'table'}]);
   DB.set('roles',[{id:'r0',name:'مدیر کل',perms:PERMS.map(p=>p[0])},{id:'rm',name:'مدیر مالی',perms:['records']},{id:'rx',name:'بی‌کار',perms:['records']},{id:'rt',name:'کارشناس',perms:['records']}]);
   DB.set('users',[{id:'u1',name:'مینا',username:'mina',roles:['مدیر مالی'],active:true,units:['dCity:01']}]);
   DB.set('processes',[{id:'p1',name:'خرید',status:'active',version:1,nodes:[{id:'s',type:'start'},{id:'t',type:'task',label:'بررسی',formId:'fA',roles:['کارشناس']},{id:'e',type:'end'}],
     edges:[{id:'a',from:'s',to:'t'},{id:'b',from:'t',to:'e',label:'مبلغ > 500'}]}]);
   DB.set('syscustom',[{id:'s1',name:'سامانهٔ خرید',icon:'package'}]);sysLoadCustom();
   DB.set('sysmenus',[{id:'s1',groups:[{id:'g',t:'عملیات',items:[{id:'i1',k:'report',ref:'rp1',t:'جمع'},{id:'i2',k:'records',ref:'fA',t:'درخواست‌ها'}]}]}]);
   location.hash='#/';route();});
 const deps=()=>pg.evaluate(()=>{const d=document.querySelector('dialog.dlg[open]');return d?{hard:!!d.querySelector('.del-block'),items:[...d.querySelectorAll('.deps li')].map(x=>x.textContent.trim()),btn:[...d.querySelectorAll('.dlg-foot .btn')].map(x=>x.textContent.trim())}:null;});
 const close=()=>pg.evaluate(()=>{const d=document.querySelector('dialog.dlg[open]');if(d)d.close();});
 // ۱) حذف فیلد در فرم‌ساز
 await pg.evaluate(()=>{localStorage.setItem('fbx.fdmode','0');location.hash='#/builder/fA';});await pg.waitForTimeout(600);
 const delBtn=async lbl=>pg.evaluate(l=>{const row=[...document.querySelectorAll('#app .fcard')].find(x=>x.querySelector('[aria-label="حذف"]')&&x.textContent.includes(l));if(!row)return false;row.querySelector('[aria-label="حذف"]').click();return true;},lbl);
 const viaApi=lbl=>pg.evaluate(l=>{const f=Store.forms[0],x=f.fields.find(y=>y.label===l);depsDialog({title:'حذف فیلد',name:l,deps:fieldDeps(f,x)});},lbl);
 let clicked=await delBtn('مبلغ');if(!clicked)await viaApi('مبلغ');await pg.waitForSelector('dialog.dlg[open] .deps',{timeout:5000});
 let d=await deps();console.log(JSON.stringify(d));
 ok(d.hard&&d.items.some(x=>/قاعدهٔ «نمایش فیلد» فیلد «توضیح»/.test(x))&&d.items.some(x=>/گزارش «جمع مبالغ»/.test(x))&&d.items.some(x=>/شرط مسیر «مبلغ > 500»/.test(x))&&d.items.some(x=>/۲ رکورد/.test(x))&&!d.btn.includes('حذف'),
   'field used by a rule, a report and a process condition: deletion blocked, dependencies listed with data count');
 if(SH)await pg.screenshot({path:SH+'/deps-field.png'});
 await close();
 const n0=await pg.evaluate(()=>document.querySelectorAll('#app [aria-label="حذف"]').length);
 clicked=await delBtn('یادداشت');if(!clicked)await viaApi('یادداشت');await pg.waitForSelector('dialog.dlg[open] .deps,dialog.dlg[open] .dlg-foot',{timeout:5000});
 d=await deps();console.log(JSON.stringify(d));
 ok(clicked&&!d.hard&&d.items.some(x=>/۱ رکورد/.test(x))&&d.btn.includes('حذف'),'field with only data: shows how many records keep values, deletion allowed');
 if(clicked){await pg.click('dialog.dlg[open] .dlg-foot .btn.danger');await pg.waitForTimeout(300);
   ok(await pg.evaluate(()=>!document.querySelector('dialog.dlg[open]')&&![...document.querySelectorAll('#app .fcard')].some(x=>x.querySelector('[aria-label="حذف"]')&&x.textContent.includes('یادداشت'))),'confirmed: field removed from the draft');}
 else await close();
 // ۲) حذف نقش
 const roleD=n=>pg.evaluate(n=>roleDeps(DB.get('roles',[]).find(r=>r.name===n)).map(x=>[x.hard?1:0,x.t]),n);
 let rd=await roleD('مدیر مالی');console.log(JSON.stringify(rd));
 ok(rd.some(x=>x[0]&&/۱ کاربر/.test(x[1]))&&rd.some(x=>x[0]&&/فیلد «تأییدکننده»/.test(x[1])),'role: users holding it and "user" fields restricted to it block deletion');
 rd=await roleD('کارشناس');ok(rd.some(x=>x[0]&&/وظیفهٔ «بررسی» در «خرید»/.test(x[1])),'role used by a process task blocks deletion');
 await pg.evaluate(()=>{location.hash='#/users/roles';});await pg.waitForTimeout(500);
 const roleBtn=await pg.evaluate(()=>{const bs=[...document.querySelectorAll('#app button')].filter(x=>/^(حذف|✕|🗑)?$/.test(x.textContent.trim())&&(x.getAttribute('aria-label')==='حذف'||x.textContent.trim()==='حذف'));
   const b=bs.find(x=>{let e=x;for(let i=0;i<6&&e;i++){e=e.parentElement;if(e&&e.textContent.includes('بی‌کار')&&!e.textContent.includes('کارشناس'))return true;}return false;});if(!b)return false;b.click();return true;});
 if(!roleBtn)await pg.evaluate(()=>{const r=DB.get('roles',[]).find(x=>x.name==='بی‌کار');depsDialog({title:'حذف نقش',name:r.name,deps:roleDeps(r),onOk:()=>removeFrom('roles',r.id)});});
 await pg.waitForSelector('dialog.dlg[open]');d=await deps();console.log(roleBtn,JSON.stringify(d));
 ok(roleBtn&&!d.hard&&d.btn.includes('حذف'),'unused role: no dependencies, deletion allowed');
 await pg.click('dialog.dlg[open] .dlg-foot .btn.danger');await pg.waitForTimeout(300);
 ok(await pg.evaluate(()=>!DB.get('roles',[]).some(r=>r.name==='بی‌کار')),'unused role deleted');
 // ۳) مقدار دامنه
 const dd=await pg.evaluate(()=>domItemDeps(domById('dCity'),{key:'01',value:'تبریز'}).map(x=>x.t));console.log(JSON.stringify(dd));
 ok(dd.some(x=>/۱ رکورد در «درخواست خرید»/.test(x))&&dd.some(x=>/۱ کاربر در این واحد/.test(x)),'domain value: records using it and users in that unit listed');
 // ۴) حذف گزارش/فرم: میانبرهای منو
 const pl=await pg.evaluate(()=>{const P=delPlan('reports',['rp1'],false);return {n:P.n.sysm,l:delLines(P)};});console.log(JSON.stringify(pl));
 ok(pl.n===1&&pl.l.some(x=>/۱ میانبر منوی سیستم‌ها/.test(x)),'report delete plan lists the system-menu shortcut that points to it');
 await pg.evaluate(()=>{delApply(delPlan('reports',['rp1'],false));});
 ok(await pg.evaluate(()=>sysmGet('s1').groups[0].items.map(i=>i.id).join()==='i2'),'shortcut to the deleted report removed');
 console.log(errs);ok(!errs.length,'no page errors');await b.close();app.close();})();
