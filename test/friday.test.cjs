'use strict';
const assert=require('node:assert/strict'),test=require('node:test');
const {slot,nextCopy,runFriday}=require('../lib/friday.cjs'),{memory}=require('../lib/storage.cjs');
const copy=require('../data/avisos-bico.json');
const {weekly}=require('../lib/model.cjs');
const ep={mario:'https://fcm.googleapis.com/fcm/send/mobile-mario',diana:'https://fcm.googleapis.com/fcm/send/mobile-diana'};
const mk=endpoint=>({endpoint,keys:{auth:Buffer.alloc(16,3).toString('base64url'),p256dh:Buffer.alloc(65,7).toString('base64url')}});
const d=s=>new Date(s);
const localTimes=['2026-12-04T09:00:00Z','2026-12-04T17:00:00Z','2026-12-04T20:00:00Z'].map(d);
test('Friday windows use Galicia time year round and the banks rotate 40/30/15 times',()=>{
 assert.deepEqual(copy.map(v=>v.length),[40,30,15]);
 assert.deepEqual(localTimes.map(x=>slot(x)?.hour),['10','18','21']);
 assert.deepEqual(['2027-07-09T08:00:00Z','2027-07-09T16:00:00Z','2027-07-09T19:00:00Z'].map(s=>slot(d(s))?.hour),['10','18','21']);
 assert.equal(slot(d('2026-12-04T19:00:00Z')),null);
 assert.equal(slot(d('2026-12-05T09:00:00Z')),null);
 for(const who of ['mario','diana'])for(const i of [0,1,2]){
  const db={},xs=Array.from({length:copy[i].length},()=>nextCopy(db,who,i));
  assert.equal(new Set(xs).size,copy[i].length);assert.equal(xs[0],nextCopy(db,who,i));assert(xs.every(x=>x.length<=160&&!x.includes('{{')));
 }
});
async function setup(enabled=true){
 const store=memory(),sent=[],webpush={sendNotification:async(to,payload)=>sent.push([to.endpoint,JSON.parse(payload)])};
 const contact='https://example.net';
 const act=(who,k,id,when=localTimes[0])=>store.modify(db=>weekly(db,who,k,id,when,()=>0));
 const run=now=>runFriday({store,webpush,contact,now});
 await store.modify(db=>{db.pushTest={keys:{publicKey:'test-pub',privateKey:'test-secret'},subs:{mario:[mk(ep.mario)],diana:[mk(ep.diana)]},fridayPhones:enabled?ep:{}};});
 return {sent,act,run,store};
}
test('three reminders at most, only to the person with no vote, and Friday last notice is not a cutoff',async()=>{
 const {sent,act,run}=await setup();
 await act('mario','draw');
 await run(localTimes[0]);assert.equal(sent.length,0);
 await act('mario','vote','item-0');
 await Promise.all([run(localTimes[0]),run(localTimes[0])]);
 await run(localTimes[1]);await run(localTimes[2]);await run(localTimes[2]);
 assert.equal(sent.length,3);assert(sent.every(([to,p])=>to===ep.diana&&p.kind==='bico-friday'&&!p.body.includes('item-0')));
 await act('diana','vote','item-0',d('2026-12-04T21:20:00Z'));
});
test('stops immediately after a vote, a skip, or no explicit consent',async()=>{
 for(const action of ['vote','skip']){
  const {sent,act,run}=await setup();
  await act('diana','draw');await act('diana','vote','item-0');await run(localTimes[0]);
  assert.equal(sent[0][0],ep.mario);await act('mario',action,'item-1');
  await run(localTimes[1]);await run(localTimes[2]);assert.equal(sent.length,1);
 }
 const {sent,act,run}=await setup(false);
 await act('diana','draw');await act('diana','vote','item-0');await run(localTimes[0]);assert.equal(sent.length,0);
});
