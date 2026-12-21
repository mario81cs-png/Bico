'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {themes,select,rankFor,santiagoList,ferrolList,costList,carralPosts}=require('../lib/agenda-season.cjs');
const {runThursday}=require('../lib/thursday.cjs');
const {memory}=require('../lib/storage.cjs');
const {publicState}=require('../lib/model.cjs');
const A='2026-12-04',B='2026-12-06';
test('seasonal windows are time-dependent: Christmas, movable Holy Week, Entroido and autumn',()=>{
 assert.deepEqual(themes(A,B),['Nadal']);
 assert(themes('2027-03-26','2027-03-28').includes('Semana Santa'));
 assert(!themes('2026-03-26','2026-03-28').includes('Semana Santa'));
 assert(themes('2027-02-05','2027-02-07').includes('Entroido'));
 assert(themes('2026-10-23','2026-10-25').includes('Otoño'));
 const e={title:'Magosto veciñal',place:'Carral'};
 assert.equal(rankFor(e,themes(A,B)).theme,undefined);
 assert.equal(rankFor(e,themes('2026-10-23','2026-10-25')).theme,'Otoño');
});
test('keeps 20 varied plans and gives a tribute priority without filling with concerts',()=>{
 const make=(title,id)=>({id,title,place:'A Coruña',day:A,lastDay:B});
 const events=[make('Concerto Hombres G','music'),make('Tributo a Led Zeppelin','tribute'),make('Feira de Nadal','market'),make('Visita a un castillo','visit'),make('Semán do Pincho','food'),
  ...Array.from({length:36},(_,i)=>make((i%3===0?'Concerto ':'Exposición ')+i,'id'+i))];
 const result=select(events,A,B);
 assert.equal(result.length,20);
 assert(result.find(e=>e.id==='market')?.season==='Nadal');
 assert(result.find(e=>e.id==='food')&&result.find(e=>e.id==='visit'));
 assert(result.findIndex(e=>e.id==='tribute')>=0);
 assert(result.filter(e=>/concerto|tributo/i.test(e.title)).length<=2);
});
test('date-aware adapters for Santiago, Ferrol, Costa da Morte and focused Carral',()=>{
 const html='<div class="teaser-titulo"><a href="/axenda-cultural/mercado-nadal">Mercado de Nadal</a></div><div class="teaser-data">27/11/2026 - 05/01/2027</div>';
 assert.equal(santiagoList(html,A,B)[0].lastDay,B);
 assert.equal(santiagoList(html,'2027-01-08','2027-01-10').length,0);
 const fer='<div id="categorized-events-all"><div class="gt-event-style-3" data-event-id="123"><div class="gt-title"><a href="https://www.ferrolcultura.gal/index.php/event/teatro/">Teatro</a></div><div class="gt-date gt-start-date"><span>5 de Decembro de 2026</span></div></div></div>';
 assert.equal(ferrolList(fer,A,B)[0].day,'2026-12-05');
 const costa='<div class="jet-listing-grid__item x"><h3><a href="https://visitacostadamorte.com/agenda/carballo">Mercado en Carballo</a></h3><p>Fecha de inicio</p><div class="jet-listing-dynamic-field__content">viernes, 4 de diciembre de 2026</div>';
 assert.equal(costList(costa,A,B)[0].day,A);
 const post={id:123,date:'2026-11-26T14:00:00',link:'https://carral.es/blog/tapeando/',title:{rendered:'Tapeando Carral'},content:{rendered:'A iniciativa celebrarase do 4 ao 6 de decembro.'}};
 assert.equal(carralPosts([post],A,B)[0].title,'Tapeando Carral');
 assert.equal(carralPosts([{...post,date:'2025-11-26T14:00:00'}],A,B).length,0);
 const old=publicState({weeks:{},trips:{}},'mario',new Date('2026-12-10T12:00:00Z'));
 assert(old.events.length>0&&old.events.every(e=>e.day>='2026-12-11'));
});
test('Thursday searches even with no configured notification or subscribers',async()=>{
 const store=memory();let n=0;
 const r=await runThursday({store,now:new Date('2026-12-03T08:00:00Z'),agenda:{refresh:async()=>n++}});
 assert.equal(r.sent,0);assert.equal(n,1);
});
