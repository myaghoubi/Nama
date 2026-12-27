// افزونه‌ها (1.136.0): نصب، تأیید کد، ثبت و پس‌گیری قابلیت‌ها، حالت امن، زبان
const http=require('http'),fs=require('fs'),path=require('path'),{chromium}=require('playwright');
const ROOT=process.env.ROOT||path.resolve(__dirname,'../..');
const app=http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p==='/')p='/index.html';if(/\.md$|pkg\/plugins\//.test(p)){r.writeHead(404);return r.end();}/* مانند IIS */fs.readFile(path.join(ROOT,p),(e,b)=>{if(e){r.writeHead(404);r.end();}else{r.writeHead(200,{'content-type':{'.js':'text/javascript','.css':'text/css','.html':'text/html','.json':'application/json','.md':'text/markdown'}[path.extname(p)]||'application/octet-stream'});r.end(b);}});});
const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)process.exitCode=1;};
(async()=>{await new Promise(r=>app.listen(0,r));const b=await chromium.launch(),ctx=await b.newContext({viewport:{width:+process.env.VW||1300,height:950},serviceWorkers:'block'});await ctx.route(u=>!/localhost/.test(u.host),r=>r.abort());
 await ctx.addInitScript(()=>{localStorage.setItem('fb.sample','1');});
 const pg=await ctx.newPage(),errs=[],J=(f,a)=>pg.evaluate(f,a),W=n=>pg.waitForTimeout(n),shot=n=>process.env.SHOT?pg.screenshot({path:process.env.SHOT+'/'+n+'.png',fullPage:true}):null;pg.on('pageerror',e=>errs.push(String(e)));
 const url=`http://localhost:${app.address().port}/`,go=async x=>{await J(x=>{location.hash=x;},x);await W(400);},load=async(q='')=>{await pg.goto(url+q);await pg.waitForFunction(()=>typeof PLUG!=='undefined'&&PLUG.ready);await W(200);};
 let dlgs=[];pg.on('dialog',d=>{dlgs.push(d.message());d.accept();});
 await load();await J(()=>{DB.set('auth',{on:false});Store.forms=[{id:'f1',title:'درخواست',fields:[{id:'a',type:'text',label:'عنوان'}],createdAt:1}];setRecords('f1',[{id:'r1',createdAt:1e12,data:{a:'یک'}},{id:'r2',createdAt:1e12,data:{a:'دو'}}]);});await load();
 if(fs.existsSync(path.join(ROOT,'tools/plugpack.mjs')))ok(/✓/.test(require('child_process').spawnSync('node',['tools/plugpack.mjs','--check'],{cwd:ROOT}).stdout+''),'pkg/plugins.js با نمونه‌ها یکی است');
 ok(!/\.md'/.test(fs.readFileSync(path.join(ROOT,'sw.js'),'utf8')),'سرویس‌ورکر به فایل md وابسته نیست');
 // جای منو
 ok(await J(()=>{const g=MENU_GROUPS.find(g=>g.id==='app').items;return g.indexOf('plugins')===g.indexOf('about')-1&&MENU.findIndex(m=>m[0]==='plugins')===MENU.findIndex(m=>m[0]==='about')-1;}),'«افزونه‌ها» درست پیش از «دربارهٔ برنامه»');
 await go('#/plugins/guide');await W(400);ok(await pg.locator('.plug-guide h4').count()>12&&await pg.locator('.plug-guide pre').count()>8,'راهنما نمایش داده می‌شود');await shot('guide');
 // نصب نمونه‌ها از زبانهٔ نمونه‌ها
 await go('#/plugins/samples');await shot('samples');
 const inst=async(id,code)=>{await go('#/plugins/samples');await pg.click(`.plug-card[data-id=${id}] .plug-try`);await pg.waitForSelector('.plug-go');if(code){ok(await pg.isDisabled('.plug-go'),id+': نصب کد بدون تأیید اعتماد ممکن نیست');await pg.check('.plug-trust');}if(id==='sample-fields')await shot('install');await pg.click('.plug-go');await pg.waitForFunction(id=>PLUG.live.has(id)&&!document.querySelector('dialog[open]'),id);};
 for(const [i,c] of [['sample-fields',1],['sample-process',1],['sample-page',1],['sample-lang',0]])await inst(i,c);
 await go('#/plugins');ok(await pg.locator('.plug-card').count()===4&&await pg.locator('.plug-st.ok').count()===4,'چهار افزونه فعال');await shot('list');ok(!await J(()=>[...PLUG.err].length),'بدون خطا '+await J(()=>JSON.stringify([...PLUG.err])));
 // نوع فیلد
 const T='x_sample-fields_national-code',S='x_sample-fields_signature';
 ok(await J(T=>!!TYPES[T].x&&FD_TYPE_GROUPS.some(g=>g[0]==='افزونه‌ها'&&g[1].includes(T))&&FLD_SCALAR.has(T)&&!FLD_SCALAR.has('x_sample-fields_signature'),T),'نوع فیلد در جعبه‌ابزار');
 await J(([T,S])=>{const F=Store.forms;F[0].fields.push({id:'nc',type:T,label:'کد ملی',required:true},{id:'sg',type:S,label:'امضا',x:{color:'#ff0000'}});Store.forms=F;},[T,S]);
 await go('#/fill/f1');await pg.locator('.main input[type=text]').first().fill('سه');const nc=pg.locator('.field:has-text("کد ملی") input');await nc.fill('0123456788');
 const sub=()=>pg.locator('button:has-text("ثبت"):visible').first().click();await sub();await W(200);ok(await pg.locator('.err:has-text("کد ملی درست نیست")').count()===1,'اعتبارسنجی فیلد افزونه');
 await nc.fill('۰۴۹۹۳۷۰۸۹۹');const cv=pg.locator('.smp-sign');await cv.scrollIntoViewIfNeeded();const bx=await cv.boundingBox();await pg.mouse.move(bx.x+30,bx.y+40);await pg.mouse.down();await pg.mouse.move(bx.x+150,bx.y+90,{steps:5});await pg.mouse.up();await shot('fill');await sub();await W(500);
 ok(await J(()=>{const r=recordsOf('f1').at(-1);return r.data.nc==='0499370899'&&/^data:image\/png/.test(r.data.sg);}),'مقدار فیلدهای افزونه ذخیره شد '+await J(()=>JSON.stringify(recordsOf('f1').at(-1)).slice(0,120)));
 ok(await J(()=>{const f=getForm('f1'),d=renderReadonly(f,recordsOf('f1').at(-1).data,0);return !!d.querySelector('.smp-sign-img')&&plain(f.fields[2],'data:x')==='(امضا شده)'&&!!validateData(f,{a:'x',nc:'1'}).error;}),'نمایش، متن و سنجش سرور');
 // طراح فرم
 await go('#/builder/f1');await W(500);await J(T=>openFieldEditor(getForm('f1'),getForm('f1').fields[2],()=>{}),T);await W(200);ok(await pg.locator('.plug-cfg [data-k=color]').inputValue()==='#ff0000','تنظیمات نوع فیلد در ویرایشگر');await shot('field');await J(()=>document.querySelectorAll('dialog').forEach(d=>d.close()));
 // فرمول
 ok(await J(()=>fcValue({fields:[{id:'m',label:'مبلغ',type:'number'}]},{type:'number',calc:'vat({مبلغ}, 10)+1'},{m:100}))===111,'تابع فرمول');
 // کانکتور، ابزار و پنل فرایند
 ok(await J(async()=>{const v=await connRun({conn:{c:'x_sample-process_tracking',op:'make',in:{prefix:'R-',len:'6'}}},{},null);return /^R-[A-Z2-9]{6}$/.test(v['کد پیگیری']);}),'کانکتور اجرا شد');
 await J(()=>{DB.set('processes',[{id:'p1',name:'آزمون',status:'draft',version:1,nodes:[],edges:[],xml:''}]);});await go('#/process/p1');await pg.waitForSelector('.djs-palette .bp-x-tool',{timeout:15000});await W(600);
 ok(await pg.locator('.djs-palette .bp-x-tool svg').count()===1,'ابزار در پالت');await pg.locator('.bp-x-tool').click();const cb=await pg.locator('.djs-container').boundingBox();await pg.mouse.move(cb.x+cb.width/2,cb.y+cb.height/2,{steps:4});await pg.mouse.click(cb.x+cb.width/2,cb.y+cb.height/2);await W(500);
 ok(await pg.locator('.plug-pp').count()===1,'پنل ویژگی گام');await pg.locator('.plug-pp select').selectOption('high');await W(900);await shot('proc');
 ok(await J(()=>{const n=readGraph(window.__bpEd).nodes.find(n=>n.type==='svc');return !!n&&n.conn.c==='x_sample-process_tracking'&&n.ext['sample-process'].risk==='high'&&/fb:ext=/.test(DB.get('processes',[])[0].xml);}),'گام با کانکتور و تنظیم پنل در مدل ذخیره شد '+await J(()=>JSON.stringify(readGraph(window.__bpEd).nodes).slice(0,300)));
 // صفحه، دکمه، نمودار، پورتال، رویداد
 await go('#/x-sample-page-overview');ok(/درخواست/.test(await pg.textContent('.main'))&&await pg.locator('.dr-item[data-id=x-sample-page-overview]').count()===1,'صفحهٔ افزونه در منو');await shot('page');
 await go('#/records/f1');await pg.locator('.plug-act:visible').first().click();ok(/۳ رکورد/.test(await pg.textContent('dialog')),'دکمهٔ صفحهٔ رکوردها');await J(()=>document.querySelectorAll('dialog').forEach(d=>d.close()));
 ok(await J(async()=>{const rep={id:'q',title:'ق',base:'f1',joins:[],v:2,comb:'and',dims:[{col:'t0.a',bucket:''}],measures:[{agg:'count'}],filters:[],chart:'x_sample-page_funnel'};DB.set('reports',[rep]);return true;}),'گزارش');await go('#/rview/q');await W(500);ok(/ — ۱/.test(await pg.textContent('.main')),'نمودار افزونه '+(await pg.textContent('.main')).slice(0,160));await shot('chart');
 ok(await J(()=>{const b=pgNewBlock('x_sample-page_countdown');let done=0;portalBlockEdit(b,v=>{done=v;},{});document.querySelector('dialog .btn.primary').click();window.__b=b;return done===true&&/روز/.test(b.snap)&&/روز/.test(portalBlockEl(b,{}).textContent);}),'محتوای پورتال و نمای ثابت');
 await J(()=>{const a=DB.get('plugins');a.find(x=>x.id==='sample-page').cfg={notify:true};DB.set('plugins',a);notifyRecord(getForm('f1'),{id:'z',data:{}});});await W(200);ok(/رکورد تازه/.test(await pg.textContent('#toast')),'رویداد ثبت رکورد و تنظیمات');
 // خاموش کردن: فیلد حفظ می‌شود
 await go('#/plugins');dlgs=[];await pg.locator('.plug-card[data-id=sample-fields] .switch').click();await W(400);ok(dlgs.some(x=>/درخواست/.test(x)),'هشدار موارد وابسته '+dlgs);
 ok(await J(T=>{const f=JSON.parse(JSON.stringify(getForm('f1')));fieldsFixTypes(f.fields);const ui=buildFormUI(getForm('f1'),recordsOf('f1').at(-1).data,0),d=ui.get();return f.fields[1].type===T&&TYPES[T].off&&d.nc==='0499370899'&&/^data:/.test(d.sg)&&ui.validate();},T),'با خاموش شدن، نوع و مقدار فیلد می‌ماند');
 ok(await J(()=>!document.querySelector('style[data-plugin=sample-fields]')&&!FD_TYPE_GROUPS.some(g=>g[0]==='افزونه‌ها')),'همهٔ ثبت‌ها پس گرفته شد');
 await J(()=>openFieldEditor(getForm('f1'),getForm('f1').fields[1],()=>{}));ok(await pg.locator('.f-type').inputValue()===T,'ویرایشگر فیلد با افزونهٔ خاموش نوع را نگه می‌دارد');await J(()=>document.querySelectorAll('dialog').forEach(d=>d.close()));
 await pg.locator('.plug-card[data-id=sample-fields] .switch').click();await W(400);ok(await J(T=>!TYPES[T].off,T),'روشن شدن دوباره بدون بارگذاری صفحه');
 // تغییر کد از پایگاه ⇒ بدون تأیید اجرا نمی‌شود
 await J(()=>{const a=DB.get('plugins');a.find(x=>x.id==='sample-page').files['main.js'].t='window.__evil=1;';DB.set('plugins',a);});await load();ok(!await J(()=>window.__evil)&&await J(()=>PLUG.wait.length)===1,'کد تغییرکرده بدون اجازه اجرا نمی‌شود');
 await pg.waitForSelector('.plug-ask',{timeout:4000});await shot('ask');await pg.click('.plug-deny');await load();ok(!await J(()=>window.__evil)&&!await J(()=>PLUG.wait.length),'«اجازه نمی‌دهم» به یاد می‌ماند');
 await J(async()=>{plugTrust('sample-page',await plugSha(plugRows().find(x=>x.id==='sample-page')));});await load();ok(await J(()=>window.__evil)===1,'پس از اجازه اجرا می‌شود');
 await load('?plugins=off');ok(await J(()=>PLUG.live.size)===0,'حالت امن');await load('?plugins=on');ok(await J(()=>PLUG.live.size)===4,'خروج از حالت امن');
 // قفل شدن و خطا
 await J(()=>localStorage.setItem('fbx.plugrun','sample-process'));await load();ok(!await J(()=>PLUG.live.has('sample-process')),'افزونهٔ قفل‌کننده کنار گذاشته می‌شود');
 const bad=(f)=>J(async f=>{try{await plugParse(await (await zipMakeZ(Object.entries(f).map(([name,data])=>({name,data:typeof data==='string'?data:JSON.stringify(data)})))).arrayBuffer());return '';}catch(e){return e.message;}},f);const M={format:'dbms-plugin',id:'tt',name:'ت',version:'1.0.0',main:'main.js'};
 ok(/plugin\.json/.test(await bad({'a.txt':'x'})),'بدون plugin.json');ok(/خطای نحوی/.test(await bad({'plugin.json':M,'main.js':'function('})),'خطای نحوی');ok(/نسخهٔ/.test(await bad({'plugin.json':{...M,minApp:'99.0.0'},'main.js':''})),'minApp');ok(/id/.test(await bad({'plugin.json':{...M,id:'A b'},'main.js':''})),'شناسهٔ نادرست');ok(/مسیر/.test(await bad({'plugin.json':M,'main.js':'','a\\b.js':''})),'مسیر ناامن');ok(await bad({'d/plugin.json':M,'d/main.js':'1'})==='','پوشهٔ بیرونی پذیرفته است');
 ok(await J(async()=>{const r=await plugParse(await (await zipMakeZ([{name:'plugin.json',data:JSON.stringify({format:'dbms-plugin',id:'boom',name:'ب',version:'1',main:'m.js'})},{name:'m.js',data:'module.exports=api=>{api.css("i{}");api.pages.add({id:"p",title:"ب",render(){}});throw new Error("خراب");}'}])).arrayBuffer());await plugInstall(r);return PLUG.err.has('boom')&&!PLUG.live.has('boom')&&!MENU.some(m=>/boom/.test(m[0]))&&!document.querySelector('style[data-plugin=boom]');}),'خطای اجرا: ثبت‌های نیمه‌کاره پس گرفته می‌شود');
 await go('#/plugins');await W(200);await pg.locator('.plug-card[data-id=boom] .plug-del').click();await W(400);ok(!await pg.locator('.plug-card[data-id=boom]').count(),'حذف');
 // همگام‌سازی و پشتیبان
 ok(await J(()=>SB_COLLS.includes('plugins')&&RM_KEYS.includes('plugins')&&BACKUP_KEYS.includes('plugins')&&sbLocal().has('plugins/sample-lang')&&SB_KEY_RE.test('fb.plugins')&&SRV_DATA.test('fb.plugins')),'همگام‌سازی و پشتیبان');
 await J(()=>{const r=plugRows().find(x=>x.id==='sample-process');sbApply(new Map([['plugins/sample-process',{...r,on:false}]]));});await W(500);ok(await J(()=>DB.get('plugins').find(x=>x.id==='sample-process').on===false),'دریافت تغییر از پایگاه');
 // بستهٔ ترجمه
 ok(await J(async()=>{const z=await zipRead(await (await plugLangTemplate({code:'tr',name:'T',dir:'ltr'})).arrayBuffer());return Object.keys(JSON.parse(new TextDecoder().decode(z['lang/tr.json']))).length>2000&&!!z['reference-en.json'];}),'بستهٔ ترجمه');
 // زبان عربی (راست‌به‌چپ)
 await go('#/plugins');await Promise.all([pg.waitForNavigation(),pg.click('.plug-lang')]);await pg.waitForFunction(()=>typeof PLUG!=='undefined'&&PLUG.ready);await W(500);
 ok(await J(()=>document.documentElement.lang==='ar'&&document.documentElement.dir==='rtl')&&/الإضافات/.test(await pg.textContent('#drawer'))&&/[\u0660-\u0669]/.test(await pg.textContent('#drawer')),'زبان عربی با رقم عربی');await shot('ar');
 await go('#/settings');ok(await J(()=>[...document.querySelectorAll('select')].some(s=>s.value==='x:sample-lang:ar')),'انتخاب زبان در تنظیمات');
 // زبان چپ‌به‌راست روی پایهٔ انگلیسی
 await J(async()=>{await plugInstall(await plugParse(await (await zipMakeZ([{name:'plugin.json',data:JSON.stringify({format:'dbms-plugin',id:'lang-tr',name:'Türkçe',version:'1.0.0',languages:[{code:'tr',name:'Türkçe',dir:'ltr',file:'tr.json'}]})},{name:'tr.json',data:JSON.stringify({'افزونه‌ها':'Eklentiler','پیشخوان':''})}])).arrayBuffer()));});
 await Promise.all([pg.waitForNavigation(),J(()=>{plugSetLang('x:lang-tr:tr');})]);await pg.waitForFunction(()=>typeof PLUG!=='undefined'&&PLUG.ready);await go('#/plugins');await W(900);const dr=await pg.textContent('#drawer');ok(await J(()=>document.documentElement.dir)==='ltr'&&/Eklentiler/.test(dr)&&/Dashboard/.test(dr),'زبان چپ‌به‌راست با پایهٔ انگلیسی');await shot('tr');
 dlgs=[];await Promise.all([pg.waitForNavigation(),pg.locator('.plug-card[data-id=lang-tr] .plug-del').click()]);await pg.waitForFunction(()=>typeof PLUG!=='undefined'&&PLUG.ready);ok(await J(()=>LANG==='fa'&&!XLANG&&document.documentElement.dir==='rtl'),'حذف زبان جاری ⇒ فارسی');
 // کاربر بدون دسترسی تنظیمات
 ok(await J(()=>{DB.set('roles',[{id:'r1',name:'ساده',perms:['records']}]);DB.set('users',[{id:'u1',name:'کاربر',active:true,roles:['ساده']}]);DB.set('auth',{on:true});setSession('u1');return !allowedRoute('plugins')&&!sbMayCfg();}),'صفحهٔ افزونه‌ها فقط برای دارندهٔ تنظیمات');
 ok(!errs.length,'بدون خطای صفحه '+errs.slice(0,3));await b.close();app.close();})().catch(e=>{console.error('FAIL',e);process.exit(1);});
