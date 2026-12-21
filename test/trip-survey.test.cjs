'use strict';
const assert=require('node:assert/strict'),test=require('node:test'),{once}=require('node:events');
const {app}=require('../app.cjs'),{memory}=require('../lib/storage.cjs');
async function server(t){
 const store=memory();let current=new Date('2026-12-03T08:00:00Z'),requests=0;
 const credentials={mario:'mario-bico-trip-long',diana:'diana-bico-trip-long'};
 const s=app({store,credentials,secure:false,rand:()=>0,now:()=>current,tripDiscover:async q=>{
  requests++;assert(q.startDate<=q.endDate);
  return {status:'ok',destination:{name:q.destination,country:'Turquía',latitude:41,longitude:29},suggestions:Array.from({length:23},(_,n)=>({title:'Idea '+n,sourceUrl:'https://example.com/idea/'+n,category:'Visita',availability:'verify_hours'}))};
 }});
 s.listen(0,'127.0.0.1');await once(s,'listening');t.after(()=>new Promise(r=>s.close(r)));
 const base='http://127.0.0.1:'+s.address().port;
 const login=async who=>(await fetch(base+'/login',{method:'POST',redirect:'manual',body:new URLSearchParams({usuario:who,contraseña:credentials[who]})})).headers.get('set-cookie').split(';')[0];
 const [m,d]=await Promise.all([login('mario'),login('diana')]);
 async function req(cookie,path,body){
  const res=await fetch(base+path,{redirect:'manual',headers:{cookie,...(body?{'content-type':'application/json'}:{})},...(body?{method:'POST',body:JSON.stringify(body)}:{})});
  return {status:res.status,data:res.headers.get('content-type')?.includes('application/json')?await res.json():await res.text()};
 }
 return {m,d,req,requests:()=>requests,move:d=>{current=new Date(d);},
 post:(who,body)=>req(who,'/api/trip-survey',body),get:(who,id)=>req(who,'/api/trip-survey?id='+id)};
}
test('trip survey works ahead of time; twenty automatic ideas plus private multiselect and additions',async t=>{
 const x=await server(t),{m,d}=x;
 assert.equal((await x.req('','/api/trip-survey')).status,401);
 let result=await x.post(m,{type:'create',destination:'Estambul',start:'2027-10-15',end:'2027-10-18'});
 assert.equal(result.status,200);const id=result.data.trip.id;
 assert.equal((await x.req(m,'/api/state')).data.weeklyPause,null);
 const [a,b]=await Promise.all([x.post(m,{type:'discover',id}),x.post(d,{type:'discover',id})]);
 assert.equal(a.data.trip.ideas.length,20);assert.equal(b.data.trip.ideas.length,20);assert.equal(x.requests(),1);
 result=await x.post(d,{type:'idea',id,title:'Mercado de Diana',note:'Puesto favorito',link1:'https://example.com/maps',link2:'https://example.com/menu'});
 const ideas=result.data.trip.ideas,custom=ideas.at(-1),first=ideas[0].id,second=ideas[1].id;
 assert.equal(ideas.length,21);assert.equal(custom.by,'diana');assert.equal(custom.mapsUrl,'https://example.com/maps');assert.equal(custom.sourceUrl,'https://example.com/menu');
 assert.deepEqual(result.data.trip.myPicks,[]);
 assert.equal((await x.post(d,{type:'idea',id,title:'Bad link',link1:'javascript:alert(1)'})).status,400);
 const seen=ideas.map(i=>i.id);
 await x.post(m,{type:'answer',id,picks:[first,custom.id],seen});
 let v=(await x.get(d,id)).data.trip;
 assert.equal(v.peerAnswered,true);assert.deepEqual(v.matches,[]);assert.deepEqual(v.myPicks,[]);
 assert(!Object.hasOwn(v,'picks'));
 const blocked=await x.post(d,{type:'draw',id});assert.equal(blocked.status,409);
 await x.post(d,{type:'answer',id,picks:[first,second,custom.id],seen});
 v=(await x.get(m,id)).data.trip;assert.deepEqual(v.matches,[first,custom.id]);assert(!v.myPicks.includes(second));
 result=await x.post(d,{type:'draw',id});assert.deepEqual(result.data.trip.drawn,[first]);
 const diary=(await x.req(m,'/api/diario')).data;
 assert(diary.sources.some(z=>z.title==='Mercado de Diana'));
 await x.post(m,{type:'idea',id,title:'Un paseo nuevo'});
 v=(await x.get(d,id)).data.trip;
 assert.deepEqual(v.unseen,[v.ideas.at(-1).id]);assert.deepEqual(v.matches,[first,custom.id]);
});
test('a Friday trip pauses Thursday; edit/cancel restores availability without deleting its ideas',async t=>{
 const x=await server(t),{m,d}=x;
 const {data}=await x.post(m,{type:'create',destination:'Estambul',start:'2026-12-04',end:'2026-12-07'});
 const id=data.trip.id;
 await x.post(m,{type:'idea',id,title:'Paseo junto al agua'});
 let w=(await x.req(d,'/api/state')).data;assert.equal(w.weeklyPause.destination,'Estambul');
 assert.equal((await x.req(d,'/api/action',{type:'draw',week:w.week})).status,409);
 await x.post(m,{type:'cancel',id});
 w=(await x.req(m,'/api/state')).data;assert.equal(w.weeklyPause,null);
 assert.equal((await x.get(d,id)).data.trip.ideas[0].title,'Paseo junto al agua');
 await x.post(d,{type:'restore',id});assert((await x.req(m,'/api/state')).data.weeklyPause);
 await x.post(d,{type:'dates',id,start:'2026-12-14',end:'2026-12-16'});assert.equal((await x.req(m,'/api/state')).data.weeklyPause,null);
});
