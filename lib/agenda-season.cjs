'use strict';
const {createHash}=require('node:crypto');
const {clean,norm,ymd,month,event,link,request}=require('./agenda-local.cjs');
const hashes=v=>createHash('sha256').update(v).digest('hex').slice(0,16);
const DAY=86400000;
const parseWords=s=>{
 const m=norm(clean(s)).match(/\b(\d{1,2})\s+de\s+([a-z]+)\s+de\s+(\d{4})\b/);
 return m?ymd(m[3],month(m[2]),+m[1]):null;
};
function slash(s){
 return [...clean(s).matchAll(/\b(\d{1,2})\/(\d{1,2})\/(\d{4})\b/g)].map(([,d,m,y])=>ymd(y,+m,+d)).filter(Boolean);
}
const santi='https://www.santiagoturismo.com',costa='https://visitacostadamorte.com',ferrol='https://www.ferrolcultura.gal';
function santiagoList(html,from,to){
 if(!html.includes('teaser-titulo'))throw Error('Formato de Turismo Santiago no reconocido');
 return [...html.matchAll(/class="teaser-titulo"[^>]*>\s*<a\b[^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>\s*<\/div>\s*<div class="teaser-data"[^>]*>([\s\S]*?)<\/div>/gi)].flatMap(([,ref,title,dates])=>{
  const url=link(ref,santi,/^\/axenda-cultural\/[a-z\d-]+\/?$/i);
  if(!url)return [];
  const [start,end]=slash(dates);
  const x=event({provider:'santiturismo',id:hashes(url.pathname),title:clean(title),town:'Santiago de Compostela',start,end,url,distance:12},from,to);
  return x?[x]:[];
 });
}
function ferrolList(html,from,to){
 if(!html.includes('categorized-events-all'))throw Error('Formato de Ferrol Cultura no reconocido');
 const found=new Map();
 for(const [,id,card] of html.matchAll(/class="gt-event-style-\d+"\s+data-event-id="(\d+)"[^>]*>([\s\S]*?)(?=class="gt-event-style-\d+"\s+data-event-id=|$)/gi)){
  const a=card.match(/class="gt-title">\s*<a\b[^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/i);
  if(!a)continue;
  const url=link(a[1],ferrol,/^\/(?:index\.php\/)?event\/[a-z\d-]+\/?$/i);
  if(!url)continue;
  const dates=card.match(/class="gt-date gt-start-date"[^>]*>([\s\S]{1,1400}?)<\/div>/i)?.[1];
  if(!dates)continue;
  const start=parseWords(dates);
  const extra=clean(card.match(/class="gt-category[^"]*"[^>]*>([\s\S]{1,250}?)<\/div>/i)?.[1]||'');
  const e=event({provider:'ferrolcultura',id,title:clean(a[2]),town:'Ferrol',start,url,extra,distance:10},from,to);
  if(e)found.set(e.id,e);
 }
 return [...found.values()];
}
function costList(html,from,to){
 if(!html.includes('jet-listing-grid__item'))throw Error('Formato de Costa da Morte no reconocido');
 return html.split(/<div class="jet-listing-grid__item[^"]*"[^>]*>/i).slice(1).flatMap(card=>{
  card=card.slice(0,19000);
  const a=card.match(/<h3\b[^>]*>\s*<a\b[^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/i);
  if(!a)return [];
  const url=link(a[1],costa,/^\/agenda\/[a-z\d-]+\/?$/i);if(!url)return [];
  const field=card.match(/<p>\s*Fecha de inicio\s*<\/p>[\s\S]{1,1400}?class="jet-listing-dynamic-field__content"[^>]*>([^<]+)/i)?.[1];
  const start=field&&parseWords(field);
  // Listing shows only the first day; never invent later dates.
  const title=clean(a[2]),location=clean(card.match(/<p>\s*Lugar\s*<\/p>[\s\S]{1,1400}?class="elementor-heading-title[^"]*"[^>]*>([^<]+)/i)?.[1]||'');
  const explicit=card.match(/class="jet-listing-dynamic-field__content"\s*>([^<]+)<\/span>/i)?.[1]||'';
  const towns=['Carballo','Fisterra','Cee','Corcubión','Camariñas','Vimianzo','Muxía','Malpica','Laxe','Ponteceso','Dumbría','Cabana','Zas','Mazaricos','Coristanco','A Laracha'];
  const town=towns.find(k=>new RegExp('(?:^|[^a-z])'+norm(k)+'(?:[^a-z]|$)').test(norm(title+' '+explicit)));
  if(!town)return [];
  const x=event({provider:'costadamorte',id:hashes(url.pathname),title,town,venue:location,start,url,distance:12},from,to);
  return x?[x]:[];
 });
}
const seasonalWords={
 Nadal:/\b(nadal|navidad|naviden\w*|belen\w*|panxolin\w*|turron\w*|apad?palpador|expoconvento|reis magos|reyes magos)\b/,
 Entroido:/\b(entroido|carnaval|filloas?|orellas?|cocido|lac[oó]n)\b/,
 'Semana Santa':/\b(semana santa|procesion\w*|pascua|torrijas?|rosca de pascua)\b/,
 Primavera:/\b(os maios|festa dos maios|festa da fresa|esp[aá]rragos|cereix\w*|cerezas?)\b/,
 Verano:/\b(san xoan|san juan|sardin\w*|percebes?|pementos?|pimientos?|romeria|romaria)\b/,
 Otoño:/\b(magosto|castan\w*|setas?|cogomel\w*|vendim\w*|micolog\w*|sama[ií]n)\b/
};
function easter(year){
 const a=year%19,b=Math.floor(year/100),c=year%100,d=Math.floor(b/4),e=b%4,f=Math.floor((b+8)/25),g=Math.floor((b-f+1)/3),h=(19*a+b-d-g+15)%30,i=Math.floor(c/4),k=c%4,l=(32+2*e+2*i-h-k)%7,m=Math.floor((a+11*h+22*l)/451),v=h+l-7*m+114;
 return Date.UTC(year,Math.floor(v/31)-1,v%31+1);
}
function themes(from,to=from){
 const active=new Set();
 for(let t=Date.parse(from+'T00:00:00Z'),end=Date.parse(to+'T00:00:00Z');t<=end&&active.size<7;t+=DAY){
  const d=new Date(t),m=d.getUTCMonth()+1,day=d.getUTCDate(),delta=Math.round((t-easter(d.getUTCFullYear()))/DAY);
  if((m===11&&day>=24)||m===12||(m===1&&day<=7))active.add('Nadal');
  if(delta>=-55&&delta<=-43)active.add('Entroido');
  if(delta>=-7&&delta<=1)active.add('Semana Santa');
  if(m>=4&&m<=5)active.add('Primavera');
  if(m>=6&&m<=8)active.add('Verano');
  if(m>=9&&m<=11)active.add('Otoño');
 }
 return [...active];
}
const food=/\b(gastronom\w*|mercado social|producto local|produto local|petiscos?|pinchos?|tapas?|tapeando|xantar|marisco|pulpo|polbo|empanad\w*|fabada|pan|mel|miel|doce|dulces?|turron\w*|centoll\w*|castan\w*|magosto|setas?|cogomel\w*|expoconvento|degustacion)\b/;
const markets=/\b(bordados?|coleccionismo|mercados?|feiras?|ferias?|mercadillos?|artesan\w*|praza do nadal|belen\w*|encendido|iluminacion|acendido)\b/;
const visits=/\b(portas abertas|puertas abiertas|abre sus puertas|visitas?|castelos?|castillos?|pazos?|roteir\w*|ruta|patrimonio|murais|murales|museos?|arquitectura|lonxa|lonja|aquarium)\b/;
const tribute=/\b(tribut[oa]s?|cover[s]?|version(?:es|s)?|rock clasico|the beatles|led zeppelin|exit|indiegentes|these smiths)\b/;
const music=/\b(concertos?|conciertos?|musica|gospel|sinfonic\w*|dj|recital|fanzine)\b/;
function rankFor(e,active){
 const title=norm(e.title),words=title+' '+norm(e.category||'');
 const theme=active.find(k=>seasonalWords[k]?.test(words));
 const favored=tribute.test(words)&&(music.test(words)||/rock|beatles|zeppelin|exit|indiegentes|these smiths/.test(words));
 const group=food.test(words)?'food':markets.test(words)?'market':visits.test(words)?'visit':(favored||music.test(words))?'music':'other';
 const place=norm(e.place||'');
 const local=/^(a coruna|oleiros|sada|carral|arteixo|cambre|culleredo|bergondo|mino|betanzos|carballo|pontedeume|ares|ferrol|as pontes)\b/.test(place);
 const further=/^(ourense|verin|ribadavia|barco de valdeorras|vigo|tui|a guarda|salvaterra|gondomar|ponteareas)\b/.test(place);
 const seasonBonus=theme?17:0;
 const score={food:85,market:66,visit:68,other:40,music:favored?52:17}[group]+seasonBonus+(local?12:0)-(further?20:0)+Math.min(11,Math.floor((e.score||0)/11));
 return {theme,group,score,favored};
}
function select(events,from,to,pinned=[],max=20){
 const ids=new Set(pinned),active=themes(from,to);
 const scored=events.map(e=>({e,...rankFor(e,active)})).sort((a,b)=>b.score-a.score||a.e.title.localeCompare(b.e.title,'gl'));
 const chosen=[],used=new Set();
 const pick=x=>{if(x&&chosen.length<max&&!used.has(x.e.id)){used.add(x.e.id);chosen.push(x);}};
 scored.filter(x=>ids.has(x.e.id)).forEach(pick);
 for(const g of ['food','visit','market'])pick(scored.find(x=>x.group===g&&!used.has(x.e.id)));
 pick(scored.find(x=>x.group==='music'&&x.favored));
 for(const x of scored){
  const quota={food:6,market:7,visit:6,other:7,music:2}[x.group];
  if(chosen.filter(y=>y.group===x.group).length<quota)pick(x);
 }
 for(const x of scored)if(x.group!=='music')pick(x);
 // In a thin week allow a third standout music option, not a screen of gigs.
 for(const x of scored)if(x.group==='music'&&chosen.filter(y=>y.group==='music').length<3)pick(x);
 return chosen.sort((a,b)=>b.score-a.score||a.e.title.localeCompare(b.e.title,'gl')).map(x=>({...x.e,...(x.theme?{season:x.theme}:{})}));
}
const endpoints={
 santiturismo:[santi+'/axenda-cultural',santiagoList],
 ferrolcultura:[ferrol+'/',ferrolList],
 costadamorte:[costa+'/agenda',costList]
};
const providers=Object.fromEntries(Object.entries(endpoints).map(([k,[url,read]])=>[k,async(from,to,fetcher)=>read(await request(fetcher,url,'text/html'),from,to)]));
const carral='https://carral.es';
function carralPosts(posts,from,to){
 if(!Array.isArray(posts))throw Error('Formato de Carral no reconocido');
 const unique=new Map();
 for(const post of posts){
  const href=link(post.link||'',carral,/^\/blog\/[a-z\d-]+\/?$/i);
  if(!href||!/^\d+$/.test(String(post.id))||!/^\d{4}-\d{2}-\d{2}T/.test(post.date||''))continue;
  const title=clean(post.title?.rendered||''),body=clean(post.content?.rendered||'');
  if(!title||/\b(cancelad\w+|suspendid\w+|aprazad\w+)\b/.test(norm(title+' '+body.slice(0,320))))continue;
  const text=norm(body).slice(0,2000);
  const target=/\btapeando carral\b/.test(norm(title));
  if(!target&&!/\b(magosto|mercado|feira|visita guiada|entroido|semana santa)\b/.test(norm(title)))continue;
  const pattern=/\b(?:celebrara|celebrarase|tera lugar|tendra lugar|teran lugar|programase|programa)\b[^.;]{0,85}?\b(?:do|del|entre os dias) (\d{1,2}) (?:ao|al|e o|y el) (\d{1,2}) de ([a-z]+)(?: de (\d{4}))?\b/;
  const dated=pattern.exec(text);
  if(!dated)continue;
  const [,a,b,m,y]=dated, mn=month(m),year=y||post.date.slice(0,4);let start=ymd(year,mn,+a),end=ymd(year,mn,+b);
  if(!start||!end||Math.abs(Date.parse(start)-Date.parse(post.date.slice(0,10)))>40*DAY||Math.abs(Date.parse(end)-Date.parse(start))>15*DAY)continue;
  const row=event({provider:'carral',id:target?'tapeando-'+start:post.id,title:target?'Tapeando Carral':title,town:'Carral',start,end,url:href,extra:target?'Gastronomía tapas':''},from,to);
  if(row)unique.set(row.id,row);
 }
 return [...unique.values()];
}
providers.carral=async(from,to,fetcher)=>{
 const queryByTheme={Nadal:'mercado nadal',Entroido:'entroido','Semana Santa':'semana santa',Primavera:'feira',Verano:'feira',Otoño:'magosto'};
 const seasonal=themes(from,to).map(k=>queryByTheme[k]).slice(0,1);
 const results=await Promise.allSettled(['tapeando',...seasonal].map(async q=>{
  const u=new URL(carral+'/wp-json/wp/v2/posts');
  const earliest=new Date(Date.parse(from+'T00:00:00Z')-40*DAY).toISOString().slice(0,19);
  u.search=new URLSearchParams({search:q,after:earliest,per_page:'8',_fields:'id,date,link,title,content'});
  return carralPosts(JSON.parse(await request(fetcher,u,'application/json',AbortSignal.timeout(7000),750000)),from,to);
 }));
 if(results.every(v=>v.status==='rejected'))throw Error('Agenda de Carral no disponible');
 return {events:[...new Map(results.flatMap(r=>r.value||[]).map(e=>[e.id,e])).values()],partial:results.some(v=>v.status==='rejected')};
};
module.exports={themes,select,rankFor,providers,santiagoList,ferrolList,costList,carralPosts};
