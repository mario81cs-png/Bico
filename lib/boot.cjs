'use strict';
const {createServer}=require('node:http');
const WAITING='<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>Bico está espertando…</title>'+
 '<style>body{margin:0;min-height:100dvh;display:grid;place-items:center;background:#faf5ec;color:#292b23;font:16px/1.5 system-ui,sans-serif;text-align:center;padding:24px}h1{font:700 2rem Georgia,serif;letter-spacing:-.04em;margin:.4em 0 .2em}p{color:#625d51;margin:0}.dot{color:#a24d39}.spin{width:42px;height:42px;margin:0 auto;border-radius:50%;border:4px solid #e7eedf;border-top-color:#6b3040;animation:r 1s linear infinite}@keyframes r{to{transform:rotate(1turn)}}</style></head>'+
 '<body><main><div class="spin" aria-hidden="true"></div><h1>Bico está espertando<span class="dot">…</span></h1><p>Entra solo en unos segundos.</p></main>'+
 '<script>setTimeout(function(){location.reload()},2500)</script><noscript><meta http-equiv="refresh" content="3"></noscript></body></html>';
function start({port=Number(process.env.PORT||3000),connect=storage,log=console,host='0.0.0.0',signals=true,wakeWait=12000}={}){
 let store,handler,pending,retryAfter=0,ended=false;
 function prepare(){
  if(ended||handler||pending||Date.now()<retryAfter)return;
  pending=Promise.resolve().then(connect).then(async ready=>{
   if(ended){await ready.store.close();return;}
   store=ready.store;handler=ready.handler;log.info('Bico: aplicación y base de datos listas.');
  }).catch(e=>{
   retryAfter=Date.now()+5000;
   // Official adapter errors expose a code; validation errors contain variable names, never values.
   log.error('Bico: '+(e.publicDetail||e.code||e.name||'Error de inicialización'));
  }).finally(()=>{pending=null;});
 }
 // Hostinger duerme la app si nadie la usa. En el primer acceso esperamos a la base (máx. 12 s)
 // en lugar de responder 503 al momento; si aun así no está lista, una página de espera reintenta sola.
 const server=createServer(async(req,res)=>{
  if(handler){handler(req,res);return;}
  prepare();
  const wait=pending;
  if(wait)await Promise.race([wait,new Promise(r=>setTimeout(r,wakeWait).unref())]);
  if(handler){handler(req,res);return;}
  const page=req.method==='GET'&&/text\/html/.test(req.headers.accept||'');
  res.writeHead(503,{'Content-Type':(page?'text/html':'text/plain')+'; charset=utf-8','Cache-Control':'no-store','Retry-After':'3','X-Content-Type-Options':'nosniff'});
  res.end(page?WAITING:'Bico está iniciando o no puede conectarse a su base. Recarga en unos segundos. Si continúa, revisa los registros de ejecución de Hostinger.');
 });
 // The hosting supervisor requires listen() promptly; database and OAuth loading follow.
 server.listen(port,host,()=>{log.info('Bico: servidor HTTP iniciado.');prepare();});
 if(signals){
  const stop=()=>{ended=true;server.close(()=>Promise.resolve(store?.close()).finally(()=>process.exit(0)));};
  process.once('SIGTERM',stop);process.once('SIGINT',stop);
 }
 return server;
}
async function storage(){
 const {app}=require('../app.cjs');
 const {configFromEnv}=require('./storage.cjs');
 const {mysqlAccounts}=require('./cuentas.cjs');
 const {service}=require('./agenda.cjs');
 const {subject,pushService}=require('./push.cjs');
 const {makeDelivery}=require('./activity-notices.cjs');
 const correo=require('./correo.cjs');
 let db,mailer;
 try{db=configFromEnv(process.env);mailer=correo.fromEnv(process.env);}
 catch(e){const safe=/^(Faltan variables|Configura |DB_PORT no válido|BICO_SMTP)/.test(e.message);if(safe)e.publicDetail=e.message;throw e;}
 const accounts=await mysqlAccounts(db);
 try{
  let contact=null;try{contact=subject(process.env);}catch(e){console.warn("Bico: "+e.publicDetail);}
  const secret=process.env.BICO_SESSION_SECRET||require('node:crypto').createHash('sha256').update('bico-sesiones:'+db.password).digest('hex');
  const origin=contact?new URL(contact).origin:null;
  // Un asunto «mailto:» no tiene origen web (da «null»): entonces se usa la dirección por la que se entra.
  const baseUrl=process.env.BICO_PUBLIC_URL||(origin&&origin!=='null'?origin:null);
  const flightAuto=require('./vuelos-auto.cjs').create({store:accounts.common,key:process.env.BICO_SERPAPI_KEY?.trim()});
  return {store:accounts,handler:app({store:accounts.common,accounts,mailer,secret,baseUrl,flightAuto,agendaService:service(),push:pushService({contact,delay:10000}),deliverActivity:makeDelivery({contact})}).listeners('request')[0]};
 }catch(e){try{await accounts.close();}catch{}throw e;}
}
module.exports={start};
