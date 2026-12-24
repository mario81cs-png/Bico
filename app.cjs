'use strict';
const {createServer}=require('node:http'),{createHmac,createHash,randomBytes,timingSafeEqual}=require('node:crypto'),{readFileSync}=require('node:fs'),path=require('node:path');
const {clock,publicState,weekly,tripState,tripAct}=require('./lib/model.cjs');
const diario=require('./lib/diario.cjs');
const vuelos=require('./lib/vuelos.cjs');
const {jpeg}=require('./lib/diario-foto.cjs');
const album=require('./lib/diario-album.cjs');
const recuerdos=require('./lib/diario-recuerdos.cjs');
const {Readable}=require('node:stream'),{pipeline}=require('node:stream/promises');
const survey=require('./lib/trip-survey.cjs');
const {discoverTrip}=require('./lib/trip-discovery.cjs');
const {tripEvents}=require('./lib/trip-events.cjs');
const discoverWithEvents=async query=>{
 const result=await discoverTrip({...query,limit:process.env.BICO_TICKETMASTER_API_KEY?16:query.limit});
 return tripEvents(result,query.startDate,query.endDate);
};
const {reserve}=require('./lib/activity-notices.cjs');
const cuentas=require('./lib/cuentas.cjs');
const opciones=require('./lib/opciones.cjs');
const SESSION_AGE=60*86400, FLOW_AGE=600;
const assets={
 '/': ['index.html','text/html'], '/index.html':['index.html','text/html'],
 '/citas.css':['citas.css','text/css'], '/citas-154.css':['citas-154.css','text/css'], '/citas-171.css':['citas-171.css','text/css'], '/avisos-171.js':['avisos-171.js','text/javascript'], '/avisos-172.js':['avisos-172.js','text/javascript'], '/citas-154.js':['citas-154.js','text/javascript'], '/citas-180.js':['citas-180.js','text/javascript'], '/citas-190.js':['citas-190.js','text/javascript'], '/citas-191.js':['citas-191.js','text/javascript'], '/citas-192.js':['citas-192.js','text/javascript'], '/avisos-154.js':['avisos-154.js','text/javascript'], '/avisos-170.js':['avisos-170.js','text/javascript'], '/citas.js':['citas.js','text/javascript'],
 '/bico.svg':['bico.svg','image/svg+xml'], '/bico-sw.js':['bico-sw.js','text/javascript'], '/bico-aviso.png':['bico-aviso.png','image/png'], '/avisos.js':['avisos.js','text/javascript'], '/login':['login.html','text/html'],
 '/bico-ui-1.css':['bico-ui-1.css','text/css'], '/cuentas-1.js':['cuentas-1.js','text/javascript'], '/cuentas-2.js':['cuentas-2.js','text/javascript'], '/cuentas-3.js':['cuentas-3.js','text/javascript'], '/recomendar-1.js':['recomendar-1.js','text/javascript'], '/cuentas-2.css':['cuentas-2.css','text/css'], '/cuentas-1.css':['cuentas-1.css','text/css'], '/diario-121.js':['diario-121.js','text/javascript'], '/diario-121.css':['diario-121.css','text/css'], '/diario-120.js':['diario-120.js','text/javascript'], '/diario-120.css':['diario-120.css','text/css'], '/diario-119.js':['diario-119.js','text/javascript'], '/diario-119.css':['diario-119.css','text/css'], '/diario-118.js':['diario-118.js','text/javascript'], '/diario-118.css':['diario-118.css','text/css'], '/diario-117.js':['diario-117.js','text/javascript'], '/diario-117.css':['diario-117.css','text/css'], '/diario-116.js':['diario-116.js','text/javascript'], '/diario-116.css':['diario-116.css','text/css'], '/leaflet-194.js':['leaflet-194.js','text/javascript'], '/leaflet-194.css':['leaflet-194.css','text/css'],
 '/diario-115.js':['diario-115.js','text/javascript'], '/diario-115.css':['diario-115.css','text/css'],
 '/diario-114.js':['diario-114.js','text/javascript'], '/diario-114.css':['diario-114.css','text/css'],
 '/diario-113.js':['diario-113.js','text/javascript'], '/diario-113.css':['diario-113.css','text/css'],
 '/diario-112.js':['diario-112.js','text/javascript'], '/diario-112.css':['diario-112.css','text/css'],
 '/diario.html':['diario.html','text/html'], '/diario.js':['diario.js','text/javascript'], '/diario.css':['diario.css','text/css'], '/diario-mapa.json':['diario-mapa.json','application/json'],
 '/viajes-111.js':['viajes-111.js','text/javascript'], '/viajes-111.css':['viajes-111.css','text/css'],
 '/vuelos-auto.js':['vuelos-auto.js','text/javascript'], '/vuelos-auto.css':['vuelos-auto.css','text/css'],
 '/vuelos.html':['vuelos.html','text/html'], '/vuelos.js':['vuelos.js','text/javascript'], '/vuelos.css':['vuelos.css','text/css'],
 '/viajes.html':['viajes.html','text/html'], '/viajes.js':['viajes.js','text/javascript'],
};
const iconAssets={
 '/bico.webmanifest':['bico.webmanifest','application/manifest+json'],
 '/instalar-bico.js':['instalar-bico.js','text/javascript'],
 '/favicon.ico':['favicon.ico','image/x-icon'],
 '/bico-icon.svg':['bico-icon.svg','image/svg+xml'],
 ...Object.fromEntries(['16','32','180','192','512','maskable'].map(s=>['/bico-icon-'+s+'.png',['bico-icon-'+s+'.png','image/png']]))
};
Object.assign(assets,iconAssets);
const digest=s=>createHash('sha256').update(s).digest();
const sign=(key,s)=>createHmac('sha256',key).update(s).digest('base64url');
const safeEq=(a,b)=>timingSafeEqual(digest(a),digest(b));
function fail(status,message){return Object.assign(new Error(message),{status});}
function passwords(env){const m=env.MARIO_PASSWORD,d=env.DIANA_PASSWORD;if(typeof m!=='string'||typeof d!=='string'||m.length<16||d.length<16||m===d)throw Error('Configura MARIO_PASSWORD y DIANA_PASSWORD distintos, con un mínimo de 16 caracteres cada uno.');return {mario:m,diana:d};}
function app({store,accounts=null,mailer=null,secret=null,baseUrl=null,credentials,google=null,agendaService=null,flightAuto=null,push=null,deliverActivity=null,tripDiscover=discoverWithEvents,now=()=>new Date(),rand=Math.random,secure=true,resolveMaps=null}){
 if(credentials)passwords({MARIO_PASSWORD:credentials.mario,DIANA_PASSWORD:credentials.diana});
 accounts??=cuentas.memoryAccounts({legacy:store});
 const common=accounts.common;
 // Pruebas y primera instalación en memoria: Mario y Diana como pareja nº 1.
 const ready=(async()=>{
  if(!credentials||await accounts.byLogin('mario'))return;
  const space=await accounts.createSpace({members:{mario:'Mario',diana:'Diana'}});
  for(const slot of cuentas.SLOTS)await accounts.createUser({email:null,usuario:slot==='mario'?'Mario':'Diana',hash:await cuentas.hashPassword(credentials[slot]),space,slot});
 })();
 ready.catch(()=>{});
 const key=digest(JSON.stringify(['bico-session-v3',secret??randomBytes(32).toString('hex')]));
 const tripRequests=new Map();
 const rate=new Map(), cookie=secure?'__Host-bico':'bico-test', flowCookie=secure?'__Host-bico-oauth':'bico-oauth-test';
 function getCookie(req,name){
  return (req.headers.cookie||'').split(';').map(s=>s.trim()).find(s=>s.startsWith(name+'='))?.slice(name.length+1);
 }
 function scoped(value,purpose){return value+'.'+sign(key,purpose+':'+value);}
 function unseal(token,purpose){
  if(!token||token.length>640)return null;
  const split=token.lastIndexOf('.');if(split<=0)return null;
  const payload=token.slice(0,split);
  return safeEq(token,scoped(payload,purpose))?payload:null;
 }
 async function valid(req,t){
  const payload=unseal(getCookie(req,cookie),'session');if(!payload)return null;
  const [uid,gen,exp,random,...extra]=payload.split('.');
  if(extra.length||!/^u\d{1,10}$/.test(uid)||!/^\d{1,9}$/.test(gen)||!/^[0-9]{10,13}$/.test(exp)||+exp<=Math.floor(t/1000)||!random)return null;
  const user=await accounts.user(+uid.slice(1));
  if(!user||user.gen!==+gen)return null;
  return {user,who:user.slot,expires:+exp};
 }
 function setCookie(res,value,age,name=cookie){res.appendHeader('Set-Cookie',name+'='+value+'; Path=/; HttpOnly; SameSite=Lax; Max-Age='+age+(secure?'; Secure':''));}
 function startSession(res,user,t){
  const exp=Math.trunc(t/1000)+SESSION_AGE;
  setCookie(res,scoped('u'+user.id+'.'+user.gen+'.'+exp+'.'+randomBytes(18).toString('base64url'),'session'),SESSION_AGE);
 }
 function atomicRandom(){return randomBytes(32).toString('base64url');}
 function rateLogin(req,nowMs){
   const ip=req.socket.remoteAddress||'unknown';
   if(rate.size>=512)for(const [ip,b] of rate)if(b.end<=nowMs)rate.delete(ip);
   if(rate.size>=1024&&!rate.has(ip))throw fail(429,'Demasiados intentos. Vuelve a probar más tarde.');
   let b=rate.get(ip);if(!b||b.end<=nowMs){b={count:0,end:nowMs+900000};rate.set(ip,b);}
   if(++b.count>20)throw fail(429,'Demasiados intentos. Vuelve a probar dentro de 15 minutos.');
 }
 function cross(req){return ['cross-site','same-site'].includes(req.headers['sec-fetch-site']);}
 async function body(req,limit=8192){
   if(+req.headers['content-length']>limit)throw fail(413,'Petición demasiado grande.');
   let size=0;const chunks=[];for await(const c of req){size+=c.length;if(size>limit)throw fail(413,'Petición demasiado grande.');chunks.push(c);}return Buffer.concat(chunks).toString('utf8');
 }
 async function json(req,limit){
   if(cross(req)||!/^application\/json(?:;|$)/i.test(req.headers['content-type']||''))throw fail(415,'Petición no permitida.');
   let j;try{j=JSON.parse(await body(req,limit));}catch(e){if(e.status)throw e;throw fail(400,'Datos no válidos.');}
   if(!j||typeof j!=='object'||Array.isArray(j))throw fail(400,'Datos no válidos.');return j;
 }
 return createServer(async(req,res)=>{
  const send=(status,payload)=>{res.writeHead(status,{'Content-Type':'application/json; charset=utf-8'});res.end(JSON.stringify(payload));};
  const redirect=s=>{res.writeHead(303,{Location:s});res.end();};
  // Cada página lleva los nombres de la pareja para que el navegador no tenga que adivinarlos.
  const names=async file=>{
   let html=readFileSync(path.join(__dirname,'public',file),'utf8');
   if(!user)return html;
   const view=await opciones.names(store,user);
   const esc=s=>s.replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;');
   return html.replace(/<head>/i,'<head><meta name="bico-nombres" content="'+esc(JSON.stringify(view))+'">');
  };
  const page=(asset,status=200)=>{const [file,type]=asset;res.writeHead(status,{'Content-Type':type+(type==='image/png'||type==='image/x-icon'?'':'; charset=utf-8')});res.end(req.method==='HEAD'?undefined:readFileSync(path.join(__dirname,'public',file)));};
  await ready;
  const t=now(),session=await valid(req,+t).catch(()=>null),who=session?.who,user=session?.user,store=user?accounts.space(user.space):null;let pathname;
  try{
   pathname=(req.url||'/').split('?')[0];
   res.setHeader('Cache-Control','no-store');res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Referrer-Policy','no-referrer');
   res.setHeader('Content-Security-Policy',"default-src 'none'; base-uri 'none'; object-src 'none'; form-action 'self'; frame-ancestors 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: https://tile.openstreetmap.org; connect-src 'self'; manifest-src 'self'; worker-src 'self'");
   if(secure)res.setHeader('Strict-Transport-Security','max-age=31536000');
   const ctx={req,res,t,user,who,store,accounts,send,redirect,json,body,rateLogin:()=>rateLogin(req,+t),startSession:u=>startSession(res,u,+t),endSession:()=>setCookie(res,'',0),scoped,unseal,mailer,baseUrl,cross,fail,page:name=>names(name)};
   if(await opciones.route(pathname,ctx))return;
   if(pathname==='/login'&&req.method==='GET'){
    if(who)return redirect('/');
    const rejected=/^\/login\?error=1(?:&|$)/.test(req.url);
    const message='El correo, el usuario o la contraseña no coinciden.';
    let html=readFileSync(path.join(__dirname,'public','login.html'),'utf8').replace('{{LOGIN_ERROR}}',message);
    if(rejected)html=html.replace('id="login-error" class="err" hidden','id="login-error" class="err"');
    html=google?html.replace(/<!-- PASSWORD START -->[\s\S]*?<!-- PASSWORD END -->/,''):html.replace(/<!-- GOOGLE START -->[\s\S]*?<!-- GOOGLE END -->/,'');
    res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});return res.end(html);
   }
   if(pathname==='/login'&&req.method==='POST'){
    if(google)return send(405,{error:'Entra con tu cuenta de Google.'});
    if(cross(req)||!/^application\/x-www-form-urlencoded(?:;|$)/i.test(req.headers['content-type']||''))throw fail(415,'Petición no permitida.');
    rateLogin(req,+t);const values=new URLSearchParams(await body(req));const ident=(values.get('usuario')||'').trim(),password=values.get('contraseña')||'';
    const found=ident.length<=254?await accounts.byLogin(ident):null,ok=await cuentas.checkPassword(password,found?.hash);
    const next=opciones.safeNext(values.get('siguiente'));
    if(!found||!ok)return redirect('/login?error=1'+(next!=='/'?'&siguiente='+encodeURIComponent(next):''));
    startSession(res,found,+t);return redirect(next);
   }
   if(pathname==='/api/logout'&&req.method==='POST'){const b=await json(req);if(who&&push&&b.endpoint)try{await push.remove(store,who,b.endpoint);}catch{}setCookie(res,'',0);return send(200,{ok:true});}
   if(Object.hasOwn(iconAssets,pathname)||['/citas.css','/citas-154.css','/citas-171.css','/bico.svg','/bico-sw.js','/bico-aviso.png','/bico-ui-1.css','/cuentas-1.js','/cuentas-2.js','/cuentas-3.js','/recomendar-1.js','/cuentas-2.css','/cuentas-1.css','/instalar-bico.js'].includes(pathname))return ['HEAD','GET'].includes(req.method)?page(assets[pathname]):send(405,{error:'Método no permitido.'});
   if(!who)return pathname.startsWith('/api/')?send(401,{error:'Vuelve a entrar con tu perfil.'}):redirect('/login');
   if(pathname==='/api/push/config'&&req.method==='GET')return send(200,push?await push.config(store):{enabled:false});
   if(['/api/push/subscribe','/api/push/status','/api/push/remove','/api/push/thursday','/api/push/friday','/api/push/activity','/api/push/test'].includes(pathname)&&req.method==='POST'){
    if(!push)return send(503,{error:'Los avisos no están configurados en este sitio.'});
    const b=await json(req);
    if(pathname==='/api/push/subscribe')return send(200,await push.subscribe(store,who,b.subscription));
    if(pathname==='/api/push/status')return send(200,await push.status(store,who,b.endpoint));
    if(pathname==='/api/push/remove')return send(200,await push.remove(store,who,b.endpoint));
    if(pathname==='/api/push/thursday')return send(200,await push.thursday(store,who,b.endpoint,b.enabled));
    if(pathname==='/api/push/friday')return send(200,await push.friday(store,who,b.endpoint,b.enabled));
    if(pathname==='/api/push/activity')return send(200,await push.activity(store,who,b.endpoint,b.enabled,b.kind));
    return send(200,await push.send(store,who,b.endpoint));
   }
   if(req.method==='GET'&&session.expires-Math.trunc(+t/1000)<SESSION_AGE-86400)startSession(res,user,+t);
   if(pathname==='/api/vuelos-auto'&&req.method==='GET')return send(200,{offers:flightAuto?await flightAuto.panel():[]});
   if(pathname==='/api/vuelos-auto/abrir'&&req.method==='POST'){
    const {id}=await json(req);
    const fresh=flightAuto?await flightAuto.recheck(id):null;
    return fresh?send(200,fresh):send(409,{error:'Ya no podemos comprobar esa tarifa al mismo precio.'});
   }
   if(pathname==='/api/vuelos'&&req.method==='GET')return send(200,vuelos.view(await store.read(),who,t));
   if(pathname==='/api/vuelos'&&req.method==='POST'){
    const b=await json(req);
    return send(200,await store.modify(db=>{vuelos.mutate(db,who,b,t);return vuelos.view(db,who,t);}));
   }
   if(pathname==='/api/state'&&req.method==='GET'){
    const db=await store.read();if(agendaService)agendaService.refresh(common,clock(t),t);
    const v=publicState(db,who,t);
    if(diario.glimpsed(db,v))await store.modify(current=>diario.snapshot(current,v));
    return send(200,v);
   }
   if(pathname==='/api/action'&&req.method==='POST'){
     const b=await json(req);
     const {view,jobs}=await store.modify(db=>{
      const before=publicState(db,who,t);if(b.week!==before.week)throw fail(409,'La semana ha cambiado. Recarga la página.');
      weekly(db,who,b.type,b.payload,t,rand);
      const view=publicState(db,who,t);
      diario.record(db,view,before,who,b.type,t);
      return {view,jobs:deliverActivity?reserve(db,who,b.type,before,view):[]};
     });
     if(jobs.length)try{await deliverActivity(store,jobs);}catch{console.warn('Bico: no se pudo procesar un aviso de actividad.');}
     return send(200,view);
   }
   if(pathname==='/api/diario'&&req.method==='GET')return send(200,diario.view(await store.read(),who,t));
   const recuerdoDoc=pathname.match(/^\/api\/diario\/recuerdo\/([0-9a-f-]{36})\/(mario|diana)$/);
   if(recuerdoDoc&&['GET','HEAD'].includes(req.method)){
    const row=recuerdos.record(await store.read(),recuerdoDoc[1]),file=row?.recollections?.[recuerdoDoc[2]]?.file;
    if(!file)return send(404,{error:'No hay documento en ese recuerdo.'});
    const bytes=await store.getPhoto(file.id);
    if(!bytes)return send(404,{error:'No se encontró el documento.'});
    res.writeHead(200,{'Content-Type':'application/octet-stream','Content-Length':bytes.length,'Content-Disposition':recuerdos.contentDisposition(file.name,file.ext),'Cross-Origin-Resource-Policy':'same-origin'});
    return res.end(req.method==='HEAD'?undefined:bytes);
   }
   if(pathname==='/api/diario/recuerdo'&&req.method==='POST'){
    const b=await json(req,recuerdos.MAX_REQUEST),doc=recuerdos.attachment(b.file);
    let result;
    return send(200,await store.modify(db=>{
     result=recuerdos.edit(db,who,b,t,doc);
     return {id:b.id,recollections:result.value};
    },doc||b.removeFile===true||b.type==='remove'?()=>result.changes:undefined));
   }
   if(pathname==='/api/diario/recuerdos.zip'&&req.method==='GET'){
    const q=new URL(req.url,'http://localhost').searchParams, rows=recuerdos.selection(await store.read(),q);
    if(q.get('check')==='1')return send(200,{count:rows.length});
    res.writeHead(200,{'Content-Type':'application/zip','Content-Disposition':'attachment; filename="Recuerdos-de-Bico.zip"','Cross-Origin-Resource-Policy':'same-origin'});
    await pipeline(Readable.from(recuerdos.zip(recuerdos.exportFiles(rows,id=>store.getPhoto(id)))),res);
    return;
   }
   const photoRoute=pathname.match(/^\/api\/diario\/fotos\/([0-9a-f-]{36})\/([0-9a-f-]{36})$/);
   const legacyPhoto=pathname.match(/^\/api\/diario\/portada\/([0-9a-f-]{36})$/);
   if((photoRoute||legacyPhoto)&&['GET','HEAD'].includes(req.method)){
    const id=(photoRoute||legacyPhoto)[1],db=await store.read(),entry=db.diario?.entries?.[id];
    const photoId=photoRoute?photoRoute[2]:id;
    if(!entry||!album.album(entry,id).photos.some(p=>p.id===photoId))return send(404,{error:'No hay ninguna foto guardada.'});
    const bytes=await store.getPhoto(photoId);
    if(!bytes)return send(404,{error:'No hay ninguna foto guardada.'});
    res.writeHead(200,{'Content-Type':'image/jpeg','Content-Length':bytes.length,'Cross-Origin-Resource-Policy':'same-origin'});
    return res.end(req.method==='HEAD'?undefined:bytes);
   }
   if(pathname==='/api/diario/fotos'&&req.method==='POST'){
    const b=await json(req,560000);
    const photo=b.type==='add'?jpeg(b.coverData):null;
    let change;
    return send(200,await store.modify(db=>{
     const result=album.action(db,b,photo);change=result.change;
     return result.value;
    },b.type==='cover'?undefined:()=>change));
   }
   if(pathname==='/api/diario'&&req.method==='POST'){
    const b=await json(req,580000);
    const photo=Object.hasOwn(b,'coverData')?jpeg(b.coverData):null,remove=b.removeCover===true||b.type==='remove';
    const resolvedMaps=b.type==='save'&&b.findPin===true&&typeof b.maps==='string'&&diario.shortMaps(b.maps.trim())?await (resolveMaps||diario.resolveMaps)(b.maps.trim()):null;
    let change;
    const write=photo||remove?()=>change:undefined;
    return send(200,await store.modify(db=>{
     const old=recuerdos.record(db,b.id),before=album.album(old,b.id);
     const id=diario.mutate(db,b,t,{resolvedMaps});
     if(photo){if(!db.diario.entries[id])throw fail(400,'Guarda la foto en un plan.');db.diario.entries[id].cover=randomBytes(8).toString('hex');change={id,data:photo};}
     else if(remove){
      const entry=db.diario.entries[id];
      if(entry){
       delete entry.cover;
       if(Array.isArray(entry.photos)){
        entry.photos=entry.photos.filter(p=>p.id!==id);
        if(entry.coverId===id)entry.coverId=entry.photos[0]?.id||null;
       }
       change={id,data:null};
      }else change=[...before.photos.map(p=>p.id),...Object.values(old?.recollections||{}).flatMap(r=>r.file?[r.file.id]:[])].map(id=>({id,data:null}));
     }
     return {...diario.view(db,who,t),savedId:b.type==='remove'?null:id};
    },write));
   }
   if(pathname==='/api/trip-survey'&&req.method==='GET'){
    const q=new URL(req.url,'http://localhost').searchParams;
    return send(200,survey.view(await store.read(),who,q.get('id')));
   }
   if(pathname==='/api/trip-survey'&&req.method==='POST'){
    const b=await json(req,32768);
    if(b.type==='create')return send(200,await store.modify(db=>{const made=tripAct(db,who,b);return survey.view(db,who,made.id);}));
    if(b.type==='discover'){
     const look=survey.trip(await store.read(),b.id);
     if(look.cancelled)throw fail(409,'El viaje está cancelado.');
     if(look.survey?.ideas?.filter(i=>!i.by).length>=20&&look.survey?.discovery?.status==='ok')return send(200,survey.view(await store.read(),who,b.id));
     const done=look.survey?.discovery,query=typeof b.query==='string'?b.query.trim().slice(0,160):'';
     if(query&&!done?.candidates?.some(c=>[c.name,c.region,c.country].filter(Boolean).join(', ')===query))throw fail(400,'Selecciona una de las ciudades sugeridas.');
     if(!query&&done?.status==='ok'&&+t-done.checked<3600000)return send(200,survey.view(await store.read(),who,b.id));
     if(!tripRequests.has(look.id)){
      if(tripRequests.size>=3)throw fail(429,'Bico ya está consultando otras ciudades. Prueba en un momento.');
      const pending=(async()=>{
       let timeout;let result;
       try{
        result=await Promise.race([tripDiscover({destination:query||look.destination,startDate:look.start,endDate:look.end,limit:20}),new Promise(resolve=>{timeout=setTimeout(()=>resolve({status:'unavailable',suggestions:[]}),14000);})]);
       }catch{result={status:'unavailable',suggestions:[]};}finally{clearTimeout(timeout);}
       await store.modify(db=>survey.importIdeas(db,look.id,result,t,look));
      })().finally(()=>tripRequests.delete(look.id));
      tripRequests.set(look.id,pending);
     }
     await tripRequests.get(look.id);
     return send(200,survey.view(await store.read(),who,b.id));
    }
    return send(200,await store.modify(db=>{survey.action(db,who,b,t,rand);return survey.view(db,who,b.id);}));
   }
   if(pathname==='/api/trips'&&req.method==='GET'){
     const q=new URL(req.url,'http://localhost').searchParams;
     return send(200,tripState(await store.read(),who,q.get('id'),q.get('date')));
   }
   if(pathname==='/api/trips'&&req.method==='POST'){
     const b=await json(req),result=await store.modify(db=>{const {id,date}=tripAct(db,who,b);return tripState(db,who,id,date);});
     return send(200,result);
   }
   if(Object.hasOwn(assets,pathname)&&['HEAD','GET'].includes(req.method)){
    if(assets[pathname][1]==='text/html'){const html=await names(assets[pathname][0]);res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});return res.end(req.method==='HEAD'?undefined:html);}
    return page(assets[pathname]);
   }
   return send(404,{error:'No encontrado.'});
  }catch(e){if(res.headersSent){res.end();return;}const status=e.status||503;if(status===503)console.error('Bico:',e.code||e.name,process.env.BICO_DEBUG?e.stack:'');send(status,{error:e.status?e.message:'No se pudo conectar con la aplicación. Inténtalo de nuevo.'});}
 });
}
module.exports={app,passwords};
