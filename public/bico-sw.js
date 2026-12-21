'use strict';
self.addEventListener('install',()=>self.skipWaiting());
self.addEventListener('activate',ev=>ev.waitUntil(self.clients.claim()));
self.addEventListener('push',ev=>{
 let data;try{data=ev.data?.json();}catch{return;}
 const weekly=data?.kind==='bico-thursday'&&typeof data.body==='string'&&data.body.length<=160;
 const friday=data?.kind==='bico-friday'&&typeof data.body==='string'&&data.body.length<=160;
 const voter=data?.by==='diana'?'Diana':data?.by==='mario'?'Mario':null;
 const voteBody=typeof data?.body==='string'&&data.body.length>0&&data.body.length<=160?data.body:null;
 const copy={
  'bico-test':['Bico · aviso de proba','Holi! Se ves isto, os avisos de Bico xa chegan a este móbil.','/'],
  'bico-peer-voted':['Bico · Xa hai un voto',voteBody||(voter?voter+' xa votou na baralla. Abre Bico cando che apeteza.':'Xa hai un voto na baralla. Abre Bico cando che apeteza.'),'/#plan'],
  'bico-agenda-match':['Bico · Coincidistes!','Hai un plan do finde que vos apetece aos dous. Abride Bico para ver cal.','/#agenda'],
 };
 const words=weekly?['Bico · Xa é '+(data.day||'xoves')+'!',data.body,'/#plan']:friday?['Bico · Un recadiño do '+(data.day||'venres'),data.body,'/#plan']:Object.hasOwn(copy,data?.kind)?copy[data.kind]:null;
 if(!words)return;
 ev.waitUntil(self.registration.showNotification(words[0],{
  body:words[1],icon:'/bico-aviso.png',tag:data.kind,data:{path:words[2]}
 }));
});
self.addEventListener('notificationclick',ev=>{
 ev.notification.close();
 ev.waitUntil((async()=>{
  const allowed=['/','/#plan','/#agenda'];const route=ev.notification.data?.path;
  const url=new URL(allowed.includes(route)?route:'/',self.location.origin).href;
  const tabs=await self.clients.matchAll({type:'window',includeUncontrolled:true});
  for(const tab of tabs)if(new URL(tab.url).origin===self.location.origin&&new URL(tab.url).pathname==='/'&&'focus' in tab){if(tab.url!==url&&'navigate' in tab)await tab.navigate(url);await tab.focus();return;}
  if(self.clients.openWindow)await self.clients.openWindow(url);
 })());
});
