'use strict';
const {randomUUID}=require('node:crypto'),{crc32}=require('node:zlib');
const {idPattern}=require('./diario-album.cjs');
const MAX_FILE=5*1024*1024,MAX_REQUEST=7_050_000,MAX_EXPORT=100*1024*1024;
const AUTHORS={mario:'Mario',diana:'Diana'};
const own=(o,k)=>o&&Object.hasOwn(o,k)?o[k]:null;
const fail=(msg,status=400)=>{throw Object.assign(new Error(msg),{status});};
const record=(db,id)=>typeof id==='string'&&idPattern.test(id)?own(db.diario?.entries,id):null;
function cleanName(s){
 if(typeof s!=='string')fail('El archivo necesita un nombre.');
 const n=s.toWellFormed().normalize('NFC').replace(/[\p{Cc}\p{Cf}\\/]/gu,'_').trim();
 if(n.length<5||n.length>120||!/^.+\.(pdf|docx)$/i.test(n))fail('Elige un PDF o un Word (.docx).');
 return n;
}
function isDocx(b){
 // Check the ZIP directory only. Never unzip or interpret Word/PDF content on the server.
 const sig=Buffer.from('504b0506','hex'),end=b.lastIndexOf(sig);
 if(end<22||end+22>b.length||b.readUInt32LE(0)!==0x04034b50||b.readUInt16LE(end+4)||b.readUInt16LE(end+6))return false;
 const count=b.readUInt16LE(end+10),len=b.readUInt32LE(end+12),off=b.readUInt32LE(end+16);
 if(!count||count>2500||count!==b.readUInt16LE(end+8)||off+len!==end||end+22+b.readUInt16LE(end+20)!==b.length)return false;
 const need=new Set(['[Content_Types].xml','word/document.xml']);let p=off;
 for(let i=0;i<count;i++){
  if(p+46>end||b.readUInt32LE(p)!==0x02014b50||b.readUInt16LE(p+8)&1)return false;
  const n=b.readUInt16LE(p+28),head=b.readUInt32LE(p+42),next=p+46+n+b.readUInt16LE(p+30)+b.readUInt16LE(p+32);
  if(!n||next>end||head+30>off||b.readUInt32LE(head)!==0x04034b50)return false;
  const name=b.toString('utf8',p+46,p+46+n);
  if(name.startsWith('/')||name.includes('\\')||name.split('/').includes('..')||/vbaProject|activeX|macros/i.test(name))return false;
  need.delete(name);p=next;
 }
 return p===end&&need.size===0;
}
function attachment(data){
 if(data==null)return null;
 const name=cleanName(data.name),s=data.base64;
 if(typeof s!=='string'||s.length>Math.ceil(MAX_FILE/3)*4)fail('El documento puede pesar hasta 5 MB.',413);
 if(!s.length||s.length%4||!/^[A-Za-z0-9+/]+={0,2}$/.test(s))fail('No se pudo leer el documento.');
 const bytes=Buffer.from(s,'base64');
 if(bytes.length>MAX_FILE)fail('El documento puede pesar hasta 5 MB.',413);
 const ext=name.split('.').at(-1).toLowerCase();
 if(ext==='pdf'&&!(bytes.length>14&&bytes.toString('ascii',0,5)==='%PDF-'&&bytes.subarray(-2048).includes('%%EOF')))fail('El archivo no parece un PDF válido.');
 if(ext==='docx'&&!isDocx(bytes))fail('El archivo no parece un Word .docx válido sin macros.');
 return {bytes,name,ext,size:bytes.length,id:randomUUID()};
}
function cleanText(s){
 if(typeof s!=='string'||s.length>12000)fail('El recuerdo admite hasta 12.000 caracteres.');
 return s.replace(/\r\n?/g,'\n').trim();
}
function view(entry,db=null){
 // También las de personas de antes ('x' + id): la pantalla solo las enseña si el usuario lo ha decidido.
 return Object.fromEntries(Object.keys(entry?.recollections||{}).filter(k=>k==='mario'||k==='diana'||(/^x\d+$/.test(k)&&db?.past?.[k]?.show===true)).flatMap(who=>{
  const r=own(entry?.recollections,who);
  return r?[[who,{text:r.text,dateSaved:r.dateSaved,dateUpdated:r.dateUpdated,file:r.file?{name:r.file.name,size:r.file.size}:null}]]:[];
 }));
}
function edit(db,who,b,t,doc){
 const entry=record(db,b.id);
 if(!entry)fail('Ese plan ya no está en el diario.',404);
 if(Object.hasOwn(b,'author')&&b.author!==who)fail('Solo puedes editar tu recuerdo.',403);
 const all=entry.recollections??={};
 const before=own(all,who),changes=[];
 if(b.type==='remove'){
  if(before?.file)changes.push({id:before.file.id,data:null});
  delete all[who];return {value:view(entry,db),changes};
 }
 if(b.type!=='save')fail('Acción no válida.');
 const text=cleanText(b.text??'');
 let file=b.removeFile===true?null:before?.file||null;
 if(doc){
  const {bytes,...m}=doc;file=m;changes.push({id:m.id,data:bytes});
 }
 if(!text&&!file)fail('Escribe unas líneas o añade un PDF o Word.');
 if(before?.file&&before.file.id!==file?.id)changes.push({id:before.file.id,data:null});
 const dateUpdated=t.toISOString();
 all[who]={text,file,dateSaved:before?.dateSaved||dateUpdated,dateUpdated};
 return {value:view(entry,db),changes};
}
function date(s){return typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s;}
function selection(db,q){
 const id=q.get('id'),start=q.get('start'),end=q.get('end');
 if(id){if(!record(db,id))fail('Ese plan no existe.',404);}
 else if(!date(start)||!date(end)||start>end)fail('Elige un plan o un intervalo de fechas válido.');
 const plans=Object.entries(db.diario?.entries||{}).filter(([key,e])=>id?key===id:e.date>=start&&e.date<=end).sort((a,b)=>a[1].date.localeCompare(b[1].date)||a[1].title.localeCompare(b[1].title,'es'));
 const rows=plans.flatMap(([id,e])=>Object.keys(AUTHORS).flatMap(author=>{
  const r=own(e.recollections,author);
  // Solo quien está ahora: las personas desvinculadas nunca salen en el ZIP.
  if(db.members&&!db.members[author])return [];
  return r?[{id,date:e.date,title:e.title,place:e.place||'',status:e.status,category:e.category,author,authorName:db.members?.[author]||AUTHORS[author],created:r.dateSaved,updated:r.dateUpdated,text:r.text,file:r.file}]:[];
 }));
 if(!rows.length)fail('No hay recuerdos guardados para esa selección.',404);
 if(rows.reduce((n,r)=>n+Buffer.byteLength(r.text||'')+(r.file?.size||0),0)>MAX_EXPORT)fail('La selección supera 100 MB. Elige un periodo más corto.',413);
 return rows;
}
const slug=s=>String(s||'').normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'').slice(0,72)||'plan';
function cleanField(s){return String(s||'').replace(/[\r\n\t]/g,' ');}
function localTime(s){
 try{return new Intl.DateTimeFormat('es-ES',{dateStyle:'medium',timeStyle:'short',timeZone:'Europe/Madrid'}).format(new Date(s));}catch{return '';}
}
async function *exportFiles(rows,loader){
 const index=['O diario de Bico · Recuerdos','Ordenado por fecha del plan. Las horas de registro están en hora de Galicia.',''];
 for(const row of rows){
  const who=row.authorName||AUTHORS[row.author];
  const folder='Recuerdos/'+row.date+'_'+slug(row.title)+'_'+row.id+'/'+slug(who)+'/';
  index.push(row.date+' · '+cleanField(row.title)+' · '+cleanField(who));
  if(row.place)index.push('  Lugar: '+cleanField(row.place));
  if(row.category)index.push('  Categoría: '+cleanField(row.category));
  index.push('  Guardado: '+localTime(row.created)+' · Actualizado: '+localTime(row.updated));
  if(row.text){const name=folder+'Recuerdo.txt';index.push('  Texto: '+name);yield {name,bytes:Buffer.from(row.text+'\n','utf8')};}
  if(row.file){
   const bytes=await loader(row.file.id);
   if(bytes){
    const name=folder+'Documento_'+slug(row.file.name.replace(/\.[^.]+$/,''))+'.'+row.file.ext;
    index.push('  Original: '+cleanField(row.file.name),'  Archivo: '+name);
    yield {name,bytes};
   }else index.push('  El original no estaba disponible durante la exportación.');
  }
  index.push('');
 }
 yield {name:'Indice.txt',bytes:Buffer.from(index.join('\n')+'\n','utf8')};
}
async function* zip(files){
 const directory=[];let offset=0,bytesInDir=0;
 for await(const file of files){
  const {bytes}=file,name=Buffer.from(file.name),crc=crc32(bytes);
  const local=Buffer.alloc(30),central=Buffer.alloc(46),date=33; // 1980-01-01, portable ZIP date
  local.writeUInt32LE(0x04034b50,0);local.writeUInt16LE(20,4);local.writeUInt16LE(0x800,6);local.writeUInt16LE(date,12);
  local.writeUInt32LE(crc,14);local.writeUInt32LE(bytes.length,18);local.writeUInt32LE(bytes.length,22);local.writeUInt16LE(name.length,26);
  central.writeUInt32LE(0x02014b50,0);central.writeUInt16LE(20,4);central.writeUInt16LE(20,6);central.writeUInt16LE(0x800,8);central.writeUInt16LE(date,14);
  central.writeUInt32LE(crc,16);central.writeUInt32LE(bytes.length,20);central.writeUInt32LE(bytes.length,24);central.writeUInt16LE(name.length,28);central.writeUInt32LE(offset,42);
  directory.push(Buffer.concat([central,name]));bytesInDir+=central.length+name.length;offset+=local.length+name.length+bytes.length;
  yield local;yield name;yield bytes;
 }
 for(const d of directory)yield d;
 const end=Buffer.alloc(22);end.writeUInt32LE(0x06054b50,0);end.writeUInt16LE(directory.length,8);end.writeUInt16LE(directory.length,10);end.writeUInt32LE(bytesInDir,12);end.writeUInt32LE(offset,16);yield end;
}
function contentDisposition(name,ext){
 const encoded=encodeURIComponent(name).replace(/['()*]/g,c=>'%'+c.charCodeAt(0).toString(16));
 return 'attachment; filename="Recuerdo.'+ext+'"; filename*=UTF-8\'\''+encoded;
}
module.exports={MAX_REQUEST,AUTHORS,record,attachment,view,edit,selection,exportFiles,zip,contentDisposition};
