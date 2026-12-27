const http=require('http'),fs=require('fs'),path=require('path'),{execFileSync}=require('child_process'),{chromium}=require('playwright');
const ROOT=process.env.ROOT||require('path').resolve(__dirname,'../..'),OUT='/tmp/spk';
const app=http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p==='/')p='/index.html';fs.readFile(path.join(ROOT,p),(e,b)=>{if(e){r.writeHead(404);r.end();}else{r.writeHead(200,{'content-type':{'.js':'text/javascript','.css':'text/css','.html':'text/html'}[path.extname(p)]||'application/octet-stream'});r.end(b);}});});
const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)process.exitCode=1;};
const LANG=process.env.LANG2||'fa';
(async()=>{await new Promise(r=>app.listen(0,r));const port=app.address().port;const b=await chromium.launch();
 const dev=async()=>{const ctx=await b.newContext({viewport:{width:1280,height:900},acceptDownloads:true});const pg=await ctx.newPage();pg.errs=[];pg.on('pageerror',e=>pg.errs.push(String(e)));pg.on('dialog',d=>d.accept());
   await pg.goto(`http://localhost:${port}/`);await pg.evaluate(l=>{DB.set('auth',{on:false});localStorage.setItem('fbx.lang',l);},LANG);await pg.reload();await pg.waitForTimeout(500);return pg;};
 const A=await dev();
 // 1) cards before install
 await A.evaluate(()=>location.hash='#/packages');await A.waitForTimeout(2500);
 const cards=await A.evaluate(()=>[...document.querySelectorAll('.sys-stat')].map(b=>({n:[...b.querySelectorAll('.sc-n')].map(x=>x.textContent).join(','),sz:b.querySelector('.sc-size')?.textContent||b.textContent})));
 console.log('cards',JSON.stringify(cards));ok(cards.length>=3&&cards.slice(0,3).every(c=>c.n&&/(کیلوبایت|KB)/.test(c.sz)),'uninstalled package cards show chart + size');
 const pkC=await A.evaluate(async()=>{const sy=INFO_SYSTEMS.find(x=>x.id==='res');await loadScript(sy.pkg,sy.glob);const pk=window[sy.glob]();return [pk.processes.length,pk.roles.length];});
 ok(cards[1].n.startsWith(LANG==='fa'?['۰','۱','۲','۳','۴','۵','۶','۷','۸','۹'].reduce((s,d,i)=>s.split(String(i)).join(d),String(pkC[0])):String(pkC[0])),'chart counts match package ('+pkC+')');
 await A.screenshot({path:`${process.env.SHOTS||require('os').tmpdir()}/syspkg_cards_${LANG}.png`});
 // 2) install res + demo data
 const st=await A.evaluate(async()=>{const sy=INFO_SYSTEMS.find(x=>x.id==='res');DEMO_QUIET=true;await installSystem(sy);const r=await demoInstall(sy,()=>{});return {r,stats:demoStats('res')};});
 console.log('demo',JSON.stringify(st.stats));
 // 3) export with data via UI
 await A.evaluate(()=>location.hash='#/packages/res');await A.waitForTimeout(1200);
 await A.evaluate(()=>[...document.querySelectorAll('.btn')].find(b=>/دریافت بسته|Download package/.test(b.textContent)).click());await A.waitForTimeout(400);
 await A.check('dialog[open] input[type=checkbox]');
 const [dl]=await Promise.all([A.waitForEvent('download'),A.evaluate(()=>[...document.querySelectorAll('dialog[open] .btn')].find(b=>/دریافت zip|Download zip/.test(b.textContent)).click())]);
 const zp=path.join(OUT,dl.suggestedFilename());await dl.saveAs(zp);
 const info=JSON.parse(execFileSync('python3',['-c',`import zipfile,json,sys;z=zipfile.ZipFile(sys.argv[1]);d=json.loads(z.read('data.json'));m=json.loads(z.read('system.json'));p=json.loads(z.read('package.json'))
print(json.dumps({'files':z.namelist(),'comp':[i.compress_type for i in z.infolist()],'size':sum(i.file_size for i in z.infolist()),'zsize':sum(i.compress_size for i in z.infolist()),'man':m,'pk':{k:len(v) for k,v in p.items()},'users':len(d['users']),'secret':any(k in u for u in d['users'] for k in ('hash','salt','kdf')),'records':sum(len(v) for v in d['records'].values()),'cases':len(d['cases'])}))`,zp]).toString());
 console.log(dl.suggestedFilename(),JSON.stringify({...info,'man':{name:info.man.name,counts:info.man.counts,data:info.man.data}}));
 ok(info.files.join()==='system.json,package.json,data.json,README.txt'&&info.comp.includes(8)&&info.zsize<info.size/3,'zip has 4 files, deflate-compressed');
 ok(info.users>0&&!info.secret,'users exported without password hashes');
 ok(info.records===st.stats.records&&info.cases===st.stats.cases,'all records & cases exported');
 // 4) import into empty device B
 const B=await dev();await B.evaluate(()=>location.hash='#/packages');await B.waitForTimeout(800);
 const inp=async pg=>{await (await pg.$('.sys-imp input[type=file]')).setInputFiles(zp);await pg.waitForTimeout(900);};
 await inp(B);
 const pv=await B.evaluate(()=>{const d=document.querySelector('dialog[open]');return {txt:d.innerText,chart:d.querySelectorAll('.sc-row').length,cb:d.querySelector('input[type=checkbox]').checked,name:d.querySelector('input[type=text]').value};});
 console.log('preview name',pv.name,'chart rows',pv.chart);ok(pv.chart===8&&pv.cb&&/(حجم فایل|File size)/.test(pv.txt),'preview shows chart, size, data option');
 await B.screenshot({path:`${process.env.SHOTS||require('os').tmpdir()}/syspkg_import_${LANG}.png`});
 await B.evaluate(()=>[...document.querySelectorAll('dialog[open] .btn')].find(b=>/^(نصب|Install)$/.test(b.textContent.trim())).click());await B.waitForTimeout(1200);
 const res=await B.evaluate(()=>{const sc=DB.get('syscustom',[]);const sid=sc[0].id;const fs=Store.forms.filter(f=>f.sys===sid),ps=DB.get('processes',[]).filter(p=>p.sys===sid),rp=DB.get('reports',[]).filter(r=>r.sys===sid);
   const fids=new Set(fs.map(f=>f.id)),pids=new Set(ps.map(p=>p.id));const cs=DB.get('cases',[]).filter(c=>c.demo===sid);
   const badForm=ps.flatMap(p=>p.nodes.filter(n=>n.formId&&!fids.has(n.formId))).length,badCase=cs.filter(c=>!pids.has(c.processId)).length;
   const recs=Object.entries(Store.records).flatMap(([k,a])=>a.filter(r=>r.demo===sid).map(r=>({k,c:r.case})));const badRec=recs.filter(r=>!fids.has(r.k)).length;
   const caseIds=new Set(cs.map(c=>c.id)),badRecCase=recs.filter(r=>r.c&&!caseIds.has(r.c.id)).length,noMism=recs.filter(r=>r.c&&cs.find(c=>c.id===r.c.id)?.no!==r.c.no).length;
   let rbOK=0;for(const r of rp){try{const o=rbRun(r);if(o)rbOK++;}catch(e){}}
   return {url:location.hash,name:sc[0].name,forms:fs.length,procs:ps.length,active:ps.filter(p=>p.status==='active').length,reps:rp.length,rbOK,'cases':cs.length,recs:recs.length,'users':DB.get('users',[]).filter(u=>u.demo===sid).length,badForm,badCase,badRec,badRecCase,noMism,stats:demoStats(sid)};});
 console.log('B installed',JSON.stringify(res));
 ok(res.forms===info.pk.forms&&res.procs===info.pk.processes&&res.reps===info.pk.reports&&res.active===res.procs,'definitions installed (processes active)');
 ok(res.cases===info.cases&&res.recs===info.records&&res.users===info.users,'data installed as test data');
 ok(!res.badForm&&!res.badCase&&!res.badRec&&!res.badRecCase&&!res.noMism,'all references remapped consistently');
 ok(res.rbOK===res.reps,'all imported reports run');
 ok(/#\/packages\/s_/.test(res.url),'navigates to new system page');
 await B.waitForTimeout(800);await B.screenshot({path:`${process.env.SHOTS||require('os').tmpdir()}/syspkg_detail_${LANG}.png`});
 // run a new case in imported system
 const run=await B.evaluate(()=>{const sid=DB.get('syscustom',[])[0].id;const p=DB.get('processes',[]).find(x=>x.sys===sid&&x.status==='active');const c=startCase(p,null);return {st:c.status,tasks:(c.tasks||[]).length,no:c.no,max:Math.max(...DB.get('cases',[]).map(x=>x.no))};});
 ok(run.st!=='error'&&run.no===run.max,'new case on imported process starts and numbers after imported cases');
 // 5) re-import -> renamed, no overwrite
 const f0=await B.evaluate(()=>Store.forms.length);
 await B.evaluate(()=>location.hash='#/packages');await B.waitForTimeout(600);await inp(B);
 const nm2=await B.evaluate(()=>document.querySelector('dialog[open] input[type=text]').value);
 await B.evaluate(()=>{const d=document.querySelector('dialog[open]');d.querySelector('input[type=checkbox]').checked=false;[...d.querySelectorAll('.btn')].find(b=>/^(نصب|Install)$/.test(b.textContent.trim())).click();});await B.waitForTimeout(800);
 const re2=await B.evaluate(()=>{const sc=DB.get('syscustom',[]);return {n:sc.map(x=>x.name),forms:Store.forms.length,demo2:demoStats(sc[1].id)};});
 console.log('re-import',JSON.stringify(re2),f0,res.forms);ok(re2.n.length===2&&/\((۳|3)\)$/.test(re2.n[1])&&re2.forms===f0+res.forms&&re2.demo2.records===0,'re-import → new name, separate copy, data optional');
 // 6) remove test data of first imported system
 const rm=await B.evaluate(()=>{const sid=DB.get('syscustom',[])[0].id;demoRemove(sid);return demoStats(sid);});ok(!rm.cases&&!rm.records&&!rm.users,'test data removable');
 // 7) import into source device A: originals untouched
 const before=await A.evaluate(()=>({f:Store.forms.filter(f=>(sysMap().res.forms||[]).includes(f.id)).length,r:demoStats('res')}));
 await A.evaluate(()=>location.hash='#/packages');await A.waitForTimeout(800);await inp(A);
 await A.evaluate(()=>[...document.querySelectorAll('dialog[open] .btn')].find(b=>/^(نصب|Install)$/.test(b.textContent.trim())).click());await A.waitForTimeout(1200);
 const after=await A.evaluate(()=>({f:Store.forms.filter(f=>(sysMap().res.forms||[]).includes(f.id)).length,r:demoStats('res'),dup:Store.forms.length,ids:new Set(Store.forms.map(f=>f.id)).size}));
 console.log('A',JSON.stringify(before),JSON.stringify(after));ok(after.f===before.f&&after.r.records===before.r.records&&after.dup===after.ids,'import on source device keeps originals; no id clashes');
 // 8) export without data
 const sidB=await B.evaluate(()=>DB.get('syscustom',[])[0].id);await B.evaluate(s=>location.hash='#/packages/'+s,sidB);await B.waitForTimeout(900);
 await B.evaluate(()=>[...document.querySelectorAll('.btn')].find(b=>/دریافت بسته|Download package/.test(b.textContent)).click());await B.waitForTimeout(300);await B.uncheck('dialog[open] .sys-exp-data');
 const [dl2]=await Promise.all([B.waitForEvent('download'),B.evaluate(()=>[...document.querySelectorAll('dialog[open] .btn')].find(b=>/دریافت zip|Download zip/.test(b.textContent)).click())]);
 const z2=path.join(OUT,'nodata.zip');await dl2.saveAs(z2);const f2=execFileSync('python3',['-c','import zipfile,sys;print(zipfile.ZipFile(sys.argv[1]).namelist())',z2]).toString();
 ok(!f2.includes('data.json'),'export without data has no data.json');
 await B.evaluate(()=>location.hash='#/packages');await B.waitForTimeout(500);await (await B.$('.sys-imp input[type=file]')).setInputFiles(z2);await B.waitForTimeout(700);
 ok(await B.evaluate(()=>document.querySelector('dialog[open] input[type=checkbox]').disabled),'data option disabled when package has no data');
 await B.evaluate(()=>document.querySelector('dialog[open]').close());
 // bad file
 fs.writeFileSync('/tmp/spk/bad.zip','x');await (await B.$('.sys-imp input[type=file]')).setInputFiles('/tmp/spk/bad.zip');await B.waitForTimeout(500);
 ok(await B.evaluate(()=>!!document.querySelector('dialog[open]')),'invalid file → error dialog');
 console.log('errs',A.errs,B.errs);await b.close();app.close();})();
