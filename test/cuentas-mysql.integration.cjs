'use strict';
// Con una base real: mudanza de Mario y Diana, fotos por espacio y copias al desvincular.
const assert=require('node:assert/strict'),test=require('node:test'),{randomBytes}=require('node:crypto'),{once}=require('node:events');
const {configFromEnv}=require('../lib/storage.cjs'),{mysqlAccounts}=require('../lib/cuentas.cjs'),{app}=require('../app.cjs');
test('MySQL: mudanza sin tocar la tabla antigua, sesiones y desvincular con fotos',{skip:process.env.MYSQL_TEST!=='1'},async t=>{
 const cfg=configFromEnv(process.env),mysql=require('mysql2/promise'),{connectionLimit,waitForConnections,queueLimit,...single}=cfg;
 const tag=randomBytes(6).toString('hex'),legacy='bico_old_'+tag,prefix='bico_t'+tag;
 const conn=await mysql.createConnection(single);
 t.after(async()=>{const c=await mysql.createConnection(single);try{for(const x of ['_comun','_espacios','_fotos','_cuentas','_invitaciones'])await c.query('DROP TABLE IF EXISTS '+prefix+x);await c.query('DROP TABLE IF EXISTS '+legacy+','+legacy+'_portadas');}finally{await c.end();}});
 const old={weeks:{'2026-11-26':{card:{id:'c1',title:'Paseo'},skipped:false,choices:[{id:'a',name:'Betanzos'}],votes:{mario:'a',diana:'a'},agenda:{mario:[],diana:[]},agreed:'a'}},trips:{},nextTrip:1,
  diario:{weeks:{},entries:{'11111111-1111-4111-8111-111111111111':{title:'Betanzos',date:'2026-11-29',status:'done',category:'Paseos',photos:[{id:'22222222-2222-4222-8222-222222222222',rev:'r'}],coverId:'22222222-2222-4222-8222-222222222222',recollections:{diana:{text:'Qué bonito',dateSaved:'2026-11-30T10:00:00Z',dateUpdated:'2026-11-30T10:00:00Z',file:null}}}}},
  autoAgenda:{week:'2026-11-26',events:[]}};
 await conn.query('CREATE TABLE '+legacy+' (id TINYINT UNSIGNED NOT NULL PRIMARY KEY, state LONGTEXT NOT NULL)');
 await conn.execute('INSERT INTO '+legacy+' VALUES (1,?)',[JSON.stringify(old)]);
 await conn.query('CREATE TABLE '+legacy+'_portadas (id VARCHAR(40) NOT NULL PRIMARY KEY, jpeg MEDIUMBLOB NOT NULL)');
 await conn.execute('INSERT INTO '+legacy+'_portadas VALUES (?,?)',['22222222-2222-4222-8222-222222222222',Buffer.from('JPEGDATA')]);
 const before=(await conn.query('SELECT state FROM '+legacy))[0][0].state;
 process.env.MARIO_PASSWORD='clave-de-mario-larga-1';process.env.DIANA_PASSWORD='clave-de-diana-larga-2';
 const accounts=await mysqlAccounts(cfg,{legacyTable:legacy,prefix});
 t.after(()=>accounts.close());
 // La segunda vez no vuelve a mudar nada.
 const again=await mysqlAccounts(cfg,{legacyTable:legacy,prefix});await again.close();
 assert.equal((await conn.query('SELECT COUNT(*) n FROM '+prefix+'_cuentas'))[0][0].n,2);
 assert.equal((await conn.query('SELECT state FROM '+legacy))[0][0].state,before,'la tabla antigua no cambia');
 const s=app({store:accounts.common,accounts,secret:'x'.repeat(32),secure:false,now:()=>new Date('2026-12-03T12:00:00Z')});
 s.listen(0,'127.0.0.1');await once(s,'listening');t.after(()=>new Promise(r=>s.close(r)));
 const base='http://127.0.0.1:'+s.address().port;
 const login=async(u,p)=>(await fetch(base+'/login',{method:'POST',redirect:'manual',body:new URLSearchParams({usuario:u,contraseña:p})})).headers.get('set-cookie')?.split(';')[0];
 const m=await login('mario',process.env.MARIO_PASSWORD),d=await login('Diana',process.env.DIANA_PASSWORD);
 assert.ok(m&&d);
 const j=async(c,p,b)=>{const r=await fetch(base+p,b?{method:'POST',headers:{cookie:c,'content-type':'application/json'},body:JSON.stringify(b)}:{headers:{cookie:c}});return {status:r.status,data:await r.json()};};
 const diario=(await j(m,'/api/diario')).data;
 assert.equal(diario.entries[0].title,'Betanzos');assert.equal(diario.entries[0].recollections.diana.text,'Qué bonito');
 const photo=await fetch(base+'/api/diario/fotos/11111111-1111-4111-8111-111111111111/22222222-2222-4222-8222-222222222222',{headers:{cookie:d}});
 assert.equal(photo.status,200);assert.equal(Buffer.from(await photo.arrayBuffer()).toString(),'JPEGDATA');
 assert.equal((await j(m,'/api/state')).data.history.length,1);
 // Desvincular: cada uno con su copia y su foto.
 assert.equal((await j(d,'/api/cuenta',{type:'unlink',confirm:'DESVINCULAR'})).status,200);
 for(const c of [m,d]){
  const e=(await j(c,'/api/diario')).data.entries[0];assert.equal(e.title,'Betanzos');
  const ph=await fetch(base+'/api/diario/fotos/11111111-1111-4111-8111-111111111111/22222222-2222-4222-8222-222222222222',{headers:{cookie:c}});
  assert.equal(ph.status,200);
 }
 assert.equal((await j(m,'/api/diario')).data.entries[0].recollections.diana,undefined,'la nota de Diana no se ve en la copia de Mario');
 assert.equal((await conn.query('SELECT COUNT(*) n FROM '+prefix+'_espacios'))[0][0].n,2);
 await conn.end();
});
