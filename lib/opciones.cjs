'use strict';
// Registro, invitaciones, opciones de la cuenta y desvincularse.
const {randomBytes}=require('node:crypto');
const C=require('./cuentas.cjs');
const INVITE_AGE=7*86400000, RESET_AGE=3600000;
const PAGES={'/registro':'registro.html','/unirse':'unirse.html','/privacidad':'privacidad.html','/olvide':'olvide.html','/restablecer':'restablecer.html'};

function safeNext(v){return typeof v==='string'&&/^\/unirse\?t=[A-Za-z0-9_-]{20,80}$/.test(v)?v:'/';}

// Nombres para las pantallas: quien está ahora y, si lo has decidido, las personas de antes.
async function names(store,user){
 const db=await store.read(),m={...(db.members||{mario:'Mario',diana:'Diana'})};
 const out={yo:user.slot,mario:m.mario||null,diana:m.diana||null};
 for(const [k,p] of Object.entries(db.past||{}))if(p.show)out[k]=p.name;
 return out;
}

// Las cosas de cada persona (votos, propuestas, recuerdos...) cuelgan de su plaza: 'mario' o 'diana'.
// Al desvincular, las de la otra persona se guardan aparte con su propia clave ('x' + su id),
// ocultas, para poder mostrarlas o recuperarlas. Los planes hechos no cambian.
const SKIP=new Set(['members','past']);
const empty=v=>Array.isArray(v)?[]:typeof v==='boolean'?false:typeof v==='number'?0:v&&typeof v==='object'?undefined:null;
function walk(db,fn){
 const go=o=>{if(Array.isArray(o)){o.forEach(go);return;}if(!o||typeof o!=='object')return;fn(o);for(const v of Object.values(o))go(v);};
 for(const [k,v] of Object.entries(db))if(!SKIP.has(k))go(v);
}
const keyed=o=>Object.hasOwn(o,'mario')||Object.hasOwn(o,'diana')||Object.keys(o).some(k=>/^x\d+$/.test(k));
function move(db,from,to){
 walk(db,o=>{
  for(const p of ['by','firstVoter'])if(o[p]===from)o[p]=to;
  if(Object.hasOwn(o,from)&&keyed(o)){
   const v=o[from];o[to]=v;
   if(/^x\d+$/.test(from))delete o[from];
   else{const e=empty(v);if(e===undefined)delete o[from];else o[from]=e;}
  }
 });
}
function strip(db,key){
 walk(db,o=>{
  for(const p of ['by','firstVoter'])if(o[p]===key)delete o[p];
  if(Object.hasOwn(o,key)&&keyed(o)){
   if(/^x\d+$/.test(key))delete o[key];
   else{const e=empty(o[key]);if(e===undefined)delete o[key];else o[key]=e;}
  }
 });
 if(db.members&&Object.hasOwn(db.members,key))db.members[key]=null;
 if(db.past)delete db.past[key];
 return db;
}
function formerize(db,ex){
 const key='x'+ex.id;
 strip(db,key);
 move(db,ex.slot,key);
 const p=db.pushTest;
 if(p){if(p.subs)delete p.subs[key];for(const k of ['weeklyPhones','fridayPhones','votePhones','matchPhones'])if(p[k])delete p[k][key];}
 db.past={...(db.past||{}),[key]:{name:ex.usuario,userId:ex.id,show:false}};
 db.members={...(db.members||{}),[ex.slot]:null};
 delete db.legacyCopy;delete db.fridayCopy;delete db.voteCopyCursor;delete db.activityNotes;
 return db;
}
// Alguien entra en un espacio. Si ya estuvo antes y quiere, recupera sus cosas como estaban.
async function enter(accounts,space,joiner,restore){
 let slot;
 await accounts.space(space).modify(db=>{
  const members=db.members||{},key='x'+joiner.id;
  slot=members.mario?'diana':'mario';
  if(restore===true&&db.past?.[key]){move(db,key,slot);delete db.past[key];}
  db.members={...members,[slot]:joiner.usuario};
 });
 await accounts.updateUser(joiner.id,{space,slot});
 await accounts.dropInvites(space);
}

