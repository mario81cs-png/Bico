'use strict';
// Discovery API: https://developer.ticketmaster.com/products-and-docs/apis/discovery-api/v2/
const origin='https://app.ticketmaster.com/discovery/v2/events.json';
const alphabet='0123456789bcdefghjkmnpqrstuvwxyz';
function geohash(lat,lng){
 let ranges=[[-180,180],[-90,90]],out='',v=0;const points=[lng,lat];
 for(let i=0;i<35;i++){
  const r=ranges[i%2],middle=(r[0]+r[1])/2,bit=points[i%2]>=middle?1:0;
  if(bit)r[0]=middle;else r[1]=middle;
  v=v*2+bit;if(i%5===4){out+=alphabet[v];v=0;}
 }
 return out;
}
function httpURL(v){try{const u=new URL(v);return u.protocol==='https:'&&!u.username&&!u.password?u.href:null;}catch{return null;}}
function validDate(v){return typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v;}
async function tripEvents(result,start,end,{key=process.env.BICO_TICKETMASTER_API_KEY,fetcher=fetch}={}){
 const city=result?.destination,lat=city?.latitude,lon=city?.longitude;
 if(!key||result.status!=='ok'||!Number.isFinite(lat)||!Number.isFinite(lon)||!validDate(start)||!validDate(end))return result;
 try{
  const query=new URLSearchParams({apikey:key,geoPoint:geohash(lat,lon),radius:'20',unit:'km',size:'45',includeTBA:'no',includeTBD:'no',locale:'*',sort:'date,asc',
   localStartDateTime:start+'T00:00:00,'+end+'T23:59:59'});
  if(/^[A-Z]{2}$/.test(city.countryCode||''))query.set('countryCode',city.countryCode);
  const r=await fetcher(origin+'?'+query,{signal:AbortSignal.timeout(3000),redirect:'error'});if(!r.ok)return result;
  const raw=await r.json();const all=raw?._embedded?.events;if(!Array.isArray(all))return result;
  const events=[],seen=new Set(result.suggestions.map(x=>x.title.toLowerCase()));
  for(const item of all){
   const date=item.dates?.start?.localDate,st=item.dates?.status?.code,venue=item._embedded?.venues?.[0];
   const category=item.classifications?.[0]?.segment?.name||'',text=item.name?.slice?.(0,120),url=httpURL(item.url);
   const vlat=Number(venue?.location?.latitude),vlon=Number(venue?.location?.longitude);
   if(!text||!url||!validDate(date)||date<start||date>end||item.dates?.start?.dateTBD||item.dates?.start?.dateTBA||!['onsale','offsale','rescheduled'].includes(st)||!Number.isFinite(vlat)||!Number.isFinite(vlon)||Math.hypot((vlat-lat)*111,(vlon-lon)*111*Math.cos(lat*Math.PI/180))>23)continue;
   if(/sports/i.test(category)||seen.has(text.toLowerCase()))continue;
   if(/music/i.test(category)&&!/(tribut|covers?|versions?|beatles|zeppelin|rock cl[aá]sic)/i.test(text))continue;
   if(!/arts|theatre|theater|film|music|miscellaneous/i.test(category))continue;
   const place=typeof venue?.name==='string'?venue.name.slice(0,95):'';
   seen.add(text.toLowerCase());events.push({title:text,category:'Durante vuestro viaje',description:place,
    sourceUrl:url,sourceName:'Ticketmaster',mapsUrl:'https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(vlat+','+vlon),lat:vlat,lon:vlon,availability:'date_confirmed',eventDate:date});
   if(events.length===4)break;
  }
  return {...result,suggestions:[...events,...result.suggestions].slice(0,20)};
 }catch{return result;}
}
module.exports={tripEvents};
