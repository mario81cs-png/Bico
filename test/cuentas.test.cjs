'use strict';
const assert=require('node:assert/strict'),test=require('node:test'),{once}=require('node:events');
const {app}=require('../app.cjs'),{memory}=require('../lib/storage.cjs');
const credentials={mario:'demo-password-mario-1',diana:'demo-password-diana-2'};

async function serve(t){
 let at=new Date('2026-12-03T12:30:00Z');const mails=[];
 const mailer={async send(m){mails.push(m);}};
 const s=app({store:memory(),credentials,mailer,baseUrl:'https://bico.test',secure:false,rand:()=>0,now:()=>at});
 s.listen(0,'127.0.0.1');await once(s,'listening');
 t.after(()=>new Promise(r=>s.close(r)));
 const base='http://127.0.0.1:'+s.address().port;
 const send=(p,o)=>fetch(base+p,o);
 const cookieOf=r=>r.headers.get('set-cookie')?.split(';')[0];
 async function login(usuario,password){
  const r=await send('/login',{method:'POST',redirect:'manual',body:new URLSearchParams({usuario,contraseña:password})});
  return cookieOf(r);
 }
 async function post(cookie,path,b){
  const r=await send(path,{method:'POST',headers:{...(cookie?{cookie}:{}),'content-type':'application/json'},body:JSON.stringify(b)});
  return {status:r.status,data:await r.json(),cookie:cookieOf(r)};
 }
 async function get(cookie,path){const r=await send(path,{headers:cookie?{cookie}:{}});return {status:r.status,data:await r.json().catch(()=>null),r};}
 async function register(email,usuario,password='contraseña-larga',invitacion=''){
  const r=await post(null,'/api/registro',{email,usuario,contraseña:password,privacidad:true,invitacion});
  assert.equal(r.status,200,JSON.stringify(r.data));return r.cookie;
 }
 const meta=async cookie=>{const html=await(await send('/',{headers:{cookie}})).text();const m=html.match(/name="bico-nombres" content="([^"]*)"/);return JSON.parse(m[1].replace(/&quot;/g,'"').replace(/&lt;/g,'<').replace(/&amp;/g,'&'));};
 return {send,login,post,get,register,meta,mails,at:iso=>at=new Date(iso)};
}
const token=link=>new URL(link).searchParams.get('t');

test('Cuentas: registro, entrar con correo o usuario y datos repetidos',async t=>{
 const x=await serve(t);
 const c=await x.register('ana@example.com','Ana');
 assert.equal((await x.get(c,'/api/state')).data.who,'mario');
 assert.deepEqual(await x.meta(c),{yo:'mario',mario:'Ana',diana:null});
 assert.ok(await x.login('ana@example.com','contraseña-larga'));
 assert.ok(await x.login('ANA','contraseña-larga'));
 const bad=await x.send('/login',{method:'POST',redirect:'manual',body:new URLSearchParams({usuario:'ana',contraseña:'no'})});
 assert.match(bad.headers.get('location'),/error=1/);
 assert.equal((await x.post(null,'/api/registro',{email:'ana@example.com',usuario:'Otra',contraseña:'contraseña-larga',privacidad:true})).status,409);
 assert.equal((await x.post(null,'/api/registro',{email:'b@example.com',usuario:'ana',contraseña:'contraseña-larga',privacidad:true})).status,409);
 assert.equal((await x.post(null,'/api/registro',{email:'c@example.com',usuario:'Cris',contraseña:'contraseña-larga',privacidad:false})).status,400);
 // Mario y Diana siguen entrando como siempre.
 const m=await x.login('mario',credentials.mario);
 assert.deepEqual(await x.meta(m),{yo:'mario',mario:'Mario',diana:'Diana'});
});

test('Una persona sola decide con su voto',async t=>{
 const x=await serve(t);
 const c=await x.register('sola@example.com','Sola');
 const s=(await x.get(c,'/api/state')).data;
 await x.post(c,'/api/action',{week:s.week,type:'draw'});
 const opt=(await x.get(c,'/api/state')).data.choices[0].id;
 const v=(await x.post(c,'/api/action',{week:s.week,type:'vote',payload:opt})).data;
 assert.equal(v.agreed.id,opt);
});

