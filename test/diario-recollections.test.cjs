'use strict';
const assert=require('node:assert/strict'),test=require('node:test'),{once}=require('node:events'),{readFileSync}=require('node:fs'),path=require('node:path');
const {app}=require('../app.cjs'),{memory}=require('../lib/storage.cjs'),rec=require('../lib/diario-recuerdos.cjs'),{crc32}=require('node:zlib');
const fixtures=name=>readFileSync(path.join(__dirname,'fixtures',name));
const pdf=fixtures('diario-mario.pdf'),word=fixtures('diario-diana.docx');
const file=(name,bytes)=>({name,base64:bytes.toString('base64')});
function zipContents(b){
 const result=new Map();let p=0;
 while(b.readUInt32LE(p)===0x04034b50){
  const n=b.readUInt16LE(p+26),size=b.readUInt32LE(p+18),start=p+30+n+b.readUInt16LE(p+28);
  const bytes=b.subarray(start,start+size);assert.equal(crc32(bytes),b.readUInt32LE(p+14));result.set(b.toString('utf8',p+30,p+30+n),bytes);p=start+size;
 }
 assert.equal(b.readUInt32LE(p),0x02014b50);assert.equal(b.readUInt32LE(b.length-22),0x06054b50);assert.equal(b.readUInt16LE(b.length-12),result.size);
 return result;
}
test('real PDF and DOCX accepted; unsupported type and mislabeled content rejected',()=>{
 assert.deepEqual(rec.attachment(file('Recuerdo de Mario.pdf',pdf)).bytes,pdf);
 assert.deepEqual(rec.attachment(file('Diario de Diana.docx',word)).bytes,word);
 assert.throws(()=>rec.attachment(file('No.docx',pdf)),e=>e.status===400);
 assert.throws(()=>rec.attachment(file('No.pdf',word)),e=>e.status===400);
 assert.throws(()=>rec.attachment(file('No.doc',word)),e=>e.status===400);
});
test('both can read but only own recollections can change; ZIP keeps originals, date filter and author; delete cleans files',async t=>{
 const store=memory(),credentials={mario:'mario-diario-docs-1',diana:'diana-diario-docs-2'};
 const s=app({store,credentials,secure:false,now:()=>new Date('2026-12-27T13:00:00Z')});
 s.listen(0,'127.0.0.1');await once(s,'listening');t.after(()=>new Promise(r=>s.close(r)));
 const base='http://127.0.0.1:'+s.address().port;
 const login=async who=>(await fetch(base+'/login',{method:'POST',redirect:'manual',body:new URLSearchParams({usuario:who,contraseña:credentials[who]})})).headers.get('set-cookie').split(';')[0];
 const [m,d]=await Promise.all([login('mario'),login('diana')]);
 const get=(cookie,url)=>fetch(base+url,{headers:{cookie}});
 const send=(cookie,url,b,headers={})=>fetch(base+url,{method:'POST',headers:{cookie,'content-type':'application/json',...headers},body:JSON.stringify(b)});
 const api='/api/diario/recuerdo',zip='/api/diario/recuerdos.zip';
 const newEntry=async(date,title)=>(await (await send(m,'/api/diario',{type:'save',title,date,status:'done'})).json()).savedId;
 const id=await newEntry('2026-12-20','Gran Bazar'),other=await newEntry('2026-11-18','Otro sitio');
 await send(m,api,{type:'save',id:other,text:'NO EXPORTAR'});
 const ma={type:'save',id,text:'Dos cruasanes',file:file('Viaje de Mario.pdf',pdf)};
 assert.equal((await send(d,api,{...ma,author:'mario'})).status,403);
 assert.equal((await send(m,api,ma,{'sec-fetch-site':'cross-site'})).status,415);
 assert.equal((await send(m,api,ma)).status,200);
 assert.equal((await send(d,api,{type:'save',id,text:'Compramos té',file:file('Diana y Estambul.docx',word)})).status,200);
 let v=(await (await get(m,'/api/diario')).json()).entries.find(x=>x.id===id);
 assert.equal(v.recollections.diana.text,'Compramos té');assert(!v.recollections.mario.file.id);
 assert.equal((await get('',api+'/'+id+'/mario')).status,401);
 let u=await get(d,api+'/'+id+'/mario');assert.equal(u.status,200);assert.match(u.headers.get('content-disposition'),/^attachment;/);assert.deepEqual(Buffer.from(await u.arrayBuffer()),pdf);
 assert.equal((await get('',zip+'?id='+id)).status,401);
 assert.equal((await get(m,zip+'?start=2026-01-01&end=2026-01-12')).status,404);
 const res=await get(m,zip+'?start=2026-12-01&end=2026-12-31');
 assert.equal(res.status,200);assert.equal(res.headers.get('content-type'),'application/zip');
 const files=zipContents(Buffer.from(await res.arrayBuffer()));
 assert.equal(files.size,5);
 assert.match(files.get('Indice.txt').toString(),/2026-12-20 · Gran Bazar · Diana/);assert.doesNotMatch(files.get('Indice.txt').toString(),/Otro sitio/);
 assert.deepEqual([...files].find(([name])=>name.endsWith('.pdf'))[1],pdf);
 assert.deepEqual([...files].find(([name])=>name.endsWith('.docx'))[1],word);
 assert.equal((await (await get(m,zip+'?id='+id+'&check=1')).json()).count,2);
 const raw=await store.read(),keep=raw.diario.entries[id].recollections.diana.file.id,mario=raw.diario.entries[id].recollections.mario.file.id;
 assert.equal((await send(m,'/api/diario',{type:'save',id,title:'Gran Bazar de Estambul',date:'2026-12-20',status:'done'})).status,200);
 assert.equal((await (await get(d,'/api/diario')).json()).entries.find(x=>x.id===id).recollections.mario.text,'Dos cruasanes');
 await send(m,api,{type:'remove',id});
 assert.equal(await store.getPhoto(mario),null);assert.deepEqual(await store.getPhoto(keep),word);
 await send(m,'/api/diario',{type:'remove',id});assert.equal(await store.getPhoto(keep),null);
});
