'use strict';
const {randomUUID}=require('node:crypto'),{clock}=require('./model.cjs');
const DAY=86400000,LCG='LCG',SCQ='SCQ';
const LIMIT=12000,AGE=2*DAY;
const fail=(msg,status=400)=>{throw Object.assign(new Error(msg),{status});};
const own=(o,k)=>o&&Object.hasOwn(o,k)?o[k]:null;
const dow=d=>new Date(d+'T12:00:00Z').getUTCDay();
function str(v,max,required=false){
 if(v==null&&!required)return '';
 if(typeof v!=='string'||v.trim().length>max||(required&&v.trim().length<2))fail('Revisa los campos obligatorios.');
 return v.trim().replace(/\s+/gu,' ');
}
function date(s){
 if(typeof s!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(s)||!Number.isFinite(Date.parse(s))||new Date(s).toISOString().slice(0,10)!==s)fail('Escribe una fecha válida de ida y otra de vuelta.');
 return s;
}
function hour(v){
 const s=str(v,5);if(s&&!/^([01]\d|2[0-3]):[0-5]\d$/.test(s))fail('Usa el formato de hora de 24 horas.');return s;
}
function url(v,required=false){
 const s=str(v,2000,required);if(!s)return null;
 try{const u=new URL(s);if(u.protocol==='https:'&&!u.username&&!u.password)return u.href;}catch{}
 fail('Usa un enlace HTTPS válido, sin credenciales.');
}
function amount(v){
 const s=typeof v==='string'?v.trim().replace(',','.'):'';
 if(!/^\d{1,5}(?:\.\d{1,2})?$/.test(s))fail('Escribe el total en euros para los dos, con hasta dos decimales.');
 const [euros,cents='']=s.split('.'),n=100*Number(euros)+Number((cents+'00').slice(0,2));
 if(n<=0||n>500000)fail('El precio total debe ser mayor que cero y no superar 5.000 €.');
 return n;
}
function decorate(e,t,day){
 const past=e.outDate<day,stale=(+t)-e.checked>=AGE,active=!e.archived&&!past&&!stale;
 const nights=Math.round((Date.parse(e.backDate)-Date.parse(e.outDate))/DAY);
 const friday=dow(e.outDate)===5&&e.outHour&&e.outHour>='15:00';
 const saturday=friday&&nights===1&&e.backArrival&&e.backArrival<='16:00'&&!e.overnight;
 const sunday=friday&&nights===2&&!e.overnight;
 return {...e,past,stale,active,deal:active&&e.cents<=LIMIT,short:saturday?'Viernes → sábado antes de las 16:00':sunday?'Viernes → domingo':null};
}
function view(db,who,t){
 const day=clock(t).date;
 const offers=Object.values(db.flightBoard?.offers||{}).map(e=>decorate(e,t,day)).sort((a,b)=>Number(b.active)-Number(a.active)||Number(b.deal)-Number(a.deal)||a.cents-b.cents||a.outDate.localeCompare(b.outDate)||b.checked-a.checked);
 return {who,day,offers,budget:LIMIT,currency:'EUR'};
}
function mutate(db,who,b,t){
 const board=db.flightBoard??={offers:{}};const all=board.offers;
 const id=str(b.id,40),old=id?own(all,id):null;
 if(id&&!old)fail('Esa oferta ya no está en el tablón.',404);
 if(b.type==='archive'||b.type==='remove'){
  if(!old)fail('Esa oferta ya no está en el tablón.',404);
  if(b.type==='remove')delete all[id];
  else old.archived=true;
  return;
 }
 if(b.type!=='save')fail('Acción no válida.');
 if(b.checked!==true)fail('Confirma que miraste el precio completo para dos adultos.');
 if(!old&&Object.keys(all).length>=120)fail('El tablón admite hasta 120 fichas. Borra alguna antigua.',409);
 if(![LCG,SCQ].includes(b.origin))fail('Selecciona A Coruña o Santiago.');
 const outDate=date(b.outDate),backDate=date(b.backDate),day=clock(t).date;
 if(outDate<day||backDate<outDate)fail('La salida no puede estar pasada y la vuelta debe ser igual o posterior.');
 const booking=url(b.booking,true),eventURL=url(b.eventURL),destination=str(b.destination,90,true),airline=str(b.airline,75,true);
 const destinationIata=str(b.destinationIata,3).toUpperCase();
 if(destinationIata&&(!/^[A-Z]{3}$/.test(destinationIata)||destinationIata===b.origin))fail('Revisa el código del aeropuerto de destino.');
 const e={id:id||randomUUID(),origin:b.origin,destination,destinationIata,airline,outDate,backDate,outHour:hour(b.outHour),outArrival:hour(b.outArrival),backHour:hour(b.backHour),backArrival:hour(b.backArrival),overnight:b.overnight===true,cents:amount(b.price),bag:str(b.bag,140)||'No indicado: comprobadlo antes de reservar.',booking,event:str(b.event,150),eventURL,note:str(b.note,270),checked:+t,by:who,archived:false};
 all[e.id]=e;
}
module.exports={view,mutate};
