'use strict';
// Evita que la carta repita localidades de las últimas salidas.
const towns=require('../data/diario-lugares.json');
const SALIDAS=15;
const norm=s=>' '+String(s||'').normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase().replace(/[^a-z0-9ñ]+/g,' ').trim()+' ';
const names=towns.flatMap(([name,,, aliases])=>[name,...(aliases||[])].map(n=>({town:name,k:norm(n)}))).filter(x=>x.k.trim());

// Localidades que se nombran en un texto (nombre del plan, búsqueda de Maps, lugar…).
// En cada texto gana la última localidad nombrada («Faro de Mera, Oleiros» → Oleiros; «Porto de Malpica» → Malpica).
function townsIn(...texts){
 const out=new Set();
 for(const t of texts.filter(Boolean)){
  const hay=norm(t);let best=null;
  for(const {town,k} of names){const at=hay.lastIndexOf(k);if(at>=0&&(!best||at>best.at||(at===best.at&&k.length>best.len)))best={town,at,len:k.length};}
  if(best)out.add(best.town);
 }
 return out;
}
const dist=(a,b)=>{const r=Math.PI/180,x=(b.lng-a.lng)*r*Math.cos((a.lat+b.lat)/2*r),y=(b.lat-a.lat)*r;return Math.hypot(x,y)*6371;};
// La localidad donde vive la pareja no cuenta como «repetir salida».
function homeTown(db){
 const h=db?.diario?.home;
 if(h&&Number.isFinite(h.lat)&&Number.isFinite(h.lng)){
  let best=null;for(const [name,lat,lng] of towns){const d=dist(h,{lat,lng});if(!best||d<best.d)best={name,d};}
  if(best&&best.d<=8)return best.name;
 }
 return 'A Coruña';
}
// Localidades de las últimas 15 salidas (planes acordados de la carta, días de viaje y visitas marcadas como hechas en el diario).
function recentTowns(db,n=SALIDAS){
 const out=[],seen=new Set();
 for(const [w,s] of Object.entries(db?.weeks||{})){
  const c=s?.agreed&&s.choices?.find(x=>x.id===s.agreed);
  if(c){seen.add('w:'+w);out.push({date:w,towns:townsIn(c.name,c.mapQuery,c.maps)});}
 }
 for(const tr of Object.values(db?.trips||{}))for(const [day,s] of Object.entries(tr?.days||{})){
  const c=s?.agreed&&s.choices?.find(x=>x.id===s.agreed);
  if(c){seen.add('t:'+day);out.push({date:day,towns:townsIn(tr.destination,c.name)});}
 }
 for(const e of Object.values(db?.diario?.entries||{})){
  if(e?.status!=='done'||e.where==='casa'||(e.ref&&seen.has(e.ref)))continue;
  out.push({date:e.date||'',towns:townsIn(e.title,e.place,e.maps)});
 }
 const home=homeTown(db),avoid=new Set();
 for(const o of out.sort((a,b)=>String(b.date).localeCompare(String(a.date))).slice(0,n))for(const t of o.towns)if(t!==home)avoid.add(t);
 return avoid;
}
const clashes=(set,avoid)=>[...set].some(t=>avoid.has(t));
module.exports={SALIDAS,townsIn,homeTown,recentTowns,clashes};
