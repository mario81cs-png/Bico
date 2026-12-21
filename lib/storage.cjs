'use strict';
const {initial}=require('./model.cjs');
const changes=c=>Array.isArray(c)?c:c?[c]:[];
function memory(){
 let row=initial(),queued=Promise.resolve();
 const photos=new Map();
 return {async read(){return structuredClone(row);}, async getPhoto(id){return photos.get(id)||null;},async modify(fn,photoChange){
  const next=queued.then(()=>{const copy=structuredClone(row),v=fn(copy);for(const change of changes(photoChange?.())){if(change.data)photos.set(change.id,change.data);else photos.delete(change.id);}row=copy;return v;});
  queued=next.catch(()=>{});return next;
 },async close(){}};
}
async function mysqlStorage(config,{table='bico_shared_state_v1'}={}){
 if(!/^bico_[a-z0-9_]{1,48}$/.test(table))throw Error('Nombre de tabla no válido.');
 const mysql=require('mysql2/promise'),pool=mysql.createPool(config),photosTable=table+'_portadas';
 const decode=x=>typeof x==='string'?JSON.parse(x):Buffer.isBuffer(x)?JSON.parse(x.toString('utf8')):x;
 try{
  await pool.query('CREATE TABLE IF NOT EXISTS '+table+' (id TINYINT UNSIGNED NOT NULL PRIMARY KEY, state LONGTEXT NOT NULL) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4');
  await pool.execute('INSERT IGNORE INTO '+table+' (id, state) VALUES (1, ?)',[JSON.stringify(initial())]);
 }catch(e){await pool.end();throw e;}
 let setupPhoto;
 async function photoTable(){setupPhoto??=pool.query('CREATE TABLE IF NOT EXISTS '+photosTable+' (id VARCHAR(40) CHARACTER SET ascii COLLATE ascii_bin NOT NULL PRIMARY KEY, jpeg MEDIUMBLOB NOT NULL) ENGINE=InnoDB').catch(e=>{setupPhoto=null;throw e;});await setupPhoto;}
 return {
   async read(){const [rows]=await pool.query('SELECT state FROM '+table+' WHERE id=1');return decode(rows[0].state);},
   async getPhoto(id){await photoTable();const [rows]=await pool.execute('SELECT jpeg FROM '+photosTable+' WHERE id=?',[id]);return rows[0]?.jpeg||null;},
   async modify(fn,photoChange){if(photoChange)await photoTable();const conn=await pool.getConnection();try {
    await conn.beginTransaction();
    const [rows]=await conn.query('SELECT state FROM '+table+' WHERE id=1 FOR UPDATE');
    const db=decode(rows[0].state), result=fn(db);
    for(const change of changes(photoChange?.())){
    if(change.data)await conn.execute('INSERT INTO '+photosTable+' (id,jpeg) VALUES (?,?) ON DUPLICATE KEY UPDATE jpeg=?',[change.id,change.data,change.data]);
    else await conn.execute('DELETE FROM '+photosTable+' WHERE id=?',[change.id]);
    }
    await conn.execute('UPDATE '+table+' SET state=? WHERE id=1',[JSON.stringify(db)]);
    await conn.commit();return result;
   }catch(e){try{await conn.rollback();}catch{}throw e;}finally{conn.release();}},
   async close(){await pool.end();}
 };
}
function configFromEnv(env){
 const must=['DB_HOST','DB_NAME','DB_USER','DB_PASSWORD'];
 const missing=must.filter(k=>!env[k]);if(missing.length)throw Error('Faltan variables: '+missing.join(', '));
 const port=env.DB_PORT?Number(env.DB_PORT):3306;if(!Number.isInteger(port)||port<1||port>65535)throw Error('DB_PORT no válido.');
 return {host:env.DB_HOST,port,database:env.DB_NAME,user:env.DB_USER,password:env.DB_PASSWORD,
  ssl:env.DB_SSL==='true'?{rejectUnauthorized:true,minVersion:'TLSv1.2'}:undefined,charset:'utf8mb4',waitForConnections:true,connectionLimit:5,queueLimit:20,connectTimeout:10000};
}
module.exports={memory,mysqlStorage,configFromEnv};
