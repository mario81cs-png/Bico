'use strict';
const ports=new Set(['fcm.googleapis.com','android.googleapis.com']);
function err(message,status=400){throw Object.assign(Error(message),{status});}
function endpoint(v){
 let u;
 if(typeof v!=='string'||v.length>1500)err('Suscripción de Chrome no válida.');
 try{u=new URL(v);}catch{err('Suscripción de Chrome no válida.');}
 if(u.protocol!=='https:'||!ports.has(u.host)||u.username||u.password||u.search||u.hash||!/^\/(?:fcm\/send|wp)\/[A-Za-z0-9_:\-]+$/.test(u.pathname))err('Usa Chrome para esta primera prueba.');
 return u.href;
}
function subscription(s){
 const ep=endpoint(s?.endpoint),k=s?.keys;
 for(const [name,size] of [['auth',16],['p256dh',65]])if(typeof k?.[name]!=='string'||!/^[-_A-Za-z0-9]+$/.test(k[name])||Buffer.from(k[name],'base64url').length!==size)err('No se pudo registrar este navegador.');
 return {endpoint:ep,keys:{auth:k.auth,p256dh:k.p256dh}};
}
function state(db){return db.pushTest??={keys:null,subs:{mario:[],diana:[]}};}
function subject(env){
 const value=env.BICO_PUSH_SUBJECT;if(!value)return null;
 try{const u=new URL(value);if(u.protocol==='https:'&&u.hostname!=='localhost'&&!u.username&&!u.password&&!u.search&&!u.hash)return u.href;}catch{}
 throw Object.assign(Error('BICO_PUSH_SUBJECT debe ser la dirección HTTPS de Bico.'),{publicDetail:'BICO_PUSH_SUBJECT debe ser la dirección HTTPS de Bico.'});
}
function pushService({contact,webpush,now=Date.now,delay=0}){
 if(!contact)return null;
 const wp=webpush||require('web-push');
 return {
  async config(store){const s=(await store.read()).pushTest;
   const publicKey=s?.keys?.publicKey||await store.modify(db=>{const p=state(db);p.keys??=wp.generateVAPIDKeys();return p.keys.publicKey;});
   return {enabled:true,publicKey};
  },
  async subscribe(store,who,raw){
   const sub=subscription(raw);
   return store.modify(db=>{
    const all=state(db).subs,peer=all[who==='mario'?'diana':'mario'];
    if(peer.some(it=>it.endpoint===sub.endpoint))err('Este navegador está inscrito con el otro perfil. Cierra la sesión anterior y desactiva allí los avisos primero.',409);
    const mine=all[who],index=mine.findIndex(it=>it.endpoint===sub.endpoint);
    if(index>=0)mine[index]={...sub,last:mine[index].last};
    else{if(mine.length>=10)err('Desactiva avisos en un navegador antiguo antes de añadir otro.',409);mine.push(sub);}
    return {ok:true};
   });
  },
  async status(store,who,target){const ep=endpoint(target),db=await store.read();return {active:!!db.pushTest?.subs[who]?.some(it=>it.endpoint===ep),thursdayActive:db.pushTest?.weeklyPhones?.[who]===ep,fridayActive:db.pushTest?.fridayPhones?.[who]===ep,voteActive:db.pushTest?.votePhones?.[who]===ep,matchActive:db.pushTest?.matchPhones?.[who]===ep};},
  async thursday(store,who,target,enable){
   const ep=endpoint(target);if(typeof enable!=='boolean')err('Preferencia no válida.');
   return store.modify(db=>{const p=state(db);p.weeklyPhones??={};
    if(enable){if(!p.subs[who].some(it=>it.endpoint===ep))err('Activa los avisos primero.',409);p.weeklyPhones[who]=ep;}
    else if(p.weeklyPhones[who]===ep)delete p.weeklyPhones[who];
    return {ok:true,thursdayActive:p.weeklyPhones[who]===ep};
   });
  },
  async friday(store,who,target,enable){
   const ep=endpoint(target);if(typeof enable!=='boolean')err('Preferencia no válida.');
   return store.modify(db=>{const p=state(db);p.fridayPhones??={};
    if(enable){if(!p.subs[who].some(it=>it.endpoint===ep))err('Activa los avisos primero.',409);p.fridayPhones[who]=ep;}
    else if(p.fridayPhones[who]===ep)delete p.fridayPhones[who];
    return {ok:true,fridayActive:p.fridayPhones[who]===ep};
   });
  },
  async activity(store,who,target,enable,kind){
   const ep=endpoint(target);if(typeof enable!=='boolean'||!['vote','match'].includes(kind))err('Preferencia no válida.');
   const pref=kind==='vote'?'votePhones':'matchPhones';
   return store.modify(db=>{const p=state(db);p[pref]??={};
    if(enable){if(!p.subs[who].some(it=>it.endpoint===ep))err('Activa los avisos primero.',409);p[pref][who]=ep;}
    else if(p[pref][who]===ep)delete p[pref][who];
    return {ok:true,active:p[pref][who]===ep};
   });
  },
  async remove(store,who,target){
   const ep=endpoint(target);
   return store.modify(db=>{const p=state(db),all=p.subs;all[who]=all[who].filter(it=>it.endpoint!==ep);if(p.weeklyPhones?.[who]===ep)delete p.weeklyPhones[who];for(const pref of ['fridayPhones','votePhones','matchPhones'])if(p[pref]?.[who]===ep)delete p[pref][who];return {ok:true};});
  },
  async send(store,who,target){
   const ep=endpoint(target),t=now();
   const {keys,target:sub}=await store.modify(db=>{
    const p=state(db),it=p.subs[who].find(x=>x.endpoint===ep);
    if(!it||!p.keys)err('Primero activa los avisos en este navegador.',409);
    if(it.last&&t-it.last<30000)err('Espera unos 30 segundos antes de repetir la prueba.',429);
    it.last=t;return {keys:p.keys,target:{endpoint:it.endpoint,keys:it.keys}};
   });
   if(delay>0){await new Promise(r=>setTimeout(r,delay));
    const db=await store.read();if(!db.pushTest?.subs[who]?.some(it=>it.endpoint===ep))err('La suscripción ya no está activa.',409);}
   try{
    await wp.sendNotification(sub,JSON.stringify({kind:'bico-test'}),{TTL:120,urgency:'normal',timeout:7000,vapidDetails:{subject:contact,...keys}});
   }catch(e){
    if(e.statusCode===410||e.statusCode===404){await this.remove(store,who,ep);err('Chrome retiró el permiso o caducó la suscripción. Activa los avisos de nuevo.',409);}
    err('No se pudo entregar al servicio de avisos de Chrome. Inténtalo más tarde.',502);
   }
   return {ok:true};
  }
 };
}
module.exports={subject,pushService,validSubscription:subscription};
