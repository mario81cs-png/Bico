'use strict';
const {randomUUID}=require('node:crypto');
const {clock}=require('./model.cjs');
const {album}=require('./diario-album.cjs');
const {view:recuerdosView}=require('./diario-recuerdos.cjs');
const {shared:tripMatches}=require('./trip-survey.cjs');
const towns=require('../data/diario-lugares.json');
const people=['mario','diana'];
// Categorías de la baraja que se hacen en casa: el diario las etiqueta «En casa» por defecto.
const HOME=new Set(['Cocina internacional en casa','Planes en casa']);
const whereOf=category=>HOME.has(category)?'casa':'fuera';
const own=(o,k)=>o&&Object.hasOwn(o,k)?o[k]:null;
const pairs=o=>Object.entries(o||{});
function problem(message,status=400){throw Object.assign(new Error(message),{status});}
function value(v,max){if(v==null)return '';if(typeof v!=='string'||v.trim().length>max)problem('Revisa la longitud de los campos.');return v.trim();}
const norm=s=>s.normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase().trim().replace(/\s+/g,' ');
const publicURL=s=>{try{const u=new URL(s);return ['https:','http:'].includes(u.protocol)&&!u.username&&!u.password?u.href:null;}catch{return null;}};
const point=(lat,lng)=>Number.isFinite(lat)&&Number.isFinite(lng)&&Math.abs(lat)<=90&&Math.abs(lng)<=180;
function date(v){if(typeof v!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(v)||!Number.isFinite(Date.parse(v))||new Date(v).toISOString().slice(0,10)!==v)problem('Selecciona una fecha válida.');return v;}
function glimpsed(db,view){const rows=own(db.diario?.weeks,view.week)?.events;return view.active&&Object.keys(rows||{}).length<200&&view.events.some(e=>!own(rows,e.id));}
function tracking(db,week){
 const d=db.diario??={weeks:{},entries:{}};
 return d.weeks[week]??={events:{},firstVotes:{},opened:null,tracked:true};
}
function snapshot(db,view){
 if(!glimpsed(db,view))return;
 const rec=tracking(db,view.week);
 for(const e of view.events){
  if(Object.keys(rec.events).length>=200)break;
  if(!own(rec.events,e.id))Object.defineProperty(rec.events,e.id,{enumerable:true,configurable:true,value:{id:e.id,title:e.title,place:e.place,source:publicURL(e.source),provider:e.provider||null,start:e.day||e.start||e.firstDay||null,end:e.lastDay||null,category:e.category||'Agenda'}});
 }
}
function record(db,view,before,who,type,t){
 snapshot(db,view);
 if(type==='draw'&&!before.open&&view.open){const r=tracking(db,view.week);r.opened={who,time:+t};r.fromDraw=true;}
 if(type==='vote'&&!before.myVote){const r=tracking(db,view.week);r.firstVotes[who]??={id:view.myVote,time:+t};r.firstVoter??=who;}
}
function catalogue(db){
 const out=new Map();
 for(const [w,s] of pairs(db.weeks)){
  const choice=s.agreed&&s.choices.find(x=>x.id===s.agreed);
  if(choice)out.set('w:'+w,{title:choice.name,date:w,category:s.card?.category||'Baraja',where:whereOf(s.card?.category),web:publicURL(choice.web),maps:publicURL(choice.maps)});
 }
 for(const [w,r] of pairs(db.diario?.weeks)){
  const s=own(db.weeks,w);
  for(const [id,e] of pairs(r.events))out.set('e:'+w+':'+id,{title:e.title,date:e.start||w,week:w,category:e.category,place:e.place,web:e.source,event:true,end:e.end||null,shared:people.every(p=>s?.agenda?.[p]?.includes(id))});
 }
 for(const [id,tr] of pairs(db.trips)){
  if(tr.survey){
   const keep=new Set([...tripMatches(tr.survey).map(i=>i.id),...(tr.survey.drawn||[])]);
   for(const i of tr.survey.ideas){
    const ref='v:'+id+':'+i.id;
    if(keep.has(i.id)||Object.values(db.diario?.entries||{}).some(e=>e.ref===ref))out.set(ref,{title:i.title,date:i.eventDate||tr.start,category:i.category,place:tr.destination,web:publicURL(i.sourceUrl),maps:publicURL(i.mapsUrl),lat:i.lat,lng:i.lon});
   }
  }
  for(const [day,s] of pairs(tr.days)){
   const choice=s.agreed&&s.choices.find(x=>x.id===s.agreed);
   if(choice)out.set('t:'+id+':'+day,{title:choice.name,date:day,category:'Viajes',place:tr.destination,web:publicURL(choice.web),maps:publicURL(choice.maps)});
  }
 }
 return out;
}
// Coordenadas dentro de un enlace de Google Maps: primero el sitio (!3d…!4d…), luego ?q=/query= y por último la vista (@lat,lng).
function coordsIn(text){
 if(!text)return null;let s=String(text);try{s=decodeURIComponent(s);}catch{}
 const n='(-?\\d{1,3}(?:\\.\\d+)?)';
 const m=s.match(new RegExp('!3d'+n+'!4d'+n))||s.match(new RegExp('[?&](?:query|q|ll|center|destination)='+n+'\\s*,\\s*'+n+'(?:[&#]|$)'))||s.match(new RegExp('/@'+n+','+n+'(?:,|$)'));
 return m&&point(+m[1],+m[2])?{lat:+m[1],lng:+m[2],precision:'exacta'}:null;
}
function exactFromMap(maps,resolved){
 if(!maps)return null;
 return coordsIn(maps)||coordsIn(resolved);
}
const shortMaps=s=>{try{const u=new URL(s);return u.protocol==='https:'&&(u.hostname==='maps.app.goo.gl'||(u.hostname==='goo.gl'&&u.pathname.startsWith('/maps/')));}catch{return false;}};
const googleHost=h=>/^(?:[a-z0-9-]+\.)*google\.(?:com|es|fr|pt|de|it|co\.uk|com\.tr)$/.test(h)||h==='maps.app.goo.gl'||h==='goo.gl';
// Los enlaces cortos (maps.app.goo.gl) no llevan coordenadas: se abren una vez, sin seguir a dominios ajenos a Google.
// Se llama fuera de la transacción de MySQL.
// Coordenadas dentro del HTML de Google Maps (enlaces compartidos desde el móvil: ?q=nombre&ftid=…, sin coordenadas en la URL).
function coordsInPage(html){
 const n='(-?\\d{1,3}\\.\\d+)';
 const m=html.match(new RegExp('center=' +n+'(?:%2C|,)'+n))||html.match(new RegExp('markers=' +n+'(?:%2C|,)'+n))||html.match(new RegExp('/@'+n+','+n+','));
 if(m&&point(+m[1],+m[2]))return {lat:+m[1],lng:+m[2]};
 const st=html.match(new RegExp('APP_INITIALIZATION_STATE=\\[\\[\\[-?\\d+(?:\\.\\d+)?,'+n+','+n+'\\]'));
 return st&&point(+st[2],+st[1])?{lat:+st[2],lng:+st[1]}:null;
}
// Los enlaces cortos (maps.app.goo.gl) se abren una vez, solo hacia dominios de Google y fuera de la transacción de MySQL.
// Devuelve una URL con coordenadas si las encuentra o, si no, la URL larga final (para deducir al menos la localidad).
// Google ya no pone coordenadas en los enlaces «Compartir» ni en su página: se busca la dirección del sitio en OpenStreetMap (Nominatim).
function placeText(url){
 let u;try{u=new URL(url);}catch{return null;}
 const m=u.pathname.match(/\/maps\/place\/([^/]+)/);if(!m)return null;
 let t=m[1].replace(/\+/g,' ');try{t=decodeURIComponent(t);}catch{}
 t=t.replace(/\s+/g,' ').trim();return t&&t.length<=300&&!coordsIn(t)?t:null;
}
async function geocode(text,{fetchImpl=fetch,timeout=5000}={}){
 const parts=text.split(',').map(x=>x.trim()).filter(Boolean);
 const tries=[text];if(parts.length>2)tries.push(parts.slice(1).join(', '));
 for(const q of tries){
  let res;try{res=await fetchImpl('https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&q='+encodeURIComponent(q),{signal:AbortSignal.timeout(timeout),headers:{'user-agent':'Bico/1.20 (app privada; diario)','accept-language':'es'}});}catch{return null;}
  if(!res||!res.ok)return null;
  let list;try{list=await res.json();}catch{return null;}
  const r=Array.isArray(list)&&list[0];
  if(r&&point(+r.lat,+r.lon))return {lat:+(+r.lat).toFixed(6),lng:+(+r.lon).toFixed(6)};
 }
 return null;
}
async function resolveMaps(link,opts={}){
 const found=await followMaps(link,opts);
 if(!found||coordsIn(found))return found;
 const text=found.split(' ').map(placeText).find(Boolean);
 const c=text&&await geocode(text,opts);
 return c?'https://www.google.com/maps/@'+c.lat+','+c.lng+',17z '+found:found;
}
async function followMaps(link,{fetchImpl=fetch,hops=6,timeout=5000}={}){
 if(!shortMaps(link))return null;
 const headers={'user-agent':'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36','accept-language':'es-ES,es;q=0.9','cookie':'CONSENT=YES+cb; SOCS=CAI'};
 let url=link;const trail=[];const done=()=>trail.length?trail.join(' '):null;
 for(let i=0;i<hops;i++){
  let res;try{res=await fetchImpl(url,{redirect:'manual',signal:AbortSignal.timeout(timeout),headers});}catch{return done();}
  const next=res.headers.get('location');
  if(!next){
   if(url===link||!(res.status>=200&&res.status<300)||typeof res.text!=='function')return done();
   let html='';try{html=(await res.text()).slice(0,3000000);}catch{return done();}
   const c=coordsInPage(html);return c?'https://www.google.com/maps/@'+c.lat+','+c.lng+',17z':done();
  }
  let u;try{u=new URL(next,url);}catch{return done();}
  if(u.protocol!=='https:'||!googleHost(u.hostname))return done();
  if(coordsIn(u.href))return u.href;
  // La página de consentimiento lleva el destino en «continue».
  const cont=u.hostname==='consent.google.com'&&u.searchParams.get('continue');
  if(cont){try{const c=new URL(cont);if(c.protocol==='https:'&&googleHost(c.hostname)){url=c.href;trail.push(c.href);continue;}}catch{}return done();}
  url=u.href;trail.push(u.href);
 }
 return done();
}
// Si no hay coordenadas, busca una localidad conocida en el texto del enlace (p. ej. «Hotel Plaza, A Coruña»).
function townInLink(text){
 if(!text)return null;let s=String(text).replace(/\+/g,' ');try{s=decodeURIComponent(s);}catch{}
 const clean=v=>' '+norm(v).replace(/[^a-z0-9ñ]+/g,' ').trim()+' ';
 const find=hay=>{let best=null;
  for(const [name,lat,lng,aliases] of towns)for(const n of [name,...(aliases||[])]){
   const k=clean(n);if(!k.trim())continue;const at=hay.lastIndexOf(k);
   // En una dirección la localidad va al final («Rúa Santiago Rey…, 15001 A Coruña»): gana la última coincidencia.
   if(at>=0&&(!best||at>best.at||(at===best.at&&k.length>best.k.length)))best={at,k,pin:{lat,lng,precision:'localidad'}};
  }
  return best?.pin||null;};
 // Lo que sigue al código postal es la localidad.
 for(const m of [...s.matchAll(/\b\d{5}\s+([^,&\n]+)/g)].reverse()){const p=find(clean(m[1]));if(p)return p;}
 return find(clean(s));
}
function savedLink(value,map=false){
 if(value==='')return '';
 const clean=publicURL(value);
 if(!clean||clean.length>2048)problem('Escribe un enlace web válido.');
 const u=new URL(clean);
 if(map&&!(u.hostname==='maps.app.goo.gl'||/^(?:maps\.)google\.(?:com|es|fr|pt|de|it|co\.uk|com\.tr)$/.test(u.hostname)||(/^(?:www\.)?google\.(?:com|es|fr|pt|de|it|co\.uk|com\.tr)$/.test(u.hostname)&&/^\/maps(?:\/|$)/.test(u.pathname))||(u.hostname==='goo.gl'&&u.pathname.startsWith('/maps/'))))problem('Pega un enlace de Google Maps.');
 return clean;
}
function suggested(row){
 if(point(row.lat,row.lng))return {lat:row.lat,lng:row.lng,precision:'exacta'};
 if(row.maps){
  const c=coordsIn(row.maps);if(c)return c;
  const u=new URL(row.maps),q=u.searchParams.get('query')||u.searchParams.get('q')||'';
  const m=q.match(/^(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)$/)||u.pathname.match(/!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/);
  if(m&&point(+m[1],+m[2]))return {lat:+m[1],lng:+m[2],precision:'exacta'};
 }
 const label=norm((row.place||'').split(' · ')[0]);
 const fromURL=row.maps?norm(new URL(row.maps).searchParams.get('query')||''):'';
 const best=towns.find(([name,lat,lng,aliases])=>[name,...(aliases||[])].some(n=>norm(n)===label||(fromURL&&new RegExp('(?:^|[^a-z])'+norm(n).replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'(?:$|[^a-z])').test(fromURL))));
 return best?{lat:best[1],lng:best[2],place:best[0],precision:'localidad'}:null;
}
function view(db,who,t){
 const w=clock(t,db),all=catalogue(db),records=db.diario?.weeks||{},ids=Object.keys({...db.weeks,...records}).sort().reverse();
 const entries=pairs(db.diario?.entries).map(([id,e])=>({id,...e,where:e.where||whereOf(e.category),...album(e,id),recollections:recuerdosView(e,db),source:e.ref?all.get(e.ref)||null:null})).sort((a,b)=>b.date.localeCompare(a.date)||a.title.localeCompare(b.title));
 const entryIds=new Map(entries.filter(e=>e.ref).map(e=>[e.ref,e.id]));
 const weeks=ids.map(week=>{
  const s=own(db.weeks,week),rec=own(records,week),open=w.active&&w.week===week,locked=!open;
  const votes=people.filter(p=>s?.votes?.[p]).length,first=rec?.firstVotes||{};
  const agreement=s?.agreed?(s.choices.find(x=>x.id===s.agreed)?.name||null):null;
  const firstMatch=locked&&first.mario&&first.diana?first.mario.id===first.diana.id:null;
  const weekEvents=pairs(rec?.events).map(([id,e])=>({id,title:e.title,place:e.place,category:e.category,web:e.source,start:e.start,end:e.end,shared:people.every(p=>s?.agenda?.[p]?.includes(id)),ref:'e:'+week+':'+id}));
  return {week,open,card:s?.card?{title:s.card.title,category:s.card.category}:null,
   choices:(s?.choices||[]).map(x=>({name:x.name,by:x.by||null,web:publicURL(x.web),maps:publicURL(x.maps)})),
   outcome:agreement?'acordado':s?.skipped?'pasasteis':open?'abierto':votes===2?'sin coincidencia':votes===1?'quedó un voto':'sin votos',
   agreement,firstMatch,opened:locked?rec?.opened?.who||null:null,firstVoter:locked?rec?.firstVoter||null:null,
   bothVoted:locked?votes===2:null,
   delay:locked&&first.mario&&first.diana?Math.round(Math.abs(first.mario.time-first.diana.time)/60000):null,
   events:weekEvents,ref:agreement?'w:'+week:null};
 });
 const totals=[];
 // Only aggregate closed weekends; never export a person's option or a per-week profile breakdown.
 for(const row of weeks.filter(x=>!x.open&&x.card)){
  const s=db.weeks[row.week],r=own(records,row.week);
  totals.push({week:row.week,category:row.card.category,drawnBy:row.opened,firstVoter:row.firstVoter,
   mario:!!s.votes.mario,diana:!!s.votes.diana,marioAgenda:r?Object.values(r.events).reduce((a,e)=>{if(s.agenda.mario.includes(e.id))a[e.category]=(a[e.category]||0)+1;return a;},Object.create(null)):null,
   dianaAgenda:r?Object.values(r.events).reduce((a,e)=>{if(s.agenda.diana.includes(e.id))a[e.category]=(a[e.category]||0)+1;return a;},Object.create(null)):null});
 }
 // Aggregate into fixed periods server-side so the browser cannot inspect per-week private favourites.
 const periods={};for(const days of [30,90,0]){
  const since=days?new Date(Date.parse(w.date)-days*86400000).toISOString().slice(0,10):'';
  const group={mario:{votes:0,opened:0,first:0,cards:{},agenda:{}},diana:{votes:0,opened:0,first:0,cards:{},agenda:{}}};
  for(const x of totals.filter(x=>x.week>=since)){
   for(const p of people){const g=group[p];if(x[p]){g.votes++;g.cards[x.category]=(g.cards[x.category]||0)+1;}
    if(x.drawnBy===p)g.opened++;if(x.firstVoter===p)g.first++;
    for(const [k,v] of pairs(x[p+'Agenda'])){if(['__proto__','constructor','prototype'].includes(k))continue;g.agenda[k]=(g.agenda[k]||0)+v;}
   }
  }
  // Also count marked events in closed weeks in which no letter was opened.
  for(const row of weeks.filter(x=>!x.open&&!x.card&&x.week>=since)){
   const s=own(db.weeks,row.week);if(!s)continue;
   for(const event of row.events)for(const p of people)if(s.agenda[p].includes(event.id)&&!['__proto__','constructor','prototype'].includes(event.category)){
    const tags=group[p].agenda;tags[event.category]=(tags[event.category]||0)+1;
   }
  }
  periods[days]=group;
 }
 // Planes acordados en la baraja que todavía no tienen entrada: «Por marcar».
 const toMark=weeks.filter(x=>x.ref&&!entryIds.has(x.ref)).map(x=>{const item=all.get(x.ref);return {ref:x.ref,week:x.week,title:item.title,category:item.category,where:item.where,web:item.web||null,maps:item.maps||null,open:x.open};});
 const sources=Array.from(all,([ref,item])=>({...item,ref,suggested:suggested(item),entry:entryIds.get(ref)||null})).reverse();
 return {who,asOf:w.date,weeks,entries,toMark,sources,periods,places:towns,home:db.diario?.home?{lat:db.diario.home.lat,lng:db.diario.home.lng}:null};
}
function mutate(db,b,t,{resolvedMaps=null}={}){
 const d=db.diario??={weeks:{},entries:{}};
 const id=value(b.id,60),old=id?own(d.entries,id):null;
 if(id&&!old)problem('Ese plan ya no está en el diario.',404);
 if(b.type==='remove'){if(!old)problem('Ese plan no existe.',404);delete d.entries[id];return id;}
 // Ubicación de casa: se guarda una vez y se reutiliza en los planes «En casa».
 if(b.type==='home'){
  if(b.lat===null||b.lat===''){delete d.home;return null;}
  const lat=+b.lat,lng=+b.lng;if(!point(lat,lng))problem('Coordenadas de casa no válidas.');
  d.home={lat:+lat.toFixed(7),lng:+lng.toFixed(7)};return null;
 }
 if(b.type!=='save')problem('Acción no válida.');
 const ref=value(b.ref,300)||null,row=ref?catalogue(db).get(ref):null;
 if(ref&&!row)problem('Ese plan no está en vuestro diario.',404);
 if(old&&ref!==old.ref)problem('No se puede cambiar el origen de la entrada.');
 if(!id&&ref&&Object.values(d.entries).some(e=>e.ref===ref))problem('Este plan ya está en el diario. Recarga para editarlo.',409);
 if(!id&&Object.keys(d.entries).length>=1500)problem('El diario admite hasta 1.500 planes.');
 const title=value(b.title,120)||row?.title;if(!title)problem('Ponle un nombre al plan.');
 const status=b.status;if(!['done','pending','dropped'].includes(status))problem('Selecciona un estado.');
 const day=date(b.date);if(status==='done'&&day>clock(t).date)problem('La fecha de una visita hecha no puede estar en el futuro.');
 const lat=b.lat,lng=b.lng;let pin=null;
 if(lat!=null||lng!=null){if(!point(lat,lng))problem('Introduce una latitud y una longitud válidas.');pin={lat:Math.round(lat*1e6)/1e6,lng:Math.round(lng*1e6)/1e6,precision:b.precision==='localidad'?'localidad':'exacta'};}
 if(!['','casa','fuera'].includes(b.where??''))problem('Indica si fue en casa o fuera.');
 const where=b.where||old?.where||(row?row.where||'fuera':whereOf(value(b.category,65)));
 if(!['','yes','once','no'].includes(b.repeat??'')||!['','rain','soldout','distance','price','mood','other'].includes(b.reason??''))problem('Revisa los valores elegidos.');
 const outId=id||randomUUID(),maps=Object.hasOwn(b,'maps')?savedLink(value(b.maps,2048),true):old?.maps,web=Object.hasOwn(b,'web')?savedLink(value(b.web,2048)):old?.web;
 if(maps&&b.findPin===true&&(!pin||pin.precision==='localidad'||maps!==old?.maps))pin=exactFromMap(maps,resolvedMaps)||(pin&&pin.precision!=='localidad'?pin:null)||townInLink(resolvedMaps)||townInLink(maps)||pin;
 d.entries[outId]={ref,title,date:day,category:value(b.category,65)||row?.category||'Otro',where,status,place:value(b.place,150),note:value(b.note,700),repeat:b.repeat||'',reason:b.reason||'',pin,
  ...(maps!==undefined?{maps}:{}),...(web!==undefined?{web}:{}),...(old?.cover?{cover:old.cover}:{}),...(Array.isArray(old?.photos)?{photos:old.photos,coverId:old.coverId}:{}),...(old?.recollections?{recollections:old.recollections}:{})};
 return outId;
}
module.exports={glimpsed,snapshot,record,view,mutate,suggested,coordsIn,resolveMaps,shortMaps,townInLink};
