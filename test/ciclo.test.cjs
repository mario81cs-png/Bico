'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const M=require('../lib/model.cjs'),{slot}=require('../lib/thursday.cjs'),F=require('../lib/friday.cjs');
const db=(ciclo,extra={})=>({weeks:{},trips:{},nextTrip:1,ciclo,...extra});
const at=(date,h='09')=>new Date(date+'T'+h+':00:00+01:00');

test('sin ajuste guardado, la carta sigue siendo de jueves a domingo',()=>{
 const d=db(undefined);
 assert.equal(M.clock('2026-12-24',d).week,'2026-12-24');
 assert.equal(M.clock('2026-12-27',d).active,true);
 assert.equal(M.clock('2026-12-28',d).active,false);
});
test('martes y 7 días: dura hasta el lunes siguiente',()=>{
 const d=db([{since:'2000-01-01',day:2,mode:'siete'}]);
 assert.deepEqual(['2026-12-22','2026-12-28'].map(x=>M.clock(x,d).week),['2026-12-22','2026-12-22']);
 assert.equal(M.clock('2026-12-28',d).active,true);
 assert.equal(M.clock('2026-12-29',d).week,'2026-12-29');
 assert.equal(M.clock('2026-12-24',d).next,'2026-12-29');
});
test('martes hasta el domingo: el lunes está cerrada',()=>{
 const d=db([{since:'2000-01-01',day:2,mode:'domingo'}]);
 assert.equal(M.clock('2026-12-27',d).active,true);
 assert.equal(M.clock('2026-12-28',d).active,false);
});
test('cambiar el día sin carta abierta entra ya; con carta, cuando acaba',()=>{
 const d=db(undefined);
 let r=M.setCycle(d,{day:6,mode:'siete'},'2026-12-22');// martes, carta de jueves cerrada
 assert.equal(r.pending?.dayName??r.dayName,'sábado');
 assert.equal(M.clock('2026-12-26',d).week,'2026-12-26');
 assert.equal(M.clock('2026-12-24',d).active,false,'el jueves ya no abre');
 const e=db(undefined,{weeks:{'2026-12-24':{card:{id:'x'},choices:[],votes:{}}}});
 r=M.setCycle(e,{day:2,mode:'siete'},'2026-12-25');
 assert.equal(r.dayName,'jueves');assert.equal(r.pending.dayName,'martes');assert.equal(r.pending.firstOpen,'2026-12-29');
 assert.equal(M.clock('2026-12-27',e).week,'2026-12-24','la carta del jueves sigue hasta el domingo');
 assert.equal(M.clock('2026-12-29',e).week,'2026-12-29');
 assert.throws(()=>M.setCycle(e,{day:9,mode:'siete'},'2026-12-25'));
 assert.throws(()=>M.setCycle(e,{day:1,mode:'otro'},'2026-12-25'));
});
test('los avisos siguen el día elegido',()=>{
 const d=db([{since:'2000-01-01',day:2,mode:'siete'}]);
 assert.equal(slot(at('2026-12-22'),d),'2026-12-22');
 assert.equal(slot(at('2026-12-24'),d),null);
 assert.equal(slot(at('2026-12-24'),null),'2026-12-24');
 assert.equal(F.slot(at('2026-12-23','10'),d)?.week,'2026-12-22');
 assert.equal(F.slot(at('2026-12-23','10'),d)?.day,'mércores');
 assert.equal(F.slot(at('2026-12-25','10'),d),null);
});
test('un viaje pausa el ciclo elegido',()=>{
 const d=db([{since:'2000-01-01',day:2,mode:'siete'}],{trips:{v:{id:'v',destination:'Lugo',start:'2026-12-28',end:'2026-12-28',days:{}}}});
 assert.ok(M.weeklyPause(d,'2026-12-23'));
 assert.equal(M.weeklyPause(d,'2026-12-30'),null);
});
