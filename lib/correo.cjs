'use strict';
// Envío de correos (invitaciones y cambio de contraseña) por SMTP, p. ej. un buzón de Hostinger.
// Sin BICO_SMTP_HOST, Bico funciona igual: la invitación se comparte con un enlace.
function fromEnv(env){
 if(!env.BICO_SMTP_HOST)return null;
 const need=['BICO_SMTP_USER','BICO_SMTP_PASSWORD'].filter(k=>!env[k]);
 if(need.length){console.warn('Bico: correo desactivado, faltan '+need.join(', ')+'.');return null;}
 const port=Number(env.BICO_SMTP_PORT||465);
 const nodemailer=require('nodemailer');
 const t=nodemailer.createTransport({host:env.BICO_SMTP_HOST,port,secure:port===465,auth:{user:env.BICO_SMTP_USER,pass:env.BICO_SMTP_PASSWORD}});
 const from=env.BICO_SMTP_FROM||('Bico <'+env.BICO_SMTP_USER+'>');
 return {async send({to,subject,text}){await t.sendMail({from,to,subject,text});}};
}
module.exports={fromEnv};
