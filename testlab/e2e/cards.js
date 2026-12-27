// کارت‌های نمایش اطلاعات: منو، طراحی کارت با طراح چیدمان (ستون‌ها + فیلدها + عناصر)، خروجی گزارش مرتبط با رکورد، پیش‌نمایش، ذخیره، همگام/پشتیبان، وابستگی‌ها
const http=require('http'),fs=require('fs'),path=require('path'),{chromium}=require('playwright');
const ROOT=process.env.ROOT||path.resolve(__dirname,'../..');
const app=http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p==='/')p='/index.html';fs.readFile(path.join(ROOT,p),(e,b)=>{if(e){r.writeHead(404);r.end();}else{r.writeHead(200,{'content-type':{'.js':'text/javascript','.html':'text/html','.css':'text/css'}[path.extname(p)]||'application/octet-stream'});r.end(b);}});});
const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)process.exitCode=1;};
(async()=>{await new Promise(r=>app.listen(0,r));const b=await chromium.launch();const SH=process.env.SHOTS;
 const pg=await (await b.newContext({viewport:{width:1300,height:900}})).newPage();const errs=[];pg.on('pageerror',e=>errs.push(String(e)));
 await pg.goto(`http://localhost:${app.address().port}/`);await pg.waitForFunction(()=>typeof KV_READY!=='undefined'&&KV_READY);
 await pg.evaluate(()=>{localStorage.setItem('fb.sample','1');DB.set('auth',{on:false});
   Store.forms=[{id:'fE',title:'کارکنان',fields:[{id:'nm',label:'نام',type:'text'},{id:'job',label:'سمت',type:'select',options:['کارشناس','مدیر']},{id:'pic',label:'عکس',type:'file',accept:'image'}]},
     {id:'fL',title:'مرخصی',fields:[{id:'emp',label:'کارمند',type:'lookup',subformId:'fE'},{id:'days',label:'روز',type:'number'}]}];
   const R=Store.records;R.fE=[{id:'e1',createdAt:Date.now()-1e6,data:{nm:'مریم احمدی',job:'مدیر'}},{id:'e2',createdAt:Date.now(),data:{nm:'علی رضایی',job:'کارشناس'}}];
   R.fL=[{id:'l1',createdAt:Date.now(),data:{emp:{_rid:'e1'},days:3}},{id:'l2',createdAt:Date.now(),data:{emp:{_rid:'e1'},days:2}},{id:'l3',createdAt:Date.now(),data:{emp:{_rid:'e2'},days:7}}];Store.records=R;
   DB.set('reports',[{id:'rL',title:'مرخصی‌ها',v:2,base:'fL',joins:[],filters:[],comb:'and',dims:[],measures:[],cols:['t0.days'],chart:'table'}]);
   location.hash='#/';route();});
 const menu=await pg.evaluate(()=>{buildDrawer();const t=h=>document.querySelector(`#drawer a.dr-item[href="${h}"]`).textContent.trim();return [t('#/filters'),t('#/cards')];});
 ok(menu[0]==='فیلترهای اطلاعاتی'&&menu[1]==='کارت‌های اطلاعاتی','menu titles renamed');
 await pg.evaluate(()=>{location.hash='#/cards';});await pg.waitForSelector('text=هنوز کارتی طراحی نشده است');
 await pg.click('a:has-text("کارت تازه")');await pg.waitForSelector('.crd-edit');
 ok(await pg.evaluate(()=>/ابتدا فرمی را/.test(document.querySelector('.crd-des').textContent)),'designer waits for a source form');
 await pg.fill('input[placeholder="مثلاً: کارت پرسنلی"]','کارت پرسنلی');
 await pg.selectOption('.card select:has(option:has-text("— انتخاب فرم —"))','fE');await pg.waitForSelector('.crd-des .fd-pal');
 const pal=await pg.evaluate(()=>[...document.querySelectorAll('.crd-des .fd-pi span')].map(x=>x.textContent));
 ok(['نام','سمت','عکس','تصویر شاخص','اطلاعات رکورد','خروجی گزارش','دو ستون'].every(x=>pal.includes(x)),'palette: layout tools, form fields and card elements');
 // تصویر شاخص در بالا، سپس دو ستون با نام و سمت
 await pg.click('.fd-pi[data-k="img"]');await pg.waitForSelector('dialog[open]');await pg.click('dialog[open] button:has-text("تأیید")');
 await pg.click('.fd-pi[data-k="row2"]');
 await pg.click('.crd-des .fd-row .fl-col:nth-child(1) .fd-ph');await pg.click('.fd-pi[data-k="v:nm"]');
 await pg.click('.crd-des .fd-row .fl-col:nth-child(2) .fd-ph');await pg.click('.fd-pi[data-k="v:job"]');
 // گزارش مرتبط (ستون ارجاع خودکار انتخاب می‌شود)
 await pg.click('.crd-des .fd-canvas>.fd-zone',{position:{x:5,y:5}}).catch(()=>{});
 await pg.evaluate(()=>{document.querySelector('.crd-des .fd-canvas>.fd-zone').click();});
 await pg.click('.fd-pi[data-k="rep"]');await pg.waitForSelector('dialog[open]');
 const lk=await pg.evaluate(()=>[...document.querySelectorAll('dialog[open] select')].map(s=>s.value));
 ok(lk.includes('t0.emp')&&lk.includes('_id'),'report link defaults to the lookup column → this record ('+lk+')');
 await pg.click('dialog[open] button:has-text("تأیید")');
 await pg.waitForTimeout(150);
 const pv=await pg.evaluate(()=>{const p=document.querySelector('.crd-prev');return {t:p.innerText,rows:p.querySelectorAll('.dc-rep tbody tr').length};});
 ok(/مریم احمدی|علی رضایی/.test(pv.t)&&/سمت/.test(pv.t),'live preview shows the selected record values');
 ok(pv.rows===1,'linked report shows only this record\'s rows (newest = علی: 1 row) → '+pv.rows);
 await pg.click('.crd-tabs [data-tab=prev]');await pg.selectOption('.crd-side select','e1');await pg.waitForTimeout(100);
 ok(await pg.evaluate(()=>document.querySelectorAll('.crd-prev .dc-rep tbody tr').length===2&&/مریم احمدی/.test(document.querySelector('.crd-prev').innerText)),'switching preview record updates values and related report rows (2)');
 ok(await pg.evaluate(()=>/«نام»|مریم احمدی/.test(document.querySelector('.crd-des .fd-canvas').innerText)),'designer blocks preview real values');
 if(SH)await pg.screenshot({path:SH+'/cards-edit.png',fullPage:true});
 await pg.click('button:has-text("ذخیرهٔ کارت")');await pg.waitForFunction(()=>location.hash==='#/cards');
 const c=await pg.evaluate(()=>DB.get('cards',[])[0]);
 ok(c&&c.name==='کارت پرسنلی'&&c.src.id==='fE'&&c.items.length===4,'card saved with 4 elements');
 ok(c.layout.some(n=>n.t==='row'&&n.cols[0].items.length===1&&n.cols[1].items.length===1)&&c.layout[0].t==='f','layout: hero image + two columns with fields');
 await pg.waitForSelector('.crd-tile .dcard',{timeout:5000}).catch(()=>{});ok(await pg.evaluate(()=>document.querySelectorAll('.crd-tile .dcard').length===1),'cards list shows a live mini preview');
 if(SH)await pg.screenshot({path:SH+'/cards-list.png',fullPage:true});
 // نمایش با crdRender و تغییر عنصر با ویرایش
 ok(await pg.evaluate(()=>{const c=DB.get('cards',[])[0];const el=crdRender(c,Store.records.fE[1]);document.body.append(el);const t=el.innerText;el.remove();return /علی رضایی/.test(t)&&/کارشناس/.test(t);}),'crdRender renders a record');
 ok(await pg.evaluate(()=>sbLocal().has('cards/'+DB.get('cards',[])[0].id)&&SB_COLLS.includes('cards')&&BACKUP_KEYS.includes('cards')&&RM_KEYS.includes('cards')),'cards are synced and backed up');
 // وابستگی‌ها
 ok(await pg.evaluate(()=>fieldDeps(getForm('fE'),getForm('fE').fields[0]).some(d=>d.g==='کارت‌ها')),'deleting a used field lists the card');
 const pr=await pg.evaluate(()=>{const P=delPlan('reports',['rL'],true);const l=delLines(P).join('|');delApply(P);return {l,it:DB.get('cards',[])[0].items.map(i=>i.type)};});
 ok(/برداشتن خروجی گزارش از ۱ کارت/.test(pr.l)&&!pr.it.includes('rep')&&pr.it.length===3,'deleting the report removes the report element from cards');
 const pf=await pg.evaluate(()=>{const P=delPlan('forms',['fE'],true);const l=delLines(P).join('|');return {l,n:P.n.crd};});
 ok(pf.n===1&&/۱ کارت نمایش اطلاعات/.test(pf.l),'deleting the source form deletes its cards');
 console.log(errs);ok(!errs.length,'no page errors');await b.close();app.close();})();
