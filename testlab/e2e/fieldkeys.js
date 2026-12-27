// 1.110.0: فیلد کلید/یکتا/شاخص و نوع ستون پایگاه در فرم‌ساز؛ جلوگیری از تکرار هنگام ثبت؛ نشانه‌ها در طراح گزارش و فیلتر
const http=require('http'),fs=require('fs'),path=require('path'),{chromium}=require('playwright');
const ROOT=process.env.ROOT||path.resolve(__dirname,'../..');
const app=http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p==='/')p='/index.html';fs.readFile(path.join(ROOT,p),(e,b)=>{if(e){r.writeHead(404);r.end();}else{r.writeHead(200,{'content-type':{'.js':'text/javascript','.html':'text/html','.css':'text/css','.svg':'image/svg+xml','.png':'image/png'}[path.extname(p)]||'application/octet-stream'});r.end(b);}});});
const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)process.exitCode=1;};
(async()=>{await new Promise(r=>app.listen(0,r));const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:1300,height:950}});
 await ctx.route('**/fonts.googleapis.com/**',r=>r.abort());await ctx.route('**/rest/v1/**',r=>r.abort());
 const pg=await ctx.newPage();const errs=[];pg.on('pageerror',e=>errs.push(String(e)));pg.on('dialog',d=>d.accept());
 const go=async hs=>{await pg.evaluate(h=>{location.hash='#/x';location.hash=h;},hs);await pg.waitForTimeout(700);};
 await pg.goto(`http://localhost:${app.address().port}/`);await pg.evaluate(()=>{DB.set('auth',{on:false});localStorage.setItem('fbx.fdmode','0');});await pg.reload();await pg.waitForTimeout(600);
 await pg.evaluate(()=>{DB.set('forms',[{id:'p',title:'اشخاص',fields:[{id:'nc',label:'کد ملی',type:'text'},{id:'em',label:'ایمیل',type:'email'},{id:'am',label:'مبلغ',type:'money'},{id:'nm',label:'نام',type:'text'}]}]);
   DB.set('records',{p:[{id:'r1',createdAt:1,data:{nc:'0012',em:'a@b.c',am:5,nm:'علی'}},{id:'r2',createdAt:2,data:{nc:'0013',em:'x@y.z',nm:'رضا'}},{id:'r3',createdAt:3,data:{nc:'0013',nm:'سارا'}}]});});
 // ---- ویرایشگر فیلد
 const edit=async(i)=>{await pg.evaluate(i=>{const f=Store.forms[0];window._f=null;openFieldEditor(f,f.fields[i],x=>{window._f=x;const F=Store.forms.map(y=>y.id==='p'?{...y,fields:y.fields.map(z=>z.id===x.id?x:z)}:y);Store.forms=F;});},i);await pg.waitForSelector('dialog[open] .fdb-det');await pg.click('dialog[open] .fdb-det>summary');};
 const save=async()=>{await pg.click('dialog[open] .btn.primary');await pg.waitForTimeout(300);return pg.evaluate(()=>window._f);};
 // باز کردن و انتخاب در یک نفس (پیش از رسیدن رویداد toggle) نباید بخش را ببندد
 ok(await pg.evaluate(()=>{const b=fieldDbEditor({id:'zz',fields:[]},{id:'a',label:'a',type:'text'},()=>{});document.body.append(b);b.querySelector('summary').click();const s=b.querySelector('.fdb-uq');s.value='uniq';s.dispatchEvent(new Event('change'));const o=b.querySelector('details').open;b.remove();return o;}),'section stays open when an option is chosen right after opening it');
 await edit(0);await pg.selectOption('dialog[open] .fdb-uq','key');await pg.waitForTimeout(150);
 ok(/۱ مقدار تکراری/.test(await pg.textContent('dialog[open] .fdb-dup'))&&/0013|۰۰۱۳/.test(await pg.textContent('dialog[open] .fdb-dup')),'editor warns about duplicates already in the records');
 ok(await pg.locator('dialog[open] .fdb-idx').count()===0,'key is indexed automatically: no separate index option');
 await pg.selectOption('dialog[open] .fdb-type','str');await pg.fill('dialog[open] .fdb-n','10');await pg.waitForTimeout(100);
 const ph=await pg.textContent('dialog[open] .fdb-phys');ok(/PostgreSQL varchar\(10\)/.test(ph)&&/SQL Server nvarchar\(10\)/.test(ph)&&/Oracle varchar2\(10 char\)/.test(ph),'one logical type is shown for every database: '+ph);
 let f=await save();ok(f.key===true&&f.required===true&&f.dbt.t==='str'&&f.dbt.n===10&&!f.idx,'key saved, field becomes required '+JSON.stringify(f));
 await edit(1);await pg.selectOption('dialog[open] .fdb-uq','uniq');f=await save();ok(f.uniq===true&&!f.required,'unique saved, stays optional');
 await edit(2);await pg.check('dialog[open] .fdb-idx');await pg.waitForTimeout(100);await pg.selectOption('dialog[open] .fdb-type','dec');await pg.fill('dialog[open] .fdb-s','0');f=await save();ok(f.idx===true&&f.dbt.t==='dec'&&f.dbt.s===0&&f.dbt.n===18,'index and decimal type saved '+JSON.stringify(f.dbt));
 // تغییر نوع فیلد گزینه‌های ناسازگار را کنار می‌گذارد
 await edit(2);await pg.selectOption('dialog[open] select:has(option[value="textarea"])','boolean');await pg.waitForTimeout(150);
 ok(await pg.locator('dialog[open] .fdb-uq').count()===0&&await pg.locator('dialog[open] .fdb-idx').count()===0&&await pg.inputValue('dialog[open] .fdb-type')==='','changing the field type drops options that no longer apply');
 await pg.keyboard.press('Escape');await pg.waitForTimeout(200);await pg.evaluate(()=>document.querySelectorAll('dialog[open]').forEach(d=>d.close()));
 await go('#/builder/p');ok(await pg.locator('.fcard .fmk-key').count()===1&&await pg.locator('.fcard .fmk-uniq').count()===1&&await pg.locator('.fcard .fmk-idx').count()===1,'form builder marks key, unique and indexed fields');
 // ---- ثبت و ویرایش
 const fill=async(o)=>{for(const [i,v] of Object.entries(o))await pg.locator('#app .form-fields input').nth(+i).fill(v);await pg.click('#app .btn.primary:has-text("ذخیره")');await pg.waitForTimeout(400);};
 const n=()=>pg.evaluate(()=>recordsOf('p').length);
 await go('#/fill/p');await fill({0:'۰۰۱۲',1:'new@b.c',3:'تازه'});
 ok(await n()===3&&/تکراری/.test(await pg.locator('#app .field.bad .err').first().textContent()),'duplicate key refused (Persian digits equal Latin): '+await pg.locator('#app .field.bad .err').first().textContent());
 await fill({0:'0099',1:'A@B.C'});ok(await n()===3&&await pg.locator('#app .field.bad').count()===1,'duplicate unique value refused (case-insensitive)');
 await fill({1:''});ok(await n()===4,'empty unique value is allowed; record saved');
 await go('#/fill/p');await fill({0:'',3:'x'});ok(await n()===4,'empty key refused (required)');
 await go('#/fill/p/r1');await fill({3:'علی رضایی'});ok(await pg.evaluate(()=>recordsOf('p').find(r=>r.id==='r1').data.nm)==='علی رضایی','editing a record does not conflict with itself');
 await go('#/fill/p/r3');await fill({3:'سارا م'});ok(await pg.evaluate(()=>recordsOf('p').find(r=>r.id==='r3').data.nm)==='سارا م','a record that was already a duplicate can still be edited');
 await go('#/fill/p/r3');await fill({0:'0012'});ok(await pg.evaluate(()=>recordsOf('p').find(r=>r.id==='r3').data.nc)==='0013','editing to another record\'s key refused');
 await go('#/records/p');ok(/0013|۰۰۱۳/.test(await pg.textContent('.rec-dups')),'records page reports existing duplicates');
 // ---- منطق: کلید مرکب، مرحله‌های یک پرونده، ثبت گروهی
 const L=await pg.evaluate(()=>{const F={id:'q',title:'q',fields:[{id:'a',label:'الف',type:'text',key:true},{id:'b',label:'ب',type:'number',key:true},{id:'l',label:'ل',type:'lookup',uniq:true}]},R=[{id:'1',data:{a:'x',b:1,l:{_rid:'z'}},case:{id:'c1'}}],X=uniqIndex(F,R);
   return {pair:X.check({a:'X ',b:'۱'}).length,other:X.check({a:'x',b:2}).length,part:X.check({a:'x'}).length,same:X.check({a:'x',b:1},{caseId:'c1'}).length,oth:X.check({a:'x',b:1},{caseId:'c2'}).length,lk:X.check({l:{_rid:'z',t:1}}).length,msg:X.check({a:'x',b:1})[0].msg,dup:uniqDups(F,[...R,{id:'2',data:{a:'x',b:1},case:{id:'c1'}}]).length,dup2:uniqDups(F,[...R,{id:'2',data:{a:'x',b:1}}]).length};});
 ok(L.pair===1&&L.other===0&&L.part===0,'composite key: only the combination must be unique; '+L.msg);
 ok(L.same===0&&L.oth===1&&L.dup===0&&L.dup2===1,'steps of the same case may repeat the key; other cases may not');
 ok(L.lk===1,'unique lookup compares the chosen record');
 const C=await pg.evaluate(()=>{const c=CONNECTORS.find(x=>x.id==='internal');const op=c.ops.find(o=>o.local&&o.fields.some(f=>f.k==='map')&&o.fields.some(f=>f.k==='from'));const n0=recordsOf('p').length;const r=op.local({form:'اشخاص',from:'L',map:'کد ملی = c\nنام = n'},{scope:{L:[{c:'0012',n:'t'},{c:'777',n:'t'},{c:'777',n:'t2'}]}});
   const up=c.ops.find(o=>o.id==='upd');let e='';try{up.local({form:'اشخاص',where:'نام = تازه',set:'ایمیل = x@y.z',max:''},{scope:{}});}catch(x){e=x.message;}return {r,d:recordsOf('p').length-n0,e,nc:recordsOf('p').find(x=>x.data.nm==='تازه').data.em||''};});
 ok(C.d===1&&C.r['تعداد تکراری']===2,'connector insert skips duplicates '+JSON.stringify(C.r));ok(/تکراری/.test(C.e)&&C.nc==='','connector update that would create a duplicate changes nothing: '+C.e);
 // ---- نشانه‌ها در گزارش و فیلتر
 await pg.evaluate(()=>{DB.set('reports',[{id:'rp',title:'گ',v:2,base:'p',joins:[],filters:[{col:'t0.nc',op:'=',val:''}],dims:[{col:'t0.em',bucket:''}],measures:[{agg:'sum',col:'t0.am'}],cols:[],chart:'table'}]);DB.set('filters',[{id:'ff',name:'ف',src:{type:'form',id:'p'},items:[{key:'nc',ctl:'text',opt:{}}]}]);});
 await go('#/report/rp');
 ok(await pg.locator('.rb-line .fmk-key').count()===1&&await pg.locator('.rb-line .fmk-uniq').count()===1&&await pg.locator('.rb-line .fmk-idx').count()===1,'report designer: chosen filter, dimension and measure carry their marks');
 ok(await pg.locator('.rb-cfg .fmk-leg').count()===2,'report designer shows the small legend');
 await pg.locator('.rb-line:has(.fmk-key) select').first().click();await pg.waitForSelector('.selq-pop');
 await pg.waitForFunction(()=>document.querySelectorAll('.selq-opt .fmk svg').length===3,null,{timeout:4000}).catch(async()=>console.log('marks:',await pg.evaluate(()=>[...document.querySelectorAll('.selq-opt')].map(o=>o.textContent+(o.querySelector('.fmk')||{outerHTML:''}).outerHTML.slice(0,120)).join(' | '))));
 ok(await pg.locator('.selq-opt .fmk-key').count()===1&&await pg.locator('.selq-opt .fmk-uniq').count()===1&&await pg.locator('.selq-opt .fmk-idx').count()===1&&await pg.locator('.selq-opt .fmk svg').count()===3,'report column list marks the fields');
 await pg.screenshot({path:'/tmp/fk-report.png'});await pg.keyboard.press('Escape');
 await go('#/filters/ff');ok(await pg.locator('.flt-item-h .fmk-key').count()===1&&await pg.locator('.flt-cfg .fmk-leg').count()===1,'filter designer marks the chosen field');
 await pg.locator('.flt-items ~ select, .flt-cfg select').last().click();await pg.waitForSelector('.selq-pop');ok(await pg.locator('.selq-opt .fmk-uniq').count()===1&&await pg.locator('.selq-opt .fmk-idx').count()===1,'filter field list marks the fields');
 await pg.screenshot({path:'/tmp/fk-filter.png'});await pg.keyboard.press('Escape');
 await pg.setViewportSize({width:390,height:844});await edit(0);await pg.waitForTimeout(200);await pg.evaluate(()=>document.querySelector('dialog[open] .fdb-det').scrollIntoView());await pg.screenshot({path:'/tmp/fk-edit.png'});
 console.log('errs',errs);ok(!errs.length,'no page errors');await b.close();app.close();})().catch(e=>{console.error(e);process.exit(1);});
