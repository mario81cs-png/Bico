'use strict';
const {reminderHour,runFriday}=require('../lib/friday.cjs');
const {subject}=require('../lib/push.cjs');
const {configFromEnv}=require('../lib/storage.cjs');
const {mysqlAccounts}=require('../lib/cuentas.cjs');
async function main(){
 const now=new Date();
 // Corre cada hora todos los días: el recadito va el día siguiente a abrir la carta.
 if(!reminderHour(now)){console.log('Bico: fuera de las franjas del recadito; no se envió nada.');return;}
 const contact=subject(process.env);
 if(!contact){console.log('Bico: falta BICO_PUSH_SUBJECT; no se envió nada.');return;}
 const accounts=await mysqlAccounts(configFromEnv(process.env));
 try{
  let sent=0;
  for(const id of await accounts.spaceIds()){
   try{sent+=(await runFriday({store:accounts.space(id),webpush:require('web-push'),contact,now})).sent;}catch{console.warn('Bico: error en un espacio el viernes.');}
  }
  console.log('Bico: recadiños aceptados: '+sent+'.');
 }finally{await accounts.close();}
}
main().catch(e=>{console.error('Bico: error en la tarea de los viernes'+(e.code?' ('+e.code+')':'.'));process.exitCode=1;});
