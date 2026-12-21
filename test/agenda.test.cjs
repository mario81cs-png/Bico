'use strict';
const assert=require('node:assert/strict'),test=require('node:test');
const {processFeed,fetchEvents,service}=require('../lib/agenda.cjs');
const {clock,publicState,weekly}=require('../lib/model.cjs');
const {memory}=require('../lib/storage.cjs');
function event(id,title,ds,df=ds,estado=null){
 return {id,titulo:title,data:{dataInicio:ds+' 15:30:00',dataFin:df+' 23:00:00'},estado,lugarCelebracion:{nome:'Praza',concello:{nome:'A Coruña'},localizacion:{longitude:-8.4,latitude:43.37}},url:'https://www.cultura.gal/gl/evento/1/1/'+id,tipoEvento:{nome:'Espectáculo'}};
}
const dates=['2026-12-04','2026-12-06'];
test('official feed selects dates, prioritizes fairs, rejects cancellations and outside links',async()=>{
 const rows=[event(1,'Teatro','2026-12-04'),event(2,'Feira de Nadal','2026-12-05'),event(3,'Pasado','2026-12-01'),event(4,'Cancelado','2026-12-04','2026-12-04',{chave:'cancelled'}),event(5,'Fecha futura','2026-12-07'),{...event(6,'Outro','2026-12-04'),url:'javascript:alert(1)'},event(7,'Feira de Nadal','2026-12-05')];
 let wanted;
 const found=await fetchEvents('2026-12-03','2026-12-03',async u=>{wanted=u;return new Response(JSON.stringify({listaAxenda:rows}),{headers:{'Content-Type':'application/json'}});});
 assert.equal(wanted.host,'www.cultura.gal');
 assert.equal(wanted.searchParams.get('inicio'),dates[0]);assert.equal(wanted.searchParams.get('fin'),dates[1]);
 assert.deepEqual(found.map(e=>e.id),['xunta-2','xunta-1']);assert.match(found[0].place,/15:30/);
 assert.equal(processFeed({listaAxenda:rows},'2026-12-06','2026-12-06').length,0);
});
test('refresh is shared, throttled, voteable, preserves same-week data on failure and rolls over',async()=>{
 const store=memory(),now=new Date('2026-12-03T17:00:00Z'),w=clock(now);let n=0,error=false;
 const load=service({load:async()=>{n++;if(error)throw Error('offline');return processFeed({listaAxenda:[event(9,'Mercado local','2026-12-04','2026-12-06')]},...dates);},log:{warn(){}}});
 await Promise.all([load.refresh(store,w,now),load.refresh(store,w,now)]);assert.equal(n,1);
 await load.refresh(store,w,new Date(+now+30000));assert.equal(n,1);
 const id='xunta-9';await store.modify(db=>weekly(db,'mario','event',id,now));assert.deepEqual(publicState(await store.read(),'diana',now).myAgenda,[]);
 await store.modify(db=>weekly(db,'diana','event',id,now));assert.equal(publicState(await store.read(),'mario',now).matches[0].id,id);
 const later=new Date(+now+3700000);error=true;await load.refresh(store,clock(later),later);
 const view=publicState(await store.read(),'diana',later);assert.equal(view.agendaMeta.failed,true);assert(view.events.some(e=>e.id===id));
 const next=new Date(+now+7*86400000);await load.refresh(store,clock(next),next);
 assert(publicState(await store.read(),'mario',next).events.every(e=>e.id!==id));
});
