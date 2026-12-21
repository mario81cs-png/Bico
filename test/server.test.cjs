'use strict';
const assert=require('node:assert/strict'),test=require('node:test'),{once}=require('node:events');
const {app}=require('../app.cjs'),{memory}=require('../lib/storage.cjs'),{clock:clockFull}=require('../lib/model.cjs');
const credentials={mario:'demo-password-mario-1',diana:'demo-password-diana-2'};
async function serve(t,store=memory()){
 let at=new Date('2026-12-03T12:30:00Z'),picks=0;
 const s=app({store,credentials,secure:false,rand:()=>{picks++;return 0;},now:()=>at});
 s.listen(0,'127.0.0.1');await once(s,'listening');
 t.after(()=>new Promise(r=>s.close(r)));
 const base='http://127.0.0.1:'+s.address().port;
 const send=(path,options)=>fetch(base+path,options);
 async function login(who,password=credentials[who]){
  const r=await send('/login',{method:'POST',redirect:'manual',body:new URLSearchParams({usuario:who,contraseña:password})});
  return {r,cookie:r.headers.get('set-cookie')?.split(';')[0]};
 }
 async function get(cookie,path='/api/state'){
  const r=await send(path,{headers:{cookie}});return {status:r.status,data:await r.json()};
 }
 async function post(cookie,path,b){
  const r=await send(path,{method:'POST',headers:{cookie,'content-type':'application/json'},body:JSON.stringify(b)});
  return {status:r.status,data:await r.json()};
 }
 return {send,login,get,post,picks:()=>picks,at:iso=>at=new Date(iso)};
}
test('Madrid Thursday boundaries use local time and handle DST',()=>{
 const clock=(d)=>{const {date,week,next,active}=clockFull(d);return {date,week,next,active};};
 assert.deepEqual(clock(new Date('2026-12-02T22:59:59Z')),{date:'2026-12-02',week:'2026-11-26',next:'2026-12-03',active:false});
 assert.deepEqual(clock(new Date('2026-12-02T23:00:00Z')),{date:'2026-12-03',week:'2026-12-03',next:'2026-12-10',active:true});
 assert.equal(clock(new Date('2026-07-01T22:00:00Z')).active,true);
 assert.equal(clock(new Date('2026-12-06T23:00:00Z')).active,false);
});
test('HTTP auth: private routes, distinct sessions, incorrect password, signed cookies, asset paths',async t=>{
 const x=await serve(t);
 assert.equal((await x.get('')).status,401);
 assert.equal((await x.send('/',{redirect:'manual'})).headers.get('location'),'/login');
 const w=await x.login('mario','wrong');assert.equal(w.r.headers.get('location'),'/login?error=1');
 assert.match(await(await x.send('/login?error=1')).text(),/id="login-error" class="err">/);
 const m=await x.login('mario'),d=await x.login('diana');
 assert.equal(m.r.status,303);assert.match(m.r.headers.get('set-cookie'),/HttpOnly; SameSite=Lax/);
 assert.equal((await x.get(m.cookie)).data.who,'mario');assert.equal((await x.get(d.cookie)).data.who,'diana');
 assert.equal((await x.get(m.cookie.replace(/=u(\d)\./,(_,n)=>'=u'+(+n+1)+'.'))).status,401);
 assert.equal((await x.send('/bico.svg')).status,200);
 assert.match(await(await x.send('/',{headers:{cookie:m.cookie}})).text(),/Holi! Son Bico/);
 assert.match(await(await x.send('/viajes.html',{headers:{cookie:d.cookie}})).text(),/Crear un viaje/);
 assert.equal((await x.send('/../server.cjs',{headers:{cookie:m.cookie},redirect:'manual'})).status,404);
 const drop=await x.send('/api/logout',{method:'POST',headers:{'content-type':'application/json',cookie:m.cookie},body:'{}'});
 assert.match(drop.headers.get('set-cookie'),/Max-Age=0/);
});
test('HTTP shared week: concurrent open, private agenda and votes, proposal that does not vote, agreement persists',async t=>{
 const x=await serve(t),m=(await x.login('mario')).cookie,d=(await x.login('diana')).cookie,week='2026-12-03';
 const move=(c,type,payload)=>x.post(c,'/api/action',{week,type,payload});
 const [a,b]=await Promise.all([move(m,'draw'),move(d,'draw')]);
 assert.equal(a.status,200);assert.deepEqual(a.data.card,b.data.card);assert.equal(x.picks(),1);
 assert.equal((await move(m,'event','carballo')).data.matches.length,0);
 assert.deepEqual((await x.get(d)).data.myAgenda,[]);
 assert.equal((await move(d,'event','carballo')).data.matches[0].id,'carballo');
 const add=await move(m,'proposal',{name:'Novo plan',note:'Camiñar',web:'https://example.com/plan',maps:''});
 assert.equal(add.data.myVote,null);assert.equal(add.data.choices.at(-1).by,'mario');
 const id=add.data.choices.at(-1).id;
 assert.equal((await move(m,'vote',id)).data.agreed,null);
 const peer=(await x.get(d)).data;
 assert.equal(peer.peerVoted,true);assert.equal(peer.myVote,null);assert(!Object.hasOwn(peer,'votes'));assert.equal(peer.agreed,null);
 assert.equal((await move(d,'vote','item-0')).data.history.length,0);
 const match=await move(d,'vote',id);assert.equal(match.data.agreed.name,'Novo plan');assert.equal(match.data.history.length,1);
 assert.equal((await x.get(m)).data.history[0].plan.name,'Novo plan');
 assert.equal((await move(d,'vote','item-0')).status,409);
 x.at('2026-12-07T09:00:00Z');assert.equal((await move(d,'draw')).status,409);
 x.at('2026-12-10T09:00:00Z');const next=(await x.get(d)).data;assert(next.events.every(e=>e.day>='2026-12-11'));assert(next.events.some(e=>e.id==='carballo-feira-doce-2026'));assert.equal(next.history.length,1);
});
test('independent trips share only their own votes, proposals and agreed history',async t=>{
 const x=await serve(t),m=(await x.login('mario')).cookie,d=(await x.login('diana')).cookie;
 const mpost=(b)=>x.post(m,'/api/trips',b),dpost=(b)=>x.post(d,'/api/trips',b);
 const made=await mpost({type:'create',destination:'Madrid',start:'2026-12-19',end:'2026-12-23'});
 assert.equal(made.status,200);
 const id=made.data.trip.id,date='2026-12-20';
 assert.equal((await dpost({type:'draw',id,date:'2026-12-24'})).status,400);
 assert((await dpost({type:'draw',id,date})).data.trip.choices.length>0);
 const added=await mpost({type:'proposal',id,date,payload:{name:'Paseo xuntos',web:'https://example.com'}});
 const opt=added.data.trip.choices.at(-1).id;
 assert.equal((await mpost({type:'vote',id,date,payload:opt})).data.trip.agreed,null);
 assert.equal((await dpost({type:'vote',id,date,payload:opt})).data.trip.history[0].plan.name,'Paseo xuntos');
 assert.equal((await x.get(d)).data.history.length,0);
});
