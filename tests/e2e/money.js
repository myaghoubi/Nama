// 1.102.0: فیلد «مبلغ» (سه‌رقم‌بندی، واحدهای تومان/میلیون/میلیارد، مبلغ به حروف زیر کادر) و کنترل مقدار با عبارت باقاعده برای همهٔ نوع‌های فیلد
const http=require('http'),fs=require('fs'),path=require('path'),{chromium}=require('playwright');
const ROOT=process.env.ROOT||path.resolve(__dirname,'../..'),SHOTS=process.env.SHOTS||require('os').tmpdir();
const app=http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p==='/')p='/index.html';fs.readFile(path.join(ROOT,p),(e,b)=>{if(e){r.writeHead(404);r.end();}else{r.writeHead(200,{'content-type':{'.js':'text/javascript','.html':'text/html','.css':'text/css','.svg':'image/svg+xml','.png':'image/png'}[path.extname(p)]||'application/octet-stream'});r.end(b);}});});
const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)process.exitCode=1;};
(async()=>{await new Promise(r=>app.listen(0,r));const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:1200,height:950}});
 await ctx.route('**/fonts.googleapis.com/**',r=>r.abort());
 const pg=await ctx.newPage();const errs=[];pg.on('pageerror',e=>errs.push(String(e)));pg.on('dialog',d=>d.accept());
 const go=async hs=>{await pg.evaluate(h=>{location.hash=h;},hs);await pg.waitForTimeout(700);};
 await pg.goto(`http://localhost:${app.address().port}/`);await pg.evaluate(()=>{DB.set('auth',{on:false});localStorage.setItem('fbx.fdmode','1');});await pg.reload();await pg.waitForTimeout(600);
 // حروف
 const w=await pg.evaluate(()=>[0,15,125,1000,2023,1250000,1000000000,3500000000].map(faWords));
 ok(w[0]==='صفر'&&w[1]==='پانزده'&&w[2]==='یکصد و بیست و پنج'&&w[3]==='هزار'&&w[4]==='دو هزار و بیست و سه'&&w[5]==='یک میلیون و دویست و پنجاه هزار'&&w[6]==='یک میلیارد'&&w[7]==='سه میلیارد و پانصد میلیون','number to Persian words ('+w.join(' | ')+')');
 await pg.evaluate(()=>{DB.set('forms',[...DB.get('forms',[]),{id:'mf',title:'هزینه‌ها',fields:[
   {id:'a',label:'مبلغ پرداخت',type:'money'},{id:'b',label:'بودجه',type:'money',unit:'m',max:100},{id:'c',label:'سرمایه',type:'money',unit:'t',unitPick:true},
   {id:'k',label:'کد ملی',type:'text',re:'^\\d{10}$',reMsg:'کد ملی باید ۱۰ رقم باشد'}]}]);});
 // نوار ابزار فرم‌ساز
 await go('#/builder/mf');
 const tb=await pg.evaluate(()=>{const b=document.querySelector('.fd-pi[data-k="money"]');return b&&{t:b.textContent,ic:!!b.querySelector('[data-lucide="banknote"],svg')};});
 ok(tb&&/مبلغ/.test(tb.t)&&tb.ic,'form designer toolbox has a «مبلغ» item with an icon');
 ok(await pg.locator('.fd-canvas .money-box').count()>=3,'canvas preview of money fields shows the amount box with unit');
 // ویرایشگر: تنظیمات مبلغ
 const ed=await pg.evaluate(()=>{const d=JSON.parse(JSON.stringify(getForm('mf')));let out=null;openFieldEditor(d,d.fields[0],nf=>{out=nf;});const dl=document.querySelector('dialog[open]');
   const u=dl.querySelector('.money-unit-cfg'),opts=[...u.options].map(o=>o.textContent);u.value='b';u.dispatchEvent(new Event('change'));
   const pk=dl.querySelector('.money-pick-cfg');pk.checked=true;pk.dispatchEvent(new Event('change'));const wd=dl.querySelector('.money-words-cfg');wd.checked=false;wd.dispatchEvent(new Event('change'));
   [...dl.querySelectorAll('button')].find(x=>x.textContent==='ذخیره').click();return {opts,out};});
 ok(ed.opts.join('|')==='تومان|میلیون تومان|میلیارد تومان'&&ed.out&&ed.out.unit==='b'&&ed.out.unitPick===true&&ed.out.words===false,'field editor: unit (تومان/میلیون/میلیارد), unit switching and «amount in words» options are saved');
 // ویرایشگر عبارت باقاعده برای همهٔ نوع‌ها
 const all=await pg.evaluate(()=>{const res={};for(const t of Object.keys(TYPES)){const d={id:'x',title:'x',fields:[]};openFieldEditor(d,{id:'q',label:'q',type:t,options:['a'],choices:[{label:'a',img:''}]},()=>{});const dl=[...document.querySelectorAll('dialog[open]')].pop();res[t]=!!dl.querySelector('.re-det .re-pat');dl.close();dl.remove();}return res;});
 ok(Object.values(all).every(Boolean)&&Object.keys(all).length>=20,'every field type has the regex control section ('+Object.keys(all).length+' types)');
 const rx=await pg.evaluate(async()=>{const d={id:'x',title:'x',fields:[]};let out=null;openFieldEditor(d,{id:'q',label:'همراه',type:'tel'},nf=>{out=nf;});const dl=[...document.querySelectorAll('dialog[open]')].pop();
   const pre=dl.querySelector('.re-pre');pre.value=String(FIELD_RE_PRESETS.findIndex(p=>/همراه/.test(p[0])));pre.dispatchEvent(new Event('change'));
   const pat=dl.querySelector('.re-pat').value,msg=dl.querySelector('.re-msg').value,sm=dl.querySelector('.re-sample'),res=dl.querySelector('.re-res');
   sm.value='۰۹۱۲۳۴۵۶۷۸۹';sm.dispatchEvent(new Event('input'));const good=res.textContent;sm.value='12345';sm.dispatchEvent(new Event('input'));const bad=res.textContent;
   const p2=dl.querySelector('.re-pat');p2.value='([a-';p2.dispatchEvent(new Event('input'));const inv=res.textContent;
   [...dl.querySelectorAll('button')].find(x=>x.textContent==='ذخیره').click();await new Promise(r=>setTimeout(r,50));const stillOpen=dl.open,toastT=(document.querySelector('#toast')||{}).textContent||'';
   p2.value='^09\\d{9}$';p2.dispatchEvent(new Event('input'));[...dl.querySelectorAll('button')].find(x=>x.textContent==='ذخیره').click();
   return {pat,msg,good,bad,inv,stillOpen,toastT,out};});
 ok(rx.pat==='^09\\d{9}$'&&/همراه/.test(rx.msg),'preset fills the pattern and the error message');
 ok(/✓/.test(rx.good)&&/✗/.test(rx.bad),'live test: Persian-digit sample accepted, wrong sample rejected');
 ok(/نامعتبر/.test(rx.inv)&&rx.stillOpen&&/عبارت باقاعده نامعتبر/.test(rx.toastT),'an invalid pattern is flagged and blocks saving');
 ok(rx.out&&rx.out.re==='^09\\d{9}$'&&/همراه/.test(rx.out.reMsg),'valid pattern and message are saved on the field');
 // پر کردن فرم
 await go('#/fill/mf');
 const fa=pg.locator('#app .field:has-text("مبلغ پرداخت")');
 await fa.locator('.money-in').click();await pg.keyboard.type('1250000');
 ok(await fa.locator('.money-in').inputValue()==='۱,۲۵۰,۰۰۰'&&await fa.locator('.money-unit').textContent()==='تومان','typing groups digits three by three (۱,۲۵۰,۰۰۰ تومان)');
 ok(await fa.locator('.money-words').textContent()==='یک میلیون و دویست و پنجاه هزار تومان','amount in words appears under the box while typing');
 // ویرایش در میانه: کرسر سر جای خود
 await pg.evaluate(()=>{const i=document.querySelector('#app .field .money-in');i.setSelectionRange(1,1);});await pg.keyboard.type('9');
 const mid=await fa.locator('.money-in').evaluate(i=>({v:i.value,c:i.selectionStart}));
 ok(mid.v==='۱۹,۲۵۰,۰۰۰'&&mid.c===2,'inserting a digit in the middle regroups and keeps the caret after it ('+mid.v+', '+mid.c+')');
 const fb=pg.locator('#app .field:has-text("بودجه")');
 await fb.locator('.money-in').click();await pg.keyboard.type('۲٫۵');
 ok(await fb.locator('.money-in').inputValue()==='۲٫۵'&&await fb.locator('.money-words').textContent()==='دو میلیون و پانصد هزار تومان'&&await fb.locator('.money-unit').textContent()==='میلیون تومان','million unit: Persian digits and decimal accepted; words in full تومان');
 await fb.locator('.money-in').fill('');await pg.keyboard.type('abc12x');
 ok(await fb.locator('.money-in').inputValue()==='۱۲','non-digit characters are dropped');
 const fc=pg.locator('#app .field:has-text("سرمایه")');
 await fc.locator('.money-unit-sel').selectOption('m');await fc.locator('.money-in').click();await pg.keyboard.type('3');
 ok(await fc.locator('.money-words').textContent()==='سه میلیون تومان','unit chosen at entry: 3 میلیون ⇒ «سه میلیون تومان»');
 // عبارت باقاعده هنگام ذخیره
 await pg.fill('#app .field:has-text("کد ملی") input','123');
 await pg.click('#app button:text-is("ذخیره")');await pg.waitForTimeout(400);
 ok(await pg.locator('#app .field:has-text("کد ملی") .err').textContent()==='کد ملی باید ۱۰ رقم باشد'&&await pg.evaluate(()=>recordsOf('mf').length)===0,'regex mismatch shows the custom message and blocks saving');
 await pg.fill('#app .field:has-text("کد ملی") input','۰۰۱۲۳۴۵۶۷۸');
 await pg.fill('#app .field:has-text("بودجه") .money-in','۱۲۰');
 await pg.click('#app button:text-is("ذخیره")');await pg.waitForTimeout(400);
 ok(/حداکثر مبلغ/.test(await pg.locator('#app .field:has-text("بودجه") .err').textContent()),'max for money is checked (shown with unit)');
 await pg.fill('#app .field:has-text("بودجه") .money-in','۲٫۵');
 await pg.screenshot({path:SHOTS+'/money-fill.png',fullPage:true});
 await pg.click('#app button:text-is("ذخیره")');await pg.waitForTimeout(500);
 const r=await pg.evaluate(()=>recordsOf('mf').slice(-1)[0]);
 ok(r&&r.data.a===19250000&&r.data.b===2.5&&r.data.c===3000000&&r.data.k==='۰۰۱۲۳۴۵۶۷۸','saved as numbers in the field unit (19250000, 2.5 میلیون, 3 میلیون ⇒ 3000000 تومان); Persian digits pass ^\\d{10}$');
 const disp=await pg.evaluate(()=>{const f=getForm('mf');return [plain(f.fields[0],19250000),plain(f.fields[1],2.5)];});
 ok(disp[0]==='۱۹,۲۵۰,۰۰۰ تومان'&&disp[1]==='۲٫۵ میلیون تومان','record display uses grouping and unit ('+disp.join(' / ')+')');
 // ویرایش رکورد: مقدار قبلی قالب‌بندی‌شده
 await go('#/fill/mf/'+r.id);
 ok(await pg.locator('#app .field:has-text("مبلغ پرداخت") .money-in').inputValue()==='۱۹,۲۵۰,۰۰۰','editing shows the saved amount grouped');
 // مسیرهای دیگر: ربات، اعتبارسنجی داده، گزارش، فیلتر
 const o=await pg.evaluate(()=>{const f=getForm('mf');return {
   p1:parseText(f.fields[0],'۱٬۲۰۰٬۰۰۰'),p2:parseText(f.fields[1],'500'),p3:parseText(f.fields[3],'12'),p4:parseText(f.fields[3],'0012345678'),
   v1:validateData(f,{a:1000,b:1,c:5,k:'12'}).error||'',v2:validateData(f,{a:1000,b:1,c:5,k:'0012345678'}).error||'',
   arr:fieldReMsg({type:'checkboxes',label:'x',re:'^[a-z]+$'},['ab','C1']),arr2:fieldReMsg({type:'checkboxes',label:'x',re:'^[a-z]+$'},['ab','cd']),
   num:rbIsNum({type:'money'})&&FLT_NUM.includes('money')&&FT_GROUP('money')==='num'};});
 ok(o.p1.value===1200000&&/حداکثر مبلغ/.test(o.p2.error)&&o.p3.error==='کد ملی باید ۱۰ رقم باشد.'&&o.p4.value==='0012345678','bot input: money parsed, range checked; regex applied to typed answers');
 ok(/کد ملی/.test(o.v1)&&!o.v2,'submitted data (mini app / public) is checked against the regex');
 ok(o.arr&&!o.arr2,'multi-value fields: each value is checked');
 ok(o.num,'money behaves as numeric in reports, filters and database columns');
 console.log('errs',errs);ok(!errs.length,'no page errors');await b.close();app.close();})().catch(e=>{console.error(e);process.exit(1);});
