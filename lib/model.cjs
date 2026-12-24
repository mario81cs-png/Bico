'use strict';
const agenda=require('../data/agenda.json'), catalog=require('../data/catalog.json');
const {recentTowns,townsIn,clashes}=require('./salidas.cjs');
const people={mario:'Mario',diana:'Diana'};
const other=who=>who==='mario'?'diana':'mario';
const clean=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
const slotFormat=new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Madrid',year:'numeric',month:'2-digit',day:'2-digit'});
const maps=q=>'https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(q);
const iso=d=>d.toISOString().slice(0,10);
const plus=(date,n)=>iso(new Date(Date.parse(date+'T00:00:00Z')+n*86400000));
const dow=date=>new Date(date+'T00:00:00Z').getUTCDay();
const localDate=dt=>{if(typeof dt==='string')return dt;if(typeof dt==='number')dt=new Date(dt);const p=Object.fromEntries(slotFormat.formatToParts(dt).map(x=>[x.type,x.value]));return p.year+'-'+p.month+'-'+p.day;};
// Ciclo de la carta: día de apertura (0 domingo … 6 sábado) y duración.
// «domingo»: abierta del día de apertura al domingo; «siete»: 7 días naturales.
// Sin ajuste guardado, el de siempre: jueves hasta el domingo.
const DEFAULT_CYCLE=[{since:'2000-01-01',day:4,mode:'domingo'}];
function cycles(db){const c=db?.ciclo;return Array.isArray(c)&&c.length?c:DEFAULT_CYCLE;}
function entryAt(list,date){let e=null;for(const x of list)if(x.since<=date)e=x;return e||list[0];}
function lastKey(e,date){const k=plus(date,-((dow(date)-e.day+7)%7));return k>=e.since?k:null;}
function firstKey(e,from){const d=from<e.since?e.since:from;return plus(d,(e.day-dow(d)+7)%7);}
function endOf(e,key){return e.mode==='siete'?plus(key,6):plus(key,(7-dow(key))%7);}
// Siguiente apertura estrictamente después de «date».
function nextKey(db,date){
 const list=cycles(db);let best=null;
 for(let i=0;i<list.length;i++){const e=list[i],until=list[i+1]?.since;const k=firstKey(e,plus(date,1));if(until&&k>=until)continue;if(!best||k<best)best=k;}
 return best;
}
function cycleFor(db,date){
 const list=cycles(db),e=entryAt(list,date),key=lastKey(e,date);
 if(!key){// Entre un cambio de día y la primera carta nueva: cerrado.
  const prev=list[list.indexOf(e)-1],pk=prev?lastKey(prev,plus(e.since,-1)):null;
  return {week:pk||date,end:pk?endOf(prev,pk):date,day:e.day,mode:e.mode,active:false,gap:true};
 }
 const end=endOf(e,key);return {week:key,end,day:e.day,mode:e.mode,active:date<=end};
}
// Sin db: el reloj estándar de jueves (agenda del finde, vuelos…). Con db: el ciclo de esa pareja.
function clock(dt,db){
 const date=typeof dt==='string'?dt:localDate(dt);
 const c=cycleFor(db,date);
 return {date,week:c.week,next:nextKey(db,date),end:c.end,active:c.active,day:c.day,mode:c.mode};
}
function weekendClock(dt){return clock(dt,null);}
function error(message, status=400){throw Object.assign(new Error(message),{status});}
function text(v,max,required=false){const s=typeof v==='string'?v.trim().replace(/\s+/gu,' '):'';if(s.length>max||(required&&s.length<2))error(required?'El nombre debe tener de 2 a '+max+' caracteres.':'El campo admite hasta '+max+' caracteres.');return s;}
function url(v,map=false){
 const s=text(v,2048);if(!s)return null;let u;try{u=new URL(s);}catch{error('Escribe una dirección web válida.');}
 if(!['https:','http:'].includes(u.protocol)||u.username||u.password)error('El enlace debe empezar por https:// o http://.');
 if(map&&!(u.hostname==='maps.app.goo.gl'||/^(?:maps\.)google\.(?:com|es)$/.test(u.hostname)||(/^(?:www\.)?google\.(?:com|es)$/.test(u.hostname)&&u.pathname.startsWith('/maps'))||((u.hostname==='goo.gl')&&u.pathname.startsWith('/maps/'))))error('El enlace de ubicación debe ser de Google Maps.');
 return u.href;
}
function day(s){if(typeof s!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(s))error('Selecciona una fecha válida.');const ts=Date.parse(s+'T00:00:00Z');if(!Number.isFinite(ts)||new Date(ts).toISOString().slice(0,10)!==s)error('Selecciona una fecha válida.');return s;}
function initial(){return {weeks:{},trips:{},nextTrip:1};}
function blank(){return {card:null,skipped:false,choices:[],votes:{mario:null,diana:null},agenda:{mario:[],diana:[]},agreed:null};}
function confirmed(c){return c?.agreed?c.choices.find(x=>x.id===c.agreed)||null:null;}
function slotView(c,who){
 const row=c||blank();
 return {open:!!row.card,card:row.card,skipped:row.skipped,choices:row.choices,myVote:row.votes[who],peerVoted:!!row.votes[other(who)],agreed:confirmed(row)};
}
function choiceKeys(c){
 const keys=[clean(c.name)];
 if((c.maps||c.mapQuery)&&c.name.includes(','))keys.push(clean(c.name.split(',')[0]));
 return keys.filter(Boolean);
}
function usedBefore(set,c){return choiceKeys(c).some(k=>set.has(k));}
function weeklyUsed(db){
 return new Set(Object.values(db.weeks).map(confirmed).filter(Boolean).flatMap(choiceKeys));
}
function option({name,mapQuery,web,note},i){return {id:'item-'+i,name,maps:mapQuery?maps(mapQuery):null,web:web||null,note:note||''};}
function draw(db,s,rand){
 if(s.card||s.skipped)return false;
 const used=weeklyUsed(db),cards=new Set(Object.values(db.weeks).filter(confirmed).map(x=>x.card.id));
 const avoid=recentTowns(db);
 const notRecent=c=>!clashes(townsIn(c.title,c.id.replace(/-/g,' ')),avoid);
 const fits=x=>!usedBefore(used,x)&&!clashes(townsIn(x.name,x.mapQuery),avoid);
 let available=catalog.filter(notRecent).map(c=>({...c,choices:c.choices.filter(fits)})).filter(x=>x.choices.length);
 // Si ya no quedara nada sin repetir localidad, se vuelve a la regla de siempre.
 if(!available.length)available=catalog.map(c=>({...c,choices:c.choices.filter(x=>!usedBefore(used,x))})).filter(x=>x.choices.length);
 const fresh=available.filter(x=>!cards.has(x.id));
 // Avoid drawing costly options on nearby Thursdays or repeating a recently seen card.
 const recent=Object.entries(db.weeks).filter(([,r])=>r.card).sort(([a],[b])=>b.localeCompare(a)).slice(0,4).map(([,r])=>r.card);
 const ids=new Set(recent.map(c=>c.id));
 const hadSpecial=recent.some(c=>c.special||c.category==='Escapadas');
 function preferred(group){return group.filter(c=>!ids.has(c.id)&&(!hadSpecial||!c.special));}
 const eligible=preferred(fresh),secondary=preferred(available);
 const pool=[eligible.filter(c=>c.choices.length>=4),eligible,secondary,fresh,available].find(x=>x.length)||[];
 if(!pool.length)error('No quedan planes del catálogo para esta semana.',409);
 const {choices,...card}=pool[Math.floor(rand()*pool.length)];s.card=card;s.choices=choices.slice(0,5).map(option);return true;
}
// Una persona sola decide con su voto: no espera a nadie.
function soloAgree(db,s,who){if(db.members&&!db.members[other(who)]&&s.votes[who]&&!s.agreed)s.agreed=s.votes[who];}
function baseVote(s,who,type,payload,used){
 if(s.skipped||s.agreed||!s.card)error('Esta carta no admite cambios.',409);
 if(type==='vote'){
   if(typeof payload!=='string'||!s.choices.some(x=>x.id===payload))error('Elige una de las opciones.');
   if(usedBefore(used,s.choices.find(x=>x.id===payload)))error('Ese plan ya se acordó en otra fecha.',409);
   s.votes[who]=payload;if(s.votes[other(who)]===payload)s.agreed=payload;return true;
 }
 if(type==='proposal'){
   if(!payload||typeof payload!=='object')error('Escribe una propuesta.');
   const name=text(payload.name,100,true),id=clean(name);
   if(!id)error('Escribe un nombre para el plan.');
   if(usedBefore(used,{name,maps:payload.maps})||s.choices.some(c=>choiceKeys(c).includes(id)))error('Ese plan ya figura en esta carta o en vuestro historial.',409);
   if(s.choices.length>=35)error('Ya hay bastantes propuestas en esta carta.');
   s.choices.push({id:'propuesta-'+s.choices.length,name,note:text(payload.note,180),web:url(payload.web),maps:url(payload.maps,true),by:who});
   return true;
 }
 error('Acción no válida.');
}
const {select,themes}=require('./agenda-season.cjs');
function agendaFor(db,w,slot){
 const last=new Date(Date.parse(w.week+'T00:00:00Z')+3*86400000).toISOString().slice(0,10);
 const manual=Object.hasOwn(agenda,w.week)?agenda[w.week].filter(e=>!e.lastDay||e.lastDay>=w.date):[];
 const auto=db.autoAgenda?.week===w.week?db.autoAgenda:null;
 const cleanUrl=v=>{try{const u=new URL(v);return u.hostname+u.pathname.replace(/\/$/,'');}catch{return ''; }};
 const town=e=>clean(e.place.split(' · ')[0]);
 const sharedTitle=(a,b)=>a===b||[/\bfeira doce\b/,/\b(?:feira|feria) (?:do|del) mercado social\b/,/\b(?:feria|feira) de antiguedades\b/].some(r=>r.test(a)&&r.test(b));
 const same=(m,e)=>(town(m)===town(e)&&sharedTitle(clean(m.title),clean(e.title)))||cleanUrl(m.source)===cleanUrl(e.source)||(m.id==='santiago'&&e.provider==='santiturismo'&&clean(e.title).startsWith('mercado de nadal'));
 slot??=db.weeks?.[w.week]?.agenda;
 const pinned=[...(slot?.mario||[]),...(slot?.diana||[])];
 const live=(auto?.events||[]).filter(e=>e.lastDay>=w.date);
 const curated=manual.filter(m=>pinned.includes(m.id)||!live.some(e=>pinned.includes(e.id)&&same(m,e)));
 const merged=[...curated,...live.filter(e=>!curated.some(m=>same(m,e)))];
 const events=w.active?select(merged,w.date,last,pinned):[];
 return {events,meta:{updated:auto?.updated||null,failed:auto?.failed===true,partial:auto?.partial===true,themes:w.active?themes(w.date,last):[]}};
}
function addDays(date,days){
 return new Date(Date.parse(date+'T00:00:00Z')+days*86400000).toISOString().slice(0,10);
}
function pauseForWeek(db,week,end){
 const sunday=end||addDays(week,3);
 const trip=Object.values(db.trips||{}).filter(x=>x&&x.cancelled!==true&&typeof x.start==='string'&&typeof x.end==='string'&&x.start<=x.end&&x.start<=sunday&&week<=x.end)
  .sort((a,b)=>a.start.localeCompare(b.start)||String(a.id).localeCompare(String(b.id)))[0];
 return trip?{id:trip.id,destination:trip.destination,start:trip.start,end:trip.end}:null;
}
/** Cualquier solape con un viaje pausa la carta entera de ese ciclo; nunca borra
 * votos ni historial. Pasa una fecha local (Europe/Madrid) en ISO. */
