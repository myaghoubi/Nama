const http=require('http'),fs=require('fs'),path=require('path'),{execFileSync}=require('child_process'),{chromium}=require('playwright');
const ROOT=process.env.ROOT||require('path').resolve(__dirname,'../..'),OUT='/tmp/skz';
const app=http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p==='/')p='/index.html';fs.readFile(path.join(ROOT,p),(e,b)=>{if(e){r.writeHead(404);r.end();}else{r.writeHead(200,{'content-type':{'.js':'text/javascript','.css':'text/css','.html':'text/html'}[path.extname(p)]||'application/octet-stream'});r.end(b);}});});
const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)process.exitCode=1;};
const LANG=process.env.LANG2||'fa';
(async()=>{await new Promise(r=>app.listen(0,r));const port=app.address().port;const b=await chromium.launch();
 const ctx=await b.newContext({viewport:{width:1280,height:900},acceptDownloads:true});const pg=await ctx.newPage();const errs=[];pg.on('pageerror',e=>errs.push(String(e)));pg.on('dialog',d=>d.accept());
 await pg.goto(`http://localhost:${port}/`);await pg.evaluate(l=>{localStorage.setItem('fb.sample','1');DB.set('auth',{on:false});localStorage.setItem('fbx.lang',l);},LANG);await pg.reload();
 await pg.evaluate(()=>location.hash='#/settings');await pg.waitForTimeout(800);
 const opt=n=>pg.$(`.skin-opt:nth-child(${n})`);
 // export dock (3rd)
 await (await opt(3)).hover();const [dl]=await Promise.all([pg.waitForEvent('download'),(await (await opt(3)).$('.skin-tools .icon-btn')).click()]);
 const zp=path.join(OUT,dl.suggestedFilename());await dl.saveAs(zp);console.log('downloaded',dl.suggestedFilename());
 const ls=execFileSync('python3',['-c',`import zipfile,json,sys;z=zipfile.ZipFile(sys.argv[1]);print(z.namelist());m=json.loads(z.read('skin.json'));print(m['name'],m['key'],m['base']);c=z.read('skin.css').decode();print(len(c),c.count('[data-skin="dock"]'),'@media' in c);print(len(z.read('base.css')))`,zp]).toString();
 console.log(ls);ok(/skin\.json.*skin\.css.*README\.txt.*base\.css/s.test(ls)&&/dock dock/.test(ls),'zip has skin.json, skin.css, README, base.css');
 // edit + re-zip deflated
 const z2=path.join(OUT,'mydock.zip');
 execFileSync('python3',['-c',`import zipfile,json,sys,re
z=zipfile.ZipFile(sys.argv[1]);m=json.loads(z.read('skin.json'));css=z.read('skin.css').decode()
m['name']='داک من';m['version']='2.0'
css=re.sub(r'--pri:\\s*#c2410c','--pri: #e11d48',css,count=1)
css+='\\n@import url("https://evil.example/x.css");\\n:root[data-skin="dock"] .card{background-image:url(https://evil.example/t.png)}\\n'
o=zipfile.ZipFile(sys.argv[2],'w',zipfile.ZIP_DEFLATED)
o.writestr('mydock/skin.json',json.dumps(m,ensure_ascii=False));o.writestr('mydock/skin.css',css);o.writestr('__MACOSX/mydock/._skin.css','junk');o.close()`,zp,z2]);
 const install=async f=>{const inp=await pg.$('.skin-foot input[type=file]');await inp.setInputFiles(f);await pg.waitForTimeout(700);};
 await install(z2);
 let cs=await pg.evaluate(()=>skinCustom().map(x=>({k:x.k,n:x.n,base:x.base,pv:x.pv,imp:x.css.includes('@import url'),evil:x.css.includes('evil.example'),key:(x.css.match(/data-skin="([^"]+)"/)||[])[1]})));
 console.log(JSON.stringify(cs));ok(cs.length===1&&cs[0].n==='داک من'&&cs[0].key===cs[0].k&&cs[0].pv[1]==='#e11d48','installed with manifest name, selectors re-keyed, preview color from css');
 ok(!cs[0].imp&&!cs[0].evil,'@import and remote url() stripped');
 await install(z2);await install(z2);
 cs=await pg.evaluate(()=>skinCustom().map(x=>x.n));console.log(cs);ok(cs.join('|')===(LANG==='fa'?'داک من|داک من (۲)|داک من (۳)':'داک من|داک من (2)|داک من (3)'),'same-name installs get new names');
 // activate first custom
 await pg.evaluate(()=>[...document.querySelectorAll('.skin-opt')].find(o=>o.textContent.startsWith('داک من')).click());await pg.waitForTimeout(400);await pg.waitForFunction(()=>Math.round(document.querySelector('#drawer').getBoundingClientRect().width)===96,null,{timeout:8000}).catch(()=>{});
 const act=await pg.evaluate(()=>({ds:document.documentElement.dataset.skin,pri:getComputedStyle(document.documentElement).getPropertyValue('--pri').trim(),rail:document.querySelector('#drawer').getBoundingClientRect().width,style:!!document.getElementById('skin-custom')}));
 console.log(act);ok(act.ds.startsWith('c')&&act.pri==='#e11d48'&&Math.round(act.rail)===96&&act.style,'custom skin applies colors + dock layout');
 await pg.reload();const early=await pg.evaluate(()=>({ds:document.documentElement.dataset.skin,style:!!document.getElementById('skin-custom'),pri:getComputedStyle(document.documentElement).getPropertyValue('--pri').trim()}));
 ok(early.ds===act.ds&&early.style&&early.pri==='#e11d48','custom skin survives reload (head script)');
 await pg.evaluate(()=>location.hash='#/settings');await pg.waitForTimeout(700);await pg.screenshot({path:`${process.env.SHOTS||require('os').tmpdir()}/skin_mgr_${LANG}.png`});
 // dark mode works with exported dark rules
 await pg.evaluate(()=>{DB.set('settings',{...DB.get('settings',{}),theme:'تیره'});applySettings();});await pg.waitForTimeout(200);
 const dk=await pg.evaluate(()=>getComputedStyle(document.documentElement).getPropertyValue('--bg').trim());ok(dk==='#16110d','dark palette from exported skin applies');
 await pg.evaluate(()=>{DB.set('settings',{...DB.get('settings',{}),theme:'خودکار'});applySettings();});
 // classic export -> css-only install
 await (await opt(1)).hover();const [dl2]=await Promise.all([pg.waitForEvent('download'),(await (await opt(1)).$('.skin-tools .icon-btn')).click()]);
 const zc=path.join(OUT,'classic.zip');await dl2.saveAs(zc);
 const ccss=execFileSync('python3',['-c',`import zipfile,sys;c=zipfile.ZipFile(sys.argv[1]).read('skin.css').decode();open('/tmp/skz/blue.css','w').write(c.replace('#4f46e5','#0369a1',1));print(c[:400])`,zc]).toString();
 console.log(ccss.slice(0,300));ok(/:root\[data-skin="classic"\]/.test(ccss)&&/--pri/.test(ccss),'classic export is a variables starter');
 await install('/tmp/skz/blue.css');cs=await pg.evaluate(()=>skinCustom().map(x=>x.n+':'+x.base));console.log(cs);ok(cs.includes('blue:classic'),'plain .css install works (name from file)');
 // delete active custom -> falls back to classic
 const ak=act.ds;await pg.evaluate(k=>{const o=[...document.querySelectorAll('.skin-opt')].find(o=>o.classList.contains('on'));o.querySelector('.skin-tools .icon-btn:last-child').click();},ak);await pg.waitForTimeout(300);
 const af=await pg.evaluate(()=>({ds:document.documentElement.dataset.skin||'classic',n:skinCustom().length,style:!!document.getElementById('skin-custom'),cache:localStorage.getItem('fbx.skincss')}));
 console.log(af);ok(af.ds==='compact'&&af.n===3&&!af.style&&!af.cache,'deleting active skin returns to the default skin');
 const SKN=await pg.evaluate(()=>document.querySelectorAll('.skin-opt').length);
 // hide built-in paper, then restore
 await pg.evaluate(()=>{const o=[...document.querySelectorAll('.skin-opt')].find(x=>/کاغذ|Paper/.test(x.textContent));o.querySelector('.skin-tools .icon-btn:last-child').click();});await pg.waitForTimeout(300);
 const hid=await pg.evaluate(()=>({hd:skinHidden(),n:document.querySelectorAll('.skin-opt').length,btn:!!document.querySelector('.skin-foot .btn:nth-of-type(2)')}));console.log(hid);ok(hid.hd.includes('paper')&&hid.n===SKN-1,'built-in skin hidden');
 await pg.evaluate(()=>[...document.querySelectorAll('.skin-foot .btn')][1].click());await pg.waitForTimeout(200);
 ok(await pg.evaluate(n=>skinHidden().length===0&&document.querySelectorAll('.skin-opt').length===n,SKN),'hidden skins restored');
 ok(await pg.evaluate(()=>!document.querySelector('.skin-opt:first-child .skin-tools .icon-btn:nth-child(2)')),'classic cannot be removed');
 // broken zip
 fs.writeFileSync('/tmp/skz/bad.zip','not a zip');await install('/tmp/skz/bad.zip');ok(await pg.evaluate(()=>!!document.querySelector('dialog[open]')),'invalid zip shows error');
 await pg.evaluate(()=>document.querySelector('dialog[open]')?.close());
 await pg.screenshot({path:`${process.env.SHOTS||require('os').tmpdir()}/skin_mgr2_${LANG}.png`});
 console.log('errs',errs);await b.close();app.close();})();