test('Invitar, desvincular con copias sin nombres, mostrar, revincular y borrar',async t=>{
 const x=await serve(t);
 const a=await x.register('a@example.com','Alba'),inv=await x.post(a,'/api/cuenta',{type:'invite',email:'b@example.com'});
 assert.equal(inv.status,200);assert.equal(inv.data.emailed,true);assert.equal(x.mails.at(-1).to,'b@example.com');
 assert.match(x.mails.at(-1).text,/https:\/\/bico\.test\/unirse\?t=/);
 // Bruno se registra desde la invitación y entra en la pareja.
 const b=await x.register('b@example.com','Bruno','contraseña-larga',token(inv.data.link));
 assert.deepEqual(await x.meta(b),{yo:'diana',mario:'Alba',diana:'Bruno'});
 assert.equal((await x.post(a,'/api/cuenta',{type:'invite',email:'c@example.com'})).status,409,'máximo dos');
 // Un plan hecho con recuerdos de los dos.
 const saved=(await x.post(a,'/api/diario',{type:'save',title:'Betanzos',where:'fuera',status:'done',date:'2026-12-01',category:'Paseos'})).data;
 const id=saved.savedId;
 assert.equal((await x.post(a,'/api/diario/recuerdo',{type:'save',id,text:'Nota de Alba'})).status,200);
 assert.equal((await x.post(b,'/api/diario/recuerdo',{type:'save',id,text:'Nota de Bruno'})).status,200);
 // Desvincular exige escribir la palabra.
 assert.equal((await x.post(a,'/api/cuenta',{type:'unlink',confirm:'si'})).status,400);
 assert.equal((await x.post(a,'/api/cuenta',{type:'unlink',confirm:'DESVINCULAR'})).status,200);
 // Cada uno conserva el plan; el nombre del otro no aparece en ningún sitio.
 for(const [c,me,ex] of [[a,'Alba','Bruno'],[b,'Bruno','Alba']]){
  const names=await x.meta(c);assert.ok(!JSON.stringify(names).includes(ex));assert.ok(JSON.stringify(names).includes(me));
  const d=(await x.get(c,'/api/diario')).data;assert.ok(d.entries.some(e=>e.title==='Betanzos'));
  const zip=await x.send('/api/diario/recuerdos.zip?id='+id,{headers:{cookie:c}});
  const bytes=Buffer.from(await zip.arrayBuffer()).toString('latin1');
  assert.ok(!bytes.includes(ex)&&!bytes.includes('Nota de '+ex),'el ZIP no menciona a '+ex);
  assert.equal((await x.get(c,'/api/cuenta')).data.partner,null);
 }
 // Alba decide volver a mostrar a Bruno.
 const opts=(await x.get(a,'/api/cuenta')).data;assert.equal(opts.past.length,1);assert.equal(opts.past[0].name,'Bruno');
 await x.post(a,'/api/cuenta',{type:'show-past',key:opts.past[0].key,show:true});
 assert.equal((await x.meta(a))[opts.past[0].key],'Bruno');
 await x.post(a,'/api/cuenta',{type:'show-past',key:opts.past[0].key,show:false});
 // Revincular con la misma persona y recuperar todo como antes.
 const again=await x.post(a,'/api/cuenta',{type:'invite',email:'b@example.com'});
 const info=(await x.get(b,'/api/invitacion?t='+token(again.data.link))).data;
 assert.equal(info.again,true);assert.equal(info.history,true);
 assert.equal((await x.post(b,'/api/invitacion/aceptar',{t:token(again.data.link)})).status,409,'pide confirmar');
 assert.equal((await x.post(b,'/api/invitacion/aceptar',{t:token(again.data.link),confirm:true,restore:true})).status,200);
 assert.deepEqual(await x.meta(b),{yo:'diana',mario:'Alba',diana:'Bruno'});
 const rec=(await x.get(a,'/api/diario')).data.entries.find(e=>e.title==='Betanzos');
 assert.ok(rec,'el plan sigue');
 const r2=await x.post(a,'/api/diario/recuerdo',{type:'save',id,text:'Nota de Alba otra vez'});
 assert.equal(r2.data.recollections.diana.text,'Nota de Bruno','recupera las notas de Bruno');
 // Otra pareja más tarde: Alba se desvincula y se une con Carla, que empieza de cero.
 await x.post(a,'/api/cuenta',{type:'unlink',confirm:'desvincular'});
 const third=await x.post(a,'/api/cuenta',{type:'invite',email:'c@example.com'});
 const c=await x.register('c@example.com','Carla','contraseña-larga',token(third.data.link));
 assert.deepEqual(await x.meta(c),{yo:'diana',mario:'Alba',diana:'Carla'});
 const r3=(await x.post(c,'/api/diario/recuerdo',{type:'save',id,text:'Nota de Carla'})).data.recollections;
 assert.equal(r3.diana.text,'Nota de Carla');assert.ok(!JSON.stringify(r3).includes('Bruno'));
 // Borrar la cuenta de Bruno borra su rastro oculto en la copia de Alba.
 assert.equal((await x.post(b,'/api/cuenta',{type:'delete',contraseña:'mal'})).status,403);
 assert.equal((await x.post(b,'/api/cuenta',{type:'delete',contraseña:'contraseña-larga'})).status,200);
 assert.equal((await x.get(a,'/api/cuenta')).data.past.length,0);
 assert.equal((await x.get(b,'/api/state')).status,401);
});

