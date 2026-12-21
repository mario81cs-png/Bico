'use strict';
(()=>{
const {$,E,P,date,button,field,request,link,history}=bicoUI;
const SHOW='/api/trip-survey', people=JSON.parse(document.querySelector('meta[name="bico-nombres"]')?.content||'{"mario":"Mario","diana":"Diana"}');
let data=null,busy=false,dirty=false;
const option=(v,label)=>Object.assign(E('option',label),{value:v});
const endpoint=id=>id?SHOW+'?'+new URLSearchParams({id}):SHOW;
const trips=()=>data?.trip;
const tag=txt=>E('span',txt,'mini');
function note(s){$('trip-status').textContent=s;$('trip-status').hidden=!s;}
function error(e){$('trip-error').textContent=e.message;$('trip-error').hidden=false;}
function noerror(){$('trip-error').hidden=true;}
const title=(name,kicker)=>{const a=E('div','','section-top'),b=E('div');b.append(P(kicker,'eyebrow'),E('h2',name));a.append(b);return a;};
function ideaDetails(n,i){
 if(i.description)n.append(P(i.description,'muted'));
 const by=i.by?(people[i.by]?'Propuesto por '+people[i.by]:'Propuesta vuestra'):i.sourceName||'Idea de Bico';
 const badge=i.availability==='date_confirmed'?(i.eventDate?'Fecha anunciada: '+date(i.eventDate):'Fechas confirmadas'):i.by?'':'Comprueba horarios antes de ir';
 n.append(P([by,badge].filter(Boolean).join(' · '),'muted'));
 const row=E('div','','links');
 if(i.mapsUrl)row.append(link(i.by?'Enlace 1':'Ubicación',i.mapsUrl));
 if(i.sourceUrl)row.append(link(i.by?'Enlace 2':'Ver la fuente',i.sourceUrl));
 n.append(row);
}
function marker(i,t){return Object.assign(E('a','Guardar en el diario'),{href:'/diario.html?'+new URLSearchParams({plan:'v:'+t.id+':'+i.id})+'#memorias'});}
function ideasForm(t){
 const panel=E('details','','proposal'),f=E('form');panel.append(E('summary','＋ Añadir idea'),f);
 field(f,'name','Nombre','Por ejemplo, desayunar en Kadıköy',120);
 field(f,'note','Nota (opcional)','Qué os apetece o por qué merece la pena',420,true);
 field(f,'web','Enlace 1 (opcional)','https://…',2048);
 field(f,'maps','Enlace 2 (opcional)','https://…',2048);
 const save=E('button','Añadir a la encuesta','btn secondary');save.type='submit';f.append(save);
 f.addEventListener('submit',async e=>{
  e.preventDefault();const p=Object.fromEntries(new FormData(f));
  if(dirty){error(Error('Guarda primero las casillas que has cambiado.'));return;}
  await act('idea',{title:p.name,note:p.note,link1:p.web,link2:p.maps},e.submitter);
 });return panel;
}
function datesForm(t){
 const wrap=E('details','','proposal'),f=E('form'),row=E('div','','trip-controls');
 wrap.append(E('summary','Fechas y cancelación'),f);f.append(row);
 for(const [key,caption] of [['start','Desde'],['end','Hasta']]){
  const l=E('label',caption),i=E('input');i.type='date';i.name=key;i.required=true;i.value=t[key];l.append(i);row.append(l);
 }
 const save=E('button','Guardar fechas','btn secondary');save.type='submit';f.append(save);
 f.addEventListener('submit',e=>{e.preventDefault();act('dates',Object.fromEntries(new FormData(f)),e.submitter);});
 wrap.append(button('Cancelar viaje',()=>{
  if(confirm('¿Cancelar este viaje? Guardaremos las ideas y los votos, y el viaje ya no pausará la baraja de A Coruña.'))act('cancel');
 }));
 return wrap;
}
function render(){
 const sel=$('trip-select');sel.replaceChildren(option('','Selecciona un viaje'));
 for(const t of data.trips)sel.append(option(t.id,t.destination+' · '+date(t.start)+' – '+date(t.end)+(t.cancelled?' · cancelado':'')));
 const t=trips(),s=$('trip-survey'),m=$('trip-matches'),legacy=$('trip-legacy');
 s.replaceChildren();m.replaceChildren();legacy.replaceChildren();
 sel.value=t?.id||'';$('trip-profile').textContent=people[data.who];
 s.hidden=!t;m.hidden=!t||t.cancelled;legacy.hidden=!t?.legacy.length;
 if(!t)return;
 if(t.legacy.length){legacy.append(title('Planes acordados anteriormente','AS VOSAS ESCOLLAS'));const node=E('div');history(node,t.legacy);legacy.append(node);}
 s.append(title('Qué os apetece en '+(t.discovery?.resolved?.name||t.destination),'A VOSA ENQUISA DE VIAXE'));
 if(t.cancelled){s.append(P('Este viaje está cancelado. No afecta a la baraja de A Coruña.','hint'),button('Recuperar viaje',()=>act('restore'),'btn secondary'));return;}
 const matches=t.ideas.filter(i=>t.matches.includes(i.id)),drawn=t.ideas.find(i=>i.id===t.drawn.at(-1));
 m.append(title('Os apetece a los dos','O PUNTO EN COMÚN'));
 if(!t.myAnswered||!t.peerAnswered)m.append(P(t.myAnswered?'Tu respuesta está guardada. Veréis las coincidencias cuando la otra persona responda.':'Marcáis por separado. Veréis las coincidencias cuando respondáis los dos.','hint'));
 else if(!matches.length)m.append(P('Todavía no habéis marcado ninguna idea en común. Podéis cambiar vuestras casillas o añadir un plan.','hint'));
 else{
  const ul=E('ul');for(const i of matches){const li=E('li',i.title+' · ');li.append(marker(i,t));ul.append(li);}m.append(ul);
  if(drawn){const card=E('div','','hero-plan');card.append(P('CARTA DE VIAXE','eyebrow'),E('h3',drawn.title));ideaDetails(card,drawn);m.append(card);}
  if(matches.some(i=>!t.drawn.includes(i.id)))m.append(button(drawn?'Sacar otra carta de viaje':'Sacar una carta de viaje',()=>act('draw')));
 }
 const d=t.discovery;
 if(!d)s.append(P('Bico puede buscar ideas del destino ahora mismo. No hace falta esperar al jueves.','hint'));
 else if(d.status==='ambiguous'){
  s.append(P('Hay varias ciudades que encajan. Elige a cuál vais.','hint'));
  const box=E('div','','trip-actions');
  for(const c of d.candidates){const label=[c.name,c.region,c.country].filter(Boolean).join(', ');box.append(button(label,()=>act('discover',{query:label}),'btn secondary'));}
  s.append(box);
 }else if(d.status==='unavailable')s.append(P('La fuente no respondió. Vuestras ideas se mantienen. Podéis volver a probar.','hint'));
 else if(d.status==='not_found')s.append(P('No encontré suficientes ideas para esa ciudad. Podéis añadir las vuestras. Si el nombre era ambiguo, probad a crear el viaje con ciudad y país.','hint'));
 else if(d.status==='ok')s.append(P('Las visitas y otros planes habituales son ideas de partida. Para eventos, comprobad que la ficha confirma vuestras fechas.','muted'));
 const tools=E('div','','trip-actions');
 if(d?.status!=='ambiguous'&&t.ideas.filter(x=>!x.by).length<20)tools.append(button(d?'Volver a buscar ideas':'Buscar ideas del destino',()=>act('discover'),'btn secondary'));
 s.append(tools,ideasForm(t),datesForm(t));
 if(!t.ideas.length)return;
 const f=E('form'),groups=new Map();
 for(const i of t.ideas){const key=i.by?'Ideas vuestras':i.category;if(!groups.has(key))groups.set(key,[]);groups.get(key).push(i);}
 for(const [key,items] of groups){
  const box=E('fieldset','','trip-survey-group');box.append(E('legend',key));
  for(const i of items){
   const row=E('div','','trip-idea'),label=E('label'),check=E('input');check.type='checkbox';check.name='pick';check.value=i.id;check.checked=t.myPicks.includes(i.id);
   label.append(check,E('span',i.title));if(t.unseen.includes(i.id))label.append(tag('Nueva'));row.append(label);ideaDetails(row,i);box.append(row);
   check.addEventListener('change',()=>{dirty=true;});
  }
  f.append(box);
 }
 const foot=E('div','','trip-actions'),send=E('button',t.myAnswered?'Actualizar mis favoritas':'Guardar mis favoritas','btn');send.type='submit';foot.append(send);f.append(foot);
 f.addEventListener('submit',e=>{e.preventDefault();act('answer',{picks:new FormData(f).getAll('pick'),seen:t.ideas.map(i=>i.id)},send);});
 s.append(f);
}
async function show(id){
 if(busy)return;
 if(dirty&&!confirm('Hay casillas sin guardar. ¿Cambiar de viaje de todas formas?')){$('trip-select').value=trips()?.id||'';return;}
 busy=true;noerror();note('Cargando los viajes…');
 try{data=await request(endpoint(id));dirty=false;render();note('');}
 catch(e){note('');error(e);}finally{busy=false;}
}
async function act(type,payload={},control){
 if(busy)return;
 if(dirty&&!['answer'].includes(type)){error(Error('Guarda primero las casillas que has cambiado.'));return;}
 busy=true;noerror();if(control)control.disabled=true;
 note(type==='discover'?'Bico está buscando ideas para el viaje…':'Guardando…');
 let created=false;
 try{
  data=await request(SHOW,{id:trips()?.id,type,...payload});
  dirty=false;render();created=type==='create'&&!trips()?.discovery&&!trips()?.cancelled;
  const messages={answer:'Tu respuesta está guardada.',idea:'La idea ya está en la encuesta.',dates:'Fechas actualizadas.',cancel:'Viaje cancelado.',restore:'Viaje recuperado.'};
  note(messages[type]||'');
 }catch(e){note('');error(e);}finally{busy=false;if(control)control.disabled=false;}
 if(created)await act('discover');
}
$('trip-create').addEventListener('submit',e=>{e.preventDefault();act('create',Object.fromEntries(new FormData(e.target)),e.submitter);});
$('trip-select').addEventListener('change',e=>show(e.target.value));
show();
setInterval(async()=>{
 const id=trips()?.id;
 if(!id||busy||dirty||document.hidden||document.querySelector('#trip-survey details[open]')||document.activeElement?.closest?.('#trip-survey form, #trip-create'))return;
 const initial=data;
 try{const fresh=await request(endpoint(id));if(!busy&&!dirty&&data===initial&&JSON.stringify(fresh)!==JSON.stringify(data)){data=fresh;render();}}catch{}
},12000);
})();
