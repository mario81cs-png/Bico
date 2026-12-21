'use strict';
const {atNine,runThursday,subject}=require('../lib/thursday.cjs');
const {configFromEnv}=require('../lib/storage.cjs');
const {mysqlAccounts}=require('../lib/cuentas.cjs');
const {service}=require('../lib/agenda.cjs');
async function main(){
 const now=new Date();
 // Corre cada hora todos los días: cada pareja abre su carta el día que eligió, a las 9:00.
 if(!atNine(now)){console.log('Bico: no son las 9:00; no se envió nada.');return;}
 const contact=subject(process.env);
 const accounts=await mysqlAccounts(configFromEnv(process.env));
 try{
  // La agenda es común: se actualiza una vez. Los avisos van espacio por espacio.
  await runThursday({store:accounts.common,agenda:service(),webpush:null,contact:null,now});
  let sent=0;
  for(const id of await accounts.spaceIds()){
   try{sent+=(await runThursday({store:accounts.space(id),agenda:null,webpush:require('web-push'),contact,now})).sent;}catch{console.warn('Bico: error en un espacio el jueves.');}
  }
  console.log('Bico: avisos de carta nueva aceptados: '+sent+'.');
 }finally{await accounts.close();}
}
main().catch(e=>{console.error('Bico: error en la tarea de los jueves'+(e.code?' ('+e.code+')':'.'));process.exitCode=1;});