function weeklyPause(db,date){
 const c=cycleFor(db,date);return c.gap?null:pauseForWeek(db,c.week,c.end);
}
function nextOpening(db,next){
 // Salta cada ciclo que pise un viaje, también entre años.
 let pause,guard=0;
 while(next&&guard++<60&&(pause=pauseForWeek(db,next,cycleFor(db,next).end)))next=nextKey(db,pause.end);
 return next;
}
function publicState(db,who,t){
 const w=clock(t,db),wa=weekendClock(t),s=db.weeks[w.week]||blank(),{events,meta}=agendaFor(db,wa,s.agenda);
 const history=Object.entries(db.weeks).filter(([,r])=>r.agreed).sort(([a],[b])=>b.localeCompare(a)).map(([date,r])=>({date,card:r.card,plan:confirmed(r)}));
 return {week:w.week,date:w.date,next:w.next,nextOpen:nextOpening(db,w.next),active:w.active,cycle:cycleSettings(db,t),weeklyPause:w.active?weeklyPause(db,w.date):null,who,...slotView(s,who),events,agendaMeta:meta,myAgenda:s.agenda[who],matches:events.filter(e=>s.agenda.mario.includes(e.id)&&s.agenda.diana.includes(e.id)),history};
}
function weekly(db,who,type,payload,t,rand){
 const w=clock(t,db);if(!w.active)error('La carta de esta semana todavía no está abierta.',409);
 if(weeklyPause(db,w.date))error('La baraja semanal está en pausa por vuestro viaje. No se borrarán vuestros votos.',409);
 const s=db.weeks[w.week]??=(blank());
 if(type==='event'){if(s.skipped)error('Esta semana está cerrada.',409);if(!agendaFor(db,weekendClock(t),s.agenda).events.some(e=>e.id===payload))error('Actividad no válida.');const set=new Set(s.agenda[who]);set.has(payload)?set.delete(payload):set.add(payload);s.agenda[who]=[...set];return;}
 if(type==='draw'){if(s.skipped)error('Esta semana está cerrada.',409);draw(db,s,rand);return;}
 if(type==='skip'){if(s.agreed)error('Ya habéis acordado un plan.',409);s.skipped=true;return;}
 baseVote(s,who,type,payload,weeklyUsed(db));
 soloAgree(db,s,who);
}
const tripCatalog={
 madrid:[
  {name:'Un paseo por el Retiro',mapQuery:'Parque del Retiro Madrid',web:'https://www.esmadrid.com/informacion-turistica/parque-del-retiro',note:'Consulta posibles cierres por meteorología.'},
  {name:'Un paseo por Madrid Río',mapQuery:'Madrid Río Madrid',web:'https://www.esmadrid.com/informacion-turistica/madrid-rio'},
  {name:'Una visita al Prado',mapQuery:'Museo del Prado Madrid',web:'https://entradas.museodelprado.es/',note:'Comprueba apertura para el día elegido.'},
 ]
};
function tripState(db,who,id,date){
 const summary=Object.values(db.trips).map(({id,destination,start,end})=>({id,destination,start,end}));
 if(!id)return {who,trips:summary};
 const item=Object.hasOwn(db.trips,id)?db.trips[id]:null;if(!item)error('Ese viaje no existe.',404);
 date=day(date);if(date<item.start||date>item.end)error('El día debe quedar dentro de las fechas del viaje.');
 return {who,trips:summary,trip:{id,destination:item.destination,start:item.start,end:item.end,date,...slotView(item.days[date],who),history:Object.entries(item.days).filter(([,s])=>s.agreed).map(([date,s])=>({date,plan:confirmed(s)}))}};
}
function tripAct(db,who,body){
 if(body.type==='create'){
   const destination=text(body.destination,100,true),start=day(body.start),end=day(body.end);
   if(start>end||Date.parse(end)-Date.parse(start)>30*86400000)error('Selecciona un viaje que dure de 1 a 31 días.');
   if(Object.keys(db.trips).length>=100)error('Ya hay 100 viajes en vuestro historial.');
   const existing=Object.values(db.trips).find(t=>clean(t.destination)===clean(destination)&&t.start===start&&t.end===end);
   if(existing)return {id:existing.id,date:start};
   const id='viaje-'+db.nextTrip++;db.trips[id]={id,destination,start,end,days:{}};return {id,date:start};
 }
 const id=text(body.id,40,true),entry=Object.hasOwn(db.trips,id)?db.trips[id]:null;if(!entry)error('Ese viaje no existe.',404);
 const date=day(body.date);if(date<entry.start||date>entry.end)error('El día está fuera del viaje.');
 const s=entry.days[date]??=blank(),used=new Set(Object.values(entry.days).map(confirmed).filter(Boolean).flatMap(choiceKeys));
 if(body.type==='draw'){
  if(!s.card){
   s.card={id:'viaje-'+date,title:'Un plan en '+entry.destination,category:'Viajes',text:'Estas son ideas de partida, no una agenda verificada. Añadid vuestras propuestas y consultad horarios antes de ir.'};
   s.choices=(tripCatalog[clean(entry.destination)]||[]).filter(x=>!usedBefore(used,x)).map(option);
  }
 }else{baseVote(s,who,body.type,body.payload,used);soloAgree(db,s,who);}
 return {id,date};
}
const DAYS_ES=['domingo','lunes','martes','miércoles','jueves','viernes','sábado'];
const DAYS_GL=['domingo','luns','martes','mércores','xoves','venres','sábado'];
// Lo que ve la pareja: ajuste actual y, si lo hay, el que entra más adelante.
function cycleSettings(db,t){
 const date=typeof t==='string'?t:localDate(t),list=cycles(db),now=entryAt(list,date),later=list.find(x=>x.since>date)||null;
 const pick=e=>({day:e.day,mode:e.mode,dayName:DAYS_ES[e.day],dayGl:DAYS_GL[e.day]});
 return {...pick(now),pending:later?{...pick(later),firstOpen:firstKey(later,later.since)}:null};
}
// Cambiar el ciclo. Si la carta actual ya está en marcha, el cambio entra cuando acabe.
function setCycle(db,body,t){
 const day=Number(body?.day),mode=body?.mode;
 if(!Number.isInteger(day)||day<0||day>6)error('Elige un día de la semana.');
 if(!['domingo','siete'].includes(mode))error('Elige cuánto dura la carta.');
 const date=localDate(t),list=cycles(db).filter(x=>x.since<=date),cur=cycleFor(db,date);
 const row=db.weeks?.[cur.week],started=!cur.gap&&cur.active&&!!(row&&(row.card||row.skipped));
 const since=started?plus(cur.end,1):date,last=entryAt(list,date);
 if(last.day===day&&last.mode===mode){db.ciclo=list;return cycleSettings(db,t);}
 db.ciclo=[...list.filter(x=>x.since<since),{since,day,mode}];
 return cycleSettings(db,t);
}
module.exports={DAYS_ES,DAYS_GL,cycleSettings,setCycle,weekendClock,cycleFor,nextKey,clock,initial,weeklyPause,weekly,publicState,tripState,tripAct};
