'use strict';
const phrases=require('../data/avisos-xoves.json');
const {clock,weeklyPause,DAYS_GL}=require('./model.cjs');const dow=d=>new Date(d+'T00:00:00Z').getUTCDay(),{subject,validSubscription}=require('./push.cjs');
const fmt=new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Madrid',hour:'2-digit',weekday:'short',hourCycle:'h23'});
const people=['mario','diana'];
// A las 9:00 del día en que se abre la carta de esa pareja (sin db: hora en punto de las 9).
function atNine(now){return Object.fromEntries(fmt.formatToParts(now).map(p=>[p.type,p.value])).hour==='09';}
function slot(now,db=null){
 if(!atNine(now))return null;
 const w=clock(now,db);return w.active&&w.week===w.date?w.week:null;
}
function phrase(week){
 const n=Math.floor((Date.parse(week+'T00:00:00Z')-Date.UTC(2026,11,10))/(7*86400000));
 return phrases[((n%phrases.length)+phrases.length)%phrases.length];
}
async function runThursday({store,agenda,webpush,contact,now=new Date(),log=console}){
 if(!atNine(now))return {sent:0};
 const localDate=clock(now).date;
 // La agenda del finde (común) va con el reloj estándar de jueves.
 if(agenda&&clock(now).active&&clock(now).week===localDate)try{await agenda.refresh(store,clock(now),now);}catch{}
 if(!contact)return {sent:0};
 const first=await store.read(),week=slot(now,first);if(!week)return {sent:0};
 const eligible=people.some(who=>first.pushTest?.weeklyPhones?.[who]&&(first.thursday?.week!==week||!first.thursday.deliveries?.[who]));
 if(!eligible||weeklyPause(first,localDate)||first.weeks[week]?.skipped||first.weeks[week]?.agreed)return {sent:0};
 const attempts=await store.modify(db=>{
  const p=db.pushTest,d=db.weeks[week];
  if(!p?.keys||weeklyPause(db,localDate)||d?.skipped||d?.agreed)return [];
  if(db.thursday?.week>week)return [];
  if(db.thursday?.week!==week)db.thursday={week,deliveries:{}};
  const bag=db.thursday.deliveries;
  return people.flatMap(who=>{
   if(bag[who])return [];
   const ep=p.weeklyPhones?.[who],sub=p.subs[who]?.find(it=>it.endpoint===ep);
   if(!sub)return [];
   let target;try{target=validSubscription(sub);}catch{return [];}
   bag[who]={at:+now,status:'claimed'};
   return [{who,target,keys:p.keys}];
  });
 });
 const results=await Promise.all(attempts.map(async ({who,target,keys})=>{
  let status='error',expired=false;
  try{
   const fresh=await store.read(),d=fresh.weeks[week];
   if(weeklyPause(fresh,localDate)||d?.agreed||d?.skipped||fresh.pushTest?.weeklyPhones?.[who]!==target.endpoint)status='cancelled';
   else{
    await webpush.sendNotification(target,JSON.stringify({kind:'bico-thursday',day:DAYS_GL[dow(week)],body:phrase(week)}),{TTL:1800,urgency:'normal',timeout:7000,vapidDetails:{subject:contact,...keys}});
    status='sent';
   }
  }catch(e){expired=[404,410].includes(e.statusCode);log.warn('Bico: aviso semanal no aceptado'+(expired?' (suscripción caducada).':'.'));}
  await store.modify(db=>{
   if(db.thursday?.week===week)db.thursday.deliveries[who].status=status;
   if(expired&&db.pushTest?.weeklyPhones?.[who]===target.endpoint)delete db.pushTest.weeklyPhones[who];
   if(expired&&db.pushTest?.subs[who])db.pushTest.subs[who]=db.pushTest.subs[who].filter(it=>it.endpoint!==target.endpoint);
  });
  return status==='sent';
 }));
 return {sent:results.filter(Boolean).length};
}
module.exports={atNine,slot,phrase,runThursday,subject};
