'use strict';
// 1.20.0: coordenadas exactas desde enlaces de Google Maps (también cortos) y mapa OpenStreetMap.
const assert=require('node:assert/strict'),test=require('node:test'),{once}=require('node:events');
const {app}=require('../app.cjs'),{memory}=require('../lib/storage.cjs'),{coordsIn,resolveMaps,townInLink}=require('../lib/diario.cjs');
const redirect=to=>({headers:{get:k=>k==='location'?to:null}});
test('lee coordenadas de los formatos de enlace de Google Maps',()=>{
 assert.deepEqual(coordsIn('https://www.google.com/maps/place/Hotel/@43.37,-8.40,17z/data=!4m6!3m5!8m2!3d43.3712345!4d-8.3987654'),{lat:43.3712345,lng:-8.3987654,precision:'exacta'});
 assert.deepEqual(coordsIn('https://www.google.com/maps/@43.1,-8.2,15z'),{lat:43.1,lng:-8.2,precision:'exacta'});
 assert.deepEqual(coordsIn('https://www.google.com/maps/search/?api=1&query=43.37%2C-8.4'),{lat:43.37,lng:-8.4,precision:'exacta'});
 assert.equal(coordsIn('https://maps.app.goo.gl/abc123'),null);
 assert.equal(coordsIn('https://www.google.com/maps/@143.1,-8.2,15z'),null);
});
test('abre enlaces cortos solo hacia Google y entiende la página de consentimiento',async()=>{
 const seen=[];
 const chain={'https://maps.app.goo.gl/abc':redirect('https://consent.google.com/m?continue='+encodeURIComponent('https://www.google.com/maps/place/X/@43.3,-8.4,17z/data=!3d43.31!4d-8.41'))};
 const fetchImpl=async u=>{seen.push(u);return chain[u]||redirect(null);};
 const out=await resolveMaps('https://maps.app.goo.gl/abc',{fetchImpl});
 assert.deepEqual(coordsIn(out),{lat:43.31,lng:-8.41,precision:'exacta'});assert.deepEqual(seen,['https://maps.app.goo.gl/abc']);
 assert.equal(await resolveMaps('https://maps.app.goo.gl/x',{fetchImpl:async()=>redirect('https://evil.example/@1,1')}),null);
 assert.equal(await resolveMaps('https://example.com/maps',{fetchImpl:async()=>{throw Error('no debe llamarse');}}),null);
 assert.equal(await resolveMaps('https://maps.app.goo.gl/y',{fetchImpl:async()=>{throw Error('sin red');}}),null);
});
test('al guardar un plan con enlace corto, Bico guarda el punto exacto y respeta un punto puesto a mano',async t=>{
 const store=memory(),calls=[];
 const s=app({store,secure:false,credentials:{mario:'mario-diario-test-long',diana:'diana-diario-test-long'},now:()=>new Date('2026-12-20T09:00:00Z'),
  resolveMaps:async u=>{calls.push(u);return 'https://www.google.com/maps/place/Hotel+Plaza/@43.36,-8.4,17z/data=!3d43.3701!4d-8.4012';}});
 s.listen(0,'127.0.0.1');await once(s,'listening');t.after(()=>new Promise(r=>s.close(r)));
 const base='http://127.0.0.1:'+s.address().port;
 const cookie=(await fetch(base+'/login',{method:'POST',redirect:'manual',body:new URLSearchParams({usuario:'mario',contraseña:'mario-diario-test-long'})})).headers.get('set-cookie').split(';')[0];
 const post=b=>fetch(base+'/api/diario',{method:'POST',headers:{cookie,'content-type':'application/json'},body:JSON.stringify(b)}).then(async r=>({status:r.status,data:await r.json()}));
 let r=await post({type:'save',title:'Desayuno',status:'done',date:'2026-12-06',place:'Hotel Plaza',maps:'https://maps.app.goo.gl/abc',findPin:true,where:'fuera'});
 assert.equal(r.status,200);let e=r.data.entries[0];
 assert.deepEqual(e.pin,{lat:43.3701,lng:-8.4012,precision:'exacta'});assert.equal(e.maps,'https://maps.app.goo.gl/abc');
 // Punto ajustado a mano: no se consulta el enlace.
 r=await post({type:'save',id:e.id,title:'Desayuno',status:'done',date:'2026-12-06',maps:'https://maps.app.goo.gl/abc',lat:43.1,lng:-8.1,precision:'exacta',findPin:false,where:'fuera'});
 assert.deepEqual(r.data.entries[0].pin,{lat:43.1,lng:-8.1,precision:'exacta'});assert.equal(calls.length,1);
 // En casa: también sale en el mapa con su punto.
 r=await post({type:'save',title:'Cena en casa',status:'done',date:'2026-12-19',maps:'https://maps.app.goo.gl/def',findPin:true,where:'casa'});
 assert.deepEqual(r.data.entries.find(x=>x.title==='Cena en casa').pin,{lat:43.3701,lng:-8.4012,precision:'exacta'});
 const csp=(await fetch(base+'/diario.html',{headers:{cookie}})).headers.get('content-security-policy');
 assert.match(csp,/img-src 'self' data: https:\/\/tile\.openstreetmap\.org;/);
});
test('enlaces compartidos desde el móvil sin coordenadas: lee la página de Google o, al menos, la localidad',async()=>{
 const r=(loc,status=302,body='')=>({status,headers:{get:k=>k==='location'?loc:null},text:async()=>body});
 const q='https://maps.google.com/maps?q=Hotel+Plaza,+R%C3%BAa+X,+15001+A+Coru%C3%B1a&ftid=0x1:0x2&g_st=aw';
 const page=body=>({'https://maps.app.goo.gl/m':r(q),[q]:r('https://www.google.com/maps?q=x'),'https://www.google.com/maps?q=x':r(null,200,body)});
 let chain=page('<meta content="https://maps.google.com/maps/api/staticmap?center=43.3667%2C-8.4061&amp;zoom=15" property="og:image">');
 assert.deepEqual(coordsIn(await resolveMaps('https://maps.app.goo.gl/m',{fetchImpl:async u=>chain[u]})),{lat:43.3667,lng:-8.4061,precision:'exacta'});
 chain=page('<script>window.APP_INITIALIZATION_STATE=[[[2475.3,-8.4061,43.3667],[0,0,0]]]</script>');
 assert.deepEqual(coordsIn(await resolveMaps('https://maps.app.goo.gl/m',{fetchImpl:async u=>chain[u]})),{lat:43.3667,lng:-8.4061,precision:'exacta'});
 chain=page('sin coordenadas');
 const t=await resolveMaps('https://maps.app.goo.gl/m',{fetchImpl:async u=>chain[u]});
 assert.equal(coordsIn(t),null);assert.equal(townInLink(t).precision,'localidad');assert.equal(townInLink(t).lat,townInLink('A Coruña').lat);
 // Consentimiento: sigue el destino de «continue».
 chain={'https://maps.app.goo.gl/c':r('https://consent.google.com/ml?continue='+encodeURIComponent('https://www.google.com/maps?q=y')),'https://www.google.com/maps?q=y':r(null,200,'center=43.1%2C-8.2')};
 assert.deepEqual(coordsIn(await resolveMaps('https://maps.app.goo.gl/c',{fetchImpl:async u=>chain[u]})),{lat:43.1,lng:-8.2,precision:'exacta'});
 assert.equal(townInLink('https://www.google.com/maps?q=Bar+Pepe'),null);
});

