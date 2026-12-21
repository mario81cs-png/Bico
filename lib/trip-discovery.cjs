'use strict';

const curated = require('../data/trip-destinations.json');
const GEOCODER = 'https://geocoding-api.open-meteo.com/v1/search';
const PLACE_LIMIT = 20;
const UNVERIFIED = 'Las propuestas son lugares de interés, no eventos confirmados para esas fechas. Comprueba horarios, entradas y posibles cierres en la fuente antes de ir.';
const categories = [
  ['Museos',/\b(museos?|museu|museus|museums?|musee|musees|museum|art gallery|galeria de arte|national gallery|pinacoteca|science center|aquarium|acuario)\b/, 'Una visita cultural que podéis adaptar a vuestro tiempo. Consultad el horario antes de ir.'],
  ['Gastronomía local',/\b(food hall|food market|mercado gastronomico|mercado municipal|mercado de abastos|municipal market|gastronomic market|farmers market)\b/, 'Un lugar para curiosear puestos y buscar algo local. Consultad en la fuente qué encontraréis.'],
  ['Mercados',/\b(mercados?|markets?|mercat|markthalle|bazaars?|souk|mercadillo|feira)\b/, 'Una opción para recorrer un mercado; consultad qué días se celebra y qué puestos hay.'],
  ['Paseos',/\b(parques?|parks?|jardim|jardins|jardin|jardines|gardens?|garden|promenade|waterfront|paseo|trekking|mirador|viewpoint)\b/, 'Una propuesta al aire libre. Consultad accesos, posibles cierres y el tiempo.'],
  ['Patrimonio',/\b(castles?|castillo|castelo|chateau|palace|palacio|palais|catedrais?|cathedral|catedral|basilica|fortress|monastery|monasterio|mosque|mezquita|iglesia|church|plaza|praca|town square|historic site|monumento|monument)\b/, 'Un lugar de interés histórico o arquitectónico. Consultad la ficha para decidir si visitar el interior.'],
  ['Cultura',/\b(theatre|theater|teatro|cultural centre|cultural center|centro cultural|cinemateca)\b/, 'Un espacio cultural. Consultad su programación para ver lo que realmente coincide con vuestro viaje.'],
];
const excludes = /\b(list of|lista de|disambiguation|fictional|demolished|former museum|antiguo museo|railway station|metro station|estacion de metro|estacao|business park|university|universidad|universidade|municipal council|hospital|office building|military|embassy|ambassadors?|administrative division|municipality|municipio|civil parish|taifa)\b/;

function norm(s) {
  return String(s ?? '').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
}

function checkDate(value) {
  if (value === undefined || value === null || value === '') return '';
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) throw new RangeError('Fecha de viaje inválida.');
  const date = new Date(value+'T12:00:00Z');
  if (Number.isNaN(+date) || date.toISOString().slice(0,10) !== value) throw new RangeError('Fecha de viaje inválida.');
  return value;
}

function safeLimit(n) {
  const num = Number(n);
  return Number.isFinite(num) ? Math.min(PLACE_LIMIT, Math.max(1, Math.trunc(num))) : PLACE_LIMIT;
}

function mapsUrl(place,city) {
  return 'https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(place+', '+city);
}

function viewCity(city) {
  return {name:city.name,country:city.country,countryCode:city.countryCode,latitude:city.latitude,longitude:city.longitude,
    ...(city.region?{region:city.region}:{}),...(city.query?{query:city.query}:{})};
}

function fromSeed(city,max,during) {
  const source = city.id === 'istanbul' ? 'Go Türkiye / İstanbul Modern' : 'Turismo de Madrid y museos';
  return {status:'ok',destination:viewCity(city),dates:during,source,notice:UNVERIFIED,suggestions:city.suggestions.slice(0,max)
    .map(([id,title,category,description,sourceUrl,query])=>({id:city.id+'-'+id,title,category,description,sourceUrl,mapsUrl:mapsUrl(query||title,city.name),availability:'verify_hours'}))};
}

