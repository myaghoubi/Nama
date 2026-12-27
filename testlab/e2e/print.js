// چاپ و PDF با قالب: طراحی، پر شدن مقدارها، تکرار ردیف، شرط، دسترسی فیلد، خروجی PDF (1.141.0)
const http=require('http'),fs=require('fs'),path=require('path'),os=require('os'),{execFileSync}=require('child_process'),{chromium}=require('playwright');
const ROOT=process.env.ROOT||path.resolve(__dirname,'../..'),SHOT=process.env.SHOT||'',TMP=fs.mkdtempSync(path.join(os.tmpdir(),'prt'));
const MIME={'.js':'text/javascript','.html':'text/html','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.woff2':'font/woff2'};
const app=http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p==='/')p='/index.html';fs.readFile(path.join(ROOT,p),(e,b)=>{if(e){r.writeHead(404);r.end();}else{r.writeHead(200,{'content-type':MIME[path.extname(p)]||'application/octet-stream'});r.end(b);}});});
const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)process.exitCode=1;};
const boxes=b=>[...b.toString('latin1').matchAll(/\/MediaBox\s*\[\s*0 0 ([\d.]+) ([\d.]+)/g)].map(m=>[+m[1],+m[2]].map(x=>Math.round(x/72*25.4)));
(async()=>{await new Promise(r=>app.listen(0,r));const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:420,height:900},serviceWorkers:'block'});
 const pg=await ctx.newPage();const errs=[];pg.on('pageerror',e=>errs.push(String(e)));await ctx.route('**/fonts.googleapis.com/**',r=>r.abort());
 const boot=async()=>{await pg.waitForFunction(()=>typeof KV_READY!=='undefined'&&KV_READY);await pg.waitForTimeout(300);};
 await pg.goto(`http://localhost:${app.address().port}/`);await boot();await pg.evaluate(()=>{localStorage.setItem('fb.sample','1');DB.set('auth',{on:false});});await pg.waitForTimeout(400);await pg.reload();await boot();
 await pg.evaluate(async()=>{window.PR=0;window.print=()=>{PR++;window.TITLE=document.title;dispatchEvent(new Event('afterprint'));};
   const T=(id,label,type='text',o={})=>({id,label,type,...o});
   Store.forms=[{id:'item',title:'قلم',fields:[T('nm','شرح'),T('qt','تعداد','number'),T('pr','مبلغ','money',{unit:'t'})]},{id:'cust',title:'مشتری',fields:[T('cn','نام مشتری'),T('ct','تلفن')]},
     {id:'inv',title:'فاکتور فروش',fields:[T('no','شماره فاکتور'),T('cu','خریدار','lookup',{subformId:'cust'}),T('dt','تاریخ','jdate'),T('st','وضعیت','select',{options:['تأیید','پیش‌فاکتور']}),T('it','اقلام','subform',{subformId:'item',multiple:true}),T('tot','مبلغ کل','money',{unit:'t'}),T('de','توضیح','textarea'),T('ph','مهر','file'),T('sec','محرمانه')]},
     {id:'ship',title:'حمل',fields:[T('dr','راننده')]}];
   const c=document.createElement('canvas');c.width=c.height=20;c.getContext('2d').fillRect(0,0,20,20);const blob=await new Promise(r=>c.toBlob(r));await FS.put({id:'imgstamp1',name:'m.png',type:'image/png',size:blob.size,at:Date.now(),blob});
   setRecords('cust',[{id:'c1',createdAt:1,data:{cn:'شرکت نمونه',ct:'۰۲۱'}}]);
   const mk=(id,n,st)=>({id,createdAt:Date.now(),case:{id:'k1',no:7},data:{no:'F-'+id,cu:{_rid:'c1',cn:'نام قدیمی'},dt:'1404-05-06',st,it:Array.from({length:n},(_,i)=>({nm:'کالای '+(i+1),qt:i+1,pr:1000*(i+1)})),tot:1250000,de:'خط یک\nخط دو <b>x</b>',ph:[{id:'imgstamp1',name:'m.png',type:'image/png',size:9}],sec:'TOPSECRET'}});
   setRecords('inv',[mk('r1',3,'تأیید'),mk('r2',60,'پیش‌فاکتور')]);setRecords('ship',[{id:'s1',createdAt:1,case:{id:'k1'},data:{dr:'آقای راننده'}}]);
   DB.set('processes',[{id:'p1',name:'فروش',status:'active',nodes:[{id:'a',type:'task',formId:'inv'},{id:'b',type:'task',formId:'ship'}],edges:[]}]);});
 const J=(f,a)=>pg.evaluate(f,a);
 const fill=(html,rid,o)=>J(async([html,rid,o])=>{const f=getForm('inv'),d=document.createElement('div'),A=[];d.append(prtFill(html,f,recordsOf('inv').find(r=>r.id===rid),A));await Promise.all(A);return o==='html'?d.innerHTML:d.innerText;},[html,rid,o]);
 const tk=(t,f,w)=>`<span class="pt" data-t="${t}"${f?` data-f="${f}"`:''}${w?` data-w="${w}"`:''}>?</span>`;
 // ۱) مقدارها
 const v1=(await fill(`<p>${tk('f:no')}|${tk('l:cu.cn')}|${tk('f:tot','w')}|${tk('f:tot','n')}|${tk('a:sum:it.pr')}|${tk('a:count:it')}|${tk('c:ship.dr')}|${tk('f:gone')}|${tk('f:cu')}</p>`,'r1')).trim();ok(v1==='F-r1|شرکت نمونه|یک میلیون و دویست و پنجاه هزار تومان|۱٬۲۵۰٬۰۰۰|۶٬۰۰۰ تومان|۳|آقای راننده||شرکت نمونه · ۰۲۱','values, words, live lookup, sum, count, other form of the case '+v1);
 const dt=await fill(`${tk('f:dt')}|${tk('f:dt','l')}`,'r1');ok(/۱۴۰۴\/۰۵\/۰۶/.test(dt)&&/مرداد/.test(dt),'date short and long: '+dt);
 const de=await fill(tk('f:de'),'r1','html');ok(/خط یک<br>خط دو &lt;b&gt;/.test(de),'line breaks kept, record text is never HTML');
 const rw=await fill(`<table><tbody><tr><th>x</th></tr><tr><td>${tk('x:row')}</td><td>${tk('s:it.nm')}</td><td>${tk('f:no')}</td></tr></tbody></table><ul><li>${tk('s:it.qt')}</li></ul><p>${tk('s:it.nm')}</p>`,'r1','html');
 ok((rw.match(/<tr>/g)||[]).length===4&&/<td>۲<\/td><td>کالای ۲<\/td><td>F-r1<\/td>/.test(rw)&&(rw.match(/<li>/g)||[]).length===3&&/کالای ۱<\/?|، /.test(rw),'table row and list item repeat for each row');
 const cd=`<p>${tk('if:وضعیت = تأیید')}</p><p>قطعی</p><p>${tk('if:end')}</p><table><tbody><tr><td>${tk('if:وضعیت = پیش‌فاکتور')}موقت</td></tr><tr><td>دوم${tk('if:end')}</td></tr><tr><td>ثابت</td></tr></tbody></table>`;
 const c1=await fill(cd,'r1'),c2=await fill(cd,'r2');ok(/قطعی/.test(c1)&&!/موقت|دوم/.test(c1)&&/ثابت/.test(c1)&&!/قطعی/.test(c2)&&/موقت/.test(c2)&&/دوم/.test(c2),'conditional parts, also across table rows');
 ok(await J(()=>{const d=document.createElement('div');d.append(prtClean('<img src=x onerror="window.X=1"><script>window.X=2</script><a href="javascript:1">a</a><p style="color:red">k</p>'));return !/onerror|script|javascript/.test(d.innerHTML)&&/color/.test(d.innerHTML);}),'scripts in a template are removed');
 // ۲) دسترسی فیلد
 ok(await J(()=>{const o=fieldAcc;fieldAcc=(a,b)=>b==='sec'?'none':o(a,b);const d=document.createElement('div');d.append(prtFill('<p>['+prtTok(getForm('inv'),'f:sec')+']</p>',getForm('inv'),recordsOf('inv')[0],[]));const a=prtAuto(getForm('inv'),'simple').body.includes('f:sec');fieldAcc=o;return d.textContent==='[]'&&!a;}),'a field the user cannot read is never printed');
 // ۳) طراحی از الگو
 await J(()=>{location.hash='#/prints/new?form=inv';});await pg.waitForSelector('.prt-kind');if(SHOT)await pg.screenshot({path:SHOT+'/p0.png'});await pg.click('.prt-kind[data-k="invoice"]');await pg.waitForSelector('.prt-ed.rdy',{timeout:20000});await pg.waitForTimeout(400);
 const fr=pg.frameLocator('.prt-ed iframe');ok(await fr.locator('.pt').count()>10&&/شرح/.test(await fr.locator('body').innerText()),'invoice pattern opens in the editor with value chips');if(SHOT)await pg.screenshot({path:SHOT+'/p1.png',fullPage:true});
 await J(()=>{const s=document.querySelector('.prt-ins');s.value=[...s.options].find(o=>o.value.includes('q:_link')).value;s.dispatchEvent(new Event('change'));});await pg.waitForTimeout(200);ok(await fr.locator('.pt[data-t="q:_link"]').count()===1,'value inserted from the list');
 await fr.locator('.pt[data-t="q:_link"]').click();await pg.waitForSelector('.prt-tok');await pg.fill('.prt-tok input[type=number]','33');await pg.locator('dialog[open] .btn.primary').click();await pg.waitForTimeout(200);ok(await fr.locator('.pt[data-t="q:_link"][data-w="33"]').count()===1,'click on a value changes its form');
 await pg.click('.prt-tabs [data-tab="foot"]');await J(()=>tinymce.activeEditor.setContent('<p>پابرگ ثابت</p>'));await pg.click('.prt-tabs [data-tab="pv"]');await pg.waitForTimeout(900);
 const sh=await J(()=>document.querySelector('.prt-sheet').shadowRoot.querySelector('.doc').innerText);ok(/کالای ۳|کالای ۶۰/.test(sh)&&/پابرگ ثابت/.test(sh)&&/به حروف/.test(sh)&&!/data-t|\?/.test(sh),'live preview with a real record');if(SHOT)await pg.screenshot({path:SHOT+'/p2.png'});
 await pg.fill('.prt-name','فاکتور رسمی');await pg.locator('.prt-save:visible, .btn.primary:visible',{hasText:'ذخیرهٔ قالب'}).last().click();await pg.waitForTimeout(500);
 const T=await J(()=>prtAll()[0]);ok(T&&T.name==='فاکتور رسمی'&&T.def&&/data-w="33"/.test(T.body)&&/پابرگ ثابت/.test(T.foot),'template saved (first one is default)');
 // ۴) چاپ از صفحهٔ رکورد
 await J(()=>{location.hash='#/fill/inv/r1';});await pg.waitForTimeout(700);await pg.locator('.btn:visible',{hasText:/^\s*چاپ\s*$/}).last().click();await pg.waitForSelector('.prt-dlg .prt-sheet');await pg.waitForTimeout(700);if(SHOT)await pg.screenshot({path:SHOT+'/p3.png'});
 ok(await pg.locator('.prt-sel option').count()===2&&await pg.locator('.prt-sel').inputValue()===T.id,'print dialog: own templates plus the simple one');
 await pg.click('.prt-go');await pg.waitForFunction(()=>window.PR===1);ok(/فاکتور رسمی - F-r1/.test(await J(()=>window.TITLE))&&!/فاکتور رسمی/.test(await J(()=>document.title)),'PDF file name comes from the template and record');
 const pdf=async n=>{const f=path.join(TMP,n+'.pdf'),B=await pg.pdf({preferCSSPageSize:true,printBackground:true,path:f});if(SHOT)try{execFileSync('pdftoppm',['-r','50','-png',f,SHOT+'/'+n]);}catch{}return {bx:boxes(B),f};};
 let P=await pdf('one');ok(P.bx.length===1&&P.bx[0].join()==='210,297','A4, one page, without the app around it '+JSON.stringify(P.bx));
 const pr=(t,ids)=>J(async([t,ids])=>{await prtPrint({...prtAll()[0],...t},getForm('inv'),recordsOf('inv').filter(r=>ids.includes(r.id)));},[t,ids]);
 await pr({},['r1','r2']);P=await pdf('many');ok(P.bx.length>=3&&P.bx.length<=5,'long record continues on more pages, each record on a new page ('+P.bx.length+')');
 await pr({num:true},['r2']);P=await pdf('num');ok(P.bx.length>=2&&P.bx[0].join()==='210,297','page numbers mode');
 await J(()=>{const T=prtAuto(getForm('inv'),'cert');DB.set('prints',[...prtAll(),T]);});await J(()=>prtPrint(prtAll()[1],getForm('inv'),[recordsOf('inv')[0]]));P=await pdf('cert');ok(P.bx.length===1&&P.bx[0].join()==='297,210','certificate: landscape, one page '+JSON.stringify(P.bx));
 await J(()=>prtPrint(prtAuto(getForm('inv'),'roll'),getForm('inv'),[recordsOf('inv')[0]]));P=await pdf('roll');ok(P.bx.length===1&&P.bx[0][0]===80&&P.bx[0][1]<290,'receipt roll: page as long as its content '+JSON.stringify(P.bx));
 // ۵) همگام‌سازی، پشتیبان، بستهٔ سیستم، حذف فرم
 ok(await J(()=>sbLocal().has('prints/'+prtAll()[0].id)&&SB_COLLS.includes('prints')&&RM_KEYS.includes('prints')&&BACKUP_KEYS.includes('prints')&&SRV_DATA.test('fb.prints')&&SB_KEY_RE.test('fb.prints')),'synced and backed up');
 const pk=await J(()=>{const sy={id:'sX',name:'س',custom:true,forms:['inv'],processes:[],reports:[],roles:[]};DB.set('syscustom',[sy]);Store.forms=Store.forms.map(f=>f.id==='inv'?{...f,sys:'sX'}:f);const B=sysPkgBuild(sy,false);return B.pkg.prints.length;});ok(pk===2,'templates travel in the system package');
 const D=await J(()=>{const P=delPlan('forms',['inv'],true),L=delLines(P).join();delApply(P);return {L,n:prtAll().length};});ok(/قالب چاپ/.test(D.L)&&D.n===0,'deleting the form removes its templates');
 ok(!errs.length,'no page errors '+errs.join('|'));await b.close();app.close();fs.rmSync(TMP,{recursive:true,force:true});})();
