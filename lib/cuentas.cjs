'use strict';
// Cuentas, parejas ("espacios") y almacenamiento por espacio.
// Cada espacio guarda el mismo estado JSON que usaba Bico para Mario y Diana.
// Dentro del estado, las dos plazas siguen llamándose 'mario' y 'diana':
// son solo las plazas A y B; los nombres reales van en db.members.
const {scrypt,randomBytes,timingSafeEqual,createHash}=require('node:crypto');
const {initial}=require('./model.cjs');
const SLOTS=['mario','diana'];
const otherSlot=s=>s==='mario'?'diana':'mario';
const changes=c=>Array.isArray(c)?c:c?[c]:[];
const sha=s=>createHash('sha256').update(s).digest('hex');
function fail(message,status=400){throw Object.assign(new Error(message),{status});}

// ---------- Contraseñas ----------
const N=16384;
function hashPassword(password){
 const salt=randomBytes(16);
 return new Promise((ok,ko)=>scrypt(password,salt,64,{N,r:8,p:1},(e,key)=>e?ko(e):ok('scrypt$'+salt.toString('base64url')+'$'+key.toString('base64url'))));
}
function checkPassword(password,stored){
 const [kind,salt,key]=String(stored||'').split('$');
 const fallback=Buffer.alloc(64);
 return new Promise(ok=>scrypt(String(password),kind==='scrypt'&&salt?Buffer.from(salt,'base64url'):Buffer.alloc(16),64,{N,r:8,p:1},(e,got)=>{
  if(e)return ok(false);
  const want=kind==='scrypt'&&key?Buffer.from(key,'base64url'):fallback;
  ok(want.length===got.length&&timingSafeEqual(want,got)&&kind==='scrypt');
 }));
}

// ---------- Validación ----------
function cleanEmail(v){
 const s=typeof v==='string'?v.trim().toLowerCase():'';
 if(s.length>254||!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(s))fail('Escribe un correo válido.');
 return s;
}
function cleanUser(v){
 const s=typeof v==='string'?v.trim():'';
 if(!/^[\p{L}\p{N}._-]{3,24}$/u.test(s))fail('El nombre de usuario debe tener de 3 a 24 letras o números, sin espacios.');
 return s;
}
function cleanPassword(v){
 if(typeof v!=='string'||v.length<8||v.length>200)fail('La contraseña debe tener al menos 8 caracteres.');
 return v;
}

// ---------- Fotos de un estado (para copiar o borrar) ----------
function photoIds(db){
 const ids=new Set();
 for(const [id,e] of Object.entries(db?.diario?.entries||{})){
  if(Array.isArray(e.photos)){for(const p of e.photos)if(p?.id)ids.add(p.id);}
  else if(e.cover)ids.add(id);
  for(const r of Object.values(e.recollections||{}))if(r?.file?.id)ids.add(r.file.id);
 }
 return [...ids];
}

// Estado de un espacio con los datos comunes (agenda automática) añadidos al leer.
function joined(space,common){
 if(!common||common===space)return space;
 const add=async db=>{const c=await common.read();if(c.autoAgenda)db.autoAgenda=c.autoAgenda;return db;};
 return {
  read:async()=>add(await space.read()),
  getPhoto:id=>space.getPhoto(id),
  async modify(fn,photo){
   const c=await common.read();
   return space.modify(db=>{if(c.autoAgenda)db.autoAgenda=c.autoAgenda;try{return fn(db);}finally{delete db.autoAgenda;}},photo);
  },
  close:async()=>{}
 };
}

