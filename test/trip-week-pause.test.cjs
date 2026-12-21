'use strict';
const assert=require('node:assert/strict'),test=require('node:test'),{once}=require('node:events');
const {memory}=require('../lib/storage.cjs');
const {initial,weekly,weeklyPause,publicState,tripAct}=require('../lib/model.cjs');
const {runThursday}=require('../lib/thursday.cjs'),{runFriday}=require('../lib/friday.cjs');
const dt=s=>new Date(s);
const friTrip={type:'create',destination:'Madrid',start:'2026-12-11',end:'2026-12-11'};
const endpoints={mario:'https://fcm.googleapis.com/fcm/send/pause-mario',diana:'https://fcm.googleapis.com/fcm/send/pause-diana'};
const mk=endpoint=>({endpoint,keys:{auth:Buffer.alloc(16,3).toString('base64url'),p256dh:Buffer.alloc(65,7).toString('base64url')}});
const push={keys:{publicKey:'test-pub',privateKey:'test-secret'},subs:{mario:[mk(endpoints.mario)],diana:[mk(endpoints.diana)]},weeklyPhones:endpoints,fridayPhones:endpoints};
test('a Friday trip pauses Thursday through Sunday, but not a historical row; next non-overlapping Thursday opens',()=>{
 const db=initial();
 weekly(db,'mario','draw',null,dt('2026-12-03T08:00:00Z'),()=>0);
 weekly(db,'mario','vote','item-0',dt('2026-12-03T09:00:00Z'),()=>0);
 weekly(db,'diana','vote','item-0',dt('2026-12-03T09:00:00Z'),()=>0);
 const old=structuredClone(db.weeks['2026-12-03']);
 const row=tripAct(db,'mario',friTrip);
 for(const local=new Date('2026-12-10T00:00:00Z');local.getUTCDate()<=13;local.setUTCDate(local.getUTCDate()+1)){
  const s=publicState(db,'mario',local);assert.equal(s.weeklyPause.id,row.id);assert.equal(s.history[0].plan.name,'Peculiar');
  for(const action of ['draw','vote','proposal','event','skip'])assert.throws(()=>weekly(db,'mario',action,'item-0',local,()=>0),e=>e.status===409);
 }
 assert.equal(db.weeks['2026-12-10'],undefined);assert.deepEqual(db.weeks['2026-12-03'],old);
 assert.equal(weeklyPause(db,'2026-12-17'),null);assert.equal(publicState(db,'diana',dt('2026-12-10T01:00:00Z')).nextOpen,'2026-12-17');
 weekly(db,'diana','draw',null,dt('2026-12-17T01:00:00Z'),()=>0);
 assert.equal(publicState(db,'mario',dt('2026-12-17T02:00:00Z')).open,true);
});
test('preserves active votes and skips all occupied weekends; weekdays-only or cancelled trips do not count',()=>{
 const db=initial(),th=dt('2026-12-10T08:00:00Z');
 weekly(db,'mario','draw',null,th,()=>0);weekly(db,'mario','vote','item-0',th,()=>0);
 const saved=structuredClone(db.weeks['2026-12-10']);
 const row=tripAct(db,'diana',{...friTrip,end:'2026-12-20'});
 tripAct(db,'diana',{...friTrip,destination:'Lugo',start:'2026-12-07',end:'2026-12-09'});
 assert.equal(weeklyPause(db,'2026-12-03'),null);
 const s=publicState(db,'mario',th);
 assert.equal(s.myVote,'item-0');assert.equal(s.skipped,false);assert.equal(s.nextOpen,'2026-12-24');
 assert.deepEqual(db.weeks['2026-12-10'],saved);
 db.trips[row.id].cancelled=true;
 assert.equal(weeklyPause(db,'2026-12-10'),null);
 assert.equal(publicState(db,'mario',th).nextOpen,'2026-12-17');
});
test('Thursday and Friday pushes are suppressed before claim and when a booking appears just after claim',async()=>{
 const th=dt('2026-12-10T08:00:00Z'),fr=dt('2026-12-11T09:00:00Z'),contact='https://example.net';
 for(const race of [false,true])for(const [run,now] of [[runThursday,th],[runFriday,fr]]){
  const store=memory();
  await store.modify(db=>{
   db.pushTest=structuredClone(push);
   weekly(db,'mario','draw',null,th,()=>0);weekly(db,'mario','vote','item-0',th,()=>0);
   if(!race)tripAct(db,'mario',friTrip);
  });
  let sends=0,modified=false,refreshes=0;
  const wrapper={read:()=>store.read(),modify:async fn=>{
   const result=await store.modify(fn);
   if(race&&!modified){modified=true;await store.modify(db=>tripAct(db,'diana',friTrip));}
   return result;
  }};
  const result=await run({store:wrapper,contact,now,webpush:{sendNotification:async()=>{sends++;}},agenda:{refresh:async()=>{refreshes++;}}});
  assert.equal(result.sent,0);assert.equal(sends,0);assert.equal(refreshes,run===runThursday?1:0);
 }
});
test('authenticated HTTP state shows pause and refuses weekly actions; trip draws remain independent',async t=>{
 const {app}=require('../app.cjs');
 const store=memory();await store.modify(db=>tripAct(db,'mario',friTrip));
 const pass='pause-fixture-password-1';
 const srv=app({store,credentials:{mario:pass,diana:'pause-fixture-password-2'},secure:false,now:()=>dt('2026-12-09T23:15:00Z')});
 srv.listen(0,'127.0.0.1');await once(srv,'listening');
 t.after(()=>new Promise(r=>srv.close(r)));
 const base='http://127.0.0.1:'+srv.address().port;
 const login=await fetch(base+'/login',{method:'POST',redirect:'manual',body:new URLSearchParams({usuario:'mario',contraseña:pass})});
 const cookie=login.headers.get('set-cookie').split(';')[0];
 const get=path=>fetch(base+path,{headers:{cookie}});
 const post=(path,b)=>fetch(base+path,{method:'POST',headers:{cookie,'content-type':'application/json'},body:JSON.stringify(b)});
 const s=await(await get('/api/state')).json();
 assert.equal(s.week,'2026-12-10');assert.equal(s.weeklyPause.destination,'Madrid');
 assert.equal((await post('/api/action',{type:'draw',week:s.week})).status,409);
 const tr=await post('/api/trips',{type:'draw',id:s.weeklyPause.id,date:'2026-12-11'});
 assert.equal(tr.status,200);assert.equal((await tr.json()).trip.open,true);
});
