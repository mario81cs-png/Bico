'use strict';
const assert=require('node:assert/strict'),test=require('node:test');
const {tripEvents}=require('../lib/trip-events.cjs');
const base={status:'ok',destination:{name:'Estambul',latitude:41.01,longitude:28.97,countryCode:'TR'},suggestions:[{title:'Gran Bazar'}]};
const make=(name,date,code='onsale',segment='Arts & Theatre',lat='41.02')=>({name,url:'https://www.ticketmaster.com/event/sample',dates:{status:{code},start:{localDate:date}},classifications:[{segment:{name:segment}}],_embedded:{venues:[{name:'Auditorio',location:{latitude:lat,longitude:'29.01'}}]}});
test('date events are optional and only exact dates, valid status and nearby suitable events are added',async()=>{
 const fetcher=async url=>{
  const u=new URL(url);assert.equal(u.origin,'https://app.ticketmaster.com');assert(u.searchParams.has('geoPoint'));assert.equal(u.searchParams.get('countryCode'),'TR');
  return {ok:true,json:async()=>({_embedded:{events:[make('Visita guiada','2027-01-03'),make('Cancelado','2027-01-04','cancelled'),make('Fuera de fecha','2027-01-17'),make('Pop normal','2027-01-03','onsale','Music'),make('Lejos','2027-01-03','onsale','Arts & Theatre','49'),make('Tributo a Beatles','2027-01-04','onsale','Music')]}})};
 };
 assert.equal(await tripEvents(base,'2027-01-03','2027-01-05',{key:'',fetcher:()=>{throw Error('must not fetch');}}),base);
 const r=await tripEvents(base,'2027-01-03','2027-01-05',{key:'test-key',fetcher});
 assert.deepEqual(r.suggestions.map(x=>x.title),['Visita guiada','Tributo a Beatles','Gran Bazar']);
 assert.equal(r.suggestions[0].eventDate,'2027-01-03');
});
