'use strict';
const {createHash}=require('node:crypto');
const months='enero febrero marzo abril mayo junio julio agosto septiembre octubre noviembre diciembre'.split(' ');
const short='xan feb mar abr mai xun xul ago set out nov dec'.split(' ');
const fmt=new Intl.DateTimeFormat('es-ES',{weekday:'short',day:'numeric',month:'short',timeZone:'UTC'});
const localday=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Madrid',dateStyle:'short'});
const entity={amp:'&',lt:'<',gt:'>',quot:'"',apos:"'",nbsp:' ',aacute:'á',eacute:'é',iacute:'í',oacute:'ó',uacute:'ú',ntilde:'ñ',uuml:'ü',laquo:'«',raquo:'»',ndash:'–',mdash:'—'};
const norm=s=>s.toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu,'');
const clean=(s='')=>s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g,'$1').replace(/<[^>]*>/g,' ').replace(/&(#x[\da-f]+|#\d+|[a-z]+);/gi,(m,k)=>{if(k[0]!=='#')return entity[k]||m;const v=k[1].toLowerCase()==='x'?parseInt(k.slice(2),16):+k.slice(1);return v<=0x10ffff&&v>0?String.fromCodePoint(v):'';}).replace(/\s+/gu,' ').trim();
const cancel=/\b(cancelad[oa]s?|cancelacion|suspendid[oa]s?|aprazad[oa]s?|aplazad[oa]s?)\b/;
const civic=/\b(reciclaxe|reciclaje|punto limpo|punto limpio|pleno municipal|xunta de goberno|donacion de sangue|donacion de sangre|cita previa|curso obrigatorio)\b/;
const groups=[
 ['Ferias y fiestas',/\b(feiras?|ferias?|festas?|fiestas?|romerias?|romarias?|mercados?|mercadillos?|gastronomic\w+)\b/,90],
 ['Patrimonio y visitas',/\b(castelos?|castillos?|pazos?|fortaleza|visitas? guiadas?|roteiros?|patrimonio|ruta historica)\b/,85],
 ['Museos y exposiciones',/\b(museos?|pintura|exposicio\w+|arte)\b/,67],
 ['Teatro y espectáculos',/\b(teatro|escen\w+|danza|trcdanza|espectaculos?)\b/,64],
 ['Cine',/\b(cine|cinema|filmoteca|films?|cineforum|proxecci\w+|peliculas?|ficcion|marvel)\b/,56],
 ['Charlas y encuentros',/\b(marketing|intelixencia artificial|inteligencia artificial|charlas?|conferencias?|presentacions? de libros?)\b/,55],
 ['Música',/\b(concertos?|conciertos?|musica|recital)\b/,45],
 ['Rutas y aire libre',/\b(senderismo|andaina|excursion|ruta|natureza)\b/,42]
];
function classify(title,extra=''){
 const words=norm(title+' '+extra), primary=groups.find(([,r])=>r.test(norm(title)))||groups.find(([,r])=>r.test(words));
 return {category:primary?.[0]||'Otros planes',score:(primary?.[2]||32)+(/\b(toto|ao aire libre|al aire libre|historia|descoñecid\w+|desconocid\w+)\b/.test(words)?7:0)-(/\b(bebes?|infantil|contacontos)\b/.test(words)?27:0)};
}
function ymd(y,m,d){
 const s=`${y}-${String(m).padStart(2,'0')}-${String(d).padStart(2,'0')}`,t=new Date(s+'T12:00:00Z');
 return Number.isFinite(+t)&&t.toISOString().slice(0,10)===s?s:null;
}
function iso(v=''){const m=/^(\d{4})-(\d{2})-(\d{2})(?:\s|T|$)/.exec(v);return m?ymd(m[1],+m[2],+m[3]):null;}
function link(v,origin,pattern){
 try{const u=new URL(clean(v),origin);if(u.origin!==origin||u.username||u.password||!pattern.test(u.pathname))return null;u.search='';u.hash='';return u;}catch{return null;}
}
function event({provider,id,title,town,venue,start,end=start,url,extra='',distance=0},from,to){
 if(!title||!start||!end||start>end||start>to||end<from||cancel.test(norm(title+' '+extra))||civic.test(norm(title)))return;
 const day=start<from?from:start,lastDay=end>to?to:end;
 const range=fmt.format(new Date(day+'T12:00:00Z'))+(day!==lastDay?' a '+fmt.format(new Date(lastDay+'T12:00:00Z')):'');
 const {category,score}=classify(title,extra);
 return {id:provider+'-'+id,title:title.slice(0,140),place:[town,venue?.slice(0,85),range].filter(Boolean).join(' · '),source:String(url),provider,category,day,lastDay,score:score-distance};
}
async function request(fetcher,url,accept,signal=AbortSignal.timeout(7000),limit=2400000){
 const r=await fetcher(url,{headers:{Accept:accept},redirect:'error',signal});
 if(!r.ok||!r.body)throw Error('Fuente no disponible');
 const reader=r.body.getReader(), chunks=[];let size=0;
 try{for(;;){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>limit)throw Error('Respuesta demasiado grande');chunks.push(Buffer.from(value));}}
 finally{await reader.cancel().catch(()=>{});}
 const ct=r.headers.get('content-type')||'';
 const raw=Buffer.concat(chunks), probe=raw.subarray(0,1800).toString('latin1');
 return new TextDecoder(/charset\s*=\s*["']?(?:iso-8859-1|windows-1252)/i.test(ct+' '+probe)?'windows-1252':'utf-8').decode(raw);
}
const cor='https://www.coruna.gal',sad='https://www.sada.gal',ole='https://www.turismoleiros.org';
function rss(xml){
 if(!/<rss[\s>]/i.test(xml)||!/<channel[\s>]/i.test(xml)||!/<\/rss>/i.test(xml))throw Error('RSS inválido');
 return [...xml.matchAll(/<item>([\s\S]*?)<\/item>/gi)].map(([,s])=>{
  const get=tag=>(s.match(new RegExp('<'+tag+'(?:\\s[^>]*)?>([\\s\\S]*?)<\\/'+tag+'>','i'))||[])[1];
  const url=link(get('link')||'',cor,/^\/web\/(?:gl|es)\/.+\/suceso\/\d+\/?$/);
  const d=new Date(clean(get('pubDate')||''));
  return url&&Number.isFinite(+d)?{url,id:url.pathname.match(/\d+\/?$/)[0].replace('/',''),hint:localday.format(d),title:clean(get('title')||''),extra:clean(get('itunes:keywords')||'')}:null;
 }).filter(Boolean);
}
function corunaDetail(html,row,from,to){
 const at=html.search(/class=["']detalleEvento["']/i);if(at<0)throw Error('Ficha municipal no disponible');
 const main=html.slice(at).split(/<li\b[^>]*class=["'][^"']*listadoEvento/i)[0].slice(0,55000);
 const date=main.match(/<section\b[^>]*class=["']fechas["'][^>]*>([\s\S]*?)<\/section>/i)?.[1];
 if(!date||/EventCancelled|EventPostponed|EventRescheduled/i.test(main))return;
 const get=key=>iso(date.match(new RegExp('property=["\']'+key+'["\']\\s+content=["\']([^"\']+)','i'))?.[1]);
 const start=get('startDate'),end=get('endDate')||start;
 const explicit=[...clean(date).matchAll(/\b(\d{2})\/(\d{2})\/(\d{4})\b/g)].map(([,d,m,y])=>ymd(y,+m,+d)).filter(Boolean);
 const disjoint=/\b(?:os dias|los dias)\b/.test(norm(clean(date)));
 const dates=disjoint?explicit.filter(d=>d>=from&&d<=to):null;
 if(dates&&!dates.length)return;
 const venue=clean(main.match(/property=["']location["'][\s\S]{0,900}?property=["']name["'][^>]*>([^<]+)/i)?.[1]||'');
 return event({provider:'coruna',...row,town:'A Coruña',venue,start:dates?.[0]||start,end:dates?.at(-1)||end,extra:row.extra},from,to);
}
async function coruna(from,to,fetcher){
 const signal=AbortSignal.timeout(14000),feeds=await Promise.allSettled(['ociocultura','eventos'].map(async name=>rss(await request(fetcher,cor+'/web/gl/rss/'+name,'application/rss+xml, application/xml',signal))));
 if(feeds.every(f=>f.status==='rejected'))throw Error('RSS municipal no disponible');
 const input=[...new Map(feeds.flatMap(f=>f.value||[]).map(r=>[r.id,r])).values()];
 const fresh=input.filter(r=>r.hint>=from&&r.hint<=to&&!civic.test(norm(r.title)));
 const latest=new Date(from+'T12:00:00Z');latest.setUTCDate(latest.getUTCDate()-35);
 const ongoing=input.filter(r=>r.hint<from&&r.hint>=latest.toISOString().slice(0,10)&&/exposici|mostra|feira|mercad|festival/.test(norm(r.title))).slice(0,8);
 const rows=[...fresh.slice(0,24),...ongoing];let cursor=0,errors=0;
 const results=await Promise.all(Array.from({length:Math.min(rows.length,5)},async()=>{const out=[];while(cursor<rows.length&&!signal.aborted){const row=rows[cursor++];try{const e=corunaDetail(await request(fetcher,row.url,'text/html',signal,650000),row,from,to);if(e)out.push(e);}catch{errors++;}}return out;}));
 if(rows.length&&!results.flat().length&&errors)throw Error('Fichas municipales no disponibles');
 return {events:results.flat(),partial:errors>0||cursor<rows.length||feeds.some(f=>f.status==='rejected')};
}
function month(word){
 const k=norm(word);return ({january:1,february:2,march:3,april:4,may:5,june:6,july:7,august:8,september:9,october:10,november:11,december:12,jan:1,apr:4,jun:6,jul:7,aug:8,sep:9,oct:10,xaneiro:1,marzo:3,abril:4,maio:5,xuno:6,xullo:7,agosto:8,setembro:9,outubro:10,decembro:12})[k]||Math.max(months.indexOf(k)+1,short.indexOf(k)+1);
}
function oleirosDates(s){
 const m=/^(?:del?\s+)?(\d{1,2})(?:\s+(?:de\s+)?([a-z]+))?(?:\s+(\d{4}))?\s*(?:(?:[-–—]|\bal?\b)\s*(\d{1,2})\s*(?:de\s+)?([a-z]+)?)?\s*(?:de\s+)?(\d{4})$/i.exec(norm(s));
 if(!m)return [];
 const endMonth=month(m[5]||m[2]||''),startMonth=month(m[2]||m[5]||''),year=+m[6],firstYear=m[3]||(startMonth>endMonth?year-1:year);
 return [ymd(firstYear,startMonth,+m[1]),ymd(year,endMonth,+(m[4]||m[1]))];
}
function oleiros(html,from,to){
 if(!/<section\s+id=['"]agenda['"]/i.test(html))throw Error('Agenda de Oleiros no reconocida');
 return [...html.matchAll(/<a\b[^>]*href=['"]([^'"]+\/agenda-evento\/EVE\d+\/info)['"][^>]*>([\s\S]*?)<\/a>/gi)].flatMap(([,href,card])=>{
  const url=link(href,ole,/^\/es\/agenda-evento\/EVE\d+\/info$/i);if(!url)return [];
  const get=k=>clean(card.match(new RegExp('class=["\']agenda-'+k+'["\'][^>]*>([\\s\\S]*?)<\\/','i'))?.[1]||'');
  const [start,end]=oleirosDates(get('fecha'));
  const e=event({provider:'oleiros',id:url.pathname.split('/')[3],url,title:get('tit'),town:'Oleiros',venue:get('ubicacion'),start,end,distance:7},from,to);
  return e?[e]:[];
 });
}
function sada(html,from,to){
 if(!/class=['"]pagenda['"]/i.test(html))throw Error('Agenda de Sada no reconocida');
 return html.split(/<div class=['"]miniagenda['"]>/i).slice(1).flatMap(card=>{
  card=card.split(/<\/(?:section|footer)>/i)[0].slice(0,9000);
  const a=card.match(/<h3>\s*<a\b[^>]*href=['"]([^'"]+)['"][^>]*>([\s\S]*?)<\/a>/i);
  if(!a)return [];
  const url=link(a[1],sad,/^\/[a-z\d][a-z\d-]+\/?$/i);if(!url)return [];
  const dates=[...clean(card).matchAll(/\b(\d{1,2})\s*\/\s*([a-z]{3})\s*\/\s*(\d{4})\b/gi)].slice(0,2).map(([,d,m,y])=>ymd(y,month(m),+d));
  const e=event({provider:'sada',id:createHash('sha256').update(url.pathname).digest('hex').slice(0,16),url,title:clean(a[2]),town:'Sada',start:dates[0],end:dates[1],distance:13},from,to);
  return e?[e]:[];
 });
}
async function ticketmaster(from,to,fetcher,key){
 const u=new URL('https://app.ticketmaster.com/discovery/v2/events.json');
 const previous=new Date(from+'T12:00:00Z');previous.setUTCDate(previous.getUTCDate()-1);
 u.search=new URLSearchParams({apikey:key,countryCode:'ES',latlong:'43.36,-8.41',radius:'110',unit:'km',startDateTime:previous.toISOString().slice(0,10)+'T22:00:00Z',endDateTime:to+'T23:59:59Z',size:'100',sort:'date,asc'});
 const data=JSON.parse(await request(fetcher,u,'application/json'));
 if(!data.page||data.errors)throw Error('Ticketmaster no disponible');
 return (data._embedded?.events||[]).flatMap(x=>{
  if(x.dates?.status?.code!=='onsale'&&x.dates?.status?.code!=='offsale')return [];
  if(!/^[a-z0-9_-]{1,60}$/i.test(x.id||''))return [];
  const url=link(x.url||'','https://www.ticketmaster.es',/^\/event\//);if(!url)return [];
  const v=x._embedded?.venues?.[0],town=clean(v?.city?.name||'');
  const lat=+v?.location?.latitude,lon=+v?.location?.longitude;
  const km=Math.hypot((lon+8.41)*81,(lat-43.36)*111);
  if(!town||!Number.isFinite(km)||km>115)return [];
  const e=event({provider:'ticketmaster',id:x.id,url,title:clean(x.name||''),town,venue:clean(v?.name||''),start:iso(x.dates?.start?.localDate),extra:clean(x.classifications?.[0]?.segment?.name||''),distance:Math.hypot((lon+8.41)*81,(lat-43.36)*111)/3},from,to);
  return e?[e]:[];
 });
}
module.exports={clean,norm,ymd,month,event,link,classify,coruna,oleiros,sada,request,ticketmaster,rss,corunaDetail,oleirosDates};