async function json(url, options) {
  const {fetchImpl, timeoutMs} = options;
  let timer;
  const controller = new AbortController();
  const timeout = new Promise((resolve,reject)=>{
    timer=setTimeout(()=>{controller.abort();reject(Error('La fuente no respondió a tiempo.'));},timeoutMs);
  });
  const result = async()=>{
    const r=await fetchImpl(url,{headers:{accept:'application/json','user-agent':options.userAgent},redirect:'error',signal:controller.signal});
    if(!r.ok)throw Error('La fuente respondió con '+r.status);
    const data=await r.json();
    if(data?.error)throw Error('La fuente indicó un error.');
    return data;
  };
  try { return await Promise.race([timeout,result()]); }
  finally {clearTimeout(timer);}
}

function geoCandidate(x) {
  if(!x||!x.name||!Number.isFinite(x.latitude)||!Number.isFinite(x.longitude)||Math.abs(x.latitude)>90||Math.abs(x.longitude)>180) return null;
  if(x.feature_code&&!/^PPL/.test(x.feature_code))return null;
  const region=x.admin1&&x.admin1!==x.name?x.admin1:'';
  const country=x.country||x.country_code||'';
  const query=[x.name,region,country].filter(Boolean).join(', ');
  return {name:String(x.name),country:String(country),countryCode:String(x.country_code||''),latitude:x.latitude,longitude:x.longitude,
    region:String(region),subregion:String(x.admin2||''),population:Number(x.population)||0,query};
}

function pickCity(all,name,quals) {
  const nameKey=norm(name);
  const cityData=all.map(geoCandidate).filter(Boolean).filter(c=>quals.every(q=>[c.region,c.country,c.countryCode,c.subregion].map(norm).some(x=>x===q||x.startsWith(q+' '))));
  if(!cityData.length)return {status:'not_found'};
  const ranked=[...cityData].sort((a,b)=>b.population-a.population);
  const [big,second]=ranked;
  // In Spanish results a prominent city can be translated, e.g. Lisbon becomes Lisboa.
  if(big===cityData[0]&&big.population>=500000&&(!second||big.population>=12*second.population))return {status:'ok',city:big};
  const exact=cityData.filter(c=>norm(c.name)===nameKey);
  const pool=exact.length?exact:cityData;
  const unique=[];
  for(const city of pool){
    if(unique.some(c=>norm(c.name)===norm(city.name)&&c.countryCode===city.countryCode&&Math.hypot(c.latitude-city.latitude,c.longitude-city.longitude)<.22))continue;
    unique.push(city);
  }
  if(unique.length===1)return {status:'ok',city:unique[0]};
  if(exact.length){
    const sorted=[...unique].sort((a,b)=>b.population-a.population);
    if(sorted[0].population>=500000&&sorted[0].population>=12*sorted[1].population)return {status:'ok',city:sorted[0]};
  }
  return {status:'ambiguous',candidates:unique.slice(0,5).map(viewCity)};
}

function wikiUrl(city,lang) {
  const params=new URLSearchParams({action:'query',generator:'geosearch',ggscoord:city.latitude+'|'+city.longitude,
    ggsradius:'10000',ggslimit:'100',ggsnamespace:'0',prop:'coordinates|description|pageprops',ppprop:'wikibase_item|disambiguation',format:'json',formatversion:'2'});
  return 'https://'+lang+'.wikipedia.org/w/api.php?'+params;
}

function wikiEntry(page,city,lang){
  if(!page||page.ns!==0||typeof page.title!=='string'||!Number.isInteger(page.pageid)||page.missing||Object.hasOwn(page.pageprops||{},'disambiguation'))return null;
  const title=page.title.trim().slice(0,150);
  const desc=typeof page.description==='string'?page.description:'';
  if(!title||norm(title)===norm(city.name)||excludes.test(norm(title+' '+desc)))return null;
  const titleTag=categories.find(([,p])=>p.test(norm(title)));
  const descTag=categories.find(([,p])=>p.test(norm(desc)));
  const tag=titleTag?.[0]==='Mercados'&&descTag?.[0]==='Gastronomía local'?descTag:(titleTag||descTag);
  if(!tag)return null;
  const coords=Array.isArray(page.coordinates)?page.coordinates[0]:null;
  if(!coords||!Number.isFinite(coords.lat)||!Number.isFinite(coords.lon)||Math.abs(coords.lat)>90||Math.abs(coords.lon)>180)return null;
  const dx=(coords.lon-city.longitude)*Math.cos(city.latitude*Math.PI/180),dy=coords.lat-city.latitude;
  const km=Math.hypot(dx,dy)*111.2;
  if(km>10.2)return null;
  const wb=page.pageprops?.wikibase_item;
  return {id:typeof wb==='string'&&/^Q\d+$/.test(wb)?'wikidata-'+wb:'wiki-'+lang+'-'+page.pageid,
    title,category:tag[0],description:tag[2],lat:coords.lat,lon:coords.lon,
    sourceUrl:'https://'+lang+'.wikipedia.org/?curid='+page.pageid,mapsUrl:mapsUrl(title.replace(/\s*\([^)]*\)$/,''),city.name),availability:'verify_hours',km};
}

