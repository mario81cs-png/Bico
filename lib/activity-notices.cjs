'use strict';
const {validSubscription}=require('./push.cjs');
const voteCopy=require('../data/avisos-xa-votou.json');
const display={mario:'Mario',diana:'Diana'};
function nextVoteCopy(db,role,by){
 const c=db.voteCopyCursor??={};
 const n=c[role]??(role==='mario'?0:15);
 c[role]=(n+1)%voteCopy.length;return voteCopy[n].replace('{{name}}',db.members?.[by]||display[by]);
}
const people=['mario','diana'],peer=who=>who==='mario'?'diana':'mario';
function reserve(db,who,type,before,after){
 if(!db.pushTest?.keys||!after.active||after.skipped||!['event','vote'].includes(type))return [];
 const p=db.pushTest,week=after.week;
 if(db.activityNotes?.week!==week)db.activityNotes={week,sent:{}};
 const sent=db.activityNotes.sent, jobs=[];
 const claim=(key,kind,role,item=null)=>{
  const mark=key+':'+role;if(sent[mark])return;
  const pref=kind==='bico-peer-voted'?'votePhones':'matchPhones';
  const endpoint=p[pref]?.[role],sub=p.subs[role]?.find(x=>x.endpoint===endpoint);
  if(!sub)return;
  let target;try{target=validSubscription(sub);}catch{return;}
  sent[mark]=true;const body=kind==='bico-peer-voted'?nextVoteCopy(db,role,who):null;
  jobs.push({kind,target,keys:p.keys,week,role,item,pref,body});
 };
 if(type==='event'){
  const seen=new Set(before.matches.map(x=>x.id));
  for(const matched of after.matches)if(!seen.has(matched.id))
   for(const role of people)claim('agenda:'+matched.id,'bico-agenda-match',role,matched.id);
 }
 if(type==='vote'&&!before.myVote&&after.myVote)claim('peer-voted','bico-peer-voted',peer(who));
 return jobs;
}
function makeDelivery({contact,webpush}){
 if(!contact)return null;
 const wp=webpush||require('web-push');
 return async (store,jobs)=>{
  await Promise.all(jobs.map(async j=>{
   try{
    const db=await store.read(),s=db.weeks[j.week],p=db.pushTest;
    if(!s||s.skipped||p?.[j.pref]?.[j.role]!==j.target.endpoint)return;
    const other=peer(j.role);
    if(j.kind==='bico-peer-voted'&&!s.votes[other])return;
    if(j.kind==='bico-agenda-match'&&(!s.agenda[j.role].includes(j.item)||!s.agenda[other].includes(j.item)))return;
    await wp.sendNotification(j.target,JSON.stringify(j.kind==='bico-peer-voted'?{kind:j.kind,by:other,body:j.body}:{kind:j.kind}),{TTL:300,urgency:'normal',timeout:4500,vapidDetails:{subject:contact,...j.keys}});
   }catch(e){
    if([404,410].includes(e.statusCode))try{await store.modify(db=>{
     const p=db.pushTest;if(!p)return;
     p.subs[j.role]=p.subs[j.role].filter(it=>it.endpoint!==j.target.endpoint);
     for(const pref of ['weeklyPhones','fridayPhones','votePhones','matchPhones'])if(p[pref]?.[j.role]===j.target.endpoint)delete p[pref][j.role];
    });}catch{}
    console.warn('Bico: no se pudo enviar un aviso de actividad.');
   }
  }));
 };
}
module.exports={reserve,makeDelivery,nextVoteCopy};
