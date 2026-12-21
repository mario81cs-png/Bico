'use strict';
const assert=require('node:assert/strict'),test=require('node:test');
const {tribeRows,betLinks,betDetail}=require('../lib/agenda-afinada.cjs'),{mergeSources}=require('../lib/agenda.cjs'),{publicState}=require('../lib/model.cjs');
const from='2026-12-11',to='2026-12-13';
const bet='https://novas.betanzos.es',hoxe='https://betanzoshoxe.es';
const r=(o={})=>({id:42,status:'publish',url:bet+'/evento/mercado-42/',title:'Feira de artesanía',start_date:'2026-12-09 10:00:00',end_date:'2026-12-19 10:00:00',description:'Aberto de martes a sábado.',venue:{venue:'Arquivo',city:'Betanzos'},...o});
test('municipal calendar uses event dates with overlapping weekends and known closed dates',()=>{
 const rows=tribeRows('novasbetanzos',{events:[r(),r({id:43,url:bet+'/evento/visita-guiada-betanzos-monumental-39/',title:'Visita guiada Betanzos monumental',start_date:'2026-12-12 11:00:00'}),r({id:44,title:'Visita guiada con plazas agotadas'}),r({id:45,url:'https://elsewhere.test/evento/otro',title:'Visita guiada'}),r({id:46,title:'Feira cancelada'}),r({id:47,start_date:'2026-12-12x'}),r({id:48,title:'Visita guiada futura',start_date:'2026-12-19 11:00'})]},from,to);
 assert.deepEqual(rows.map(e=>e.title),['Feira de artesanía']);
 assert.equal(rows[0].day,'2026-12-11');assert.equal(rows[0].lastDay,'2026-12-12');
});
test('Taste Galicia needs a nearby place, exact dates and open access',()=>{
 const url='https://tastegalicia.com/evento/degustacion/';
 const rows=tribeRows('tastegalicia',{events:[r({id:1,url,title:'Degustación de producto local',description:'Lugar: Mercado de Betanzos.',venue:[]}),r({id:2,url,title:'Degustación de producto local',venue:{city:'Ribadavia'}}),r({id:3,url,title:'Degustación de producto local',description:'Disponible para personas empadronadas',venue:{city:'Betanzos'}}),r({id:4,url,title:'Degustación de producto local',description:'Hablará una cocinera de Betanzos.',venue:[]})]},from,to);
 assert.deepEqual(rows.map(e=>e.title),['Degustación de producto local']);
});
test('press adapter follows only local agenda detail, with structured date and venue',()=>{
 const wrap=x=>'<script type="application/ld+json">'+JSON.stringify(x)+'</script>';
 const url=hoxe+'/es/agenda/feira-de-artesania/';
 assert.deepEqual(betLinks(wrap({'@type':'ItemList',itemListElement:[{url,name:'Feira de artesanía'},{url:'https://example.com/es/agenda/feira/',name:'Feira en otro sitio'}]})),[url]);
 const item={'@type':'Event',name:'Feira de artesanía',startDate:'2026-12-12T10:00',url,location:{name:'Liceo',address:{addressLocality:'Betanzos'}}};
 assert.equal(betDetail(wrap(item),url,from,to).length,1);
 assert.equal(betDetail(wrap({...item,eventStatus:'https://schema.org/EventCancelled'}),url,from,to).length,0);
 assert.equal(betDetail(wrap({...item,startDate:null,datePublished:'2026-12-12'}),url,from,to).length,0);
});
test('keeps already marked copies when deduplicating and expires the seasonal seed',()=>{
 const db={weeks:{'2026-12-10':{card:null,skipped:false,choices:[],votes:{mario:null,diana:null},agenda:{mario:['auto-13'],diana:[]},agreed:null}},trips:{},
  autoAgenda:{week:'2026-12-10',events:[{id:'auto-13',title:'Nadal: Feira Doce o sábado e domingo',place:'Carballo · Praza do Concello',source:'https://visitacostadamorte.com/agenda/feira-doce',day:'2026-12-12',lastDay:'2026-12-13',provider:'costadamorte'}]}};
 const e=publicState(db,'mario',new Date('2026-12-12T11:00:00Z')).events;
 assert.equal(e.filter(x=>x.title.includes('Feira Doce')).length,1);assert(e.some(x=>x.id==='auto-13'));
 assert(!e.some(x=>x.id==='betanzos-mercado-social-2026'));
 assert(publicState(db,'mario',new Date('2026-12-17T11:00:00Z')).events.every(x=>!String(x.source).includes('nadal-feira-doce')));
 const a={id:'a',title:'Feira de artesanía',day:from,lastDay:to,place:'Betanzos · Liceo',source:'https://novas.betanzos.es/evento/feira/',provider:'novasbetanzos'};
 const b={...a,id:'b',source:'https://betanzoshoxe.es/es/agenda/feira/',provider:'betanzoshoxe'};
 assert.equal(mergeSources({novasbetanzos:{events:[a]},betanzoshoxe:{events:[b]}},[])[0].id,'a');
 assert.equal(mergeSources({novasbetanzos:{events:[a]},betanzoshoxe:{events:[b]}},[],['b'])[0].id,'b');
});
