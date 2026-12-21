'use strict';
const {randomUUID}=require('node:crypto');
const ORIGINS={LCG:'A Coruña',SCQ:'Santiago de Compostela'};
const DAY=86400000, TTL=8*60000, RETRY=45*60000, MAX=120;
const day=t=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Madrid'}).format(t);
const date=x=>typeof x==='string'&&/^\d{4}-\d\d-\d\d$/.test(x)&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString().slice(0,10)===x;
const iata=x=>typeof x==='string'&&/^[A-Z]{3}$/.test(x);
const value=x=>typeof x==='number'&&Number.isFinite(x)&&x>0&&x<=MAX;
const limit=(v,n)=>typeof v==='string'?v.trim().slice(0,n):'';
const token=x=>typeof x==='string'&&x.length>5&&x.length<24000;
const meta={currency:'EUR',hl:'es',gl:'es',no_cache:'true'};
function googleLink(raw){
 try{const u=new URL(raw);return u.protocol==='https:'&&u.host==='www.google.com'&&!u.username&&!u.password&&/^\/travel\/flights(?:\/(search|booking))?\/?$/.test(u.pathname)&&u.searchParams.get('tfs')&&u.href.length<24000?u.href:null;}catch{return null;}
}
function picks(origin,result,now){
 return (Array.isArray(result?.destinations)?result.destinations:[]).slice(0,100).flatMap(r=>{
  const dest=r?.destination_airport?.code,a=r?.start_date,b=r?.end_date;
  if(!iata(dest)||dest===origin||!date(a)||!date(b)||a<=day(now)||b<=a||Date.parse(a)-+now>121*DAY||Date.parse(b)-Date.parse(a)>8*DAY||!value(r.flight_price))return [];
  const friday=new Date(a).getUTCDay()===5&&[1,2].includes((Date.parse(b)-Date.parse(a))/DAY);
  return [{origin,dest,a,b,name:limit(r.name,70)||dest,estimate:r.flight_price,friday}];
 });
}
function flightParams(c){
 return {...meta,engine:'google_flights',departure_id:c.origin,arrival_id:c.dest,outbound_date:c.a,return_date:c.b,type:'1',adults:'2'};
}
function rows(r){return [...(Array.isArray(r?.best_flights)?r.best_flights:[]),...(Array.isArray(r?.other_flights)?r.other_flights:[])].slice(0,70);}
function legs(it,from,to,depart){
 const f=it?.flights;
 if(!Array.isArray(f)||f.length<1||f.length>3)return null;
 const a=f[0].departure_airport,b=f.at(-1).arrival_airport;
 const time=x=>typeof x==='string'&&/^\d{4}-\d\d-\d\d \d\d:\d\d$/.test(x);
 if(a?.id!==from||b?.id!==to||!time(a.time)||!time(b.time)||a.time.slice(0,10)!==depart)return null;
 return {out:a.time,arrival:b.time,stops:f.length-1,airline:limit(f.map(s=>s.airline||'').filter((s,i,v)=>s&&v.indexOf(s)===i).join(' / '),90)};
}
function bookable(result, fallback, c){
 const p=result?.search_parameters;
 if(String(p?.adults)!=='2'||p?.currency!=='EUR'||String(p?.type)!=='1')return null;
 const link=googleLink(result?.search_metadata?.google_flights_url)||googleLink(fallback);
 if(!link)return null;
 if(c){
  const selection=result.selected_flights;
  if(!Array.isArray(selection)||selection.length!==2)return null;
  const g=legs(selection[0],c.origin,c.dest,c.a),b=legs(selection[1],c.dest,c.origin,c.b);
  if(!g||!b||g.out!==c.going.out||g.arrival!==c.going.arrival||b.out!==c.returning.out||b.arrival!==c.returning.arrival)return null;
 }
 const choices=Array.isArray(result.booking_options)?result.booking_options:[];
 const option=choices.filter(x=>!x.separate_tickets&&x.together?.airline===true&&x.together.booking_request?.url&&value(x.together.price))
   .map(x=>x.together).sort((a,b)=>a.price-b.price)[0];
 return option?{price:option.price,seller:limit(option.book_with,65),url:link}:null;
}
function create({store,key,fetcher=globalThis.fetch,now=()=>new Date()}){
 let pending=null;const clicks=new Map();
 function state(db,t){
  const k=day(t);
  if(db.flightAuto?.day!==k)db.flightAuto={day:k,used:0,next:0,pool:[],discovered:false,offers:[]};
  return db.flightAuto;
 }
 async function request(t,params){
  // At most eight calls a day for this installation, shared by both profiles and across restarts.
  if(!await store.modify(db=>{const s=state(db,t);if(s.used>=8)return false;s.used++;return true;}))return null;
  try{
   const u=new URL('https://serpapi.com/search.json');u.search=new URLSearchParams({...params,api_key:key});
   const r=await fetcher(u,{signal:AbortSignal.timeout(6000),redirect:'error'});
   if(!r.ok)return null;
   const j=await r.json();return j.error?null:j;
  }catch{return null;}
 }
 function show(s,t){
  return (s?.day===day(t)?s.offers:[]).filter(o=>o.expires>+t&&o.a>day(t)).map(({id,origin,dest,name,a,b,price,seller,checked,expires,going,returning})=>({id,origin:ORIGINS[origin],dest,name,a,b,price,seller,checked,expires,going,returning}));
 }
 async function obtain(c,t){
  const p=flightParams(c), first=await request(t,p);
  const out=rows(first).filter(x=>value(x.price)&&token(x.departure_token)&&legs(x,c.origin,c.dest,c.a)).sort((a,b)=>a.price-b.price)[0];
  if(!out)return null;
  const second=await request(t,{...p,departure_token:out.departure_token});
  const back=rows(second).filter(x=>value(x.price)&&token(x.booking_token)&&legs(x,c.dest,c.origin,c.b)).sort((a,b)=>a.price-b.price)[0];
  if(!back)return null;
  const itinerary={...c,going:legs(out,c.origin,c.dest,c.a),returning:legs(back,c.dest,c.origin,c.b)};
  const fallback=googleLink(second?.search_metadata?.google_flights_url)||googleLink(first?.search_metadata?.google_flights_url);
  const ticket=bookable(await request(t,{...p,booking_token:back.booking_token}),fallback,itinerary);
  if(!ticket)return null;
  const checked=+now();
  return {...itinerary,...ticket,id:randomUUID(),bookingToken:back.booking_token,checked,expires:checked+TTL};
 }
 async function refresh(t){
  const work=await store.modify(db=>{
   const s=state(db,t);if(s.next>+t||s.used>(s.discovered?4:2)||show(s,t).length)return null;
   s.next=+t+RETRY;return {discover:!s.discovered};
  });
  if(!work)return;
  if(work.discover){
   const pool=(await Promise.all(Object.keys(ORIGINS).map(async origin=>picks(origin,await request(t,{...meta,engine:'google_travel_explore',departure_id:origin,type:'1',adults:'2',travel_mode:'1',travel_duration:(t.getUTCDate()%2===0)===(origin==='LCG')?'1':'2'}),t)))).flat()
     .sort((a,b)=>Number(b.friday)-Number(a.friday)||a.estimate-b.estimate);
   const seen=new Set(), unique=pool.filter(x=>{const k=[x.origin,x.dest,x.a,x.b].join(':');if(seen.has(k))return false;seen.add(k);return true;});
   await store.modify(db=>{const s=state(db,t);s.discovered=true;s.pool=unique.slice(0,15);});
  }
  const c=await store.modify(db=>state(db,t).pool.shift()||null);
  if(!c)return;
  const o=await obtain(c,t);
  if(o)await store.modify(db=>{state(db,t).offers=[o];});
 }
 async function panel(){
  if(!key)return [];
  const t=now(),s=(await store.read()).flightAuto, visible=show(s,t);
  if(visible.length)return visible;
  if(!pending){
   if(s?.day===day(t)&&(s.next>+t||(s.discovered&&!s.pool.length)))return [];
   pending=refresh(t).catch(()=>{}).finally(()=>{pending=null;});
  }
  await pending;return show((await store.read()).flightAuto,now());
 }
 async function recheck(id){
  if(!key||typeof id!=='string'||!/^[a-f0-9-]{36}$/.test(id))return null;
  if(clicks.has(id))return clicks.get(id);
  const t=now(),s=(await store.read()).flightAuto;
  const o=s?.day===day(t)?s.offers.find(x=>x.id===id&&x.expires>+t&&x.a>day(t)):null;
  if(!o)return null;
  const p=(async()=>{
   const fresh=bookable(await request(t,{...flightParams(o),booking_token:o.bookingToken}),o.url,o);
   if(!fresh||fresh.price>o.price){
    await store.modify(db=>{const s=state(db,t);s.offers=s.offers.filter(x=>x.id!==id);});return null;
   }
   return {url:fresh.url};
  })();
  clicks.set(id,p);try{return await p;}finally{clicks.delete(id);}
 }
 return {panel,recheck};
}
module.exports={create,picks,bookable,googleLink};