test('Invitaciones: caducidad, enlace sin correo y páginas públicas',async t=>{
 const x=await serve(t);
 const a=await x.register('d@example.com','Dani'),inv=await x.post(a,'/api/cuenta',{type:'invite',email:'e@example.com'});
 assert.equal((await x.get(null,'/api/invitacion?t='+token(inv.data.link))).data.from,'Dani');
 x.at('2026-12-11T12:30:00Z');
 assert.equal((await x.get(null,'/api/invitacion?t='+token(inv.data.link))).status,410);
 for(const p of ['/registro','/unirse','/privacidad','/olvide','/cuentas-1.js','/cuentas-3.js','/recomendar-1.js'])assert.equal((await x.send(p)).status,200,p);
 assert.equal((await x.send('/cuenta',{redirect:'manual'})).status,303);
});

test('Cuentas: el día de la carta es un ajuste compartido de la pareja',async t=>{
 const x=await serve(t);
 x.at('2026-12-22T11:00:00Z');// martes
 const a=await x.register('ana@example.com','Ana');
 let s=(await x.get(a,'/api/state')).data;
 assert.equal(s.cycle.dayName,'jueves');assert.equal(s.cycle.mode,'siete');assert.equal(s.active,true);assert.equal(s.week,'2026-12-17');
 const r=await x.post(a,'/api/cuenta',{type:'invite',email:'bea@example.com'});
 const b=await x.register('bea@example.com','Bea','contraseña-larga',token(r.data.link));
 const c=await x.post(b,'/api/cuenta',{type:'cycle',day:2,mode:'siete'});
 assert.equal(c.status,200);assert.equal(c.data.cycle.dayName,'martes');
 s=(await x.get(a,'/api/state')).data;
 assert.equal(s.active,true);assert.equal(s.week,'2026-12-22');assert.equal(s.cycle.dayName,'martes');
 assert.equal((await x.post(a,'/api/action',{week:'2026-12-22',type:'draw'})).status,200);
 const d=await x.post(a,'/api/cuenta',{type:'cycle',day:5,mode:'domingo'});
 assert.equal(d.data.cycle.dayName,'martes');assert.equal(d.data.cycle.pending.dayName,'viernes');assert.equal(d.data.cycle.pending.firstOpen,'2027-01-01');
 assert.equal((await x.get(a,'/api/state')).data.week,'2026-12-22','la carta abierta no se corta');
 assert.equal((await x.post(a,'/api/cuenta',{type:'cycle',day:8,mode:'siete'})).status,400);
});
