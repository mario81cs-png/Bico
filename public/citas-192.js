'use strict';
const $=id=>document.getElementById(id);
const people=JSON.parse(document.querySelector('meta[name="bico-nombres"]')?.content||'{"mario":"Mario","diana":"Diana"}');
const E=(tag,text='',cls='')=>Object.assign(document.createElement(tag),{textContent:text,className:cls});
const P=(text,cls)=>E('p',text,cls);
const short=new Intl.DateTimeFormat('es-ES',{day:'numeric',month:'short',timeZone:'UTC'});
const date=s=>short.format(new Date(s+'T12:00:00Z'));
function link(label,href){
 const a=E('a',label);try{const url=new URL(href);if(['https:','http:'].includes(url.protocol))a.href=url.href;}catch{}
 a.target='_blank';a.rel='noopener noreferrer';return a;
}
function links(r){const box=E('span','','links');if(r.maps)box.append(link('Maps',r.maps));if(r.web)box.append(link('Ver enlace',r.web));return box;}
function button(label,fn,cls='btn'){const b=E('button',label,cls);b.type='button';b.addEventListener('click',fn);return b;}
function field(form,name,caption,ph,max,isNote=false){
 const l=E('label',caption),i=E(isNote?'textarea':'input');i.name=name;i.placeholder=ph;i.maxLength=max;
 if(name==='name')i.required=true;
 if(isNote)i.rows=2;if(name==='maps'||name==='web'){i.type='url';i.inputMode='url';}l.append(i);form.append(l);
}
async function request(route,payload){
 const res=await fetch(route,payload?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload),keepalive:route==='/api/push/test'}:{cache:'no-store'});
 if(res.status===401){location.assign('/login');throw Error('La sesión ha terminado.');}
 const data=await res.json();
 if(!res.ok)throw Error(data.error||'Inténtalo de nuevo.');
 return data;
}
function choices(s,send){
 const f=E('form');f.id='vote-form';const box=E('fieldset'),leg=E('legend','Elige una opción','subhead'),ls=E('div','','choices');box.append(leg,ls);
 for(const r of s.choices){const row=E('div','','choice'),l=E('label'),i=E('input');i.name='choice';i.type='radio';i.value=r.id;i.required=true;i.checked=s.myVote===r.id;
  l.append(i,E('span',r.name));row.append(l,links(r));if(r.by||r.note)row.append(E('small',[r.by&&people[r.by]&&'Propuesto por '+people[r.by],r.note].filter(Boolean).join(' · ')));ls.append(row);}
 const b=E('button',s.myVote?'Actualizar mi voto':'Guardar mi voto','btn');b.type='submit';f.append(box,b);
 f.addEventListener('submit',e=>{e.preventDefault();send('vote',new FormData(f).get('choice'),b);});return f;
}
function proposal(send){
 const d=E('details','','proposal'),f=E('form');d.append(E('summary','＋ Proponer un plan'),f);
 field(f,'name','Nombre del plan','Por ejemplo: una ruta por la costa',100);
 field(f,'note','Nota (opcional)','Qué os apetece o qué hay que preparar',180,true);
 field(f,'web','Enlace web (opcional)','https://…',2048);
 field(f,'maps','Google Maps (opcional)','https://maps.app.goo.gl/…',2048);
 const b=E('button','Añadir propuesta','btn secondary');b.type='submit';f.append(b);
 f.addEventListener('submit',e=>{e.preventDefault();send('proposal',Object.fromEntries(new FormData(f)),b);});return d;
}
function cardView(n,s,send){
 const card=E('div','','hero-plan');card.append(P(s.card.category.toUpperCase(),'eyebrow'),E('h3',s.card.title),P(s.card.text));n.append(card);
 if(s.agreed){
  const w=E('div','','winner');w.append(E('strong',s.agreed.name),P('Lo habéis elegido los dos. Queda guardado.','muted'),links(s.agreed));if(s.week){const d=E('a','Apuntar en el diario ↗','jump');d.href='/diario.html?plan='+encodeURIComponent('w:'+s.week);w.append(d);}n.append(P('Bico: «Xa temos plan! Eu levo as galletas.»','hint'),w);return;
 }
 if(!send)return;
 const status=s.myVote&&s.peerVoted?'Los dos habéis votado, pero no os ha apetecido el mismo plan. Podéis cambiarlo.':s.myVote?'Tu voto está guardado. El plan aún no está confirmado.':s.peerVoted?'Bico: «Xa hai un voto, pero eu non me chivo.»':'Cada uno vota por su cuenta. Bico solo confirma cuando coincidís.';
 n.append(P(status,'hint'));if(s.choices.length)n.append(choices(s,send));n.append(proposal(send));
}
function history(n,rows){
 n.replaceChildren();if(!rows.length){n.append(P('Aquí aparecerán los planes que elijáis los dos.','muted'));return;}
 for(const x of rows.slice(0,3)){const r=E('div','','history-record');r.append(E('strong',date(x.date)+' · '+x.plan.name));if(x.card)r.append(P(x.card.title,'muted'));r.append(links(x.plan));n.append(r);}
 if(rows.length>3){const all=E('a','Ver todos ('+rows.length+') ↗','see-all');all.href='diario.html?ver=findes';n.append(all);}
}
async function logout(){
 let sub;try{if('serviceWorker' in navigator)sub=await (await navigator.serviceWorker.getRegistration('/'))?.pushManager.getSubscription();}catch{}
 try{await request('/api/logout',sub?{endpoint:sub.endpoint}:{});}finally{try{if(sub)await sub.unsubscribe();}catch{}location.assign('/login');}
}
globalThis.bicoUI={ $,E,P,date,link,links,button,field,request,cardView,history,logout };
if($('logout'))$('logout').addEventListener('click',logout);
if($('play'))(()=>{
 let s=null,busy=false,tick=0;
 function error(e){const n=$('announce');n.textContent=e.message;const box=$('weekly-error');if(box){box.textContent=e.message;box.hidden=false;}else $('play').append(P(e.message,'err'));}
 async function send(type,payload,control){
   if(busy||!s)return;
   busy=true;const ticket=++tick;if(control)control.disabled=true;
   try{s=await request('/api/action',{week:s.week,type,payload});draw();$('announce').textContent=type==='vote'?(s.agreed?'Ya hay plan acordado.':'Voto guardado.'):type==='proposal'?'Propuesta añadida. Aún no la has votado.':'Baraja actualizada.';}
   catch(e){error(e);if(/en pausa por vuestro viaje/.test(e.message))try{s=await request('/api/state');draw();}catch{}}
   finally{if(ticket===tick)busy=false;if(control)control.disabled=false;}
 }
 function pass(){if(confirm('¿Queréis dejar esta semana sin plan? La carta se cerrará para los dos.'))send('skip');}
 function draw(){
  {const peer=people[s.who==='mario'?'diana':'mario'];$('profile').textContent='Has entrado como '+people[s.who]+(peer?'. Compartes Bico con '+peer+'.':'. De momento usas Bico tú solo: puedes invitar a alguien en Opciones.');}
  $('week-date').textContent=date(s.week).toUpperCase();
  const n=$('play');n.replaceChildren();const msg=P('','err');msg.id='weekly-error';msg.hidden=true;msg.setAttribute('role','alert');n.append(msg);
  if(s.weeklyPause){
   const {destination}=s.weeklyPause,travel=E('a','Ir a Viajes');travel.href='viajes.html';
   n.append(P('Bico: «A baralla queda na casa mentres gozades da viaxe.»','hint'),
    P('La carta semanal está en pausa por vuestro viaje a '+destination+'. No se borra lo que ya habíais guardado y no habrá recordatorios de la baraja este fin de semana. La próxima carta podrá abrirse el '+(s.cycle?.dayName||'jueves')+' '+date(s.nextOpen)+'.','muted'),travel);
   if(s.open)cardView(n,s,null);
  }
  else if(!s.active){n.append(P('A próxima carta abre o '+(s.cycle?.dayGl||'xoves')+' '+date(s.nextOpen||s.next)+'.','hint'));if(s.agreed)cardView(n,s,send);}
  else if(s.skipped)n.append(P('Bico: «Outra semana será. Eu gardo a baralla.»','hint'),P('No se guarda ningún sitio como elegido.','muted'));
  else if(s.open){cardView(n,s,send);if(!s.agreed)n.append(button('Esta semana pasamos',pass,'ghost'));}
  else{const c=E('div','','empty'),row=E('div','','row');c.append(P('Bico: «A carta non a toquei. Da galleta non me preguntes.»'));row.append(button('Abrir la carta del '+(s.cycle?.dayName||'jueves'),()=>send('draw')),button('Esta semana pasamos',pass,'ghost'));c.append(row);n.append(c);}
  const preview=$('agenda-preview');preview.replaceChildren();
  for(const item of s.events.slice(0,2))preview.append(E('li',item.title));
  preview.hidden=!s.events.length;
  $('agenda-summary').textContent=s.weeklyPause?'En pausa durante el viaje':!s.active?'El próximo jueves, más planes':s.events.length?s.events.length+(s.events.length===1?' plan':' planes')+' · Este finde'+(s.agendaMeta?.themes?.length?' · '+s.agendaMeta.themes.join(' y '):''):s.agendaMeta?.failed?'No se pudo consultar la agenda':s.agendaMeta?.updated?'No hay planes confirmados':'Buscando planes del finde…';
  $('agenda-toggle').textContent=s.events.length?'Ver agenda y marcar favoritos':'Ver la agenda';
  const meta=s.agendaMeta||{},as=$('agenda-state');
  const when=meta.updated?new Intl.DateTimeFormat('es-ES',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit',timeZone:'Europe/Madrid'}).format(meta.updated):'';
  as.textContent=s.weeklyPause?'Los favoritos se conservan. Este fin de semana la agenda no acepta cambios.':!s.active?'La agenda del próximo finde se abre el jueves.':meta.failed?(when?'No se pudo actualizar ahora. Última consulta correcta: '+when+'.':'Fuente temporalmente no disponible. Bico volverá a intentarlo.'):meta.partial?'No se pudieron consultar todas las fuentes. Te mostramos lo que sigue disponible.':when?'Actualizada: '+when+'.':'Consultando las agendas oficiales…';
  const e=$('events');e.replaceChildren();if(!s.events.length&&when&&!meta.failed)e.append(P('No hemos encontrado planes confirmados para lo que queda del finde. La carta funciona igual.','muted'));
  for(const item of s.events){const row=E('div','','event'),l=E('label'),i=E('input');i.type='checkbox';i.checked=s.myAgenda.includes(item.id);i.disabled=!!s.weeklyPause||!s.active||s.skipped;
    i.addEventListener('change',()=>send('event',item.id,i));l.append(i,E('span',item.title));row.append(l,P(item.place+(item.category?' · '+item.category:'')+(item.season?' · De temporada: '+item.season:'')),link('Ver en la fuente',item.source));e.append(row);}
  const matches=$('event-match');matches.replaceChildren();if(s.matches.length)matches.append(P('Os apetece a los dos: '+s.matches.map(v=>v.title).join(' y ')+'. No cambia la carta.','hint'));
  history($('history'),s.history);$('history-count').textContent=s.history.length+(s.history.length===1?' plan':' planes');
 }
 async function refresh(){
   if(busy||document.hidden||document.querySelector('#play details[open]')||document.activeElement?.closest?.('#play form'))return;
   const ticket=tick;
   try{const r=await request('/api/state');if(!busy&&tick===ticket&&JSON.stringify(r)!==JSON.stringify(s)){s=r;draw();}}
   catch(e){if(!s)error(e);}
 }
 refresh();window.setInterval(refresh,10000);window.addEventListener('focus',refresh);
})();
