// 1.114.0: صفحهٔ «پورتال سازمان» (جدول بالا و تمام‌ارتفاع، جستجوی نوار بالا، حذف جمعی و بازگردانی) و دسترسی نقش/کاربر به صفحه‌های پورتال
const http=require('http'),fs=require('fs'),path=require('path'),{chromium}=require('playwright');
const ROOT=process.env.ROOT||path.resolve(__dirname,'../..');
const app=http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p==='/')p='/index.html';fs.readFile(path.join(ROOT,p),(e,b)=>{if(e){r.writeHead(404);r.end();}else{r.writeHead(200,{'content-type':{'.js':'text/javascript','.html':'text/html','.css':'text/css','.svg':'image/svg+xml','.png':'image/png'}[path.extname(p)]||'application/octet-stream'});r.end(b);}});});
const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)process.exitCode=1;};
(async()=>{await new Promise(r=>app.listen(0,r));const b=await chromium.launch(),SH=process.env.SHOTS||'/tmp';const cx=await b.newContext({viewport:{width:1280,height:900}});
 await cx.route('**/fonts.googleapis.com/**',r=>r.abort());await cx.route('**/rest/v1/**',r=>r.abort());
 const pg=await cx.newPage(),errs=[],W=t=>pg.waitForTimeout(t||400),J=(f,a)=>pg.evaluate(f,a),D='dialog[open] ';pg.setDefaultTimeout(9000);pg.on('pageerror',e=>errs.push(String(e)));pg.on('dialog',d=>d.accept());
 const go=async x=>{await J(x=>{document.querySelectorAll('dialog[open]').forEach(d=>d.close());location.hash='#/x';location.hash=x;},x);await W(900);};
 await pg.goto(`http://localhost:${app.address().port}/`);await J(()=>{localStorage.setItem('fb.sample','1');DB.set('auth',{on:false});});await pg.reload();await W(600);
 await J(()=>{const P=(id,title,home,blocks)=>({id,title,home:!!home,blocks:blocks||[{id:id+'t',t:'text',text:'متن '+title}],layout:(blocks||[{id:id+'t'}]).map(x=>({t:'f',id:x.id}))});
   DB.set('portal',[P('p1','خانه',true),P('p2','اخبار روز'),P('p3','تماس با ما'),P('p4','فروشگاه',false,[{id:'l1',t:'link',pageId:'p2',label:'خبر'}])]);
   DB.set('roles',[{id:'rm',name:'مدیر',perms:['forms','records','reports','users','process','settings']},{id:'ro',name:'اپراتور',perms:['records']}]);
   DB.set('users',[{id:'ua',name:'مدیر سامانه',username:'admin',roles:['مدیر'],active:true,hash:'h'},{id:'ub',name:'علی',username:'ali',roles:['اپراتور'],active:true,hash:'h'}]);DB.set('auth',{on:true});setSession('ua');});
 await pg.reload();await W(700);await go('#/portal');
 // ---- چیدمان صفحه
 const G=async()=>J(()=>{const t=document.querySelector('#app .tabulator').getBoundingClientRect(),f=document.querySelector('#app>.fbar').getBoundingClientRect(),c=[...document.querySelectorAll('.pg-admin>*')];return {first:c[0].classList.contains('pg-admtabs')&&c[1].classList.contains('tab-host'),n:c.length,bot:Math.round(f.top-t.bottom),h:Math.round(t.height),ft:f.top};});
 let g=await G();console.log(JSON.stringify(g));ok(g.first&&g.n>=4,'pages table comes before the other sections');ok(g.bot>=0&&g.bot<=20&&g.h>550,'table fills the height down to the bottom bar');await pg.screenshot({path:SH+'/pgadmin.png'});
 await pg.setViewportSize({width:1280,height:700});await W(500);g=await G();ok(g.bot>=0&&g.bot<=20,'height follows the window size');
 await pg.setViewportSize({width:390,height:800});await go('#/portal');for(let i=0;i<20;i++){g=await G();if(g.bot>=0&&g.bot<=20)break;await W(200);}console.log(JSON.stringify(g));ok(g.first&&g.bot>=0&&g.bot<=20&&await J(()=>document.body.scrollWidth<=innerWidth+1),'phone: full height, no sideways scroll');await pg.screenshot({path:SH+'/pgadmin-m.png'});await pg.setViewportSize({width:1280,height:900});await go('#/portal');
 // ---- جستجوی نوار بالا
 const rows=()=>pg.locator('#app .tabulator-row').allTextContents();
 await pg.fill('.bar-search','اخبار');await W();let R=await rows();ok(R.length===1&&/اخبار روز/.test(R[0]),'top bar search filters by page title');
 await go('#/portal');R=await rows();ok(R.length===1&&await pg.inputValue('.bar-search')==='اخبار','search kept when the page is rebuilt');
 await pg.fill('.bar-search','');await W();ok((await rows()).length===4,'clearing shows all pages');
 // ---- حذف جمعی
 await pg.click('.fbar button:has-text("حذف جمعی صفحه‌ها")');await W();ok(await pg.locator(D+'.del-it').count()===4&&!await pg.locator(D+'label:has-text("آبشاری")').count(),'bulk delete lists all pages');
 await pg.check(D+'.del-it:has-text("خانه") input');await pg.check(D+'.del-it:has-text("اخبار") input');const eff=await pg.textContent(D+'.del-eff');ok(/حذف ۲ صفحه/.test(eff)&&/«فروشگاه»/.test(eff)&&/«تماس با ما»/.test(eff),'effects shown: broken link and new default page');await pg.screenshot({path:SH+'/pgadmin-del.png'});
 await pg.click(D+'.btn.danger');await W(900);let P=await J(()=>portalPages().map(p=>p.id+(p.home?'*':'')).join());ok(P==='p3*,p4','two pages removed, next page is the default: '+P);
 await J(async()=>{const e=(await TRK.all())[0];await trUndo(e);});await W(700);P=await J(()=>portalPages().map(p=>p.id+(p.home?'*':'')).sort().join());ok(P==='p1*,p2,p3,p4','undo from the recycle bin restores pages and the default: '+P);
 // ---- دسترسی نقش
 await go('#/racl/ro');await pg.click('.acc-tabs [data-tab=portal]');await W(200);ok(await pg.locator('.acc-pg-nomenu').count()===1,'note: this role has no portal menu');
 const sel=t=>`.acc-r .acl-row:has(.acl-l span:text-is("${t}")) select`;await pg.selectOption(sel('خانه'),'edit');await pg.selectOption(sel('اخبار روز'),'read');await pg.selectOption(sel('تماس با ما'),'deny');await W(200);await pg.screenshot({path:SH+'/pgadmin-acl.png'});
 await pg.click('.acc-tabs [data-tab=menu]');await pg.selectOption('.acc-r .acl-row:has-text("پورتال سازمان") select','allow');await pg.click('.acc-tabs [data-tab=portal]');await W(200);ok(!await pg.locator('.acc-pg-nomenu').count(),'note gone after allowing the menu');
 ok(JSON.stringify(await J(()=>DB.get('roles',[]).find(r=>r.id==='ro').acl.portal))==='{"p1":"edit","p2":"read","p3":"deny"}','role page access saved');
 const as=async u=>{await J(u=>setSession(u),u);await pg.reload();await W(700);await go('#/portal');};await as('ub');
 const row=t=>pg.locator('#app .tabulator-row',{hasText:t});ok((await rows()).length===3&&!await row('تماس با ما').count(),'hidden page not listed');
 ok(await row('خانه').locator('.pg-open').count()===1&&!await row('خانه').locator('.pg-delpage').count(),'design without delete');ok(!await row('اخبار روز').locator('.pg-open').count()&&await row('اخبار روز').locator('.pg-look').count()===1,'view-only page has only preview');ok(await row('فروشگاه').locator('.pg-delpage').count()===1,'page without a rule stays fully open');
 await row('اخبار روز').locator('.pg-look').click();await W();ok(/متن اخبار روز/.test(await pg.textContent(D)),'preview opens');await J(()=>{document.querySelector('dialog[open]').close();portalDesigner(portalPage('p2'),[]);});await W();ok(!await pg.locator('.pg-design').count(),'designer refuses a view-only page');
 await pg.click('.fbar button:has-text("حذف جمعی صفحه‌ها")');await W();ok(await pg.locator(D+'.del-it').count()===1,'bulk delete offers only deletable pages');
 await go('#/site/p3');ok(/اجازهٔ مشاهده/.test(await pg.textContent('#app')),'signed-in user cannot open the hidden page');
 await J(()=>{const r=DB.get('roles',[]);r[1].acl.portalDef='none';DB.set('roles',r);});await go('#/portal');ok((await rows()).length===2&&!await pg.locator('button:has-text("صفحهٔ جدید")').count(),'default «hidden»: only listed pages, no new page');
 // ---- دسترسی کاربر مقدم بر نقش
 await as('ua');await go('#/uacl/ub');await pg.click('.acc-tabs [data-tab=portal]');await W(200);ok(/طبق نقش \(غیرقابل مشاهده\)/.test(await pg.locator(sel('تماس با ما')).locator('option').first().textContent()),'user tab shows the role result');await pg.selectOption(sel('تماس با ما'),'del');await W(200);
 await as('ub');ok(await row('تماس با ما').locator('.pg-delpage').count()===1,'user access overrides the role');
 await J(()=>{clearSession();});await pg.reload();await W(700);await go('#/site/p3');ok(/متن تماس/.test(await pg.textContent('#app')),'public visitor is not limited');
 console.log('errs',errs);ok(!errs.length,'no page errors');await b.close();app.close();})().catch(e=>{console.error(e);process.exit(1);});