// ---------- Memoria (pruebas) ----------
function memoryStore(state){
 let row=state,queued=Promise.resolve();const photos=new Map();
 return {photos,async read(){return structuredClone(row);},async getPhoto(id){return photos.get(id)||null;},
  async modify(fn,photoChange){
   const next=queued.then(()=>{const copy=structuredClone(row),v=fn(copy);for(const ch of changes(photoChange?.())){if(ch.data)photos.set(ch.id,ch.data);else photos.delete(ch.id);}row=copy;return v;});
   queued=next.catch(()=>{});return next;
  },async close(){}};
}
function memoryAccounts({legacy=null}={}){
 const spaces=new Map(),users=new Map(),invites=new Map();let nextSpace=1,nextUser=1;
 const common=legacy||memoryStore(initial());
 const find=pred=>[...users.values()].find(pred)||null;
 const api={
  common,
  space(id){const s=spaces.get(id);if(!s)fail('No se encontró tu Bico.',404);return s===legacy?s:joined(s,common);},
  async createSpace(state){const id=nextSpace++;if(id===1&&legacy){await legacy.modify(db=>{db.members=state.members;});spaces.set(1,legacy);}else spaces.set(id,memoryStore(state));return id;},
  async copySpace(from,mutate){
   const src=spaces.get(from),id=nextSpace++,db=await src.read();delete db.autoAgenda;mutate(db);
   const copy=memoryStore(db);for(const p of photoIds(db)){const b=await src.getPhoto(p);if(b)copy.photos.set(p,b);}
   spaces.set(id,copy);return id;
  },
  async deleteSpace(id){spaces.delete(id);for(const [k,v] of invites)if(v.space===id)invites.delete(k);},
  async createUser(u){
   if(u.email&&find(x=>x.email===u.email))fail('Ya hay una cuenta con ese correo.',409);
   if(find(x=>x.usuario.toLowerCase()===u.usuario.toLowerCase()))fail('Ese nombre de usuario ya está cogido.',409);
   const id=nextUser++;users.set(id,{id,gen:1,created:Date.now(),...u});return id;
  },
  async user(id){const u=users.get(id);return u?{...u}:null;},
  async byLogin(v){const s=String(v||'').trim().toLowerCase();return find(x=>x.email===s||x.usuario.toLowerCase()===s);},
  async byEmail(e){return find(x=>x.email===e);},
  async updateUser(id,fields){
   const u=users.get(id);if(!u)return;
   if(fields.email&&find(x=>x.email===fields.email&&x.id!==id))fail('Ya hay una cuenta con ese correo.',409);
   Object.assign(u,fields);
  },
  async removeUser(id){users.delete(id);},
  async members(space){return [...users.values()].filter(u=>u.space===space).map(u=>({...u}));},
  async putInvite(inv){for(const [k,v] of invites)if(v.space===inv.space)invites.delete(k);invites.set(inv.hash,{...inv});},
  async invite(hash){const v=invites.get(hash);return v?{...v}:null;},
  async dropInvites(space){for(const [k,v] of invites)if(v.space===space)invites.delete(k);},
  async pendingInvite(space){const v=[...invites.values()].find(x=>x.space===space);return v?{email:v.email,expires:v.expires}:null;},
  async prunePhotos(id){const s=spaces.get(id);if(!s?.photos)return;const keep=new Set(photoIds(await s.read()));for(const k of [...s.photos.keys()])if(!keep.has(k))s.photos.delete(k);},
  async spaceIds(){return [...spaces.keys()];},
  async close(){}
 };
 return api;
}

