'use strict';
const assert=require('node:assert/strict'),test=require('node:test'),{once}=require('node:events');
const {app}=require('../app.cjs'),{memory}=require('../lib/storage.cjs'),{view,mutate}=require('../lib/vuelos.cjs');
const now=new Date('2026-12-04T13:00:00Z');
const basic={type:'save',origin:'SCQ',destination:'Destino de prueba',destinationIata:'BCN',outDate:'2026-12-11',outHour:'17:00',outArrival:'19:00',backDate:'2026-12-12',backHour:'12:00',backArrival:'14:30',price:'119,98',airline:'Aerolínea de prueba',checked:true,booking:'https://example.com/flight',bag:'Bolso por persona',event:'Mercado de prueba',eventURL:'https://example.com/market'};
test('total is in exact cents, schedules local, stale and archived are never highlighted',()=>{
 const db={};mutate(db,'mario',basic,now);
 const a=view(db,'diana',now).offers[0];
 assert.equal(a.cents,11998);assert.equal(a.deal,true);assert.match(a.short,/sábado/);
 assert.equal(view(db,'diana',new Date(+now+2*86400000)).offers[0].active,false);
 assert.equal(view(db,'diana',new Date('2026-12-12T10:00:00Z')).offers[0].past,true);
 mutate(db,'diana',{type:'archive',id:a.id},now);assert.equal(view(db,'mario',now).offers[0].deal,false);
 mutate(db,'diana',{...basic,id:a.id,price:'120,01',backArrival:'17:00'},new Date(+now+1000));
 const b=view(db,'mario',now).offers[0];assert.equal(b.deal,false);assert.equal(b.short,null);assert.equal(b.archived,false);assert.equal(b.by,'diana');
});
test('rejects unchecked fares, insecure links, unsupported airports and wrong dates',()=>{
 for(const b of [{checked:false},{booking:'javascript:alert(1)'},{eventURL:'https://user:pass@example.com'},{price:'-20'},{price:'79,999'},{origin:'MAD'},{destinationIata:'SCQ'},{backDate:'2026-12-09'},{outDate:'2026-02-31'}]){
  assert.throws(()=>mutate({},'mario',{...basic,...b},now),e=>e.status===400);
 }
});
test('only signed-in profiles can see the same saved cards and modify the board',async t=>{
 const store=memory(),credentials={mario:'mario-flight-test-1',diana:'diana-flight-test-2'};
 const s=app({store,credentials,secure:false,now:()=>now});s.listen(0,'127.0.0.1');await once(s,'listening');t.after(()=>new Promise(r=>s.close(r)));
 const base='http://127.0.0.1:'+s.address().port;
 const login=async who=>(await fetch(base+'/login',{method:'POST',redirect:'manual',body:new URLSearchParams({usuario:who,contraseña:credentials[who]})})).headers.get('set-cookie').split(';')[0];
 const [m,d]=await Promise.all([login('mario'),login('diana')]);
 const get=(cookie,url)=>fetch(base+url,{headers:{cookie},redirect:'manual'});
 const post=(cookie,b,headers={})=>fetch(base+'/api/vuelos',{method:'POST',headers:{cookie,'content-type':'application/json',...headers},body:JSON.stringify(b)});
 assert.equal((await get('','/api/vuelos')).status,401);assert.equal((await get('','/vuelos.html')).status,303);
 assert.match(await (await get(m,'/vuelos.html')).text(),/Skyscanner/);
 assert.equal((await post(m,basic,{'sec-fetch-site':'cross-site'})).status,415);
 const res=await post(m,basic);assert.equal(res.status,200);const row=(await res.json()).offers[0];
 assert.equal((await (await get(d,'/api/vuelos')).json()).offers[0].id,row.id);
 assert.deepEqual((await store.read()).weeks,{});assert.deepEqual((await store.read()).trips,{});
 assert.equal((await post(d,{type:'archive',id:row.id})).status,200);
 assert.equal((await (await get(m,'/api/vuelos')).json()).offers[0].archived,true);
 assert.equal((await post(m,{type:'remove',id:row.id})).status,200);
 assert.deepEqual((await (await get(d,'/api/vuelos')).json()).offers,[]);
});
