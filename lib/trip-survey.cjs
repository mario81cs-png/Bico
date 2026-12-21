'use strict';
const {randomUUID}=require('node:crypto');
const people=['mario','diana'];
const peer=who=>who==='mario'?'diana':'mario';
const own=(o,k)=>o&&Object.hasOwn(o,k)?o[k]:null;
const error=(message,status=400)=>{throw Object.assign(new Error(message),{status});};
const normalize=s=>s.normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
const str=(v,max)=>typeof v==='string'?v.trim().slice(0,max):'';
function input(s,max,required=false){
 if(s==null&&!required)return '';
 if(typeof s!=='string'||s.trim().length>max||(required&&s.trim().length<2))error('Revisa el texto: admite hasta '+max+' caracteres.');
 return s.trim();
}
function safeURL(s){
 if(typeof s!=='string'||!s||s.length>2048)return null;
 try{const u=new URL(s);return ['http:','https:'].includes(u.protocol)&&!u.username&&!u.password?u.href:null;}catch{return null;}
}
function userURL(s){const v=input(s,2048);if(!v)return null;return safeURL(v)||error('Escribe un enlace válido que empiece por https://.');}
function realDate(s){if(typeof s!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(s)||!Number.isFinite(Date.parse(s))||new Date(s).toISOString().slice(0,10)!==s)error('Selecciona una fecha válida.');return s;}
function empty(){return {ideas:[],picks:{mario:[],diana:[]},seen:{mario:[],diana:[]},answered:{mario:false,diana:false},drawn:[],discovery:null};}
function shared(s,db){
 const m=db?.members;
 if(m&&(!m.mario||!m.diana)){const w=m.mario?'mario':'diana';return s.answered[w]?s.ideas.filter(i=>s.picks[w].includes(i.id)):[];}
 return s.answered.mario&&s.answered.diana?s.ideas.filter(i=>s.picks.mario.includes(i.id)&&s.picks.diana.includes(i.id)):[];
}
function summary(db){
 return Object.values(db.trips||{}).map(({id,destination,start,end,cancelled})=>({id,destination,start,end,cancelled:cancelled===true})).sort((a,b)=>a.start.localeCompare(b.start)||a.destination.localeCompare(b.destination));
}
function trip(db,id){if(typeof id!=='string'||!/^viaje-\d+$/.test(id)||!own(db.trips,id))error('Ese viaje no existe.',404);return db.trips[id];}
function view(db,who,id){
 const trips=summary(db);
 if(!id)return {who,trips};
 const t=trip(db,id),s=t.survey||empty(),matches=shared(s,db);
 return {who,trips,trip:{id:t.id,destination:t.destination,start:t.start,end:t.end,cancelled:t.cancelled===true,
  ideas:s.ideas,myPicks:s.picks[who],unseen:s.answered[who]?s.ideas.filter(x=>!s.seen[who].includes(x.id)).map(x=>x.id):[],
  myAnswered:s.answered[who],peerAnswered:s.answered[peer(who)]||!!(db.members&&!db.members[peer(who)]),matches:matches.map(i=>i.id),drawn:s.drawn,discovery:s.discovery,
  legacy:[...Object.entries(t.days||{})].filter(([,d])=>d.agreed).map(([date,d])=>({date,plan:d.choices.find(x=>x.id===d.agreed)})).filter(x=>x.plan)
 }};
}
function action(db,who,b,t,rand=Math.random){
 const tr=trip(db,b.id);
 if(b.type==='cancel'){tr.cancelled=true;return;}
 if(b.type==='restore'){tr.cancelled=false;return;}
 if(tr.cancelled)error('El viaje está cancelado. Puedes recuperarlo antes de hacer cambios.',409);
 if(b.type==='dates'){
  const start=realDate(b.start),end=realDate(b.end);
  if(start>end||Date.parse(end)-Date.parse(start)>30*86400000)error('Selecciona un viaje que dure de 1 a 31 días.');
  if(tr.start===start&&tr.end===end)return;
  // Dated events no longer count as validated if the dates change; keep the manually added ideas and old diary entries.
  tr.start=start;tr.end=end;
  if(tr.survey){
   const s=tr.survey;s.discovery=null;
   s.ideas=s.ideas.map(i=>i.availability==='date_confirmed'?{...i,availability:'verify_hours',eventDate:null,description:'Revisa si el evento se celebra en las nuevas fechas.'}:i);
  }
  return;
 }
 const s=tr.survey??=empty();
 if(b.type==='idea'){
  const name=input(b.title,120,true),key=normalize(name);
  if(!key)error('Escribe un nombre para la idea.');
  if(s.ideas.some(i=>normalize(i.title)===key))error('Esa idea ya figura en este viaje.',409);
  if(s.ideas.filter(i=>i.by).length>=250)error('Ya hay 250 ideas propias en este viaje.');
  s.ideas.push({id:'own-'+randomUUID(),title:name,description:input(b.note,420),category:input(b.category||'Ideas vuestras',60),by:who,mapsUrl:userURL(b.link1),sourceUrl:userURL(b.link2),availability:'verify_hours'});
  return;
 }
 if(b.type==='answer'){
  const valid=new Set(s.ideas.map(i=>i.id));
  const picks=b.picks,seen=b.seen;
  if(!Array.isArray(picks)||!Array.isArray(seen)||picks.length>270||seen.length>270||[...picks,...seen].some(id=>!valid.has(id)))error('La lista de ideas ha cambiado. Recarga el viaje y vuelve a guardar.',409);
  const considered=new Set(seen);
  if(picks.some(id=>!considered.has(id)))error('Revisa las ideas antes de guardar.');
  s.picks[who]=[...new Set(picks)];s.seen[who]=[...considered];s.answered[who]=true;return;
 }
 if(b.type==='draw'){
  const pool=shared(s,db).filter(i=>!s.drawn.includes(i.id));
  if(!pool.length)error('No quedan más coincidencias de las que sacar una carta.',409);
  s.drawn.push(pool[Math.floor(rand()*pool.length)].id);return;
 }
 error('Acción de viaje no válida.');
}
function importIdeas(db,id,result,t,expected){
 const tr=trip(db,id);
 if(tr.cancelled||tr.start!==expected.start||tr.end!==expected.end||tr.destination!==expected.destination)error('El viaje ha cambiado. Vuelve a buscar con las fechas nuevas.',409);
 const s=tr.survey??=empty();
 const statuses=['ok','ambiguous','unavailable','not_found'];
 const status=statuses.includes(result?.status)?result.status:'unavailable';
 const candidates=(Array.isArray(result?.candidates)?result.candidates:[]).slice(0,7).map(c=>{
  const name=str(c.name||c.label||c.title,100),country=str(c.country,80),region=str(c.region||c.admin1,80);
  return {name,country,region};
 }).filter(x=>x.name);
 const loc=result?.destination;const resolved=loc?{name:str(loc.name,100),country:str(loc.country,80),region:str(loc.region||loc.admin1,80),latitude:Number.isFinite(loc.latitude)?loc.latitude:null,longitude:Number.isFinite(loc.longitude)?loc.longitude:null}:null;
 if(status==='ok')for(const i of (Array.isArray(result?.suggestions)?result.suggestions:[]).slice(0,20)){
  if(s.ideas.filter(x=>!x.by).length>=20)break;
  const title=str(i.title,120),key=normalize(title),url=safeURL(i.sourceUrl);
  if(!key||!url||s.ideas.some(x=>normalize(x.title)===key))continue;
  const maps=safeURL(i.mapsUrl);
  s.ideas.push({id:'bico-'+randomUUID(),title,description:str(i.description,420),category:str(i.category,60)||'Por descubrir',by:null,sourceUrl:url,mapsUrl:maps,sourceName:str(i.sourceName||result.source,100),availability:i.availability==='date_confirmed'?'date_confirmed':'verify_hours',eventDate:i.availability==='date_confirmed'&&/^\d{4}-\d{2}-\d{2}$/.test(i.eventDate||'')?i.eventDate:null,
   lat:Number.isFinite(i.lat)&&Math.abs(i.lat)<=90?i.lat:null,lon:Number.isFinite(i.lon)&&Math.abs(i.lon)<=180?i.lon:null});
 }
 s.discovery={status,resolved,candidates,checked:+t};
}
module.exports={trip,view,action,importIdeas,shared};
