// فیلتر سیستم اطلاعاتی در صفحه‌های فیلترها و کارت‌ها؛ لیست کشویی با کادر جستجو (1.46.0)
const http=require('http'),fs=require('fs'),path=require('path'),{chromium}=require('playwright');
const ROOT=process.env.ROOT||path.resolve(__dirname,'../..'),SHOTS=process.env.SHOTS||require('os').tmpdir();
const app=http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p==='/')p='/index.html';fs.readFile(path.join(ROOT,p),(e,b)=>{if(e){r.writeHead(404);r.end();}else{r.writeHead(200,{'content-type':{'.js':'text/javascript','.html':'text/html','.css':'text/css','.xml':'application/xml'}[path.extname(p)]||'application/octet-stream'});r.end(b);}});});
const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)process.exitCode=1;};
(async()=>{await new Promise(r=>app.listen(0,r));const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:1300,height:950}});
 const pg=await ctx.newPage();const errs=[];pg.on('pageerror',e=>errs.push(String(e)));pg.on('dialog',d=>d.accept());
 await pg.goto(`http://localhost:${app.address().port}/`);await pg.evaluate(()=>{localStorage.setItem('fb.sample','1');DB.set('auth',{on:false});});await pg.reload();await pg.waitForTimeout(500);
 await pg.evaluate(()=>{
   setSysFilter('');
   DB.set('syscustom',[...DB.get('syscustom',[]),{id:'zs1',name:'سیستم آزمون یک',custom:true},{id:'zs2',name:'سیستم آزمون دو',custom:true}]);sysLoadCustom();
   DB.set('forms',[...DB.get('forms',[]),{id:'sf1',title:'فرم یک',sys:'zs1',fields:[{id:'a',label:'الف',type:'text'}]},{id:'sf2',title:'فرم دو',sys:'zs2',fields:[{id:'b',label:'ب',type:'text'}]},{id:'sf3',title:'فرم بی‌سیستم',fields:[{id:'c',label:'ج',type:'text'}]}]);
   DB.set('filters',[{id:'F1',name:'فیلتر یک',src:{type:'form',id:'sf1'},items:[]},{id:'F2',name:'فیلتر دو',src:{type:'form',id:'sf2'},items:[]},{id:'F3',name:'فیلتر سه',src:{type:'form',id:'sf3'},items:[]}]);
   const mk=(id,name,f)=>({id,name,src:{type:'form',id:f},w:'sm',items:[],layout:[]});
   DB.set('cards',[mk('K1','کارت یک','sf1'),mk('K2','کارت دو','sf2'),mk('K3','کارت سه','sf3')]);});
 const names=sel=>pg.$$eval(sel,t=>t.map(x=>x.querySelector('h2').textContent.trim()));
 const hasSys=await pg.evaluate(()=>sysActive().some(x=>x.id==='zs1'));console.log('custom systems active:',hasSys);
 for(const [hash,cls,label,view] of [['#/filters','.flt-card','filters','viewFilters'],['#/cards','.crd-tile','cards','viewCards']]){
   await pg.evaluate(h=>{location.hash=h;},hash);await pg.waitForTimeout(600);
   ok(await pg.locator('.sysf select').count()===1,label+' page shows the information-system dropdown');
   let N=await names(cls);ok(N.length===3,label+': all systems ⇒ all 3 items '+JSON.stringify(N));
   {await pg.selectOption('.sysf select','zs1');await pg.waitForTimeout(500);N=await names(cls);ok(N.length===1&&/یک/.test(N[0]),label+': system 1 ⇒ only its item '+JSON.stringify(N));}
   await pg.selectOption('.sysf select','-');await pg.waitForTimeout(500);N=await names(cls);ok(N.length===1&&/سه/.test(N[0]),label+': «no system» ⇒ only the item of the form without a system '+JSON.stringify(N));
   await pg.selectOption('.sysf select','');await pg.waitForTimeout(400);
 }
 // لیست کشویی با کادر جستجو
 await pg.evaluate(()=>{location.hash='#/forms';});await pg.waitForTimeout(500);
 await pg.evaluate(()=>{const m=document.querySelector('#app main');const big=h('select',{id:'tbig'},...Array.from({length:15},(_,i)=>h('option',{value:'v'+i},i===7?'آیتم ويژه':'آیتم '+i)));big.addEventListener('change',()=>{window.__ch=(window.__ch||0)+1;});
   const small=h('select',{id:'tsmall'},...Array.from({length:5},(_,i)=>h('option',{value:'s'+i},'کوچک '+i)));m.prepend(h('div',{style:'padding:10px'},big,small));});
 await pg.click('#tbig');await pg.waitForTimeout(200);
 ok(await pg.locator('.selq-pop').count()===1,'a select with more than 10 options opens the searchable list');
 ok(await pg.locator('.selq-opt').count()===15,'all 15 options are listed');
 ok(await pg.evaluate(()=>document.activeElement&&document.activeElement.classList.contains('selq-in')),'the search box gets focus');
 await pg.keyboard.type('ویژه');await pg.waitForTimeout(150);
 ok(await pg.locator('.selq-opt').count()===1,'typing filters the options (Arabic ي matches Persian ی)');
 await pg.screenshot({path:SHOTS+'/selsearch.png'});
 await pg.keyboard.press('Enter');await pg.waitForTimeout(150);
 ok(await pg.evaluate(()=>document.getElementById('tbig').value==='v7'&&window.__ch===1&&!document.querySelector('.selq-pop')),'Enter picks the option, fires change and closes the list');
 await pg.click('#tbig');await pg.waitForTimeout(150);await pg.click('.selq-opt:has-text("آیتم 3")');await pg.waitForTimeout(150);
 ok(await pg.evaluate(()=>document.getElementById('tbig').value==='v3'&&window.__ch===2),'clicking an option picks it');
 await pg.click('#tbig');await pg.waitForTimeout(150);await pg.keyboard.press('Escape');await pg.waitForTimeout(100);
 ok(await pg.locator('.selq-pop').count()===0&&await pg.evaluate(()=>document.getElementById('tbig').value==='v3'&&window.__ch===2),'Escape closes without changing the value');
 await pg.click('#tbig');await pg.waitForTimeout(150);await pg.mouse.click(5,900);await pg.waitForTimeout(100);
 ok(await pg.locator('.selq-pop').count()===0,'clicking outside closes the list');
 // از 1.67.0 همیشه روشن: حتی یک select با ۵ گزینه هم کادر جستجو می‌گیرد (بدون آستانه)
 await pg.focus('#tsmall');await pg.keyboard.press('Enter');await pg.waitForTimeout(150);
 ok(await pg.locator('.selq-pop').count()===1,'always-on: even a 5-option select opens the searchable list');
 await pg.keyboard.press('Escape');await pg.waitForTimeout(100);
 // پارامتر آستانه از «ظاهر و زبان» حذف شده و عنوان صفحه «ظاهر و زبان» است
 await pg.evaluate(()=>{location.hash='#/settings';});await pg.waitForTimeout(600);
 ok(await pg.locator('input.selq-cfg').count()===0,'the dropdown-threshold parameter is gone from the settings page');
 ok(/ظاهر و زبان/.test(await pg.locator('.bar h1').first().innerText().catch(()=>'')),'settings page title is «ظاهر و زبان»');
 // یک select دوگزینه‌ای در همین صفحه هم باید کادر جستجو بگیرد (همیشه روشن)
 await pg.evaluate(()=>{const m=document.querySelector('#app main');m.prepend(h('select',{id:'tsm2'},h('option',{value:'a'},'گزینه الف'),h('option',{value:'b'},'گزینه ب')));});
 await pg.click('#tsm2');await pg.waitForTimeout(150);
 ok(await pg.locator('.selq-pop').count()===1,'always-on applies everywhere, including a 2-option select');
 // (1.69.0) باز بودن فهرست با رویداد resize که فقط ارتفاع را عوض می‌کند (مثل باز شدن کیبورد موبایل) بسته نشود
 await pg.evaluate(()=>window.dispatchEvent(new Event('resize')));await pg.waitForTimeout(100);
 ok(await pg.locator('.selq-pop').count()===1,'a height-only resize (mobile keyboard) does NOT close the list');
 await pg.keyboard.press('Escape');await pg.waitForTimeout(100);
 // (1.69.0) فهرست داخل دیالوگ مودال باید داخل همان دیالوگ (لایهٔ بالا) باز شود، نه زیر آن
 await pg.evaluate(()=>{window.__dlg=openDialog(h('div',{},h('select',{id:'tdlg'},...Array.from({length:4},(_,i)=>h('option',{value:'d'+i},'مورد '+i)))),{title:'آزمون دیالوگ'});});
 await pg.waitForSelector('dialog[open] #tdlg');
 await pg.click('dialog[open] #tdlg');await pg.waitForTimeout(150);
 ok(await pg.evaluate(()=>{const pop=document.querySelector('.selq-pop');return !!pop&&!!(pop.closest('dialog[open]'));}),'inside a modal dialog the searchable list renders within the dialog (top layer), not underneath');
 await pg.evaluate(()=>{if(typeof selqClose==='function')selqClose(false);window.__dlg&&window.__dlg.close();});await pg.waitForTimeout(100);
 // جستجوی عنوان در صفحهٔ مدل‌های فرایند (1.47.0)
 await pg.evaluate(()=>{setSysFilter('');const m=(id,name)=>({id,name,status:'draft',version:0,trigger:'دستی',nodes:[{id:'Start_1',type:'start',label:''},{id:'End_1',type:'end',label:''}],edges:[]});
   DB.set('processes',[...DB.get('processes',[]),m('zp1','فرایند خرید آزمون'),m('zp2','فرایند مرخصي آزمون')]);location.hash='#/process';});await pg.waitForTimeout(800);
 ok(await pg.locator('.bar-srch .bar-search').count()===1,'process models page has the title search box in the top bar');
 await pg.fill('.bar-search','مرخصی آزمون');await pg.waitForTimeout(200);
 const vis=await pg.$$eval('[data-srch]',L=>L.filter(x=>x.offsetParent!==null).map(x=>x.getAttribute('data-srch')));
 ok(vis.length===1&&/مرخص/.test(vis[0]),'typing shows only the matching process model '+JSON.stringify(vis));
 await pg.fill('.bar-search','ناموجود');await pg.waitForTimeout(200);
 ok(await pg.locator('.srch-empty').isVisible(),'no match ⇒ «not found» message');
 await pg.fill('.bar-search','');
 ok(!errs.length,'no page errors '+errs.join(' | '));
 await b.close();app.close();
})();