// ---------- MySQL ----------
async function mysqlAccounts(config,{legacyTable='bico_shared_state_v1',prefix='bico'}={}){
 const mysql=require('mysql2/promise'),pool=mysql.createPool(config);
 const T={c:prefix+'_comun',e:prefix+'_espacios',f:prefix+'_fotos',u:prefix+'_cuentas',i:prefix+'_invitaciones'};
 const decode=x=>typeof x==='string'?JSON.parse(x):Buffer.isBuffer(x)?JSON.parse(x.toString('utf8')):x;
 try{
  await pool.query('CREATE TABLE IF NOT EXISTS '+T.c+' (id TINYINT UNSIGNED NOT NULL PRIMARY KEY, state LONGTEXT NOT NULL) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4');
  await pool.query('CREATE TABLE IF NOT EXISTS '+T.e+' (id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY, state LONGTEXT NOT NULL, creado TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4');
  await pool.query('CREATE TABLE IF NOT EXISTS '+T.f+' (espacio INT UNSIGNED NOT NULL, id VARCHAR(40) CHARACTER SET ascii COLLATE ascii_bin NOT NULL, jpeg MEDIUMBLOB NOT NULL, PRIMARY KEY (espacio,id)) ENGINE=InnoDB');
  await pool.query('CREATE TABLE IF NOT EXISTS '+T.u+' (id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY, email VARCHAR(254) NULL UNIQUE, usuario VARCHAR(24) NOT NULL, usuario_min VARCHAR(24) NOT NULL UNIQUE, hash VARCHAR(200) NOT NULL, espacio INT UNSIGNED NOT NULL, plaza VARCHAR(5) NOT NULL, gen INT UNSIGNED NOT NULL DEFAULT 1, creado TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4');
  await pool.query('CREATE TABLE IF NOT EXISTS '+T.i+' (hash CHAR(64) NOT NULL PRIMARY KEY, espacio INT UNSIGNED NOT NULL, email VARCHAR(254) NOT NULL, por INT UNSIGNED NOT NULL, caduca BIGINT NOT NULL) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4');
  await pool.execute('INSERT IGNORE INTO '+T.c+' (id,state) VALUES (1,?)',[JSON.stringify({})]);
 }catch(e){await pool.end();throw e;}
 function rowStore(table,id,photoSpace){
  return {
   async read(){const [r]=await pool.execute('SELECT state FROM '+table+' WHERE id=?',[id]);if(!r[0])fail('No se encontró tu Bico.',404);return decode(r[0].state);},
   async getPhoto(pid){if(photoSpace==null)return null;const [r]=await pool.execute('SELECT jpeg FROM '+T.f+' WHERE espacio=? AND id=?',[photoSpace,pid]);return r[0]?.jpeg||null;},
   async modify(fn,photoChange){
    const conn=await pool.getConnection();
    try{
     await conn.beginTransaction();
     const [r]=await conn.execute('SELECT state FROM '+table+' WHERE id=? FOR UPDATE',[id]);if(!r[0])fail('No se encontró tu Bico.',404);
     const db=decode(r[0].state),result=fn(db);
     for(const ch of changes(photoChange?.())){
      if(ch.data)await conn.execute('INSERT INTO '+T.f+' (espacio,id,jpeg) VALUES (?,?,?) ON DUPLICATE KEY UPDATE jpeg=?',[photoSpace,ch.id,ch.data,ch.data]);
      else await conn.execute('DELETE FROM '+T.f+' WHERE espacio=? AND id=?',[photoSpace,ch.id]);
     }
     await conn.execute('UPDATE '+table+' SET state=? WHERE id=?',[JSON.stringify(db),id]);
     await conn.commit();return result;
    }catch(e){try{await conn.rollback();}catch{}throw e;}finally{conn.release();}
   },
   async close(){}
  };
 }
 const common=rowStore(T.c,1,null);
 const asUser=r=>r?{id:r.id,email:r.email,usuario:r.usuario,hash:r.hash,space:r.espacio,slot:r.plaza,gen:r.gen,created:+new Date(r.creado)}:null;
 const api={
  common,
  space(id){return joined(rowStore(T.e,id,id),common);},
  async createSpace(state){const [r]=await pool.execute('INSERT INTO '+T.e+' (state) VALUES (?)',[JSON.stringify(state)]);return r.insertId;},
  async copySpace(from,mutate){
   const db=await rowStore(T.e,from,from).read();delete db.autoAgenda;mutate(db);
   const conn=await pool.getConnection();
   try{
    await conn.beginTransaction();
    const [r]=await conn.execute('INSERT INTO '+T.e+' (state) VALUES (?)',[JSON.stringify(db)]);
    for(const pid of photoIds(db))await conn.execute('INSERT INTO '+T.f+' (espacio,id,jpeg) SELECT ?,id,jpeg FROM '+T.f+' WHERE espacio=? AND id=?',[r.insertId,from,pid]);
    await conn.commit();return r.insertId;
   }catch(e){try{await conn.rollback();}catch{}throw e;}finally{conn.release();}
  },
  async deleteSpace(id){
   await pool.execute('DELETE FROM '+T.f+' WHERE espacio=?',[id]);
   await pool.execute('DELETE FROM '+T.i+' WHERE espacio=?',[id]);
   await pool.execute('DELETE FROM '+T.e+' WHERE id=?',[id]);
  },
  async createUser(u){
   try{const [r]=await pool.execute('INSERT INTO '+T.u+' (email,usuario,usuario_min,hash,espacio,plaza) VALUES (?,?,?,?,?,?)',[u.email||null,u.usuario,u.usuario.toLowerCase(),u.hash,u.space,u.slot]);return r.insertId;}
   catch(e){if(e.code==='ER_DUP_ENTRY')fail(/email/.test(e.message)?'Ya hay una cuenta con ese correo.':'Ese nombre de usuario ya está cogido.',409);throw e;}
  },
  async user(id){const [r]=await pool.execute('SELECT * FROM '+T.u+' WHERE id=?',[id]);return asUser(r[0]);},
  async byLogin(v){const s=String(v||'').trim().toLowerCase();const [r]=await pool.execute('SELECT * FROM '+T.u+' WHERE email=? OR usuario_min=? LIMIT 1',[s,s]);return asUser(r[0]);},
  async byEmail(e){const [r]=await pool.execute('SELECT * FROM '+T.u+' WHERE email=?',[e]);return asUser(r[0]);},
  async updateUser(id,f){
   const map={email:'email',hash:'hash',space:'espacio',slot:'plaza',gen:'gen'},keys=Object.keys(f).filter(k=>map[k]);if(!keys.length)return;
   try{await pool.execute('UPDATE '+T.u+' SET '+keys.map(k=>map[k]+'=?').join(',')+' WHERE id=?',[...keys.map(k=>f[k]),id]);}
   catch(e){if(e.code==='ER_DUP_ENTRY')fail('Ya hay una cuenta con ese correo.',409);throw e;}
  },
  async removeUser(id){await pool.execute('DELETE FROM '+T.u+' WHERE id=?',[id]);},
  async members(space){const [r]=await pool.execute('SELECT * FROM '+T.u+' WHERE espacio=?',[space]);return r.map(asUser);},
  async putInvite(inv){await pool.execute('DELETE FROM '+T.i+' WHERE espacio=?',[inv.space]);await pool.execute('INSERT INTO '+T.i+' (hash,espacio,email,por,caduca) VALUES (?,?,?,?,?)',[inv.hash,inv.space,inv.email,inv.by,inv.expires]);},
  async invite(hash){const [r]=await pool.execute('SELECT * FROM '+T.i+' WHERE hash=?',[hash]);const x=r[0];return x?{hash:x.hash,space:x.espacio,email:x.email,by:x.por,expires:+x.caduca}:null;},
  async dropInvites(space){await pool.execute('DELETE FROM '+T.i+' WHERE espacio=?',[space]);},
  async pendingInvite(space){const [r]=await pool.execute('SELECT email,caduca FROM '+T.i+' WHERE espacio=?',[space]);return r[0]?{email:r[0].email,expires:+r[0].caduca}:null;},
  async prunePhotos(id){
   const keep=new Set(photoIds(await rowStore(T.e,id,id).read()));
   const [r]=await pool.execute('SELECT id FROM '+T.f+' WHERE espacio=?',[id]);
   for(const x of r)if(!keep.has(x.id))await pool.execute('DELETE FROM '+T.f+' WHERE espacio=? AND id=?',[id,x.id]);
  },
  async spaceIds(){const [r]=await pool.query('SELECT id FROM '+T.e);return r.map(x=>x.id);},
  async close(){await pool.end();}
 };
 await migrate(api,pool,T,legacyTable,decode);
 return api;
}

