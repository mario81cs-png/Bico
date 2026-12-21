'use strict';
const endpoint='https://www.cultura.gal/v1/axenda/eventos.json';
const source='https://abertos.xunta.gal/catalogo/cultura-ocio-deporte/-/dataset/0045/axenda-cultura-galicia';
const local=require('./agenda-local.cjs'),{providers}=require('./agenda-season.cjs'),{providers:focused}=require('./agenda-afinada.cjs');
const DAY=86400000,HOUR=3600000;
const plain=(v,n)=>typeof v==='string'?v.replace(/<[^>]*>/g,'').replace(/&amp;/g,'&').replace(/&quot;/g,'"').replace(/&#039;/g,"'").replace(/\s+/gu,' ').trim().slice(0,n):'';
const iso=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}(?:$|[ T])/.test(v)?v.slice(0,10):null;
const add=(ymd,days)=>new Date(Date.parse(ymd+'T00:00:00Z')+days*DAY).toISOString().slice(0,10);
const norm=s=>s.toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu,'');
const stamp=new Intl.DateTimeFormat('es-ES',{weekday:'short',day:'numeric',month:'short',timeZone:'UTC'});
const fmt=s=>stamp.format(new Date(s+'T12:00:00Z'));
function processFeed(body,from,to){
 if(!Array.isArray(body?.listaAxenda))throw Error('Formato de agenda inesperado');
 const out=[];
 for(const raw of body.listaAxenda){
  if(!raw||raw.estado!==null||String(raw.eventoOnline)==='1'||!/^\d{1,20}$/.test(String(raw.id)))continue;
  const start=iso(raw.data?.dataInicio),end=iso(raw.data?.dataFin)||start;
  if(!start||end<start||start>to||end<from)continue;
  const title=plain(raw.titulo,140),loc=raw.lugarCelebracion,town=plain(loc?.concello?.nome,85),venue=plain(loc?.nome,90),category=plain(raw.tipoEvento?.nome,50);
  if(!title||!town)continue;
  let url;try{url=new URL(raw.url,endpoint);}catch{continue;}
  if(typeof raw.url!=='string'||!raw.url||url.protocol!=='https:'||url.host!=='www.cultura.gal'||url.username||url.password||!/^\/(gl|es)\/evento\//.test(url.pathname))continue;
  const lo=Number(loc?.localizacion?.lonxitude),la=Number(loc?.localizacion?.latitude);
  const approx=la>41&&la<45&&lo>-10&&lo<-6?Math.hypot((lo+8.41)*81,(la-43.36)*111):220;
  const keyword=norm(title+' '+category),fair=/\b(feira|feiras|feria|ferias|festa|festas|fiesta|fiestas|festival|romaria|romeria|mercado|mercadillo)\b/.test(keyword);
  const child=/\b(bebes|bebe|contacontos|infantil|bolechas)\b/.test(keyword);
  const first=start<from?from:start,last=end>to?to:end;
  const hour=first===start&&start===end&&/ [0-2]\d:[0-5]\d:/.test(raw.data.dataInicio)?raw.data.dataInicio.slice(11,16):'';
  const date=fmt(first)+(first!==last?' a '+fmt(last):hour&&hour!=='00:00'?' · '+hour:'');
  out.push({id:'xunta-'+raw.id,title,place:[town,venue,date].filter(Boolean).join(' · '),source:url.href,category,day:first,lastDay:last,rank:(fair?1000:0)-(child?130:0)-approx});
 }
 out.sort((a,b)=>b.rank-a.rank||a.day.localeCompare(b.day)||a.title.localeCompare(b.title));
 const ids=new Set(),dupes=new Set();
 return out.filter(x=>{const key=norm(x.title)+'|'+norm(x.place.split(' · ')[0])+'|'+x.day;if(ids.has(x.id)||dupes.has(key))return false;ids.add(x.id);dupes.add(key);return true;}).slice(0,28).map(({rank,...x})=>x);
}
async function fetchEvents(week,today,fetcher=fetch){
 const weekend=add(week,1),from=today>weekend?today:weekend,to=add(week,3);
 if(from>to)return [];
 const u=new URL(endpoint);u.search=new URLSearchParams({idioma:'gl',inicio:from,fin:to,limite:'100',eventoOnline:'0',campos:'id,titulo,data,estado,lugarCelebracion,tipoEvento,url'});
 const r=await fetcher(u,{headers:{Accept:'application/json'},redirect:'error',signal:AbortSignal.timeout(9000)});
 if(!r.ok||!r.headers.get('content-type')?.includes('application/json'))throw Error('Agenda oficial no disponible');
 return processFeed(await r.json(),from,to);
}
const newProviders={
 coruna:local.coruna,
 oleiros:async(from,to,f)=>local.oleiros(await local.request(f,'https://www.turismoleiros.org/es/agenda/','text/html'),from,to),
 sada:async(from,to,f)=>local.sada(await local.request(f,'https://www.sada.gal/agenda','text/html'),from,to)
};
async function loadSources(week,today,fetcher=fetch,key=process.env.BICO_TICKETMASTER_API_KEY){
 const weekend=add(week,1),from=today>weekend?today:weekend,to=add(week,3);
 if(from>to)return {};
 const jobs={xunta:async()=>fetchEvents(week,today,fetcher),...newProviders,...providers,...focused};
 if(key)jobs.ticketmaster=(a,b,f)=>local.ticketmaster(a,b,f,key);
 return Object.fromEntries(await Promise.all(Object.entries(jobs).map(async([name,loader])=>{
  try{const r=await loader(from,to,fetcher);return [name,Array.isArray(r)?{events:r}:{events:r.events,partial:r.partial}];}
  catch{return [name,{failed:true,events:[]}];}
 })));
}
const provider=e=>e.provider||'xunta';
function mergeSources(report,cached,selected=[]){
 const prior=cached||[], preferred=new Set(selected);
 const normalize=s=>norm(s).replace(/[^a-z0-9]+/g,' ').trim();
 const grouped=Object.entries(report).flatMap(([name,value])=>{
   const fallback=prior.filter(e=>provider(e)===name&&(value.failed||value.partial));
   const merged=new Map([...fallback,...value.events].map(e=>[e.id,e]));
   return [...merged.values()].map((e,i)=>e.provider?e:{...e,provider:name,score:local.classify(e.title,e.category).score-Math.min(i*2,36)});
 });
 const order=e=>preferred.has(e.id)?3:['xunta','novasbetanzos','pontedeume'].includes(e.provider)?2:e.provider==='betanzoshoxe'?0:1;
 const sameTitle=(a,b)=>{
  const x=normalize(a),y=normalize(b);
  if(x===y)return true;
  for(const key of [/\bfeira (?:doce|de dulces)\b/,/\b(?:feira|feria) (?:do|del) mercado social\b/,/\b(?:feira|feria) de antiguedades\b/,/\b[aá]bre (?:sus|as suas) puertas\b/,/\b(?:portas|puertas) abertas\b/])if(key.test(x)&&key.test(y))return true;
  if(/\bciec\b/.test(x+' '+y)&&/\b(?:portas abertas|puertas abiertas|abre sus puertas)\b/.test(x)&&/\b(?:portas abertas|puertas abiertas|abre sus puertas)\b/.test(y))return true;
  const [big,small]=x.length>y.length?[x,y]:[y,x];
  return small.length>=7&&big.endsWith(' '+small)&&(/^(?:todo publico|trcdanza|exposicion|concerto|visita guiada|ciclo)\b/.test(big)||big.length-small.length<=13);
 };
 const kept=[];
 for(const e of grouped.sort((a,b)=>order(b)-order(a))){
   const town=normalize(e.place.split(' · ')[0]),title=normalize(e.title);
   if(kept.some(old=>old.id===e.id||old.source===e.source||(town===normalize(old.place.split(' · ')[0])&&sameTitle(title,old.title)&&e.day<=old.lastDay&&old.day<=e.lastDay)))continue;
   kept.push(e);
 }
 const sorted=kept.sort((a,b)=>Number(preferred.has(b.id))-Number(preferred.has(a.id))||(b.score||0)-(a.score||0)||a.day.localeCompare(b.day)||a.title.localeCompare(b.title));
 const first=sorted.slice(0,Math.max(8,sorted.filter(e=>preferred.has(e.id)).length));
 const scan=sorted.slice(first.length);
 const newNames=new Set(first.map(e=>e.provider)), diversity=[];
 for(const item of scan)if(!newNames.has(item.provider)){newNames.add(item.provider);diversity.push(item);}
 return [...first,...diversity,...scan.filter(e=>!diversity.includes(e))].slice(0,40);
}
function service({load=loadSources,log=console}={}){
 const pending=new Map(),retry=new Map();
 return {
  refresh(store,w,t){
   if(!w.active||pending.has(w.week)||(+t)<(retry.get(w.week)||0))return pending.get(w.week);
   const p=(async()=>{
    try{
     const cached=(await store.read()).autoAgenda;
     if(cached?.sourcesVersion===3&&cached.week===w.week&&cached.checkedDay===w.date&&+t-(cached.attempted||cached.updated)<(cached.partial?5*60000:HOUR)){retry.set(w.week,(cached.attempted||cached.updated)+(cached.partial?5*60000:HOUR));return;}
     const report=await load(w.week,w.date);
     if(!report||typeof report!=='object')throw Error('Agenda inválida');
     const simple=Array.isArray(report);
     const availability=Object.values(report);
     if(!simple&&availability.length&&availability.every(x=>x.failed))throw Error('Ninguna agenda disponible');
     const partial=!simple&&availability.some(x=>x.failed||x.partial);
     await store.modify(db=>{
       if(db.autoAgenda?.week>w.week||(db.autoAgenda?.week===w.week&&(db.autoAgenda.attempted||db.autoAgenda.updated)>+t))return;
       const previous=db.autoAgenda?.week===w.week?db.autoAgenda.events:[], slot=db.weeks?.[w.week]?.agenda;
       const events=simple?report:mergeSources(report,previous,[...(slot?.mario||[]),...(slot?.diana||[])]);
       db.autoAgenda={week:w.week,checkedDay:w.date,attempted:+t,updated:+t,events,failed:false,partial,sourcesVersion:3};
     });
     retry.clear();retry.set(w.week,+t+(partial?5*60000:HOUR));
    }catch{
     retry.clear();retry.set(w.week,+t+5*60000);
     log.warn('Bico: no se pudo actualizar la agenda oficial.');
     try{await store.modify(db=>{if(db.autoAgenda?.week>w.week||(db.autoAgenda?.week===w.week&&db.autoAgenda.updated>+t))return;
       db.autoAgenda=db.autoAgenda?.week===w.week?{...db.autoAgenda,failed:true}:{week:w.week,failed:true,events:[]};});}catch{}
    }
   })().finally(()=>pending.delete(w.week));
   pending.set(w.week,p);return p;
  }
 };
}
module.exports={service,fetchEvents,processFeed,source,loadSources,mergeSources};
