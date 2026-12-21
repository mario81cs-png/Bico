'use strict';
const assert=require('node:assert/strict'),test=require('node:test');
const {memory}=require('../lib/storage.cjs'),{subject,pushService}=require('../lib/push.cjs');
const {once}=require('node:events');
const {app}=require('../app.cjs');
const a='https://fcm.googleapis.com/fcm/send/token123';
const b='https://fcm.googleapis.com/wp/token456';
function sub(endpoint){return {endpoint,keys:{auth:Buffer.alloc(16,3).toString('base64url'),p256dh:Buffer.alloc(65,7).toString('base64url')}};}
test('push route is private, requires opt-in and sends only to the requesting device',async t=>{
 const store=memory(),sent=[],wp={generateVAPIDKeys:()=>({publicKey:'test-pub',privateKey:'test-secret'}),sendNotification:async (...args)=>sent.push(args)};
 const push=pushService({contact:'https://example.net',webpush:wp});
 const credentials={mario:'mario-test-long-123',diana:'diana-test-long-456'};
 const server=app({store,credentials,push,secure:false});
 server.listen(0,'127.0.0.1');await once(server,'listening');t.after(()=>new Promise(r=>server.close(r)));
 const base='http://127.0.0.1:'+server.address().port;
 const call=(path,c,body)=>fetch(base+path,{method:body?'POST':'GET',headers:{cookie:c||'',...(body?{'Content-Type':'application/json'}:{})},body:body&&JSON.stringify(body),redirect:'manual'});
 const login=async who=>(await fetch(base+'/login',{method:'POST',body:new URLSearchParams({usuario:who,contraseña:credentials[who]}),redirect:'manual'})).headers.get('set-cookie').split(';')[0];
 assert.equal((await call('/api/push/config')).status,401);
 const m=await login('mario'),d=await login('diana');
 assert.deepEqual(await (await call('/api/push/config',m)).json(),{enabled:true,publicKey:'test-pub'});
 assert.equal((await call('/api/push/test',m,{endpoint:a})).status,409);
 assert.equal((await call('/api/push/subscribe',m,{subscription:sub('http://127.0.0.1/wp/dummy')})).status,400);
 assert.equal((await call('/api/push/subscribe',m,{subscription:sub(a)})).status,200);
 assert.equal((await call('/api/push/subscribe',d,{subscription:sub(a)})).status,409);
 assert.equal((await call('/api/push/subscribe',d,{subscription:sub(b)})).status,200);
 assert.equal((await call('/api/push/test',m,{endpoint:b})).status,409);
 assert.equal((await call('/api/push/test',m,{endpoint:a})).status,200);
 assert.equal((await call('/api/push/test',m,{endpoint:a})).status,429);
 assert.deepEqual(sent.map(args=>[args[0].endpoint,JSON.parse(args[1])]),[[a,{kind:'bico-test'}]]);
 assert.equal((await call('/api/logout',m,{endpoint:a})).status,200);
 assert.deepEqual((await store.read()).pushTest.subs.mario,[]);
});
test('VAPID keys are real and generated only once with the official package',async()=>{
 const store=memory(),push=pushService({contact:subject({BICO_PUSH_SUBJECT:'https://example.net'})});
 const [x,y]=await Promise.all([push.config(store),push.config(store)]);
 assert.equal(x.publicKey,y.publicKey);assert.equal(Buffer.from(x.publicKey,'base64url').length,65);
 assert.equal(Buffer.from((await store.read()).pushTest.keys.privateKey,'base64url').length,32);
});
