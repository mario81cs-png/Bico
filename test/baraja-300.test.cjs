'use strict';
const assert=require('node:assert/strict'),test=require('node:test');
const cards=require('../data/catalog.json'),classic=require('../data/baraja-clasica.json'),{initial,weekly,publicState}=require('../lib/model.cjs');
const counts={'Descubrir Galicia':75,'Comer fuera':55,'Cocina internacional en casa':65,'Escapadas':15,'Cine y cultura':27,'Planes en casa':27,'Naturaleza y planes con Totó':25,'Experiencias especiales':11};
const thursday=new Date('2026-12-10T12:00:00Z');
test('the 300-card deck is balanced, stable, and has four or five distinct choices',()=>{
 assert.equal(cards.length,300);
 assert.equal(new Set(cards.map(c=>c.id)).size,300);
 assert.equal(new Set(cards.map(c=>c.title)).size,300);
 for(const [k,v] of Object.entries(counts))assert.equal(cards.filter(c=>c.category===k).length,v);
 for(const c of cards){
  assert(c.choices.length>=4&&c.choices.length<=5);assert.equal(new Set(c.choices.map(o=>o.name.trim().toLowerCase())).size,c.choices.length);
  assert(!c.choices.some(o=>o.name.includes('Yelmo Cines Espacio Coruña')));
  for(const o of c.choices){if(o.web)assert.equal(new URL(o.web).protocol,'https:');if(o.mapQuery)assert(o.mapQuery.trim().length>4);}
 }
 for(const prev of classic){const card=cards.find(c=>c.id===prev.id);assert.deepEqual(card.choices,prev.choices);assert.equal(card.title,prev.title);}
});
test('recent premium card keeps the next draw ordinary; history and unseen choices stay independent',()=>{
 const db=initial(),oldDate=new Date('2026-12-03T12:00:00Z');
 const n=cards.findIndex(c=>c.id==='escapada-noche');
 weekly(db,'mario','draw',null,oldDate,()=>(n+.1)/cards.length);
 const old=publicState(db,'mario',oldDate);
 assert.equal(old.card.special,true);
 weekly(db,'mario','vote',old.choices[0].id,oldDate);
 weekly(db,'diana','vote',old.choices[0].id,oldDate);
 for(const x of [0,.1,.25,.5,.75,.9,.9999]){
  const branch=structuredClone(db);weekly(branch,'mario','draw',null,thursday,()=>x);
  const s=publicState(branch,'mario',thursday);assert(!s.card.special);assert.equal(s.history[0].card.id,old.card.id);assert(s.choices.length>=4);
 }
});
test('an agreed restaurant does not come out again as the same name with an address',()=>{
 const db=initial(),oldDate=new Date('2026-12-03T12:00:00Z');
 weekly(db,'mario','draw',null,oldDate,()=>0);const choice=publicState(db,'mario',oldDate).choices[1];
 assert.equal(choice.name,'A Taberna de Cunqueiro');
 weekly(db,'mario','vote',choice.id,oldDate);weekly(db,'diana','vote',choice.id,oldDate);
 let seen=false;
 for(let i=0;i<550;i++){
  const branch=structuredClone(db);weekly(branch,'mario','draw',null,thursday,()=>i/550);const s=publicState(branch,'mario',thursday);
  if(s.card.id.startsWith('fuera-'))seen=true;
  assert(!s.choices.some(x=>x.name.startsWith(choice.name)));
 }
 assert(seen);
});