function inviteLink(ctx,token){
 const base=(ctx.baseUrl||('https://'+String(ctx.req.headers.host||'').replace(/[^A-Za-z0-9.:-]/g,''))).replace(/\/$/,'');
 return base+'/unirse?t='+token;
}
async function hasHistory(store){
 const db=await store.read();
 return Object.keys(db.diario?.entries||{}).length>0||Object.values(db.weeks||{}).some(w=>w?.agreed);
}
async function partnerOf(ctx){
 const all=await ctx.accounts.members(ctx.user.space);
 return all.find(u=>u.id!==ctx.user.id)||null;
}

async function accountView(ctx){
 const {user,accounts}=ctx,partner=await partnerOf(ctx);
 let invite=null;
 if(!partner&&accounts.pendingInvite)invite=await accounts.pendingInvite(user.space);
 const db=await ctx.store.read(),M=require('./model.cjs');
 return {cycle:M.cycleSettings(db,ctx.t||new Date()),usuario:user.usuario,email:user.email,partner:partner?{usuario:partner.usuario}:null,invite,mail:!!ctx.mailer,
  past:Object.entries(db.past||{}).map(([key,p])=>({key,name:p.name,show:!!p.show}))};
}

async function createAccount(ctx,b){
 const {accounts}=ctx;
 if(b.privacidad!==true)C.fail('Para crear la cuenta acepta la política de privacidad.');
 const email=C.cleanEmail(b.email),usuario=C.cleanUser(b.usuario),password=C.cleanPassword(b.contraseña);
 if(await accounts.byEmail(email))C.fail('Ya hay una cuenta con ese correo.',409);
 if(await accounts.byLogin(usuario))C.fail('Ese nombre de usuario ya está cogido.',409);
 const hash=await C.hashPassword(password);
 const inv=typeof b.invitacion==='string'&&b.invitacion?await openInvite(ctx,b.invitacion):null;
 if(inv&&(await accounts.members(inv.space)).length>=2)C.fail('Esa pareja ya está completa.',409);
 const space=await accounts.createSpace({...require('./model.cjs').initial(),ciclo:[{since:'2000-01-01',day:4,mode:'siete'}],members:{mario:usuario,diana:null}});
 const id=await accounts.createUser({email,usuario,hash,space,slot:'mario'});
 if(inv){const me=await accounts.user(id);await enter(accounts,inv.space,me,false);await accounts.deleteSpace(space);}
 return accounts.user(id);
}

async function openInvite(ctx,token){
 if(typeof token!=='string'||!/^[A-Za-z0-9_-]{20,80}$/.test(token))C.fail('La invitación no es válida.',404);
 const inv=await ctx.accounts.invite(C.sha(token));
 if(!inv)C.fail('La invitación no es válida o ya se usó.',404);
 if(inv.expires<+ctx.t)C.fail('La invitación ha caducado. Pide que te envíen otra.',410);
 return inv;
}