test('enlace «Compartir» sin coordenadas: busca la dirección en OpenStreetMap y no confunde la calle con Santiago',async()=>{
 const d=require('../lib/diario.cjs');
 const place='https://www.google.com/maps/place/Plaza,+R.+Santiago+Rey+Fern%C3%A1ndez+Latorre,+45,+15006+A+Coru%C3%B1a/data=!4m2!3m1!1s0x1:0x2';
 const r=(loc,st=200,json=null)=>({status:st,ok:st<300,headers:{get:k=>k==='location'?loc:null},text:async()=>'<html></html>',json:async()=>json});
 const base=async u=>u.startsWith('https://maps.app')?r(place,302):r(null,200);
 const ok=await d.resolveMaps('https://maps.app.goo.gl/abc',{fetchImpl:async u=>u.includes('nominatim')?r(null,200,[{lat:'43.36652',lon:'-8.40551'}]):base(u)});
 assert.deepEqual(d.coordsIn(ok),{lat:43.36652,lng:-8.40551,precision:'exacta'});
 const down=await d.resolveMaps('https://maps.app.goo.gl/abc',{fetchImpl:async u=>u.includes('nominatim')?r(null,503):base(u)});
 assert.equal(d.coordsIn(down),null);
 assert.deepEqual(d.townInLink(down),{lat:43.3713,lng:-8.396,precision:'localidad'});
});

test('casa: se guarda una vez, sale en la vista y se puede borrar',()=>{
 const d=require('../lib/diario.cjs'),t=new Date('2026-12-20T09:00:00+01:00'),db={};
 assert.equal(d.mutate(db,{type:'home',lat:43.3600000,lng:-8.4000000},t),null);
 assert.deepEqual(d.view(db,'mario',t).home,{lat:43.3600000,lng:-8.4000000});
 assert.throws(()=>d.mutate(db,{type:'home',lat:200,lng:0},t),/no válidas/);
 d.mutate(db,{type:'home',lat:null},t);
 assert.equal(d.view(db,'mario',t).home,null);
});