function balance(entries,max) {
  const queues=new Map();
  entries.sort((a,b)=>a.km-b.km||a.title.localeCompare(b.title,'es')).forEach(e=>{
    if(!queues.has(e.category))queues.set(e.category,[]);
    queues.get(e.category).push(e);
  });
  const selected=[];
  for(let n=0;selected.length<max&&n<max;n++){
    let remaining=false;
    for(const queue of queues.values()){
      if(queue[n]){remaining=true;const {km,...publicEntry}=queue[n];selected.push(publicEntry);}
      if(selected.length===max)break;
    }
    if(!remaining)break;
  }
  return selected;
}

async function discoverTrip({destination,startDate,endDate,limit=20}={}, options={}) {
  const display=typeof destination==='string'?destination.trim():'';
  const dates={startDate:checkDate(startDate),endDate:checkDate(endDate)};
  if(dates.startDate&&dates.endDate&&dates.startDate>dates.endDate)throw new RangeError('La fecha de vuelta debe ser posterior o igual a la de ida.');
  const max=safeLimit(limit);
  const blank={suggestions:[],dates};
  if(display.length<2||display.length>180)return {status:'not_found',...blank};
  const known=curated.find(x=>x.aliases.includes(norm(display)));
  if(known)return fromSeed(known,max,dates);
  const parts=display.split(',').map(p=>p.trim()).filter(Boolean);
  const name=parts.shift();
  if(!name||name.length<2||parts.length>3)return {status:'not_found',...blank};
  const quals=parts.map(norm).filter(Boolean);
  const provider={fetchImpl:options.fetchImpl||globalThis.fetch,timeoutMs:Number.isFinite(options.timeoutMs)?Math.max(1,options.timeoutMs):4200,
    userAgent:options.userAgent||process.env.CITAS_DISCOVERY_USER_AGENT||'CitasSorpresa/1.0 (private travel idea discovery; Wikimedia Action API)'};
  let geocoded;
  try {
    geocoded=await json(GEOCODER+'?'+new URLSearchParams({name,count:'20',language:'es',format:'json'}),provider);
  }catch{return {status:'unavailable',notice:'No hemos podido consultar la ubicación ahora. Podéis escribir ideas propias o volver a intentarlo.',...blank};}
  const picked=pickCity(Array.isArray(geocoded?.results)?geocoded.results:[],name,quals);
  if(picked.status!=='ok')return {...picked,...blank};
  const {city}=picked,langs=['es','en'];
  const pages=await Promise.allSettled(langs.map(lang=>json(wikiUrl(city,lang),provider)));
  if(pages.every(p=>p.status==='rejected'))return {status:'unavailable',destination:viewCity(city),notice:'No hemos podido consultar las propuestas ahora. Podéis añadir las vuestras.',...blank};
  const found=[];const seen=new Set(),titles=new Set();
  for(let i=0;i<pages.length;i++){
    const response=pages[i];
    if(response.status!=='fulfilled'||!Array.isArray(response.value?.query?.pages))continue;
    for(const p of response.value.query.pages){
      const e=wikiEntry(p,city,langs[i]);
      if(!e)continue;
      const title=norm(e.title.replace(/\s*\([^)]*\)$/,''));
      if(seen.has(e.id)||titles.has(title))continue;
      seen.add(e.id);titles.add(title);found.push(e);
    }
  }
  return {status:'ok',destination:viewCity(city),dates,source:'© GeoNames vía Open-Meteo · Wikipedia / Wikimedia',
    notice:found.length?UNVERIFIED:'No encontramos lugares cercanos suficientemente claros para sugerir; podéis añadir vuestras ideas.',
    suggestions:balance(found,max)};
}

module.exports={discoverTrip};
