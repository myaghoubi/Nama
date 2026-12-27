// کارت پیش‌فرض و نمایش کارتی رکوردها، جستجوی عنوان در نوار بالا (1.45.0)
const http=require('http'),fs=require('fs'),path=require('path'),{chromium}=require('playwright');
const ROOT=process.env.ROOT||path.resolve(__dirname,'../..'),SHOTS=process.env.SHOTS||require('os').tmpdir();
const app=http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p==='/')p='/index.html';fs.readFile(path.join(ROOT,p),(e,b)=>{if(e){r.writeHead(404);r.end();}else{r.writeHead(200,{'content-type':{'.js':'text/javascript','.html':'text/html','.css':'text/css','.xml':'application/xml'}[path.extname(p)]||'application/octet-stream'});r.end(b);}});});
const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)process.exitCode=1;};
(async()=>{await new Promise(r=>app.listen(0,r));const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:1300,height:950}});
 const pg=await ctx.newPage();const errs=[];pg.on('pageerror',e=>errs.push(String(e)));pg.on('dialog',d=>d.accept());
 await pg.goto(`http://localhost:${app.address().port}/`);await pg.evaluate(()=>{localStorage.setItem('fb.sample','1');DB.set('auth',{on:false});});await pg.reload();await pg.waitForTimeout(500);
 await pg.evaluate(()=>{
   DB.set('forms',[...DB.get('forms',[]),{id:'cp',title:'پرسنل آزمون',fields:[{id:'n',label:'نام',type:'text'},{id:'j',label:'سمت',type:'text'}]},{id:'cq',title:'تجهیزات آزمون',fields:[{id:'t',label:'عنوان',type:'text'}]}]);
   const R=Store.records;R.cp=[['علی','مدیر'],['مریم','کارشناس'],['رضا','راننده']].map(([a,b],i)=>({id:'p'+i,createdAt:Date.now()-i*1000,data:{n:a,j:b}}));R.cq=[{id:'q1',createdAt:Date.now(),data:{t:'لپ‌تاپ'}}];Store.records=R;
   const mk=(id,name,src,fid,at)=>({id,name,src:{type:'form',id:src},w:'sm',items:[{id:'i1',type:'val',fid,lbl:'side'}],layout:[{t:'f',id:'i1'}],createdAt:at,updatedAt:at});
   DB.set('cards',[mk('kA','کارت ساده پرسنل','cp','n',1000),mk('kB','کارت سمت پرسنل','cp','j',2000),mk('kC','کارت تجهیزات','cq','t',3000)]);
   DB.set('users',[...DB.get('users',[]),{id:'uA',name:'کاربر الف',username:'ua',roles:['مدیر کل'],active:true,hash:'h'},{id:'uB',name:'کاربر ب',username:'ub',roles:['مدیر کل'],active:true,hash:'h'}]);});
 const recView=async fid=>{await pg.evaluate(f=>{location.hash='#/forms';},fid);await pg.waitForTimeout(150);await pg.evaluate(f=>{location.hash='#/records/'+f;},fid);await pg.waitForTimeout(600);return pg.evaluate(()=>({sel:document.querySelector('.rec-viewsel select')?.value||null,opts:[...document.querySelectorAll('.rec-viewsel option')].map(o=>o.textContent),cards:document.querySelectorAll('.rec-cards .dcard').length,list:document.querySelectorAll('details.card.rec').length,txt:document.querySelector('.rec-cards')?.textContent||''}));};
 let V=await recView('cp');console.log(JSON.stringify(V));
 ok(V.sel==='kA'&&V.cards===3&&!V.list&&/علی/.test(V.txt),'no default chosen ⇒ the first card of the form is the default and shows the records');
 ok(V.opts.length===5&&/فهرست/.test(V.opts[0])&&V.opts[1]==='تقویم'&&/گانت/.test(V.opts[2])&&/پیش‌فرض/.test(V.opts[3]),'dropdown: list, calendar and gantt views plus every card of the form (default marked)');
 V=await recView('cq');ok(V.sel==='kC'&&V.cards===1,'a single card is the default automatically');
 // صفحهٔ کارت‌ها: پیش‌فرض کردن
 await pg.evaluate(()=>{location.hash='#/cards';});await pg.waitForTimeout(600);
 const tiles=await pg.$$eval('.crd-tile',t=>t.map(x=>({n:x.querySelector('h2').textContent.trim(),def:!!x.querySelector('.crd-def'),mk:!!x.querySelector('.crd-mkdef')})));console.log(JSON.stringify(tiles));
 const T=n=>tiles.find(x=>x.n.includes(n));
 ok(T('ساده').def&&!T('ساده').mk&&!T('سمت').def&&T('سمت').mk&&T('تجهیزات').def&&!T('تجهیزات').mk,'cards page marks the default card; «make default» only when the form has several cards');
 await pg.click('.crd-tile:has-text("کارت سمت پرسنل") .crd-mkdef');await pg.waitForTimeout(400);
 ok(await pg.evaluate(()=>crdDefaultFor('cp').id)==='kB','«make default» switches the default card of that form');
 V=await recView('cp');ok(V.sel==='kB'&&/مدیر/.test(V.txt)&&!/علی/.test(V.txt),'records page now uses the new default card');
 // انتخاب کاربر، مخصوص همان کاربر
 await pg.evaluate(()=>{DB.set('auth',{on:true});setSession('uA');});
 V=await recView('cp');
 await pg.selectOption('.rec-viewsel select','list');await pg.waitForTimeout(500);
 V=await recView('cp');ok(V.sel==='list'&&V.list===3&&!V.cards,'user A picks the list view; it is remembered as their default');
 await pg.selectOption('.rec-viewsel select','kA');await pg.waitForTimeout(500);V=await recView('cp');ok(V.sel==='kA'&&V.cards===3,'switching to another card');
 await pg.evaluate(()=>{setSession('uB');});V=await recView('cp');
 ok(V.sel==='kB','another user still gets the form\'s default card');
 await pg.evaluate(()=>{setSession('uA');});V=await recView('cp');ok(V.sel==='kA','user A keeps their own last choice');
 ok(await pg.evaluate(()=>!!localStorage.getItem('fbx.recview.uA')&&!localStorage.getItem('fbx.recview.uB')),'the choice is stored per user');
 // ویرایشگر کارت: گزینهٔ پیش‌فرض
 await pg.evaluate(()=>{location.hash='#/cards/kA';});await pg.waitForTimeout(800);await pg.click('.crd-meta>summary');
 ok(await pg.locator('.crd-defrow input').count()===1&&!(await pg.locator('.crd-defrow input').isChecked()),'card editor has a «default card of this form» checkbox');
 await pg.check('.crd-defrow input');await pg.click('main button:has-text("ذخیرهٔ کارت")');await pg.waitForTimeout(500);
 ok(await pg.evaluate(()=>crdDefaultFor('cp').id==='kA'&&!crdById('kB').def),'saving with the checkbox makes it the only default');
 // جستجوی عنوان در نوار بالا
 const srch=async(hash,q,sel)=>{await pg.evaluate(hh=>{location.hash=hh;},hash);await pg.waitForTimeout(900);const has=await pg.locator('header.bar .bar-search').count();
   await pg.fill('header.bar .bar-search',q);await pg.waitForTimeout(300);return {has,vis:await pg.evaluate(s=>[...document.querySelectorAll(s)].filter(x=>!x.hidden&&x.offsetParent!==null).map(x=>x.dataset.srch||x.textContent.trim().slice(0,30)),sel)};};
 let S=await srch('#/cards','تجهیز','.crd-tile');ok(S.has&&S.vis.length===1&&/تجهیزات/.test(S.vis[0]),'cards page: title search');
 S=await srch('#/forms','پرسنل','.tabulator-row, .forms-list > .card');console.log(JSON.stringify(S));ok(S.has&&S.vis.length===1&&/پرسنل/.test(S.vis[0]),'forms page: title search (table rows)');
 await pg.evaluate(()=>{DB.set('filters',[{id:'f1',name:'فیلتر پرسنل',src:{type:'form',id:'cp'},items:[{key:'n',ctl:'text'}]},{id:'f2',name:'فیلتر تجهیزات',src:{type:'form',id:'cq'},items:[{key:'t',ctl:'text'}]}]);
   DB.set('reports',[...DB.get('reports',[]),{id:'r1',title:'گزارش پرسنل',v:2,base:'cp',joins:[],filters:[],dims:[],measures:[{agg:'count'}],cols:[],chart:'kpi'},{id:'r2',title:'گزارش تجهیزات',v:2,base:'cq',joins:[],filters:[],dims:[],measures:[{agg:'count'}],cols:[],chart:'kpi'}]);});
 S=await srch('#/filters','تجهیز','.flt-card');ok(S.has&&S.vis.length===1,'information filters page: title search');
 S=await srch('#/reports','پرسنل','.card[data-rid]');ok(S.has&&S.vis.length===1&&/گزارش پرسنل/.test(S.vis[0]),'reports page: title search');
 S=await srch('#/packages','x-nothing-x','.card[data-srch]');ok(S.has&&!S.vis.length&&await pg.locator('.srch-empty').count()===1,'packages page: title search with «not found» message');
 await pg.screenshot({path:SHOTS+'/cardview.png'});
 await pg.evaluate(()=>{location.hash='#/reports';});await pg.waitForTimeout(600);
 ok(await pg.inputValue('header.bar .bar-search')==='پرسنل'&&await pg.evaluate(()=>[...document.querySelectorAll('.card[data-rid]')].filter(x=>!x.hidden).length)===1,'search text is kept for the page during the session');
 console.log('errs',errs);ok(!errs.length,'no page errors');await b.close();app.close();})();