async function route(pathname,ctx){
 const {req,send,redirect,accounts,user,t}=ctx,method=req.method;
 const page=async file=>{const html=await ctx.page(file);ctx.res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});ctx.res.end(method==='HEAD'?undefined:html);return true;};

 if(Object.hasOwn(PAGES,pathname)&&['GET','HEAD'].includes(method)){
  if(user&&['/registro','/olvide','/restablecer'].includes(pathname)){redirect('/');return true;}
  return page(PAGES[pathname]);
 }
 if(pathname==='/cuenta'&&['GET','HEAD'].includes(method)){if(!user){redirect('/login');return true;}return page('cuenta.html');}

 if(pathname==='/api/registro'&&method==='POST'){
  ctx.rateLogin();
  const b=await ctx.json(req);
  if(user)C.fail('Ya has entrado con una cuenta.',409);
  const made=await createAccount(ctx,b);
  ctx.startSession(made);send(200,{ok:true});return true;
 }
 if(pathname==='/api/invitacion'&&method==='GET'){
  const tok=new URL(req.url,'http://localhost').searchParams.get('t');
  const inv=await openInvite(ctx,tok),members=await accounts.members(inv.space),from=members.find(u=>u.id===inv.by)||members[0];
  const full=members.length>=2,mine=user&&user.space===inv.space;
  let blocked=null,history=false,again=false;
  if(user&&!mine){
   again=!!(await accounts.space(inv.space).read()).past?.['x'+user.id];
   const partner=(await accounts.members(user.space)).find(u=>u.id!==user.id);
   if(partner)blocked='Ahora compartes Bico con otra persona. Desvincúlate primero en Opciones.';
   else history=await hasHistory(ctx.store);
  }
  send(200,{from:from?.usuario||'Alguien',email:inv.email,full,mine:!!mine,loggedIn:!!user,blocked,history,again});return true;
 }
 if(pathname==='/api/olvide'&&method==='POST'){
  ctx.rateLogin();
  const b=await ctx.json(req);let email;try{email=C.cleanEmail(b.email);}catch{email=null;}
  if(!ctx.mailer){send(503,{error:'Bico todavía no puede enviar correos. Pide ayuda a quien te invitó.'});return true;}
  const u=email?await accounts.byEmail(email):null;
  if(u){
   const token=ctx.scoped('r.'+u.id+'.'+u.gen+'.'+(+t+RESET_AGE),'reset');
   try{await ctx.mailer.send({to:email,subject:'Cambia tu contraseña de Bico',text:'Hola, '+u.usuario+'.\n\nPara elegir una contraseña nueva entra aquí (vale una hora):\n'+inviteLink(ctx,'x').replace('/unirse?t=x','/restablecer?t='+encodeURIComponent(token))+'\n\nSi no lo has pedido tú, ignora este correo.'});}catch(e){console.warn('Bico: no se pudo enviar un correo ('+[e.code,e.responseCode,e.command].filter(Boolean).join(' ')+').');}
  }
  send(200,{ok:true});return true;
 }
 if(pathname==='/api/restablecer'&&method==='POST'){
  ctx.rateLogin();
  const b=await ctx.json(req),payload=ctx.unseal(typeof b.t==='string'?b.t:'','reset');
  const [kind,id,gen,exp]=String(payload||'').split('.');
  const u=kind==='r'?await accounts.user(+id):null;
  if(!u||u.gen!==+gen||+exp<+t)C.fail('El enlace ha caducado o ya se usó. Pide otro.',410);
  const hash=await C.hashPassword(C.cleanPassword(b.contraseña));
  await accounts.updateUser(u.id,{hash,gen:u.gen+1});
  ctx.startSession(await accounts.user(u.id));send(200,{ok:true});return true;
 }
 if(!user)return false;

 if(pathname==='/api/invitacion/aceptar'&&method==='POST'){
  const b=await ctx.json(req),inv=await openInvite(ctx,b.t);
  if(user.space===inv.space){send(200,{ok:true});return true;}
  const members=await accounts.members(inv.space);
  if(members.length>=2)C.fail('Esa pareja ya está completa.',409);
  if((await accounts.members(user.space)).some(u=>u.id!==user.id))C.fail('Ahora compartes Bico con otra persona. Desvincúlate primero en Opciones.',409);
  if(await hasHistory(ctx.store)&&b.confirm!==true)C.fail('Confirma que quieres dejar tu Bico individual.',409);
  const old=user.space;
  await enter(accounts,inv.space,user,b.restore===true);
  await accounts.deleteSpace(old);
  send(200,{ok:true});return true;
 }
 if(pathname==='/api/cuenta'&&method==='GET'){send(200,await accountView(ctx));return true;}
 if(pathname==='/api/cuenta'&&method==='POST'){
  const b=await ctx.json(req),partner=await partnerOf(ctx);
  if(b.type==='invite'){
   if(partner)C.fail('Ya compartes Bico con '+partner.usuario+'. Solo se puede compartir con una persona.',409);
   const email=C.cleanEmail(b.email);
   if(email===user.email)C.fail('Ese es tu propio correo.');
   const token=randomBytes(24).toString('base64url');
   await accounts.putInvite({hash:C.sha(token),space:user.space,email,by:user.id,expires:+t+INVITE_AGE});
   const link=inviteLink(ctx,token);let emailed=false;
   if(ctx.mailer)try{await ctx.mailer.send({to:email,subject:user.usuario+' te invita a Bico',text:'Hola:\n\n'+user.usuario+' quiere compartir Bico contigo: una carta cada semana, planes para hacer juntos y un diario de lo que vais haciendo.\n\nEntra aquí para unirte (vale 7 días):\n'+link+'\n\nSi no conoces a '+user.usuario+', ignora este correo.'});emailed=true;}catch(e){console.warn('Bico: no se pudo enviar una invitación ('+[e.code,e.responseCode,e.command].filter(Boolean).join(' ')+').');}
   send(200,{...await accountView(ctx),link,emailed});return true;
  }
  if(b.type==='cycle'){await ctx.store.modify(db=>{require('./model.cjs').setCycle(db,b,t);});send(200,await accountView(ctx));return true;}
  if(b.type==='cancel-invite'){await accounts.dropInvites(user.space);send(200,await accountView(ctx));return true;}
  if(b.type==='email'){await accounts.updateUser(user.id,{email:C.cleanEmail(b.email)});ctx.user=await accounts.user(user.id);send(200,await accountView({...ctx,user:ctx.user}));return true;}
  if(b.type==='password'){
   if(!await C.checkPassword(b.actual,user.hash))C.fail('La contraseña actual no es correcta.',403);
   await accounts.updateUser(user.id,{hash:await C.hashPassword(C.cleanPassword(b.nueva)),gen:user.gen+1});
   ctx.startSession(await accounts.user(user.id));send(200,{ok:true});return true;
  }
  if(b.type==='unlink'){
   if(!partner)C.fail('Ahora mismo no compartes Bico con nadie.',409);
   if(typeof b.confirm!=='string'||b.confirm.trim().toLowerCase()!=='desvincular')C.fail('Escribe DESVINCULAR para confirmar.');
   // Cada uno se queda con una copia de lo vivido, sin rastro de la otra persona.
   const mine=await accounts.copySpace(user.space,db=>formerize(db,partner));
   await accounts.space(user.space).modify(db=>{formerize(db,user);});
   await accounts.dropInvites(user.space);
   await accounts.updateUser(user.id,{space:mine});
   send(200,{ok:true});return true;
  }
  if(b.type==='show-past'){
   if(typeof b.key!=='string'||!/^x\d+$/.test(b.key))C.fail('Acción no válida.');
   await ctx.store.modify(db=>{if(db.past?.[b.key])db.past[b.key].show=b.show===true;});
   send(200,await accountView(ctx));return true;
  }
  if(b.type==='delete'){
   if(!await C.checkPassword(b.contraseña,user.hash))C.fail('La contraseña no es correcta.',403);
   if(partner){await accounts.space(user.space).modify(db=>{strip(db,user.slot);delete db.legacyCopy;});await accounts.prunePhotos(user.space);}
   else await accounts.deleteSpace(user.space);
   // Al borrar la cuenta, su rastro oculto en las copias de otras personas también desaparece.
   for(const id of await accounts.spaceIds()){
    const s=accounts.space(id);
    const key='x'+user.id;
    if((await s.read()).past?.[key]){await s.modify(db=>{strip(db,key);});await accounts.prunePhotos(id);}
   }
   await accounts.removeUser(user.id);
   ctx.endSession();send(200,{ok:true});return true;
  }
  C.fail('Acción no válida.');
 }
 return false;
}
module.exports={route,names,safeNext,strip,PAGES};
