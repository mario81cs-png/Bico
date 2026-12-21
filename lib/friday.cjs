'use strict';
const {clock,weeklyPause,DAYS_GL}=require('./model.cjs');
const {validSubscription}=require('./push.cjs');
const copy=require('../data/avisos-bico.json');
const hours=['10','18','21'];
const fmt=new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Madrid',weekday:'short',hour:'2-digit',hourCycle:'h23'});
const other=who=>who==='mario'?'diana':'mario';
// El recadito va el día siguiente a la apertura, si la carta sigue abierta.
function hourOf(now){return Object.fromEntries(fmt.formatToParts(now).map(x=>[x.type,x.value])).hour;}
function reminderHour(now){return hours.includes(hourOf(now));}
function slot(now,db=null){
 const p={hour:hourOf(now)},index=hours.indexOf(p.hour);if(index===-1)return null;
 const w=clock(now,db),after=new Date(Date.parse(w.week+'T00:00:00Z')+86400000).toISOString().slice(0,10);
 return w.active&&w.date===after?{week:w.week,index,hour:p.hour,day:DAYS_GL[new Date(after+'T00:00:00Z').getUTCDay()]}:null;
}
function nextCopy(db,role,index){
 const cursor=db.fridayCopy??={mario:[0,0,0],diana:[0,0,0]};cursor[role]??=[0,0,0];
 // Las frases con género (rapaza/rapaz...) solo para la pareja original; el resto, frases neutras.
 const list=db.members&&!db.legacyCopy?copy[index].filter(s=>!/\{\{(?:rapaza_rapaz|meniña_meniño|mociña_mociño)\}\}/.test(s)):copy[index];
 const start=(cursor[role][index]||0)%list.length,d=role==='diana';
 cursor[role][index]=(start+1)%list.length;
 const otherName=db.members?.[other(role)]||(d?'Mario':'Diana');
 return list[start].replaceAll('{{outra_persoa}}',otherName).replaceAll('{{rapaza_rapaz}}',d?'rapaza':'rapaz').replaceAll('{{meniña_meniño}}',d?'meniña':'meniño').replaceAll('{{mociña_mociño}}',d?'mociña':'mociño');
}
function targetRole(s){
 if(!s||!s.card||s.skipped||s.agreed)return null;
 const {mario,diana}=s.votes;
 return !!mario===!!diana?null:mario?'diana':'mario';
}
async function runFriday({store,webpush,contact,now=new Date(),log=console}){
 if(!reminderHour(now)||!contact)return {sent:0};
 const timeslot=slot(now,await store.read());if(!timeslot)return {sent:0};
 const {week,index,hour,day}=timeslot,localDate=clock(now).date;
 const job=await store.modify(db=>{
  if(slot(now,db)?.week!==week)return null;
  const role=targetRole(db.weeks[week]),p=db.pushTest;
  if(!role||!p?.keys||weeklyPause(db,localDate)||db.friday?.week>week)return null;
  const ep=p.fridayPhones?.[role],sub=p.subs[role]?.find(x=>x.endpoint===ep);
  if(!sub)return null;
  if(db.friday?.week!==week)db.friday={week,attempted:{}};
  const claim=hour+':'+role;
  if(db.friday.attempted[claim])return null;
  let target;try{target=validSubscription(sub);}catch{return null;}
  db.friday.attempted[claim]=true;
  return {role,target,body:nextCopy(db,role,index),keys:p.keys};
 });
 if(!job)return {sent:0};
 // Recheck after the claim in case a new vote, a skip, or a preference change just landed.
 const fresh=await store.read();
 if(weeklyPause(fresh,localDate)||targetRole(fresh.weeks[week])!==job.role||fresh.pushTest?.fridayPhones?.[job.role]!==job.target.endpoint)return {sent:0};
 try{
  await webpush.sendNotification(job.target,JSON.stringify({kind:'bico-friday',day,body:job.body}),{TTL:600,urgency:'normal',timeout:7000,vapidDetails:{subject:contact,...job.keys}});
  return {sent:1};
 }catch(e){
  if([404,410].includes(e.statusCode))try{await store.modify(db=>{
   const p=db.pushTest;if(!p)return;
   p.subs[job.role]=p.subs[job.role].filter(it=>it.endpoint!==job.target.endpoint);
   for(const pref of ['weeklyPhones','fridayPhones','votePhones','matchPhones'])if(p[pref]?.[job.role]===job.target.endpoint)delete p[pref][job.role];
  });}catch{}
  log.warn('Bico: el servicio de Chrome no confirmó el aviso del viernes.');
  return {sent:0};
 }
}
module.exports={reminderHour,slot,nextCopy,targetRole,runFriday};
