// منوی سیستم‌های اطلاعاتی (دکمهٔ روبیک): فهرست سیستم‌ها با نماد، عوض شدن منوی کناری، ساخت گروه و میانبر در همان منو، نمایش گزارش،
// جابه‌جایی، بازگشت به منوی اصلی، همگام‌سازی (sysmenus) و آمدن منو در بستهٔ zip سیستم با شناسه‌های نو
const http=require('http'),fs=require('fs'),path=require('path'),{chromium}=require('playwright');
const ROOT=process.env.ROOT||path.resolve(__dirname,'../..');
const app=http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p==='/')p='/index.html';fs.readFile(path.join(ROOT,p),(e,b)=>{if(e){r.writeHead(404);r.end();}else{r.writeHead(200,{'content-type':{'.js':'text/javascript','.html':'text/html','.css':'text/css'}[path.extname(p)]||'application/octet-stream'});r.end(b);}});});
const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)process.exitCode=1;};
(async()=>{await new Promise(r=>app.listen(0,r));const b=await chromium.launch();const SH=process.env.SHOTS;
 const pg=await (await b.newContext({viewport:{width:1280,height:860}})).newPage();const errs=[];pg.on('pageerror',e=>errs.push(String(e)));
 await pg.goto(`http://localhost:${app.address().port}/`);await pg.waitForFunction(()=>typeof KV_READY!=='undefined'&&KV_READY);
 await pg.evaluate(()=>{localStorage.setItem('fb.sample','1');DB.set('auth',{on:false});
   DB.set('syscustom',[{id:'s1',name:'سامانهٔ انبار',icon:'warehouse'},{id:'s2',name:'سامانهٔ آموزش',icon:'graduation-cap'}]);sysLoadCustom();
   Store.forms=[{id:'f1',title:'درخواست کالا',sys:'s1',fields:[{id:'a',label:'کالا',type:'text'},{id:'n',label:'تعداد',type:'number'}]},{id:'f2',title:'فرم دیگر',fields:[]}];
   const R=Store.records;R.f1=[{id:'r1',createdAt:Date.now(),data:{a:'میز',n:2}},{id:'r2',createdAt:Date.now(),data:{a:'صندلی',n:5}}];Store.records=R;
   DB.set('roles',[{id:'rk',name:'انباردار',perms:['records','process']},{id:'rx',name:'اپراتور',perms:['records','reports','process']}]);
   DB.set('processes',[{id:'p1',name:'درخواست خرید',status:'active',sys:'s1',version:1,nodes:[{id:'s',type:'start'},{id:'t',type:'task',label:'ثبت درخواست',formId:'f1',roles:['انباردار']},{id:'e',type:'end'}],edges:[{id:'a',from:'s',to:'t'},{id:'b',from:'t',to:'e'}]}]);
   DB.set('reports',[{id:'rp1',title:'گزارش کالاها',sys:'s1',formId:'f1',chart:'bar',fieldId:'a'}]);
   localStorage.removeItem('fbx.sysm');buildDrawer();location.hash='#/';route();});
 await pg.waitForSelector('#sysm-btn');
 ok(await pg.evaluate(()=>{const s=document.getElementById('sysm-btn'),a=document.getElementById('ai-btn');return !!s&&(!a||s.nextElementSibling===a);}),'rubik button sits next to the AI button');
 await pg.click('#sysm-btn');await pg.waitForSelector('#sysm-pop');
 let tiles=await pg.$$eval('#sysm-pop .sysm-tile',a=>a.map(x=>({t:x.textContent.trim(),svg:!!x.querySelector('svg')})));console.log(JSON.stringify(tiles));
 ok(tiles.length===3&&tiles[0].t==='منوی اصلی'&&tiles.some(x=>x.t==='سامانهٔ انبار')&&tiles.every(x=>x.svg),'dropdown lists installed systems with their icons');
 if(SH)await pg.screenshot({path:SH+'/sysm-pop.png'});
 await pg.click('#sysm-pop .sysm-tile:has-text("سامانهٔ انبار")');await pg.waitForSelector('.sysm-head');
 let st=await pg.evaluate(()=>({head:document.querySelector('.sysm-head').textContent,flt:sysFilter,main:!!document.querySelector('#drawer .dr-item[data-id="users"]'),empty:!!document.querySelector('.sysm-empty')}));
 ok(/سامانهٔ انبار/.test(st.head)&&st.flt==='s1'&&!st.main&&st.empty,'choosing a system swaps the main menu for that system\'s menu (and filters pages)');
 // ساخت منو در همان منوی کناری
 await pg.click('.sysm-head button');pg.on('dialog',d=>d.accept(d.type()==='prompt'?'عملیات روزانه':undefined));
 await pg.click('text=افزودن گروه');await pg.waitForSelector('.sysm-gh');
 const addItem=async(kind,target,label)=>{await pg.click('.sysm-add:has-text("افزودن میانبر")');await pg.waitForSelector('dialog .dlg-body select');
   await pg.selectOption('dialog .field:has-text("نوع میانبر") select',kind);if(target)await pg.selectOption('dialog .field:has-text("مقصد") select',target);
   if(label)await pg.fill('dialog .field:has-text("عنوان در منو") input',label);await pg.click('dialog .btn.primary');await pg.waitForSelector('dialog',{state:'detached'});};
 await addItem('records','f1');await addItem('report','rp1');
 // انتخابگر نماد: کادر قابل تایپ با کاشی‌های نماد زیر آن
 await pg.click('.sysm-add:has-text("افزودن میانبر")');await pg.waitForSelector('dialog .icp-in');
 await pg.click('dialog .icp-in');await pg.waitForSelector('dialog .icp-panel:not([hidden]) .icp-t');
 const all=await pg.$$eval('dialog .icp-t',a=>a.length);
 await pg.fill('dialog .icp-in','نمودار');await pg.waitForTimeout(100);
 const found=await pg.$$eval('dialog .icp-t',a=>a.map(x=>x.dataset.icon));console.log(all,found);
 ok(all>=100&&found.includes('chart-column')&&found.includes('chart-pie')&&found.length<10,'icon box opens under the field with tiled icons; typing (Persian or English) filters it');
 if(SH){await pg.fill('dialog .icp-in','');await pg.waitForTimeout(150);await pg.screenshot({path:SH+'/icp.png'});}
 await pg.fill('dialog .icp-in','truck');await pg.waitForTimeout(100);ok(await pg.$$eval('dialog .icp-t',a=>a.map(x=>x.dataset.icon).join())==='truck','English search');
 await pg.fill('dialog .icp-in','');await pg.type('dialog .icp-in','کیف');await pg.click('dialog .icp-t[data-icon="wallet"]');await pg.waitForTimeout(200);
 console.log(await pg.evaluate(()=>[document.querySelector('dialog .icp-panel').hidden,document.querySelector('dialog .icp-in').value,document.querySelector('dialog .icp-prev').innerHTML.slice(0,120)].join(' | ')));
 ok(await pg.evaluate(()=>{const p=document.querySelector('dialog .icp-panel');return p.hidden&&document.querySelector('dialog .icp-in').value==='wallet'&&!!document.querySelector('dialog .icp-prev svg[data-name="wallet"],dialog .icp-prev svg.lucide-wallet');}),'clicking a tile picks the icon, shows it and closes the box');
 await pg.selectOption('dialog .field:has-text("نوع میانبر") select','menu');await pg.selectOption('dialog .field:has-text("مقصد") select','cases');
 await pg.fill('dialog .field:has-text("عنوان در منو") input','پرونده‌های من');
 await pg.evaluate(()=>{document.querySelector('dialog .icp').value='wallet';});
 await pg.click('dialog .btn.primary');await pg.waitForSelector('dialog',{state:'detached'});
 ok(await pg.evaluate(()=>sysmGet('s1').groups[0].items[2].ic==='wallet'),'picked icon saved with the shortcut');
 let m=await pg.evaluate(()=>sysmGet('s1'));console.log(JSON.stringify(m.groups[0].items.map(i=>[i.k,i.ref,i.t,i.ic])));
 ok(m.groups.length===1&&m.groups[0].t==='عملیات روزانه'&&m.groups[0].items.length===3&&m.groups[0].items[0].t==='درخواست کالا'&&m.groups[0].items[2].t==='پرونده‌های من','admin builds groups and shortcuts (form data, report, main-menu item) in the side menu');
 // جابه‌جایی با کشیدن و رها کردن (بدون دکمه‌های بالا/پایین)؛ دکمه‌های ویرایش/حذف چسبیده به سمت چپ ردیف
 const lay=await pg.evaluate(()=>{const a=document.querySelector('.dr-item[data-href="#/rview/rp1"]'),r=a.getBoundingClientRect(),c=a.querySelector('.sysm-ctl').getBoundingClientRect();
   return {arrows:document.querySelectorAll('#drawer button[title="بالا"],#drawer button[title="پایین"]').length,gap:Math.round(c.left-r.left),grip:!!a.querySelector('.sysm-grip'),
     same:new Set([...document.querySelectorAll('#drawer .dr-item[data-ii] .sysm-ctl')].map(x=>Math.round(x.getBoundingClientRect().left))).size};});console.log(JSON.stringify(lay));
 ok(lay.arrows===0&&lay.gap<=16&&lay.same===1&&lay.grip,'no up/down arrows; edit/delete pinned to the left edge; drag handle shown');
 const drag=async(from,to,below)=>{const a=await pg.locator(from).boundingBox(),t=await pg.locator(to).boundingBox();
   await pg.mouse.move(a.x+a.width/2,a.y+a.height/2);await pg.mouse.down();await pg.mouse.move(a.x+a.width/2,a.y+a.height/2+8,{steps:3});
   await pg.mouse.move(t.x+t.width/2,t.y+(below?t.height*0.8:t.height*0.2),{steps:8});await pg.mouse.up();await pg.waitForTimeout(200);};
 await drag('.dr-item[data-href="#/rview/rp1"] .dr-t','.dr-item[data-href="#/records/f1"]',false);
 ok(await pg.evaluate(()=>sysmGet('s1').groups[0].items.map(i=>i.k).join()==='report,records,menu'),'shortcut reorder by mouse drag-and-drop');
 // لمس: کشیدن با دستگیره (رویدادهای اشاره‌گر از نوع touch)
 const touch=await pg.evaluate(async()=>{const q=s=>document.querySelector(s);const g=q('.dr-item[data-href="#/cases"] .sysm-grip'),t=q('.dr-item[data-href="#/rview/rp1"]').getBoundingClientRect(),r=g.getBoundingClientRect();
   const ev=(type,x,y)=>(type==='pointerdown'?g:window).dispatchEvent(new PointerEvent(type,{pointerId:7,pointerType:'touch',clientX:x,clientY:y,bubbles:true,cancelable:true,isPrimary:true,button:0}));
   const x=r.left+r.width/2;ev('pointerdown',x,r.top+5);ev('pointermove',x,r.top+20);ev('pointermove',x,t.top+3);ev('pointerup',x,t.top+3);await new Promise(r=>setTimeout(r,100));
   return sysmGet('s1').groups[0].items.map(i=>i.k).join();});console.log(touch);
 ok(touch==='menu,report,records','touch drag with the handle reorders shortcuts');
 // گروه دوم و انتقال میانبر میان گروه‌ها
 pg.removeAllListeners('dialog');pg.on('dialog',d=>d.accept(d.type()==='prompt'?'گروه دوم':undefined));await pg.click('text=افزودن گروه');await pg.waitForTimeout(200);
 await drag('.dr-item[data-href="#/records/f1"] .dr-t','.sysm-add[data-gi="1"]',false);
 let gg=await pg.evaluate(()=>sysmGet('s1').groups.map(g=>g.items.map(i=>i.k).join('+')));console.log(gg);
 ok(gg.join('|')==='menu+report|records','drag a shortcut into another group');
 await drag('.dr-grp[data-sgi="1"] .sysm-gh .dr-gt','.dr-grp[data-sgi="0"] .sysm-gh',false);
 gg=await pg.evaluate(()=>sysmGet('s1').groups.map(g=>g.t));ok(gg[0]==='گروه دوم','groups reorder by drag-and-drop (no arrows)');
 // برگرداندن چیدمان برای ادامهٔ آزمون
 await pg.evaluate(()=>{const M=sysmGet('s1');const g2=M.groups.find(g=>g.t==='گروه دوم'),g1=M.groups.find(g=>g.t==='عملیات روزانه');M.groups=[g1];g1.items=[g1.items.find(i=>i.k==='report'),g2.items[0],g1.items.find(i=>i.k==='menu')];sysmSave(M);buildDrawer();});
 if(SH){await pg.screenshot({path:SH+'/sysm-edit.png'});}
 await pg.click('.sysm-head button');
 const hrefs=await pg.$$eval('#drawer .sysm-list .dr-item[data-href]',a=>a.map(x=>x.getAttribute('href')));console.log(hrefs);
 ok(hrefs.join()==='#/rview/rp1,#/records/f1,#/cases','menu shows the shortcuts with their targets');
 await pg.click('#drawer .dr-item[data-href="#/rview/rp1"]');await pg.waitForTimeout(400);
 st=await pg.evaluate(()=>({h:(document.querySelector('.bar h1')||{}).textContent,act:(document.querySelector('#drawer .dr-item.active')||{}).dataset?.href,chart:!!document.querySelector('#app .card canvas,#app .card svg')}));console.log(JSON.stringify(st));
 ok(st.h==='گزارش کالاها'&&st.act==='#/rview/rp1'&&st.chart,'report shortcut opens the report view and is marked active');
 await pg.click('#drawer .dr-item[data-href="#/records/f1"]');await pg.waitForTimeout(400);
 ok(await pg.evaluate(()=>/میز/.test(document.getElementById('app').innerText)),'form-data shortcut shows the form records');
 if(SH){await pg.evaluate(()=>closeDrawer&&0);await pg.screenshot({path:SH+'/sysm-menu.png'});}
 // میانبر «شروع فرایند»: فقط برای کاربری که نقشش در وظیفهٔ اول است
 console.log(await pg.evaluate(()=>JSON.stringify(validateModel(DB.get('processes')[0]).errors)));
 await pg.evaluate(()=>{const M=sysmGet('s1');M.groups[0].items.push({id:'sp',k:'proc',ref:'p1',t:'شروع درخواست خرید',ic:'workflow'});sysmSave(M);buildDrawer();});
 const vis=await pg.evaluate(()=>{const r={};DB.set('auth',{on:true});
   DB.set('users',[{id:'u1',name:'علی',username:'ali',roles:['اپراتور'],active:true,hash:'h'},{id:'u2',name:'رضا',username:'reza',roles:['انباردار'],active:true,hash:'h'}]);
   for(const u of ['u1','u2']){setSession(u);buildDrawer();r[u]=!!document.querySelector('#drawer .dr-item[data-id="sm-sp"]');}return r;});console.log(JSON.stringify(vis));
 ok(!vis.u1&&vis.u2,'"start process" shortcut shown only to users who can start it (role of the first task)');
 pg.removeAllListeners('dialog');pg.on('dialog',d=>d.accept());
 const nc=await pg.evaluate(()=>DB.get('cases',[]).length);await pg.click('#drawer .dr-item[data-id="sm-sp"]');await pg.waitForTimeout(500);
 const cs=await pg.evaluate(()=>({n:DB.get('cases',[]).length,h:location.hash,by:(DB.get('cases',[]).slice(-1)[0]||{}).startedBy}));console.log(JSON.stringify(cs));
 ok(cs.n===nc+1&&/^#\/case\//.test(cs.h)&&cs.by&&cs.by.id==='u2','"start process" shortcut starts a new case and opens it');
 await pg.evaluate(()=>{clearSession();DB.set('auth',{on:false});const M=sysmGet('s1');M.groups[0].items=M.groups[0].items.filter(i=>i.k!=='proc');sysmSave(M);buildDrawer();});
 // در پنجرهٔ میانبر نوع «شروع فرایند» با فهرست فرایندهای فعال
 const kinds=await pg.evaluate(()=>{SYSM_EDIT=true;buildDrawer();sysmItemDialog('s1',0,null);const d=document.querySelector('dialog');const k=d.querySelector('.field select');k.value='proc';k.onchange();
   const r={has:[...k.options].some(o=>o.value==='proc'),t:[...d.querySelectorAll('.field')[1].querySelectorAll('option')].map(o=>o.value)};d.close();SYSM_EDIT=false;buildDrawer();return r;});
 ok(kinds.has&&kinds.t.join()==='p1','shortcut kind "start a process" lists active processes');
 // همگام‌سازی و بستهٔ سیستم
 ok(await pg.evaluate(()=>sbLocal().has('sysmenus/s1')&&SB_COLLS.includes('sysmenus')),'system menus are synced (sysmenus collection)');
 const inst=await pg.evaluate(()=>{const sy=INFO_SYSTEMS.find(x=>x.id==='s1'),{man,pkg}=sysPkgBuild(sy,false);const P=JSON.parse(JSON.stringify({man,pkg,fileName:'x.zip'}));
   const r=sysPkgInstall(P,{name:'انبار کپی'});const nm=sysmGet(r.sid),nf=Store.forms.find(f=>f.sys===r.sid);return {has:!!pkg.menu,items:nm.groups[0]&&nm.groups[0].items.map(i=>[i.k,i.ref]),nf:nf&&nf.id,rep:(DB.get('reports',[]).find(x=>x.sys===r.sid)||{}).id};});
 console.log(JSON.stringify(inst));
 ok(inst.has&&inst.items&&inst.items.length===3&&inst.items.find(i=>i[0]==='records')[1]===inst.nf&&inst.nf!=='f1'&&inst.items.find(i=>i[0]==='report')[1]===inst.rep,'menu exported in the system zip and installed with remapped ids');
 // کاربر بدون دسترسی تنظیمات: بدون مداد ویرایش
 const nopen=await pg.evaluate(()=>{DB.set('auth',{on:true});DB.set('roles',[{id:'x',name:'اپراتور',perms:['records','reports']}]);DB.set('users',[{id:'u1',name:'علی',username:'ali',roles:['اپراتور'],active:true,hash:'h'}]);setSession('u1');buildDrawer();
   const r={pen:!!document.querySelector('.sysm-head button'),items:[...document.querySelectorAll('#drawer .sysm-list .dr-item[data-href]')].map(a=>a.getAttribute('href'))};clearSession();DB.set('auth',{on:false});return r;});
 console.log(JSON.stringify(nopen));ok(!nopen.pen&&nopen.items.includes('#/records/f1'),'users without settings permission see the menu but cannot edit it');
 await pg.evaluate(()=>{buildDrawer();});ok(await pg.evaluate(()=>!document.querySelector('.sysm-back')),'no back row in the system menu');await pg.click('#sysm-btn');await pg.click('#sysm-pop .sysm-tile:has-text("منوی اصلی")');await pg.waitForTimeout(300);
 ok(await pg.evaluate(()=>!document.querySelector('.sysm-head')&&!!document.querySelector('#drawer .dr-item[data-id="forms"]')&&sysFilter===''),'back to main menu');
 console.log(errs);ok(!errs.length,'no page errors');await b.close();app.close();})();
