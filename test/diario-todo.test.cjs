'use strict';
// 1.19.0: el diario recoge todo lo que hacéis (en casa y fuera) y muestra los planes acordados «Por marcar».
const assert=require('node:assert/strict'),test=require('node:test'),{once}=require('node:events');
const {app}=require('../app.cjs'),{memory}=require('../lib/storage.cjs');
async function server(t){
 const store=memory();const now=new Date('2026-12-20T09:00:00Z');
 const s=app({store,secure:false,credentials:{mario:'mario-diario-test-long',diana:'diana-diario-test-long'},now:()=>now,rand:()=>0});
 s.listen(0,'127.0.0.1');await once(s,'listening');t.after(()=>new Promise(r=>s.close(r)));
 const base='http://127.0.0.1:'+s.address().port;
 const login=async who=>(await fetch(base+'/login',{method:'POST',redirect:'manual',body:new URLSearchParams({usuario:who,contraseña:who+'-diario-test-long'})})).headers.get('set-cookie').split(';')[0];
 const req=async(cookie,path,data)=>{const r=await fetch(base+path,{redirect:'manual',headers:{cookie,...(data?{'content-type':'application/json'}:{})},...(data?{method:'POST',body:JSON.stringify(data)}:{})});return {status:r.status,data:r.headers.get('content-type')?.includes('application/json')?await r.json():await r.text()};};
 const [m,d]=await Promise.all([login('mario'),login('diana')]);
 return {store,m,d,req,base,journal:who=>req(who,'/api/diario').then(r=>r.data)};
}
const week=(category,name)=>({card:{category,title:'Carta'},choices:[{id:'a',name,web:'https://example.org/receta'}],agreed:'a',votes:{mario:'a',diana:'a'},agenda:{mario:[],diana:[]}});
test('un plan acordado sin anotar aparece «Por marcar» con En casa/Fuera y desaparece al marcarlo',async t=>{
 const x=await server(t);
 await x.store.modify(db=>{db.weeks['2026-12-17']=week('Cocina internacional en casa','Lubina al horno con patatas');db.weeks['2026-12-10']=week('Descubrir Galicia','Casco histórico de Betanzos');db.weeks['2026-12-03']={card:{category:'Comer fuera',title:'Carta'},choices:[{id:'a',name:'Sin acuerdo'}],agreed:null,votes:{mario:'a',diana:null},agenda:{mario:[],diana:[]}};});
 let j=await x.journal(x.m);
 assert.deepEqual(j.toMark.map(i=>[i.title,i.where,i.week]),[['Lubina al horno con patatas','casa','2026-12-17'],['Casco histórico de Betanzos','fuera','2026-12-10']]);
 const lub=j.toMark[0];
 // «Lo hicimos»: sin indicar dónde hereda En casa; desde 1.20.1 los planes en casa también guardan su punto.
 assert.equal((await x.req(x.d,'/api/diario',{type:'save',ref:lub.ref,title:lub.title,status:'done',date:'2026-12-19',lat:43.3,lng:-8.4,precision:'exacta'})).status,200);
 j=await x.journal(x.m);
 assert.deepEqual(j.toMark.map(i=>i.title),['Casco histórico de Betanzos']);
 const e=j.entries.find(e=>e.ref===lub.ref);assert.equal(e.where,'casa');assert.deepEqual(e.pin,{lat:43.3,lng:-8.4,precision:'exacta'});assert.equal(e.category,'Cocina internacional en casa');
 // «No lo hicimos» desde Por marcar.
 const b=j.toMark[0];
 assert.equal((await x.req(x.m,'/api/diario',{type:'save',ref:b.ref,title:b.title,category:b.category,where:b.where,status:'dropped',date:b.week})).status,200);
 j=await x.journal(x.d);assert.equal(j.toMark.length,0);assert.equal(j.entries.find(e=>e.ref===b.ref).where,'fuera');
 // Borrar la entrada devuelve el plan a «Por marcar».
 assert.equal((await x.req(x.m,'/api/diario',{type:'remove',id:e.id})).status,200);
 assert.deepEqual((await x.journal(x.m)).toMark.map(i=>i.title),['Lubina al horno con patatas']);
});
test('planes libres: dónde se valida, se infiere de la categoría y las entradas antiguas no se rompen',async t=>{
 const x=await server(t);
 assert.equal((await x.req(x.m,'/api/diario',{type:'save',title:'Pizza casera',status:'done',date:'2026-12-18',where:'sofá'})).status,400);
 assert.equal((await x.req(x.m,'/api/diario',{type:'save',title:'Peli y manta',status:'done',date:'2026-12-18',where:'casa'})).status,200);
 assert.equal((await x.req(x.m,'/api/diario',{type:'save',title:'Paseo por Mera',status:'done',date:'2026-12-18',place:'Mera'})).status,200);
 // Entrada guardada con 1.18.0 (sin campo where).
 await x.store.modify(db=>{db.diario.entries.vieja={ref:null,title:'Curry tailandés',date:'2026-12-01',category:'Planes en casa',status:'done',place:'',note:'',repeat:'',reason:'',pin:null};});
 const j=await x.journal(x.d),by=t=>j.entries.find(e=>e.title===t);
 assert.equal(by('Peli y manta').where,'casa');assert.equal(by('Paseo por Mera').where,'fuera');assert.equal(by('Curry tailandés').where,'casa');
 assert.equal((await x.store.read()).diario.entries.vieja.where,undefined);
 // Editar sin enviar where conserva el valor guardado.
 const id=by('Peli y manta').id;
 assert.equal((await x.req(x.m,'/api/diario',{type:'save',id,title:'Peli y manta',status:'done',date:'2026-12-18',note:'Otra vez'})).status,200);
 assert.equal((await x.journal(x.m)).entries.find(e=>e.id===id).where,'casa');
});
test('el diario 1.19 carga sus recursos nuevos y la portada enlaza el plan acordado',async t=>{
 const x=await server(t);
 const html=(await x.req(x.m,'/diario.html')).data;
 assert.match(html,/diario-121\.js/);assert.match(html,/diario-121\.css/);assert.match(html,/id="pormarcar"/);assert.match(html,/name="where"/);
 assert.ok(html.indexOf('id="memorias"')<html.indexOf('id="mapa"'));
 assert.doesNotMatch(html.toLowerCase(),/salida/);
 for(const p of ['/diario-121.js','/diario-121.css','/bico-ui-1.css','/diario-120.js','/diario-120.css','/diario-119.js','/diario-119.css','/diario-118.js','/diario-118.css','/diario-117.js','/diario-116.js','/leaflet-194.js','/diario-115.js','/citas-191.js','/diario-114.js','/citas-190.js'])assert.equal((await x.req(x.m,p)).status,200,p);
 assert.match((await x.req(x.m,'/citas-192.js')).data,/Apuntar en el diario/);
 assert.match((await x.req(x.m,'/')).data,/citas-192\.js/);
});