// Primera vez: Mario y Diana pasan a ser la pareja nº 1. La tabla antigua solo se lee.
async function migrate(api,pool,T,legacyTable,decode){
 const [[{n}]]=await pool.query('SELECT COUNT(*) AS n FROM '+T.u);
 if(n>0)return;
 let old=null;
 try{const [r]=await pool.query('SELECT state FROM '+legacyTable+' WHERE id=1');old=r[0]?decode(r[0].state):null;}catch(e){if(e.code!=='ER_NO_SUCH_TABLE')throw e;}
 if(!old)return;
 const env=process.env;
 if(typeof env.MARIO_PASSWORD!=='string'||typeof env.DIANA_PASSWORD!=='string')fail('Para pasar vuestros datos hacen falta MARIO_PASSWORD y DIANA_PASSWORD.',503);
 const {autoAgenda,flightAuto,...rest}=old;
 await common_set(api.common,{autoAgenda,flightAuto});
 const space=await api.createSpace({...rest,members:{mario:'Mario',diana:'Diana'},legacyCopy:true});
 try{await pool.query('INSERT IGNORE INTO '+T.f+' (espacio,id,jpeg) SELECT ?,id,jpeg FROM '+legacyTable+'_portadas',[space]);}catch(e){if(e.code!=='ER_NO_SUCH_TABLE')throw e;}
 await api.createUser({email:null,usuario:'Mario',hash:await hashPassword(env.MARIO_PASSWORD),space,slot:'mario'});
 await api.createUser({email:null,usuario:'Diana',hash:await hashPassword(env.DIANA_PASSWORD),space,slot:'diana'});
}
async function common_set(store,values){await store.modify(db=>{for(const [k,v] of Object.entries(values))if(v!==undefined)db[k]=v;});}

module.exports={SLOTS,otherSlot,sha,fail,hashPassword,checkPassword,cleanEmail,cleanUser,cleanPassword,photoIds,memoryStore,memoryAccounts,mysqlAccounts,joined};
