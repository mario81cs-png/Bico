'use strict';
const assert=require('node:assert/strict'),test=require('node:test');
const {initial,weekly,publicState}=require('../lib/model.cjs'),{townsIn,recentTowns}=require('../lib/salidas.cjs');
const thursday=new Date('2026-12-24T12:00:00Z');
const towns=c=>new Set([...townsIn(c.card.title,c.card.id.replace(/-/g,' ')),...c.choices.flatMap(x=>[...townsIn(x.name)])]);

test('reconoce la localidad de cada plan',()=>{
 assert.deepEqual([...townsIn('Ponte Vella, Betanzos')],['Betanzos']);
 assert.deepEqual([...townsIn('Porto de Malpica')],['Malpica']);
 assert.deepEqual([...townsIn('Igrexa de Santiago, A Coruña')],['A Coruña']);
});
test('tras una salida a Betanzos, la carta no vuelve a proponer Betanzos',()=>{
 const db=initial();
 db.diario={entries:{x:{title:'Paseo por Betanzos',date:'2026-12-20',status:'done',where:'fuera'}}};
 assert(recentTowns(db).has('Betanzos'));
 for(let i=0;i<60;i++){const d=structuredClone(db);weekly(d,'mario','draw',null,thursday,()=>i/60);
  const c=publicState(d,'mario',thursday);assert(!towns(c).has('Betanzos'),c.card.title);}
});
test('cuenta solo las últimas 15 salidas y no la ciudad de casa',()=>{
 const db=initial();const e={};
 e.old={title:'Betanzos',date:'2026-01-01',status:'done',where:'fuera'};
 for(let i=0;i<15;i++)e['n'+i]={title:'Paseo por Ferrol',date:'2026-12-'+String(i+1).padStart(2,'0'),status:'done',where:'fuera'};
 e.home={title:'Cena en A Coruña',date:'2026-12-22',status:'done',where:'fuera'};
 db.diario={entries:e};
 const r=recentTowns(db);assert(!r.has('Betanzos'));assert(r.has('Ferrol'));assert(!r.has('A Coruña'));
});
