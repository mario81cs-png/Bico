'use strict';
const {createHash}=require('node:crypto');
const {clean,norm,ymd,event,link,request}=require('./agenda-local.cjs');
const adjustments=require('../data/agenda-ajustes.json');
const DAY=86400000;
const id=s=>createHash('sha256').update(s).digest('hex').slice(0,16);
const add=(ymd,n)=>new Date(Date.parse(ymd+'T00:00:00Z')+n*DAY).toISOString().slice(0,10);
const stamp=/^(\d{4})-(\d{2})-(\d{2})(?:\s|T|$)/;
function iso(v){const m=typeof v==='string'&&stamp.exec(v);return m?ymd(m[1],+m[2],+m[3]):null;}
const focus=/\b(feiras?|ferias?|festas?|fiestas?|mercados?|mercadillos?|artesan\w*|gastronom\w*|tape\w*|pinchos?|marisco|pulpo|polbo|degustacion|visitas? guiadas?|roteir\w*|portas abertas|puertas abiertas|patrimonio|museos?|exposici\w*|concurso de tapas|obradoiro floral|taller floral)\b/;
const variety=/\b(teatro|cine|film|proxecci[oó]n|documental|tribut[oae]|versiones|charla|emprendemento)\b/;
const food=/\b(gastronom\w*|tape\w*|pinchos?|tapas?|marisco|pulpo|polbo|catas?|degustacion|doce)\b/;
const access=/\b(cancelad\w*|suspendid\w*|aprazad\w*|aplazad\w*|prazas esgotadas|plazas agotadas|sen prazas|sin plazas|aforo completo|solo para empadronad\w*|para personas empadronadas|obrigatoriamente empadronad\w*)\b/;
const exclusive=/\b(inscrici[oó]n aberta|prazos de inscrici[oó]n|gimnasia|iniciacion a la informatica|iniciacion a informatica|futbol|baloncesto|trail|reunion|convocatoria de postos|convocatoria de plazas|premios do concurso|obra en obras)\b/;
const towns=['A Coruña','Coruña','Betanzos','Pontedeume','Carballo','Carral','Oleiros','Sada','Arteixo','Cambre','Culleredo','Bergondo','Miño','Cabanas','Ares','Mugardos','Ferrol','Narón','Fene','Cedeira','Abegondo','Coirós','Oza-Cesuras','A Laracha','Cerceda','Santiago de Compostela','Santiago','Laxe','Vimianzo','Muxía','Malpica','Ortigueira','Lugo'];
const recognized=new Map(towns.map(t=>[norm(t),t]));
const dst={pontedeume:{origin:'https://www.pontedeume.gal',town:'Pontedeume',distance:3},novasbetanzos:{origin:'https://novas.betanzos.es',town:'Betanzos',distance:2},tastegalicia:{origin:'https://tastegalicia.com',distance:6}};
function localTown(venue,body){
 const city=clean(typeof venue?.city==='string'?venue.city:'');
 if(city)return recognized.get(norm(city))||null;
 // Explicit venue phrase only; don't infer a town from the whole description.
 const first=norm(body).slice(0,850);
 for(const [k,t] of [...recognized].sort((a,b)=>b[0].length-a[0].length)){
  const s=k.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
  if(new RegExp(String.raw`(?:\blugar\s*[.:]\s*[^.;]{0,80}|\bsesion[^.;]{0,80}(?:\ben la|\bna) [^.;]{0,60})\b`+s+String.raw`(?:\b|$)`).test(first))return t==='Coruña'?'A Coruña':t;
 }
 return null;
}
function timeline(body,start,end,from,to){
 let a=start<from?from:start,b=end>to?to:end;
 if(a>b)return null;
 const n=norm(body);
 if(start!==end&&/\b(?:de (?:martes|luns|lunes) a s[aá]bado|de (?:martes|luns|lunes) a sabado|domingos? (?:cerrad\w*|pechad\w*))\b/.test(n)){
  while(a<=b&&[0,1].includes(new Date(a+'T12:00:00Z').getUTCDay()))a=add(a,1);
  while(a<=b&&[0,1].includes(new Date(b+'T12:00:00Z').getUTCDay()))b=add(b,-1);
 }
 return a<=b?[a,b]:null;
}
function tribeRows(source,data,from,to){
 const config=dst[source];
 if(!config||!Array.isArray(data?.events))throw Error('Formato de agenda no reconocido');
 const out=[];
 for(const raw of data.events){
  if(!raw||!/^[0-9]+$/.test(String(raw.id))||(raw.status&&raw.status!=='publish'))continue;
  const url=link(typeof raw.url==='string'?raw.url:'',config.origin,/^\/evento\/[\p{L}\p{N}\-%]+\/?$/u);
  const title=clean(typeof raw.title==='string'?raw.title:'');
  const body=clean(typeof raw.description==='string'?raw.description:'').slice(0,4000);
  const text=norm(title+' '+body);
  if(!url||!title||access.test(text)||exclusive.test(norm(title)))continue;
  const start=iso(raw.start_date),end=iso(raw.end_date)||start;
  if(!start||!end||start>end)continue;
  if(adjustments.excluded.some(x=>x.url===String(url)&&x.day===start))continue;
  if(!focus.test(norm(title))&&!variety.test(norm(title))&&!(source==='tastegalicia'&&food.test(text)))continue;
  const town=config.town||localTown(raw.venue,body);
  if(!town)continue;
  const happening=timeline(body,start,end,from,to);if(!happening)continue;
  const extra=focus.test(norm(title))?'patrimonio visitas':food.test(text)?'gastronomía':'';
  const e=event({provider:source,id:id(url.pathname),title,town,venue:clean(typeof raw.venue?.venue==='string'?raw.venue.venue:''),start:happening[0],end:happening[1],url,distance:config.distance,extra},from,to);
  if(e)out.push(e);
 }
 return out;
}
async function fromTribe(source,from,to,fetcher){
 const origin=dst[source].origin,url=new URL(origin+'/wp-json/tribe/events/v1/events');
 url.search=new URLSearchParams({start_date:add(from,-18)+'T00:00:00',end_date:to+'T23:59:59',per_page:'40'});
 const first=JSON.parse(await request(fetcher,url.href,'application/json'));
 const events=tribeRows(source,first,from,to);
 const pages=Number(first.total_pages);
 if(pages>1){
  try{url.searchParams.set('page','2');events.push(...tribeRows(source,JSON.parse(await request(fetcher,url.href,'application/json')),from,to));}
  catch{return {events,partial:true};}
 }
 return pages>2?{events,partial:true}:events;
}
function snippets(html){
 return [...html.matchAll(/<script\b[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)].flatMap(([,raw])=>{
  try{const j=JSON.parse(raw);return Array.isArray(j)?j:Array.isArray(j?.['@graph'])?j['@graph']:[j];}catch{return [];}
 });
}
function municipalMonth(source,html,from,to){
 const config=dst[source],list=snippets(html).filter(e=>e?.['@type']==='Event');
 if(!list.length&&!/tribe-events-calendar-month|tribe-events-calendar-list/.test(html))throw Error('Formato municipal de calendario no reconocido');
 const rows=list.map((e,i)=>({
  id:i+1,status:e.eventStatus&&e.eventStatus!=='https://schema.org/EventScheduled'?'cancelled':'publish',
  url:e.url,title:e.name,start_date:e.startDate,end_date:e.endDate,
  description:e.description,venue:{venue:e.location?.name,city:e.location?.address?.addressLocality}
 }));
 return tribeRows(source,{events:rows},from,to);
}
async function fromMunicipal(source,from,to,f){
 const months=[...new Set([from.slice(0,7),to.slice(0,7)])];
 try{
  const result=await Promise.all(months.map(async mon=>municipalMonth(source,await request(f,dst[source].origin+'/eventos/mes/'+mon+'/', 'text/html'),from,to)));
  return [...new Map(result.flat().map(e=>[e.id,e])).values()];
 }catch{return fromTribe(source,from,to,f);}
}
const bet='https://betanzoshoxe.es';
function betLinks(html){
 const entries=snippets(html).find(x=>x?.['@type']==='ItemList'&&Array.isArray(x.itemListElement));
 if(!entries)throw Error('Formato de agenda no reconocido');
 return entries.itemListElement.flatMap(e=>{
  const name=typeof e?.name==='string'?norm(clean(e.name)):'';
  const url=link(typeof e?.url==='string'?e.url:'',bet,/^\/es\/agenda\/[a-z\d-]+\/?$/i);
  return url&&focus.test(name)&&!exclusive.test(name)?[url.href]:[];
 });
}
function betDetail(html,target,from,to){
 const entries=snippets(html).filter(x=>x?.['@type']==='Event');
 return entries.flatMap(row=>{
  const title=clean(typeof row.name==='string'?row.name:''),body=clean(typeof row.description==='string'?row.description:'');
  const start=iso(row.startDate),end=iso(row.endDate)||start;
  const url=link(typeof row.url==='string'?row.url:'',bet,/^\/es\/agenda\/[a-z\d-]+\/?$/i);
  if(!url||url.href!==target||!title||!start||!end||end<start||!focus.test(norm(title))||access.test(norm(title+' '+body)))return [];
  if(row.eventStatus&&row.eventStatus!=='https://schema.org/EventScheduled')return [];
  if(row.eventAttendanceMode&&row.eventAttendanceMode!=='https://schema.org/OfflineEventAttendanceMode')return [];
  if(norm(clean(row.location?.address?.addressLocality||''))!=='betanzos')return [];
  const happening=timeline(body,start,end,from,to);if(!happening)return [];
  const item=event({provider:'betanzoshoxe',id:id(url.pathname),title,town:'Betanzos',venue:clean(row.location?.name||''),start:happening[0],end:happening[1],url,distance:4},from,to);
  return item?[item]:[];
 });
}
async function fromBetanzos(from,to,f){
 const list=await Promise.allSettled(['/es/agenda/','/es/agenda/pagina/2/'].map(async p=>betLinks(await request(f,bet+p,'text/html'))));
 if(list.every(x=>x.status==='rejected'))throw Error('No hay índice disponible');
 const urls=[...new Set(list.flatMap(x=>x.status==='fulfilled'?x.value:[]))].slice(0,12);
 const details=await Promise.allSettled(urls.map(async ref=>betDetail(await request(f,ref,'text/html'),ref,from,to)));
 const events=details.flatMap(x=>x.status==='fulfilled'?x.value:[]);
 return {events,partial:[...list,...details].some(x=>x.status==='rejected')};
}
const providers={pontedeume:(a,b,f)=>fromTribe('pontedeume',a,b,f).catch(()=>fromMunicipal('pontedeume',a,b,f)),novasbetanzos:(a,b,f)=>fromMunicipal('novasbetanzos',a,b,f),tastegalicia:(a,b,f)=>fromTribe('tastegalicia',a,b,f),betanzoshoxe:fromBetanzos};
module.exports={providers,tribeRows,municipalMonth,betLinks,betDetail};
