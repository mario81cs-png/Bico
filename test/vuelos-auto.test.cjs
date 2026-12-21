'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),{once}=require('node:events');
const {memory}=require('../lib/storage.cjs'),{create,bookable}=require('../lib/vuelos-auto.cjs'),{app}=require('../app.cjs');
const url='https://www.google.com/travel/flights?tfs=ABC';
const t=new Date('2026-12-04T20:00:00Z');
const dest={name:'París',destination_airport:{code:'CDG'},start_date:'2026-12-11',end_date:'2026-12-13',flight_price:106};
const flight=(a,b,d)=>({price:109,flights:[{departure_airport:{id:a,time:d+' 17:00'},arrival_airport:{id:b,time:d+' 19:50'},airline:'Aerolínea de prueba'}]});
const response=(price=108)=>({search_parameters:{currency:'EUR',type:'1',adults:2},selected_flights:[flight('LCG','CDG',dest.start_date),flight('CDG','LCG',dest.end_date)],booking_options:[{together:{airline:true,book_with:'Aerolínea de prueba',price,booking_request:{url:'https://www.google.com/travel/clk/f'}}}]});
function mock({price=108,click=108,empty=false}={}){
 const calls=[];let n=0;
 return {calls,fetcher:async u=>{
  const q=Object.fromEntries(new URL(u).searchParams);calls.push(q);assert.equal(q.no_cache,'true');assert.equal(q.adults,'2');assert.equal(q.currency,'EUR');
  const data=q.engine==='google_travel_explore'?{destinations:q.departure_id==='LCG'&&!empty?[dest]:[]}:
   q.booking_token?response(n++?click:price):
   q.departure_token?{other_flights:[{...flight('CDG','LCG',dest.end_date),booking_token:'test-booking'}]}:
   {search_metadata:{google_flights_url:url},best_flights:[{...flight('LCG','CDG',dest.start_date),departure_token:'test-depart'}]};
  return {ok:true,json:async()=>data};
 }};
}
test('without a key no calls or offers; no published price for a missing or over-budget booking',async()=>{
 const off=mock(), empty=mock({empty:true}), costly=mock({price:125});
 for(const [m,key] of [[off,null],[empty,'test'],[costly,'test']]){
  const store=memory();assert.deepEqual(await create({store,key,now:()=>t,fetcher:m.fetcher}).panel(),[]);
 }
 assert.equal(off.calls.length,0);assert.equal(empty.calls.length,2);assert.equal(costly.calls.length,5);
 assert.equal(bookable({...response(),search_parameters:{adults:1,currency:'EUR',type:'1'}}),null);
 assert.equal(bookable({...response(),search_metadata:{google_flights_url:'https://wrong.test/travel/flights/search?tfs=x'}}),null);
});
test('both profiles share one qualification; a higher fare removes it on click; expiration hides it',async()=>{
 const m=mock({click:110}),store=memory();let now=t;
 const s=create({store,key:'test',fetcher:m.fetcher,now:()=>now});
 const [a,b]=await Promise.all([s.panel(),s.panel()]);
 assert.deepEqual(a,b);assert.equal(a.length,1);assert.equal(a[0].price,108);assert.equal(a[0].origin,'A Coruña');
 assert.equal(a[0].bookingToken,undefined);assert.equal(m.calls.length,5);
 assert.equal(await s.recheck(a[0].id),null);
 assert.deepEqual(await s.panel(),[]);assert.equal(m.calls.length,6);
 const m2=mock(),s2=create({store:memory(),key:'test',fetcher:m2.fetcher,now:()=>now});const [o]=await s2.panel();
 assert.deepEqual(await s2.recheck(o.id),{url});now=new Date(+t+9*60000);
 assert.deepEqual(await s2.panel(),[]);
});
test('HTTP private endpoints, hidden markup and no manual link on home',async tcase=>{
 const m=mock(),store=memory(),credentials={mario:'mario-flight-test-1',diana:'diana-flight-test-2'};
 const s=app({store,credentials,secure:false,now:()=>t,flightAuto:create({store,key:'test',now:()=>t,fetcher:m.fetcher})});
 s.listen(0,'127.0.0.1');await once(s,'listening');tcase.after(()=>new Promise(r=>s.close(r)));
 const base='http://127.0.0.1:'+s.address().port,key='/api/vuelos-auto';
 assert.equal((await fetch(base+key)).status,401);assert.equal(m.calls.length,0);
 const login=await fetch(base+'/login',{method:'POST',redirect:'manual',body:new URLSearchParams({usuario:'mario',contraseña:credentials.mario})});
 const cookie=login.headers.get('set-cookie').split(';')[0];
 const home=await (await fetch(base,{headers:{cookie}})).text();
 assert.match(home,/id="auto-fares"[^>]+hidden/);assert.doesNotMatch(home,/href="vuelos.html"/);
 const data=await (await fetch(base+key,{headers:{cookie}})).json();
 const confirm=await fetch(base+key+'/abrir',{method:'POST',headers:{cookie,'content-type':'application/json'},body:JSON.stringify({id:data.offers[0].id})});
 assert.equal(confirm.status,200);assert.deepEqual(await confirm.json(),{url});
 assert.deepEqual((await store.read()).weeks,{});
});
