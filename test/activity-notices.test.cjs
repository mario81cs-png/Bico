'use strict';
const assert=require('node:assert/strict'),test=require('node:test');
const {reserve,makeDelivery,nextVoteCopy}=require('../lib/activity-notices.cjs');
const {weekly,publicState}=require('../lib/model.cjs'),{memory}=require('../lib/storage.cjs');
const ep={mario:'https://fcm.googleapis.com/fcm/send/mobile-mario',diana:'https://fcm.googleapis.com/fcm/send/mobile-diana'};
const mk=endpoint=>({endpoint,keys:{auth:Buffer.alloc(16,3).toString('base64url'),p256dh:Buffer.alloc(65,7).toString('base64url')}});
async function harness(){
 const store=memory(),now=new Date('2026-12-03T17:00:00Z'),sent=[];
 const deliver=makeDelivery({contact:'https://example.net',webpush:{sendNotification:async (to,payload)=>sent.push([to.endpoint,JSON.parse(payload)])}});
 await store.modify(db=>db.pushTest={keys:{publicKey:'test-pub',privateKey:'test-secret'},subs:{mario:[mk(ep.mario)],diana:[mk(ep.diana)]},votePhones:ep,matchPhones:ep});
 const act=async(who,type,payload)=>{
  const jobs=await store.modify(db=>{
   const before=publicState(db,who,now);weekly(db,who,type,payload,now,()=>0);
   return reserve(db,who,type,before,publicState(db,who,now));
  });
  await deliver(store,jobs);
 };
 return {act,sent};
}
for(const [first,second] of [['mario','diana'],['diana','mario']])for(const same of [true,false]){
 test('both directions, '+first+' votes first, agreement '+same,async()=>{
  const {act,sent}=await harness();
  await act(first,'draw');await act(first,'vote','item-0');
  await act(second,'vote',same?'item-0':'item-1');
  assert.deepEqual(sent.map(([endpoint,{kind,by}])=>[endpoint,{kind,by}]),[[ep[second],{kind:'bico-peer-voted',by:first}],[ep[first],{kind:'bico-peer-voted',by:second}]]);
  assert.notEqual(sent[0][1].body.replace(/Mario|Diana/g,'X'),sent[1][1].body.replace(/Mario|Diana/g,'X'));
  assert(sent.every(([,p])=>p.body.length<160&&!p.body.includes('item-')));
  if(!same){await act(first,'vote','item-2');await act(first,'vote','item-1');}
  assert.equal(sent.length,2);
 });
}
test('agenda favourites never trigger vote notices, agenda match is separately optional',async()=>{
 const {act,sent}=await harness();
 await act('mario','event','carballo');assert.equal(sent.length,0);
 await act('diana','event','carballo');assert.deepEqual(sent.sort(),[[ep.mario,{kind:'bico-agenda-match'}],[ep.diana,{kind:'bico-agenda-match'}]].sort());
 await act('diana','event','carballo');await act('diana','event','carballo');assert.equal(sent.length,2);
});

test('each person gets 30 distinct variants before the cycle restarts',()=>{
 const db={};
 for(const [role,by] of [['mario','diana'],['diana','mario']]){
  const lines=Array.from({length:30},()=>nextVoteCopy(db,role,by));
  assert.equal(new Set(lines).size,30);assert.equal(nextVoteCopy(db,role,by),lines[0]);
 }
});
