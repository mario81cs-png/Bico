'use strict';
const assert=require('node:assert/strict'),test=require('node:test');
const {corunaDetail,oleiros,oleirosDates,sada,ticketmaster}=require('../lib/agenda-local.cjs');
const {mergeSources,service}=require('../lib/agenda.cjs');
const {memory}=require('../lib/storage.cjs'),{clock,publicState,weekly}=require('../lib/model.cjs');
const from='2026-12-04',to='2026-12-06';
const link='https://www.coruna.gal/web/gl/evento/x/suceso/42';
test('uses the municipal event dates, not the RSS publication date',()=>{
 const detail=(s,first=from,last=to)=>`<div class="detalleEvento"><section class="fechas">${s}<meta property="startDate" content="${first} 00:00:00.0"><meta property="endDate" content="${last} 00:00:00.0"></section><p property="location"><span property="name">Castelo</span></p>`;
 const row={id:'42',url:link,title:'Visita guiada',hint:'2026-12-02',extra:''};
 const e=corunaDetail(detail('Dende o 04/12/2026 ata o 06/12/2026'),row,from,to);
 assert.deepEqual([e.id,e.day,e.lastDay,e.category],['coruna-42',from,to,'Patrimonio y visitas']);
 assert.equal(corunaDetail(detail('Os días 03/12/2026 e 07/12/2026','2026-12-03','2026-12-07'),row,from,to),undefined);
 assert.equal(corunaDetail(detail('')+' EventCancelled',row,from,to),undefined);
});
test('Oleiros cross-month ranges and Sada local dates',()=>{
 assert.deepEqual(oleirosDates('28 noviembre-10 diciembre 2026'),['2026-11-28','2026-12-10']);
 assert.deepEqual(oleirosDates('28 diciembre-10 enero 2027'),['2026-12-28','2027-01-10']);
 assert.deepEqual(oleirosDates('5 de diciembre de 2026'),['2026-12-05','2026-12-05']);
 const o=(h)=>`<section id="agenda"><a href="${h}"><h4 class="agenda-tit">Feira</h4><p class="agenda-ubicacion">Praza</p><p class="agenda-fecha">5 de diciembre de 2026</p></a></section>`;
 assert.equal(oleiros(o('https://www.turismoleiros.org/es/agenda-evento/EVE000427/info'),from,to)[0].category,'Ferias y fiestas');
 assert.equal(oleiros(o('https://elsewhere.test/es/agenda-evento/EVE000427/info'),from,to).length,0);
 const d=`<section class='pagenda'><div class='miniagenda'><div><h3><a href='https://www.sada.gal/un-teatro'>Teatro en Sada</a></h3><span>05 / DEC\r / 2026 - 05 / DEC\r / 2026</span></div></div></section>`;
 assert.equal(sada(d,from,to)[0].day,'2026-12-05');assert.equal(sada(d,'2026-12-06',to).length,0);
});
test('preserves selected ids, deduplicates titles with programme prefix, provides partial cache',async()=>{
 const x={id:'xunta-1',title:'Cicatriz',category:'Danza',place:'A Coruña · Teatro',source:'https://www.cultura.gal/gl/evento/a',day:from,lastDay:to};
 const c={...x,id:'coruna-42',provider:'coruna',title:'TRCdanza: Cicatriz',source:link,score:62};
 const obtained=mergeSources({xunta:{events:[x]},coruna:{events:[c]}},[]);
 assert.deepEqual(obtained.map(e=>e.id),['xunta-1']);
 assert.deepEqual(mergeSources({xunta:{events:[x]},coruna:{events:[c]}},[],[c.id]).map(e=>e.id),[c.id]);
 const t=new Date('2026-12-03T19:00:00Z'),store=memory();
 let failed=false;
 const agenda=service({load:async()=>({xunta:{events:[]},coruna:failed?{events:[],failed:true}:{events:[c]}})});
 await agenda.refresh(store,clock(t),t);await store.modify(db=>weekly(db,'mario','event',c.id,t));
 failed=true;const later=new Date(+t+61*60000);await agenda.refresh(store,clock(later),later);
 const view=publicState(await store.read(),'mario',later);
 assert(view.agendaMeta.partial);assert(view.myAgenda.includes(c.id));assert(view.events.some(e=>e.id===c.id));
});
test('optional Ticketmaster filters date, cancellation, radius and outbound domain',async()=>{
 const x={id:'test1',name:'Concierto',dates:{status:{code:'onsale'},start:{localDate:from}},url:'https://www.ticketmaster.es/event/123',_embedded:{venues:[{city:{name:'A Coruña'},location:{latitude:43.36,longitude:-8.41}}]}};
 const y=await ticketmaster(from,to,async u=>{assert.equal(u.host,'app.ticketmaster.com');assert.equal(u.searchParams.get('countryCode'),'ES');
 return new Response(JSON.stringify({page:{},_embedded:{events:[x,{...x,id:'test2',dates:{...x.dates,status:{code:'cancelled'}}},{...x,id:'test3',url:'https://elsewhere.test/event/42'}]}}));},'fake-key');
 assert.deepEqual(y.map(e=>e.id),['ticketmaster-test1']);
});
