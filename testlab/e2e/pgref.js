// 1.114.0: نام اختیاری و ارجاع محتوایی اقلام چیدمان پورتال (ستون، ردیف، سطر، پنل، زبانه، عنوان) در همان صفحه و صفحه‌های دیگر
const http=require('http'),fs=require('fs'),path=require('path'),{chromium}=require('playwright');
const ROOT=process.env.ROOT||path.resolve(__dirname,'../..');
const app=http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p==='/')p='/index.html';fs.readFile(path.join(ROOT,p),(e,b)=>{if(e){r.writeHead(404);r.end();}else{r.writeHead(200,{'content-type':{'.js':'text/javascript','.html':'text/html','.css':'text/css','.svg':'image/svg+xml','.png':'image/png'}[path.extname(p)]||'application/octet-stream'});r.end(b);}});});
const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)process.exitCode=1;};
(async()=>{await new Promise(r=>app.listen(0,r));const b=await chromium.launch(),SH=process.env.SHOTS||'/tmp';const cx=await b.newContext({viewport:{width:1280,height:1000}});
 await cx.route('**/fonts.googleapis.com/**',r=>r.abort());await cx.route('**/rest/v1/**',r=>r.abort());
 const pg=await cx.newPage(),errs=[],W=t=>pg.waitForTimeout(t||350),J=(f,a)=>pg.evaluate(f,a),D='dialog[open] ';pg.setDefaultTimeout(9000);pg.on('pageerror',e=>errs.push(String(e)));pg.on('dialog',d=>d.accept());
 await pg.goto(`http://localhost:${app.address().port}/`);await J(()=>{localStorage.setItem('fb.sample','1');DB.set('auth',{on:false});});await pg.reload();await W(600);
 await J(()=>{const T=(id,t)=>({id,t:'text',text:t}),f=id=>({t:'f',id});DB.set('portal',[
   {id:'p1',title:'خانه',home:true,blocks:[T('a','آلفا'),T('b','بتا'),T('c','گاما')],layout:[{t:'band',inner:'page',items:[f('a')]},{t:'row',cols:[{w:6,items:[f('b')]},{w:6,items:[]}]},{t:'panel',title:'پنل من',items:[f('c')]},{t:'tabs',tabs:[{title:'یک',items:[]}]}]},
   {id:'p2',title:'درباره',blocks:[T('d','دلتا'),T('e','اپسیلون')],layout:[{t:'row',cols:[{w:4,items:[f('d')]},{w:8,items:[f('e')]}]},{t:'tabs',tabs:[{title:'بخش دلتا',items:[]}]},{t:'heading',level:2,text:'تیتر دو'}]}]);});
 const des=async id=>{await J(id=>{document.querySelectorAll('dialog[open]').forEach(d=>d.close());location.hash='#/x';location.hash='#/portal';setTimeout(()=>portalDesigner(portalPage(id),[]),250);},id);await W(700);};
 const lay=id=>J(id=>portalPage(id).layout,id),okb=async()=>{await pg.click(D+'.pg-it-ok');await W();};
 // ---- نام‌گذاری
 await des('p2');ok(await pg.locator('.fd-colnm').count()===2&&await pg.locator('.fd-nref').count()===3,'every layout item and each column has the «name and reference» button');
 await pg.click('.fd-colnm >> nth=0');await W();ok(/ستون ۱/.test(await pg.textContent(D+'.dlg-head'))&&/هنوز قلم/.test(await pg.textContent(D)),'column dialog; hint while nothing is named');await pg.fill(D+'.pg-it-nm','تماس');await okb();
 ok((await lay('p2'))[0].cols[0].nm==='تماس'&&/تماس/.test(await pg.locator('.fd-colnm').first().textContent()),'column named and shown on the canvas');
 await pg.click('.fd-colnm >> nth=1');await W();await pg.fill(D+'.pg-it-nm','تماس');await pg.click(D+'.pg-it-ok');await W();ok(await pg.locator(D).count()===1,'same name twice in a page refused');await pg.fill(D+'.pg-it-nm','ستون پهن');await okb();
 const nmOf=async(cls,nm)=>{await pg.locator(`.fd-${cls}>.fd-bar .fd-nref`).first().click();await W();await pg.fill(D+'.pg-it-nm',nm);await okb();};
 await nmOf('row','سطر درباره');await nmOf('tabs','زبانه‌های درباره');await nmOf('heading','تیتر');ok(/«سطر درباره»/.test(await pg.locator('.fd-row>.fd-bar').first().textContent()),'item name shown in its bar');
 // ---- ارجاع
 await des('p1');await pg.locator('.fd-band>.fd-bar .fd-nref').click();await W();await pg.fill(D+'.pg-it-nm','نوار بالا');const c=await pg.locator(D+'.pg-lnk-c').allTextContents();console.log(c);
 ok(c.length===5&&c.some(x=>/صفحهٔ «درباره» › ستون «تماس»/.test(x)),'named items of the other page are offered');await pg.check(D+'.pg-lnk-c:has-text("ستون «تماس»") input');ok(await pg.locator(D+'.pg-lnk-row').count()===2,'order list has the item itself and the reference');await pg.screenshot({path:SH+'/pgref-dlg.png'});await okb();
 ok(await pg.locator('.pg-ref-note').count()===1&&/تماس/.test(await pg.textContent('.pg-ref-note')),'canvas notes the reference');
 await pg.click('.fd-colnm >> nth=1');await W();await pg.check(D+'.pg-lnk-c:has-text("همین صفحه › ردیف «نوار بالا»") input');await okb();
 await pg.locator('.fd-panel>.fd-bar .fd-nref').click();await W();await pg.fill(D+'.pg-it-nm','پنل');await pg.check(D+'.pg-lnk-c:has-text("سطر درباره") input');await okb();
 await pg.locator('.fd-tabs>.fd-bar .fd-nref').click();await W();await pg.check(D+'.pg-lnk-c:has-text("زبانه‌های درباره") input');await pg.check(D+'.pg-lnk-c:has-text("ستون پهن") input');await pg.check(D+'.pg-lnk-c:has-text("پنل «پنل»") input');await okb();
 await pg.screenshot({path:SH+'/pgref-canvas.png',fullPage:true});
 const site=async h=>{await J(h=>{document.querySelectorAll('dialog[open]').forEach(d=>d.close());location.hash='#/x';location.hash=h;},h);await W(700);},tx=s=>J(s=>[...document.querySelectorAll(s)].map(x=>x.innerText.replace(/\s+/g,' ').trim()),s);
 await site('#/site/p1');await pg.screenshot({path:SH+'/pgref-site.png'});
 ok((await tx('.pg-band-in'))[0]==='دلتا آلفا','band shows the column of the other page, then its own content');ok((await tx('.pg-page>.pg-grid>.pg-gc'))[1]==='دلتا آلفا','empty column shows the band of the same page (nested reference followed)');
 ok((await tx('.pg-page>.fl-panel'))[0]==='پنل من دلتا اپسیلون گاما'&&await pg.locator('.pg-page>.fl-panel .pg-grid .pg-gc').count()===2,'panel shows the column row with its columns');
 const tabs=await tx('.pg-page .fl-tab');ok(tabs.join()==='بخش دلتا,ستون پهن,پنل','tab sections of the source are joined, other items become a section: '+tabs.join());await pg.click('.pg-page .fl-tab:has-text("ستون پهن")');ok(/اپسیلون/.test((await tx('.pg-page>.fl-tabs, .pg-page>:last-child')).join()),'section content is shown');
 // ---- پیش‌نمایش کم‌رنگ در بوم (1.115.0)
 await des('p1');await pg.screenshot({path:SH+'/pgref-faded.png'});
 const F=await J(()=>{const o=document.querySelector('.fd-band'),b=o.querySelector(':scope>.pg-ref-prev'),pv=b.querySelector('.pg-ref-pv');return {t:pv.innerText.trim(),op:+getComputedStyle(pv).opacity,pe:getComputedStyle(pv).pointerEvents,before:!!(b.compareDocumentPosition(o.querySelector('.fd-bandbox'))&4),cols:document.querySelectorAll('.fd-panel .pg-ref-pv .pg-gc').length,n:document.querySelectorAll('.fd-tabs .pg-ref-pv').length};});console.log(JSON.stringify(F));
 ok(F.t==='دلتا'&&F.op<.7&&F.pe==='none','referenced content shown faded on the canvas, not clickable');ok(F.before&&F.cols===2&&F.n===3,'placed by display order; columns of a referenced row kept; one preview per reference');
 await pg.locator('.fd-band .fd-inline').first().click();await pg.keyboard.press('End');await pg.keyboard.type(' نو');await W(1000);ok(/آلفا نو/.test(await pg.locator('.fl-col .pg-ref-pv').first().innerText()),'preview follows inline editing of a source on the same page');
 await J(()=>{const P=portalPages();P[0].blocks.find(b=>b.id==='a').text='آلفا';P[0].blocks.push({id:'z',t:'text',text:'خودم',lnk:{seq:['p2:d','self']}});P[0].layout.push({t:'f',id:'z'});portalSave(P);});await des('p1');ok(/دلتا/.test(await pg.locator('.fd-blk[data-id=z] .pg-ref-pv').innerText()),'linked text content is shown faded too');
 await J(()=>{const P=portalPages();P[0].blocks=P[0].blocks.filter(b=>b.id!=='z');P[0].layout.pop();portalSave(P);});
 // ---- زنده بودن، تغییر نام، حلقه
 await J(()=>{const P=portalPages(),p=P[1];p.blocks[0].text='دلتای تازه';p.layout[0].cols[0].nm='نام دیگر';portalSave(P);});await site('#/site/p1');ok((await tx('.pg-band-in'))[0]==='دلتای تازه آلفا','change in the source is visible at once; renaming keeps the reference');
 await des('p2');await pg.click('.fd-colnm >> nth=0');await W();ok(await pg.isDisabled(D+'.pg-lnk-c:has-text("نوار بالا") input')&&await pg.isDisabled(D+'.pg-lnk-c:has-text("سطر درباره") input'),'items that contain or already show this one are blocked');
 await J(()=>{document.querySelector('dialog[open]').close();const P=portalPages(),nb=P[0].layout[0].nid;P[1].layout[0].cols[0].ref={seq:['p1:'+nb,'self','p9:zz']};portalSave(P);});await site('#/site/p2');ok(/آلفا دلتای تازه/.test((await tx('.pg-gc'))[0]),'forced loop and missing source are ignored: '+(await tx('.pg-gc'))[0]);
 // ---- بازدیدکنندهٔ راه‌دور، تکثیر، بستهٔ zip، بازگشت
 ok(await J(async()=>{const S=await pgSnapPages(portalPages()),pages=S.filter(p=>p.id!=='__pub');return portalRenderPage(pages[0],{nav(){},remote:true,pages}).textContent.includes('دلتای تازه');}),'published snapshot renders the references');
 const Z=await J(async()=>{const bl=await portalExportZip(),k=await portalImportParse(new File([bl],'x.zip'));portalImportApply(k,['p1','p2'],'copy');const P=portalPages(),n=P.slice(-2);return {ref:n[0].layout[0].ref.seq[0],id:n[1].id,home:P.filter(p=>p.home).length};});ok(Z.ref.startsWith(Z.id+':')&&Z.home===1,'copied pages refer to each other');
 ok(await J(()=>{const src=JSON.parse(JSON.stringify(portalPages().slice(0,2))),r=sysPortalPages(src);return r[0].layout[0].ref.seq[0].startsWith(r[1].id+':');}),'package install remaps references');
 await des('p1');await pg.locator('.fd-band>.fd-bar button[title="تکثیر"]').first().click();await W();let L=await lay('p1');ok(L[1].t==='band'&&!L[1].nm&&!L[1].nid&&L[1].ref.seq.length===2,'duplicate has no name of its own but keeps the reference');
 await pg.locator('.fd-band>.fd-bar .fd-nref').first().click();await W();await pg.fill(D+'.pg-it-nm','نام نو');await okb();await pg.click('.fd-head button:has-text("برگرداندن")');await W();ok((await lay('p1'))[0].nm==='نوار بالا','undo restores the name');
 // تیتر فقط به عنوان/متن ارجاع می‌دهد؛ موبایل
 await J(()=>{const P=portalPages();P[0].layout.push({t:'heading',level:2,text:''});portalSave(P);});await des('p1');await pg.locator('.fd-heading>.fd-bar .fd-nref').click();await W();const hc=await pg.locator(D+'.pg-lnk-c').allTextContents();ok(hc.length&&hc.every(x=>/عنوان|متن/.test(x.split('›')[1])),'heading offers only headings and texts');await J(()=>document.querySelector('dialog[open]').close());
 await pg.setViewportSize({width:390,height:800});await des('p1');await pg.click('.fd-colnm >> nth=0');await W();await pg.screenshot({path:SH+'/pgref-m.png'});ok(await J(()=>{const d=document.querySelector('dialog[open]');return d.scrollWidth<=d.clientWidth+1;}),'phone: dialog fits');
 // 1.114.1: صفحهٔ ناقص دیگر جلوی پنجره را نمی‌گیرد؛ دستهٔ عرض روی دکمه نیست؛ نام ستون در پنجرهٔ ✎ سطر
 await pg.setViewportSize({width:1366,height:800});
 for(const [k,L] of Object.entries({nullNode:[null],rowNoCols:[{t:'row'}],nullCol:[{t:'row',cols:[null]}],tabsNoList:[{t:'tabs',src:{formId:'x'}}],nullTab:[{t:'tabs',tabs:[null]}],itemsObj:[{t:'panel',items:{}}]})){
  await J(L=>{const P=portalPages().filter(p=>p.id!=='bad');P.push({id:'bad',title:'ناقص',blocks:[],layout:L});portalSave(P);},L);await des('p1');await pg.locator('.fd-colnm').first().click();await W();ok(await pg.locator(D+'.pg-it-nm').count()===1,'dialog opens although another page is incomplete: '+k);}
 await J(()=>{portalSave(portalPages().filter(p=>p.id!=='bad'));});await des('p1');
 ok(await J(()=>[...document.querySelectorAll('.fd-colnm')].every(e=>{e.scrollIntoView({block:'center'});const r=e.getBoundingClientRect();return [.02,.1,.5,.9,.98].every(k=>e.contains(document.elementFromPoint(r.left+r.width*k,r.top+r.height/2)));})),'whole button is clickable (resize handle does not cover it)');
 await pg.locator('.fd-row>.fd-bar button[title="ویرایش"]').first().click();await W();await pg.fill(D+'.pg-rt-nm >> nth=0','از پنجرهٔ سطر');await pg.screenshot({path:SH+'/pgref-row.png'});await pg.click(D+'.dlg-foot .btn.primary');await W();
 ok(await J(()=>{let r;fdWalk(portalPage('p1').layout,n=>{if(!r&&n.t==='row')r=n;});return r.cols[0].nm==='از پنجرهٔ سطر'&&!!r.cols[0].nid;})&&/از پنجرهٔ سطر/.test(await pg.locator('.fd-colnm').first().textContent()),'column can be named in the row settings too');
 console.log('errs',errs);ok(!errs.length,'no page errors');await b.close();app.close();})().catch(e=>{console.error(e);process.exit(1);});
