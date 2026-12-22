const http=require('http'),fs=require('fs'),path=require('path'),crypto=require('crypto'),{chromium}=require('playwright');
const ROOT=process.env.ROOT||require('path').resolve(__dirname,'../..'),LANG=process.env.LANG2||'fa';
const app=http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p==='/')p='/index.html';fs.readFile(path.join(ROOT,p),(e,b)=>{if(e){r.writeHead(404);r.end();}else{r.writeHead(200,{'content-type':{'.js':'text/javascript','.css':'text/css','.html':'text/html'}[path.extname(p)]||'application/octet-stream'});r.end(b);}});});
const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)process.exitCode=1;};
const CID='1234-abc.apps.googleusercontent.com';
const {privateKey,publicKey}=crypto.generateKeyPairSync('rsa',{modulusLength:2048});const other=crypto.generateKeyPairSync('rsa',{modulusLength:2048});
const jwk={...publicKey.export({format:'jwk'}),kid:'k1',alg:'RS256',use:'sig'};
const b64u=b=>Buffer.from(b).toString('base64url');
const jwt=(pl,key=privateKey,kid='k1')=>{const hd=b64u(JSON.stringify({alg:'RS256',kid,typ:'JWT'})),p=b64u(JSON.stringify(pl));return hd+'.'+p+'.'+b64u(crypto.sign('sha256',Buffer.from(hd+'.'+p),key));};
const now=()=>Math.floor(Date.now()/1000);
const P=(o)=>({iss:'https://accounts.google.com',aud:CID,sub:'g1',email:'Sara@uni.ac.ir',email_verified:true,name:'سارا احمدی',iat:now(),exp:now()+3600,...o});
const FAKE=`window.google={accounts:{id:{initialize(c){window.__gcb=c.callback;window.__gcid=c.client_id;},renderButton(el,o){const b=document.createElement('button');b.id='fake-g';b.textContent='Google';b.onclick=()=>window.__gcb({credential:window.__gtok});el.append(b);window.__gopt=o;}}}};`;
(async()=>{await new Promise(r=>app.listen(0,r));const port=app.address().port;const b=await chromium.launch();
 const ctx=await b.newContext({viewport:{width:+(process.env.VW||1280),height:900}});
 await ctx.route('https://accounts.google.com/gsi/client',r=>r.fulfill({status:200,contentType:'text/javascript',body:FAKE}));
 await ctx.route('https://www.googleapis.com/oauth2/v3/certs',r=>r.fulfill({status:200,contentType:'application/json',body:JSON.stringify({keys:[jwk]})}));
 const pg=await ctx.newPage();const errs=[];pg.on('pageerror',e=>errs.push(String(e)));
 await pg.goto(`http://localhost:${port}/`);
 await pg.evaluate(l=>{localStorage.setItem('fb.sample','1');localStorage.setItem('fbx.lang',l);},LANG);await pg.reload();await pg.waitForTimeout(400);
 const admId=await pg.evaluate(async()=>{const rs=[{id:'r1',name:'مدیر کل',perms:PERMS.map(p=>p[0])},{id:'r2',name:'کارشناس',perms:['records']}];DB.set('roles',rs);
   const c=await makeCred('secret1');DB.set('users',[{id:'adm',name:'مدیر',username:'adm',roles:['مدیر کل'],active:true,...c},{id:'old',name:'کاربر قدیمی',username:'old@uni.ac.ir',roles:['کارشناس'],active:true,...(await makeCred('pw1234'))}]);
   DB.set('auth',{on:true});return 'adm';});
 // 1) no client id => no google button
 await pg.evaluate(()=>{clearSession();location.hash='#/';});await pg.reload();await pg.waitForTimeout(500);
 ok(await pg.locator('.login').count()===1&&await pg.locator('.g-wrap').count()===0,'login page without google when not configured');
 // 2) admin configures via UI
 await pg.evaluate(id=>{setSession(id,false);location.hash='#/users/login';},admId);await pg.reload();
 const gCardSel='text='+(LANG==='fa'?'ورود و ثبت‌نام با گوگل':'Sign in & sign up with Google');
 await pg.locator(gCardSel).first().waitFor({timeout:6000}).catch(()=>{});
 ok(await pg.locator(gCardSel).count()>=1,'settings card shown');
 await pg.click('button:has-text("'+(LANG==='fa'?'تنظیم ورود با گوگل':'Set up Google sign-in')+'")');await pg.waitForTimeout(300);
 const dlg=pg.locator('dialog[open], .dialog').last();
 await dlg.locator('input[type=text]').first().fill('bad-id');
 await dlg.locator('button.primary').click();await pg.waitForTimeout(300);
 ok(await pg.evaluate(()=>!DB.get('gauth',{}).clientId),'invalid client id rejected');
 await dlg.locator('input[type=text]').first().fill(CID);
 const sw=dlg.locator('input[type=checkbox]');console.log('checkboxes',await sw.count());
 await pg.screenshot({path:`${process.env.SHOTS||require('os').tmpdir()}/g_dlg_${LANG}.png`});
 await pg.evaluate(()=>0);
 await dlg.locator('button.primary').click();await pg.waitForTimeout(400);
 let cfg=await pg.evaluate(()=>DB.get('gauth',{}));console.log('cfg',cfg);ok(cfg.clientId===CID,'client id saved');
 // set full config programmatically (signup+approve, role, domain)
 await pg.evaluate(()=>DB.set('gauth',{...DB.get('gauth',{}),signup:true,approve:true,roles:['کارشناس','ناموجود'],domains:'uni.ac.ir'}));
 const login=async(tok)=>{await pg.evaluate(()=>{clearSession();location.hash='#/';});await pg.reload();await pg.waitForTimeout(600);
   await pg.evaluate(t=>window.__gtok=t,tok);await pg.click('#fake-g');await pg.waitForTimeout(700);
   return pg.evaluate(()=>({user:(currentUser()||{}).username||null,msg:(document.querySelector('.g-msg')||{}).textContent||'',login:!!document.querySelector('.login')}));};
 let r=await login(jwt(P({sub:'gx',email:'old@uni.ac.ir'})));console.log(r);ok(r.user==='old@uni.ac.ir','existing user linked by email & logged in');
 ok(await pg.evaluate(()=>DB.get('users',[]).find(u=>u.id==='old').googleSub==='gx'),'googleSub stored');
 await pg.evaluate(()=>window.__gopt).then(o=>ok(o&&o.locale,'button rendered with locale'));
 r=await login(jwt(P({sub:'gf',email:'f@uni.ac.ir'}),other.privateKey));ok(!r.user&&/امضا|signature/i.test(r.msg),'forged signature rejected: '+r.msg);
 r=await login(jwt(P({aud:'x.apps.googleusercontent.com'})));ok(!r.user&&r.login,'wrong audience rejected: '+r.msg);
 r=await login(jwt(P({exp:now()-4000,iat:now()-8000})));ok(!r.user,'expired rejected: '+r.msg);
 r=await login(jwt(P({email_verified:false})));ok(!r.user,'unverified email rejected: '+r.msg);
 r=await login(jwt(P({sub:'g9',email:'a@gmail.com'})));ok(!r.user&&/uni\.ac\.ir/.test(r.msg),'domain restriction: '+r.msg);
 r=await login(jwt(P()));ok(!r.user&&/تأیید|approv/i.test(r.msg),'signup pending approval: '+r.msg);
 let nu=await pg.evaluate(()=>DB.get('users',[]).find(u=>u.googleSub==='g1'));console.log(nu);ok(nu&&nu.active===false&&nu.gPending&&nu.username==='sara@uni.ac.ir'&&nu.roles.join()==='کارشناس','pending user created with default role');
 await pg.screenshot({path:`${process.env.SHOTS||require('os').tmpdir()}/g_login_${LANG}.png`});
 r=await login(jwt(P()));ok(!r.user,'pending user cannot log in: '+r.msg);
 // admin approves in UI
 await pg.evaluate(id=>{setSession(id,false);location.hash='#/users/login';},admId);await pg.reload();await pg.waitForTimeout(600);
 ok(await pg.locator('.g-prow').count()===1,'pending list shown');await pg.screenshot({path:`${process.env.SHOTS||require('os').tmpdir()}/g_users_${LANG}.png`,fullPage:true});
 await pg.click('.g-prow button.primary');await pg.waitForTimeout(400);
 nu=await pg.evaluate(()=>DB.get('users',[]).find(u=>u.googleSub==='g1'));ok(nu.active===true&&!nu.gPending,'approved');
 r=await login(jwt(P()));ok(r.user==='sara@uni.ac.ir'&&!r.login,'approved user logs in with google');
 // direct signup without approval
 await pg.evaluate(()=>DB.set('gauth',{...DB.get('gauth',{}),approve:false,domains:''}));
 r=await login(jwt(P({sub:'g2',email:'Ali@gmail.com',name:'Ali'})));ok(r.user==='ali@gmail.com','instant signup + login');
 // signup closed
 await pg.evaluate(()=>DB.set('gauth',{...DB.get('gauth',{}),signup:false}));
 r=await login(jwt(P({sub:'g3',email:'z@gmail.com'})));ok(!r.user&&r.msg.length>5,'signup closed: '+r.msg);
 // another google account claiming linked email
 r=await login(jwt(P({sub:'gOther',email:'old@uni.ac.ir'})));ok(!r.user,'email bound to other google account rejected: '+r.msg);
 // password login still works
 await pg.evaluate(()=>{clearSession();});await pg.reload();await pg.waitForTimeout(500);
 await pg.fill('.login input[type=text]','adm');await pg.fill('.login input[type=password]','secret1');await pg.click('.login .btn.primary');await pg.waitForTimeout(1500);
 ok(await pg.evaluate(()=>(currentUser()||{}).id==='adm'),'password login still works');
 // backup includes gauth
 ok(await pg.evaluate(()=>BACKUP_KEYS.includes('gauth')),'gauth in backup');
 console.log('errs',errs);await b.close();app.close();})();
