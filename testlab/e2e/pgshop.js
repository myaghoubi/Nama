// 1.113.0: نوار جستجوی پورتال (صفحه‌ها + رکوردها، رفتن به صفحه و نشان دادن مورد) و سبد خرید (دکمهٔ کنار رکوردهای دارای مبلغ، فرم سفارش با زیرفرم خودکار)
const http=require('http'),fs=require('fs'),path=require('path'),{chromium}=require('playwright');
const ROOT=process.env.ROOT||path.resolve(__dirname,'../..'),SH=process.env.SHOTS||'/tmp';
const app=http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p==='/')p='/index.html';fs.readFile(path.join(ROOT,p),(e,b)=>{if(e){r.writeHead(404);r.end();}else{r.writeHead(200,{'content-type':{'.js':'text/javascript','.html':'text/html','.css':'text/css','.svg':'image/svg+xml'}[path.extname(p)]||'application/octet-stream'});r.end(b);}});});
const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)process.exitCode=1;};
(async()=>{await new Promise(r=>app.listen(0,r));const b=await chromium.launch(),base=`http://localhost:${app.address().port}/`;
 const open=async vp=>{const cx=await b.newContext({viewport:vp||{width:1280,height:900}});await cx.route('**/rest/v1/**',r=>r.abort());await cx.route('**/fonts.googleapis.com/**',r=>r.abort());const pg=await cx.newPage();pg.setDefaultTimeout(9000);pg.errs=[];pg.on('pageerror',e=>pg.errs.push(String(e)));pg.on('dialog',d=>d.accept());
  await pg.goto(base);await pg.waitForFunction(()=>typeof KV_READY!=='undefined'&&KV_READY);await pg.waitForTimeout(300);return pg;};
 const A=await open(),J=(f,a)=>A.evaluate(f,a),W=t=>A.waitForTimeout(t||400),D='dialog[open] ';
 await J(()=>{DB.set('auth',{on:false});fdSetOn(false);localStorage.setItem('fb.sample','1');
  DB.set('forms',[{id:'kala',title:'کالاها',fields:[{id:'n',label:'نام کالا',type:'text'},{id:'d',label:'شرح',type:'textarea'},{id:'p',label:'قیمت',type:'money',unit:'m'},{id:'x',label:'قیمت خرید',type:'money'},{id:'s',label:'محرمانه',type:'text'}]},
    {id:'ord',title:'سفارش',fields:[{id:'nm',label:'نام خریدار',type:'text',required:true},{id:'tel',label:'تلفن',type:'tel'}]},{id:'khabar',title:'اخبار',fields:[{id:'t',label:'تیتر',type:'text'},{id:'b',label:'متن',type:'textarea'},{id:'z',label:'یادداشت داخلی',type:'text'}]}]);
  DB.set('records',{kala:Array.from({length:20},(_,i)=>({id:'k'+i,createdAt:1000+i,data:{n:i===2?'کتاب ریاضی ۱۲':'کالای شمارهٔ '+i,d:i===2?'جلد گالینگور':'',...(i===5?{}:{p:i===2?0.25:i+1}),x:5,s:'راز'+i}})),khabar:[{id:'h1',createdAt:5,data:{t:'جشنوارهٔ كتاب',b:'از شنبه آغاز می‌شود',z:'SECRETNOTE'}}]});
  const P=(id,title,blocks,layout,home)=>({id,title,home:!!home,blocks,layout:layout||blocks.map(x=>({t:'f',id:x.id}))});
  DB.set('portal',[P('p1','خانه',[{id:'t1',t:'text',text:'به فروشگاه خوش آمدید'}],null,true),P('p2','فروشگاه',[{id:'r1',t:'recs',formId:'kala',sort:'new',limit:4}]),P('p3','دربارهٔ ما',[{id:'t2',t:'rich',html:'<p>ما در کار نشر <b>کتاب</b> هستیم</p>'}],[{t:'heading',text:'تاریخچه'},{t:'f',id:'t2'}]),P('p4','پنهان از جستجو',[{id:'t3',t:'text',text:'کتاب ممنوع'}])]);});
 await A.reload();await W(900);
 // ---- افزودن نوار جستجو از جعبه‌ابزار و تنظیمات
 const des=async i=>{await J(i=>{document.querySelectorAll('dialog[open]').forEach(d=>d.close());location.hash='#/x';location.hash='#/portal';setTimeout(()=>portalDesigner(portalPages()[i],[]),200);},i);await W(700);},add=async k=>{await A.evaluate(k=>document.querySelector(`.fd-pi[data-k="${k}"]`).scrollIntoView({block:'center'}),k);await A.click(`.fd-pi[data-k="${k}"]`);await A.waitForSelector(D);};
 await des(0);await add('search');ok(/نوار جستجو/.test(await A.textContent(D+'.dlg-head')),'toolbox item «نوار جستجو» opens its settings');
 await A.click(D+'.srch-add');await A.selectOption(D+'.srch-form >> nth=0','kala');await A.check(D+'[data-f=d]');await A.click(D+'.srch-add');await A.selectOption(D+'.srch-form >> nth=1','khabar');await A.check(D+'[data-f=b]');await A.uncheck(D+'[data-p=p4]');
 ok(/خودکار: «فروشگاه»/.test(await A.locator(D+'.srch-page').first().textContent()),'target page is found automatically');await A.screenshot({path:SH+'/pgshop-search-ed.png'});
 await A.click(D+'.asel .act-edit >> nth=0');await W(500);ok(await J(()=>location.hash==='#/builder/kala'&&actAll().length===1),'form of a search row can be edited through the activity stack');await J(()=>actCancel(false));await W(900);
 ok(await A.locator(D+'.srch-form').count()===2&&await A.isChecked(D+'[data-f=d]')&&!await A.isChecked(D+'[data-p=p4]'),'back in the settings with the choices kept');
 await A.click(D+'.dlg-foot .btn.primary');await W();
 const S=await J(()=>portalPages()[0].blocks.find(x=>x.t==='search'));ok(S&&S.forms.length===2&&S.forms[0].titleF==='n'&&S.pgx.join()==='p4','search bar saved in the page: '+JSON.stringify(S.forms));
 // ---- جستجو در صفحهٔ عمومی
 const site=async(pg,h)=>{await pg.evaluate(h=>{document.querySelectorAll('dialog[open]').forEach(d=>d.close());location.hash='#/x';location.hash=h;},h);await pg.waitForTimeout(700);};
 await site(A,'#/site/p1');const find=async(pg,q)=>{await pg.fill('.pg-srch-in',q);await pg.waitForTimeout(350);return pg.evaluate(()=>[...document.querySelectorAll('.pg-srch-pop .pg-srch-g,.pg-srch-pop .pg-srch-r,.pg-srch-none')].map(x=>x.innerText.replace(/\s+/g,' ')));};
 let R=await find(A,'کتاب');console.log(JSON.stringify(R));
 ok(R.some(x=>/دربارهٔ ما/.test(x))&&R.some(x=>/کتاب ریاضی/.test(x))&&R.some(x=>/جشنواره/.test(x))&&!R.some(x=>/ممنوع/.test(x)),'one phrase lists pages, goods and news (Arabic ك matched); excluded page left out');
 ok(await A.locator('.pg-srch-pop mark').count()>=3,'matches highlighted');await A.screenshot({path:SH+'/pgshop-search.png'});
 ok((await find(A,'ریاضی 12')).length===2,'two words, Latin digits match Persian ones');ok(/پیدا نشد/.test((await find(A,'راز2'))[0]),'unselected field is not searched');
 await find(A,'ریاضی');await A.keyboard.press('ArrowDown');await A.keyboard.press('Enter');await W(900);
 ok(await J(()=>location.hash==='#/site/p2'&&!!document.querySelector('.pg-recs [data-rid=k2].pg-flash')),'choosing a record opens its page, expands the list to it and flashes it');
 await site(A,'#/site/p1');await find(A,'نشر');await A.click('.pg-srch-r');await W(700);ok(await J(()=>location.hash==='#/site/p3'&&!!document.querySelector('.pg-blk[data-b=t2].pg-flash')),'choosing a page result opens the page at that content');
 await site(A,'#/site/p1');await find(A,'جشنواره');await A.click('.pg-srch-r');await W(300);ok(await J(()=>{const t=document.querySelector('dialog[open]').innerText;return /از شنبه/.test(t)&&!/SECRET/.test(t);}),'a record shown on no page opens in a dialog with the chosen fields only');
 // ---- سبد خرید
 await des(1);await add('cart');ok(await A.locator(D+'.pg-cart-fr').count()===1&&await A.locator(D+'.cart-p option').count()===2,'cart settings list the forms that have a money field');
 await A.click(D+'.dlg-foot .btn.primary');await W(200);ok(await A.locator(D+'.pg-ed-cart').count()===1,'an order form is required');
 await A.selectOption(D+'[data-k=order]','ord');await A.screenshot({path:SH+'/pgshop-cart-ed.png'});await A.click(D+'.dlg-foot .btn.primary');await W();
 const O=await J(()=>{const F=getForm('ord'),x=F.fields.find(y=>y.id==='cart_items'),S=x&&getForm(x.subformId);return {t:x&&x.type,m:x&&x.multiple,sub:S&&S.fields.map(y=>y.label+':'+y.type),tot:F.fields.some(y=>y.id==='cart_total'),n:Store.forms.length};});
 ok(O.t==='subform'&&O.m&&O.sub.join()==='عنوان:text,مبلغ:money,تعداد:number'&&O.tot&&O.n===4,'order form got the items sub-form automatically: '+JSON.stringify(O));
 await J(()=>{const P=portalPages();pgCartEnsure(P[1].blocks.find(x=>x.t==='cart'));});ok(await J(()=>Store.forms.length===4&&getForm('ord').fields.length===4),'saving again adds nothing');
 await site(A,'#/site/p2');await A.evaluate(()=>document.querySelector('.pg-recs-more .btn').click());for(let i=0;i<3;i++)await A.evaluate(()=>{const x=document.querySelector('.pg-recs-more .btn');x&&x.click();});await W();
 ok(await A.locator('.pg-recs [data-rid]').count()===20&&await A.locator('.pg-cart-add').count()===19&&await A.locator('[data-rid=k5] .pg-cart-add').count()===0,'every record with an amount has the button; one without an amount has none');
 await A.click('[data-rid=k2] .pg-cart-add');await A.click('[data-rid=k3] .pg-cart-add');await A.click('[data-rid=k3] .pg-cart-add');await W(200);
 ok(/۳/.test(await A.textContent('.pg-cart-n'))&&/8,250,000|۸,۲۵۰,۰۰۰/.test(await A.textContent('.pg-cart-s')),'badge and total in toman (0.25 + 2×4 million)');await A.screenshot({path:SH+'/pgshop-shop.png'});
 await A.reload();await W(900);ok(/۳/.test(await A.textContent('.pg-cart-n')),'cart survives a reload');
 await A.click('.pg-cart-b');await A.click(D+'[data-k="kala/k3"] .pg-cart-dec');await W(150);ok(/۴,۲۵۰,۰۰۰/.test(await A.textContent(D+'.pg-cart-sum')),'quantity changed in the cart');await A.screenshot({path:SH+'/pgshop-cart.png'});
 await J(()=>{const r=Store.records;r.kala.find(x=>x.id==='k2').data.p=0.5;r.kala=r.kala.filter(x=>x.id!=='k3');Store.records=r;document.querySelectorAll('dialog[open]').forEach(d=>d.close());});await A.click('.pg-cart-b');await W(200);
 ok(await A.locator(D+'.pg-cart-r').count()===1&&/۵۰۰,۰۰۰/.test(await A.textContent(D+'.pg-cart-sum')),'price refreshed from the record; a removed record leaves the cart');
 await A.click(D+'.pg-cart-go');await A.waitForSelector(D+'.pg-order');ok(/کتاب ریاضی/.test(await A.textContent(D+'.pg-order-items'))&&!/جمع سفارش/.test(await A.locator(D+'.form-fields').textContent()),'order form shows the items; automatic fields are not asked for');
 await A.click(D+'.pg-order-ok');await W(200);ok(await J(()=>!recordsOf('ord').length),'required fields are still checked');
 await A.fill(D+'.form-fields input >> nth=0','مریم');await A.click(D+'.pg-order-ok');await W(300);const rec=await J(()=>recordsOf('ord')[0]);
 ok(rec&&rec.data.nm==='مریم'&&JSON.stringify(rec.data.cart_items)===JSON.stringify([{title:'کتاب ریاضی ۱۲',price:500000,qty:1}])&&rec.data.cart_total===500000&&await A.locator('.pg-cart-n:not([hidden])').count()===0,'order saved with items and total; cart emptied: '+JSON.stringify(rec&&rec.data));
 await A.evaluate(()=>{document.querySelectorAll('dialog[open]').forEach(d=>d.close());location.hash='#/records/ord';});await W(700);await J(()=>{document.querySelector('details.rec').open=true;});ok(/کتاب ریاضی/.test(await A.textContent('details.rec')),'the order record shows its items');
 // ---- بازدیدکنندهٔ راه‌دور
 await J(()=>{const P=portalPages();P[1].blocks.find(x=>x.t==='cart').all=true;P[2].layout.push({t:'tabs',style:'acc',tabs:[],src:{formId:'kala',titleF:'n',limit:3}});portalSave(P);});
 const data=await J(async()=>JSON.parse(JSON.stringify(await pgSnapPages(portalPages())))),pub=data.find(p=>p.id==='__pub').pub,raw=JSON.stringify(data);
 ok(!raw.includes('SECRETNOTE')&&Object.keys(pub.recs.khabar[0].data).join()==='t,b'&&pub.forms.khabar.fields.length===2,'a form used only for search is published with the chosen fields only');ok(pub.fill.includes('ord'),'order form is published as fillable');
 const B=await open({width:390,height:844});await B.evaluate(d=>{window.__sent=[];dirRpc=async(fn,a)=>{if(fn==='fb_portal_get')return JSON.parse(JSON.stringify(d));if(fn==='fb_portal_submit'){window.__sent.push(a);return {ok:true};}throw new Error('x '+fn);};location.hash='#/o9';},data);await B.waitForSelector('.pg-srch-in');
 ok(await B.locator('.pg-cart-float').count()===1,'visitor: floating cart on other pages when the cart covers all pages');
 R=await find(B,'کتاب');ok(R.length===6||R.length>=5,'visitor searches published pages and records: '+R.length);await B.screenshot({path:SH+'/pgshop-mob.png'});
 await find(B,'ریاضی');await B.click('.pg-srch-r');await B.waitForSelector('.pg-recs [data-rid=k2]');await B.waitForTimeout(500);ok(await B.evaluate(()=>location.hash==='#/o9/p2'&&!!document.querySelector('[data-rid=k2].pg-flash')),'visitor taken to the record on its page');
 await B.click('[data-rid=k2] .pg-cart-add');await B.click('.pg-cart-b >> nth=0');await B.click(D+'.pg-cart-go');await B.fill(D+'.form-fields input >> nth=0','رضا');await B.click(D+'.pg-order-ok');await B.waitForTimeout(400);
 const sent=await B.evaluate(()=>window.__sent[0]);ok(sent&&sent.f==='ord'&&sent.o==='o9'&&sent.data.cart_items[0].price===500000&&sent.data.cart_total===500000&&/ثبت شد/.test(await B.textContent(D+'.pg-order')),'visitor order sent to the portal inbox: '+JSON.stringify(sent));
 await B.evaluate(()=>{document.querySelectorAll('dialog[open]').forEach(d=>d.close());location.hash='#/o9/p3';});await B.waitForTimeout(700);ok(await B.locator('.fl-acc .pg-cart-add').count()===3,'accordion built from priced records also offers the cart');
 ok(await B.evaluate(()=>document.body.scrollWidth<=innerWidth+1),'no overflow on mobile');
 console.log(A.errs,B.errs);ok(!A.errs.length&&!B.errs.length,'no page errors');await b.close();app.close();})().catch(e=>{console.error(e);process.exit(1);});
