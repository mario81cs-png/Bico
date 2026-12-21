'use strict';
const names=JSON.parse(document.querySelector('meta[name="bico-nombres"]')?.content||'{"mario":"Mario","diana":"Diana"}');
(()=>{
const $=id=>document.getElementById(id);
const el=(tag,txt='',cls='')=>Object.assign(document.createElement(tag),{textContent:txt,className:cls});
const P=(s,cls='muted')=>el('p',s,cls);
function button(label,fn,cls='ghost'){const b=el('button',label,cls);b.type='button';b.addEventListener('click',fn);return b;}
function link(label,href){try{const u=new URL(href);if(!['http:','https:'].includes(u.protocol))return '';}catch{return '';}return Object.assign(el('a',label),{href,target:'_blank',rel:'noopener noreferrer'});}
const formatter=new Intl.DateTimeFormat('es-ES',{dateStyle:'medium',timeZone:'UTC'});
const fmt=s=>s?formatter.format(new Date(s+'T12:00:00Z')):'';
const statuses={done:'Lo hicimos',pending:'Pendiente',dropped:'Lo dejamos pasar'};
const repeats={yes:'Repetiríamos',once:'Una vez estuvo bien',no:'No era para nosotros'};
const reasons={rain:'El tiempo',soldout:'Sin entradas',distance:'Distancia',price:'Precio',mood:'Otro plan',other:'Otro motivo'};
const mapsLike=s=>{try{const u=new URL(s);return u.hostname==='maps.app.goo.gl'||/^(?:maps\.)google\.(?:com|es|fr|pt|de|it|co\.uk|com\.tr)$/.test(u.hostname)||((u.hostname==='goo.gl'||/^(?:www\.)?google\.(?:com|es|fr|pt|de|it|co\.uk|com\.tr)$/.test(u.hostname))&&/^\/maps(?:\/|$)/.test(u.pathname));}catch{return false;}};
const normal=s=>s.normalize('NFD').replace(/\p{Diacritic}/gu,'').trim().toLowerCase();
const wheres={casa:'En casa',fuera:'Fuera'};
let whereFilter='';
// Coordenadas pegadas tal cual: «43.3859, -8.4065» o «43°23'09.2"N 8°24'23.4"W».
function parseCoords(text){
 const t=String(text||'').trim().replace(/[′’]/g,"'").replace(/[″”“]/g,'"');
 let m=t.match(/^\(?\s*(-?\d{1,2}(?:\.\d+)?)\s*[,;]?\s+(-?\d{1,3}(?:\.\d+)?)\s*\)?$/)||t.match(/^\(?\s*(-?\d{1,2}\.\d+)\s*,\s*(-?\d{1,3}\.\d+)\s*\)?$/);
 // Formato con coma decimal (43,3623, -8,4115).
 m=m||t.match(/^\(?\s*(-?\d{1,2},\d+)\s*[,;]\s*(-?\d{1,3},\d+)\s*\)?$/);
 if(m){const lat=+String(m[1]).replace(',','.'),lng=+String(m[2]).replace(',','.');return Math.abs(lat)<=90&&Math.abs(lng)<=180?{lat,lng}:null;}
 m=t.match(/^(\d{1,2})°\s*(\d{1,2})'\s*([\d.]+)"?\s*([NS])[\s,]+(\d{1,3})°\s*(\d{1,2})'\s*([\d.]+)"?\s*([EWO])$/i);
 if(m){const v=(d,mi,se,h)=>(+d+ +mi/60+ +se/3600)*(/[SWO]/i.test(h)?-1:1);const lat=+v(m[1],m[2],m[3],m[4]).toFixed(6),lng=+v(m[5],m[6],m[7],m[8]).toFixed(6);return Math.abs(lat)<=90&&Math.abs(lng)<=180?{lat,lng}:null;}
 return null;
}
const coordsURL=c=>'https://www.google.com/maps/search/?api=1&query='+c.lat+','+c.lng;
function showCoords(){f('coords').value=f('lat').value&&f('lng').value?f('lat').value+', '+f('lng').value:'';}
function setExact(c,msg){pinCleared=false;pinEdited=true;f('lat').value=c.lat;f('lng').value=c.lng;f('precision').value='exacta';showCoords();$('entry-location').textContent=msg;}
let state=null, returnFocus=null, saving=false, pinCleared=false, pinEdited=false;
const form=$('entry-form'),dialog=$('entry-dialog'),f=n=>form.elements.namedItem(n);
async function request(payload,route='/api/diario'){
 const res=await fetch(route,payload?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)}:{cache:'no-store'});
 if(res.status===401){location.assign('/login');throw Error('Vuelve a entrar con tu perfil.');}
 const body=await res.json();if(!res.ok)throw Error(body.error||'No se pudo guardar.');return body;
}
function notify(text){const n=$('diario-msg');n.textContent=text;n.hidden=!text;}
const photoAPI=b=>request(b,'/api/diario/fotos');
function gallery(entry,manage=false,startId=null){
 const wrap=el('div','','album'),img=el('img','','journal-cover'),bar=el('div','','album-controls');
 const status=el('span','','muted');status.setAttribute('aria-live','polite');img.loading=manage?'eager':'lazy';img.decoding='async';
 const current=entry.photos;let index=Math.max(0,current.findIndex(p=>p.id===(startId||entry.coverId)));
 const prev=button('← Anterior',()=>show(index-1),'btn secondary'),next=button('Siguiente →',()=>show(index+1),'btn secondary');
 const pick=button('Poner de portada',()=>photoEdit(entry,'cover',current[index].id),'ghost');
 const drop=button('Quitar esta foto',()=>{if(confirm('¿Quitar solo esta foto del plan?'))photoEdit(entry,'remove',current[index].id);},'ghost');
 function show(n){
  index=(n+current.length)%current.length;const p=current[index];
  status.textContent='Foto '+(index+1)+' de '+current.length+(p.id===entry.coverId?' · Portada':'');
  img.src='/api/diario/fotos/'+encodeURIComponent(entry.id)+'/'+encodeURIComponent(p.id)+'?v='+encodeURIComponent(p.rev);
  img.alt='Foto '+(index+1)+' de '+entry.title;pick.disabled=p.id===entry.coverId;
 }
 wrap.append(img);
 if(current.length>1)bar.append(prev,status,next);else bar.append(status);
 if(manage)bar.append(pick,drop);
 wrap.append(bar);show(index);return wrap;
}
function renderEditorGallery(entry,startId=null){
 const n=$('entry-photo-gallery');n.replaceChildren();
 const count=entry?.photos.length||0;
 $('entry-photo').disabled=count>=10;
 $('entry-photo-state').textContent=count>=10?'Hay 10 fotos. Quita una para añadir otra.':count+' de 10 fotos. JPG, PNG o WebP. Bico las reduce y no guarda la ubicación de las imágenes.';
 if(count)n.append(gallery(entry,true,startId));
}
let galleryChanged=false;
async function photoEdit(entry,type,photoId){
 if(saving)return;
 saving=true;$('save-entry').disabled=true;$('remove-entry').disabled=true;
 try{
  Object.assign(entry,await photoAPI({type,id:entry.id,photoId}));
  galleryChanged=true;renderEditorGallery(entry,type==='cover'?photoId:null);
  $('entry-error').textContent='';
 }catch(e){$('entry-error').textContent=e.message;}finally{saving=false;$('save-entry').disabled=false;$('remove-entry').disabled=false;}
}
function entryBox(e,{mini=false}={}){
 const row=el('article','','journal-item');
 const meta=P('');meta.append(el('span',wheres[e.where]||'Fuera','where-tag where-'+(e.where==='casa'?'casa':'fuera')),[statuses[e.status],fmt(e.date),e.category,e.place].filter(Boolean).join(' · '));
 row.append(el('strong',e.title),meta);
 if(e.status==='pending'&&e.source?.end&&e.source.end<state.asOf)row.append(P('Esa edición ya pasó. Queda guardada como idea para otra vez.'));
 if(e.note)row.append(P(e.note,'journal-note'));
 if(e.repeat||e.reason)row.append(P([repeats[e.repeat],e.reason?'Cambio: '+reasons[e.reason]:null].filter(Boolean).join(' · ')));
 if(e.pin?.precision==='localidad')row.append(P('Pin aproximado: centro de la localidad.'));
 if(e.photos.length)row.append(gallery(e));
 const web=e.web??e.source?.web,maps=e.maps??e.source?.maps;
 if(web)row.append(link('Ver la web',web));
 if(maps)row.append(link(mapsLike(maps)?'Abrir en Maps':'Ver ubicación o enlace',maps));
 else if(e.pin)row.append(link('Google Maps','https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(e.pin.lat+','+e.pin.lng)));
 if(e.pin&&!mini&&e.status!=='dropped')row.append(button('Ver en el mapa',()=>{
  $('map-type').value='both';$('map-year').value='';$('map-category').value='';
  $('mapa').scrollIntoView();if(map){map.setView([e.pin.lat,e.pin.lng],e.pin.precision==='exacta'?16:13);drawMap();}showPins([e]);
 }));
 if(e.status==='pending')row.append(button('Marcar «Lo hicimos»',()=>openForm({entry:e,status:'done'})));
 const n=Object.keys(e.recollections||{}).length;
 row.append(button(n?'Recuerdos ('+n+')':'Añadir un recuerdo',()=>openRecollections(e)));
 row.append(button('Editar',()=>openForm({entry:e})));
 return row;
}
function addActions(node,ref,event=false,shared=false){
 const item=state.sources.find(s=>s.ref===ref);if(!item)return;
 if(item.entry){const e=state.entries.find(x=>x.id===item.entry);node.append(button(statuses[e.status]+' · editar',()=>openForm({entry:e})));return;}
 node.append(button('Lo hicimos',()=>openForm({item,status:'done'})));
 node.append(button('Guardar para otra vez',()=>openForm({item,status:'pending'})));
}
function renderWeeks(){
 const box=$('weeks'),old=new Set([...box.querySelectorAll('details[open]')].map(e=>e.dataset.key));box.replaceChildren();
 if(!state.weeks.length)box.append(P('Todavía no hay findes que mostrar. Los próximos se irán guardando al usar la baraja.'));
 // Dos grupos plegados: los findes cuyo plan hicisteis y el resto.
 const doneRefs=new Set(state.entries.filter(e=>e.status==='done'&&e.ref).map(e=>e.ref));
 const groups=[['done','Los hicimos',[]],['pending','Sin hacer',[]]];
 for(const w of state.weeks)groups[w.ref&&doneRefs.has(w.ref)?0:1][2].push(w);
 const holder={},full=new URLSearchParams(location.search).get('ver')==='findes',shown={done:0,pending:0};
 for(const [k,title,list] of groups){
  if(!list.length)continue;
  const g=el('details','','journal-week entry-group group-'+k);g.dataset.key='g-'+k;g.open=full||old.has('g-'+k);
  const sum=el('summary');sum.append(el('span',title,'group-title'),el('span',String(list.length),'group-count'));g.append(sum);box.append(g);holder[k]=g;
 }
 for(const w of state.weeks){
  const outer=el('details','','entry-line week-line');outer.dataset.key=w.week;outer.open=old.has(w.week);
  const sum=el('summary','','entry-summary');sum.append(el('span',fmt(w.week),'entry-date'),el('span',w.card?.title||'Sin carta','entry-title'));outer.append(sum);
  if(!(w.ref&&doneRefs.has(w.ref)))sum.append(el('span',w.outcome,'week-outcome'));
  const card=el('div','','journal-item');
  if(w.card)card.append(P(w.card.category+(w.firstMatch===true?' · Coincidisteis a la primera':w.firstMatch===false?' · Los primeros votos fueron distintos':'')));
  if(w.agreement){card.append(el('strong','Plan acordado: '+w.agreement));addActions(card,w.ref);}
  if(w.choices.length){const d=el('details');d.append(el('summary',w.choices.length===1?'La opción que salió':'Las '+w.choices.length+' opciones que salieron'));const ul=el('ul');for(const opt of w.choices){const li=el('li',opt.name+(opt.by?' · propuesta de '+(opt.by==='mario'?'Mario':'Diana'):''));if(opt.web||opt.maps)li.append(' ',link('↗',opt.web||opt.maps));ul.append(li);}d.append(ul);card.append(d);}
  outer.append(card);
  if(w.events.length){const d=el('details');d.append(el('summary','Agenda archivada · '+w.events.length+' planes'));
   for(const e of [...w.events].sort((a,b)=>Number(b.shared)-Number(a.shared))){
    const row=el('div','','journal-item');row.append(el('strong',e.title),P([e.place,e.category,e.start?fmt(e.start)+(e.end&&e.end!==e.start?' a '+fmt(e.end):''):'',e.shared?'Os apeteció a los dos':''].filter(Boolean).join(' · ')));
    if(e.web)row.append(link('Ver en la fuente',e.web));addActions(row,e.ref,true,e.shared);d.append(row);
   }
   outer.append(d);
  }else outer.append(P('No hay una copia de la agenda para este finde.'));
  const k=w.ref&&doneRefs.has(w.ref)?'done':'pending';
  // Fuera de la pantalla «todos», solo los 3 últimos de cada grupo.
  if(full||shown[k]<3){holder[k].append(outer);shown[k]++;}
 }
 for(const [k,,list] of groups)if(!full&&list.length>3){const all=el('a','Ver todos ('+list.length+') ↗','see-all');all.href='diario.html?ver=findes';holder[k].append(all);}
 document.body.classList.toggle('only-findes',full);
 const trips=$('trips');trips.replaceChildren();
 const plans=state.sources.filter(i=>i.ref.startsWith('t:')||i.ref.startsWith('v:'));
 if(plans.length){trips.append(el('h3','Planes de viaje'));for(const i of plans){const n=el('div','','journal-item');n.append(el('strong',i.title),P(i.place+' · '+fmt(i.date)));addActions(n,i.ref);trips.append(n);}}
}
function listCounts(title,rows){
 const n=el('div','','journal-item');n.append(el('h3',title));const ul=el('ul');
 for(const [k,v] of rows)ul.append(el('li',k+' · '+v));
 n.append(rows.length?ul:P('Aún no hay datos.'));return n;
}
function renderStats(){
 const node=$('stats'),days=Number($('period').value);
 const cutoff=days?new Date(Date.parse(state.asOf)-days*86400000).toISOString().slice(0,10):'';
 const weeks=state.weeks.filter(w=>w.week>=cutoff),entries=state.entries.filter(e=>e.date>=cutoff);
 const closed=weeks.filter(w=>!w.open),known=closed.filter(w=>w.firstMatch!=null),delays=closed.map(w=>w.delay).filter(d=>d!=null).sort((a,b)=>a-b);
 const done=entries.filter(e=>e.status==='done'),agreed=weeks.filter(w=>w.agreement);
 const median=delays.length?(delays[Math.floor((delays.length-1)/2)]+delays[Math.floor(delays.length/2)])/2:null;
 const vals=[[weeks.filter(w=>w.card).length,'Cartas abiertas'],[agreed.length,'Planes acordados'],[done.length,'Planes hechos'],[done.filter(e=>e.where==='casa').length,'En casa'],[done.filter(e=>e.where!=='casa').length,'Fuera'],[entries.filter(e=>e.status==='pending').length,'Planes pendientes'],[known.length?known.filter(w=>w.firstMatch).length+' de '+known.length:'—','Coincidencias a la primera'],[closed.filter(w=>w.bothVoted).length,'Findes con dos votos'],[weeks.reduce((a,w)=>a+w.events.length,0),'Planes de agenda archivados'],[weeks.reduce((a,w)=>a+w.events.filter(e=>e.shared).length,0),'Favoritos en común'],[median==null?'—':median<60?Math.round(median)+' min':(median/60).toLocaleString('es-ES',{maximumFractionDigits:1})+' h','Tiempo típico entre votos']];
 const tiles=el('div','','journal-metrics');
 for(const [v,k] of vals){const x=el('div','','journal-metric');x.append(el('strong',String(v)),el('span',k));tiles.append(x);}
 const grid=el('div','','journal-grid'),cats=new Map();
 for(const w of weeks.filter(w=>w.card)){const rec=cats.get(w.card.category)||[0,0];rec[0]++;if(w.agreement)rec[1]++;cats.set(w.card.category,rec);}
 grid.append(listCounts('Qué sale en la baraja',[...cats].sort((a,b)=>b[1][0]-a[1][0]).map(([k,[n,m]])=>[k,m+(m===1?' acuerdo':' acuerdos')+' de '+n+(n===1?' carta':' cartas')])));
 const places=new Map();
 for(const e of done)if(e.place)places.set(e.place,(places.get(e.place)||0)+1);
 grid.append(listCounts('Lugares visitados',[...places].sort((a,b)=>b[1]-a[1]).slice(0,8)));
 for(const p of ['mario','diana']){
  if(!names[p])continue;
  const a=state.periods[days][p],rows=[['Votos en findes cerrados',a.votes],['Abrió la carta',a.opened],['Votó primero',a.first]];
  for(const [k,v] of Object.entries(a.cards).sort((a,b)=>b[1]-a[1]).slice(0,5))rows.push(['Carta · '+k,v]);
  for(const [k,v] of Object.entries(a.agenda).sort((a,b)=>b[1]-a[1]).slice(0,5))rows.push(['Agenda · '+k,v]);
  grid.append(listCounts(names[p],rows));
 }
 const providers=new Map();
 for(const w of weeks)for(const e of w.events){let host;try{host=new URL(e.web).hostname.replace(/^www\./,'');}catch{continue;}const a=providers.get(host)||[0,0];a[0]++;if(e.shared)a[1]++;providers.set(host,a);}
 grid.append(listCounts('De dónde salieron los planes',[...providers].sort((a,b)=>b[1][1]-a[1][1]||b[1][0]-a[1][0]).slice(0,8).map(([k,[n,m]])=>[k,m+' favoritos en común de '+n])));
 const favs=done.filter(e=>e.repeat==='yes').slice(0,8);
 grid.append(listCounts('Sitios para repetir',favs.map(e=>[e.title,e.place||fmt(e.date)])));
 node.replaceChildren(tiles,grid);
}
function makeOptions(id,values){
 const n=$(id),previous=n.value;n.replaceChildren(new Option('Todos',''),...values.map(v=>new Option(v,v)));if(values.includes(previous))n.value=previous;
}
function townOf(e){
 if(!state)return null;const places=state.places;
 const k=normal((e.place||'').split(' · ')[0]);
 const m=k&&places.find(([v,,,al])=>[v,...(al||[])].some(x=>normal(x)===k));if(m)return m;
 if(e.pin){let best=null,dist=1e9;for(const t of places){const d=Math.hypot((t[1]-e.pin.lat)*111,(t[2]-e.pin.lng)*82);if(d<dist){dist=d;best=t;}}if(dist<20)return best;}
 return null;
}
function filtered(){return state?state.entries.filter(e=>( $('map-type').value==='both'?e.status!=='dropped':e.status===$('map-type').value)&&(!$('map-year').value||e.date.startsWith($('map-year').value))&&(!$('map-category').value||e.category===$('map-category').value)):[];}
function renderToMark(){
 const list=state.toMark||[],box=$('to-mark');box.replaceChildren();
 $('pormarcar').hidden=!list.length;$('nav-mark').hidden=!list.length;
 for(const x of list){
  const row=el('article','','journal-item to-mark');
  const meta=P('');meta.append(el('span',wheres[x.where]||'Fuera','where-tag where-'+(x.where==='casa'?'casa':'fuera')),[x.open?'Acordado esta semana':'Acordado el '+fmt(x.week),x.category].filter(Boolean).join(' · '));
  row.append(el('strong',x.title),meta);
  const item=state.sources.find(s=>s.ref===x.ref),actions=el('div','','row');
  actions.append(button('Lo hicimos',()=>openForm({item:item||x,status:'done'}),'btn'),button('Para otra vez',()=>quick(x,'pending'),'btn secondary'),button('No lo hicimos',()=>quick(x,'dropped')));
  row.append(actions);box.append(row);
 }
}
async function quick(x,status){
 if(saving)return;saving=true;
 try{state=await request({type:'save',ref:x.ref,title:x.title,category:x.category||'',where:x.where||'',status,date:x.week<=state.asOf?x.week:state.asOf});render();notify(status==='pending'?'Guardado para otra vez.':'Anotado: no lo hicisteis.');}
 catch(e){notify(e.message);}finally{saving=false;}
}
const openGroups=new Set(),openEntries=new Set();
function entryLine(e){
 const d=el('details','','entry-line');d.open=openEntries.has(e.id);
 d.addEventListener('toggle',()=>{d.open?openEntries.add(e.id):openEntries.delete(e.id);});
 const sum=el('summary','','entry-summary');
 sum.append(el('span',fmt(e.date),'entry-date'),el('span',e.title,'entry-title'),el('span',e.where==='casa'?'Casa':'Fuera','where-tag where-'+(e.where==='casa'?'casa':'fuera')));
 if(e.photos.length)sum.append(el('span','📷 '+e.photos.length,'entry-photos'));
 d.append(sum,entryBox(e));return d;
}
function render(){
 makeOptions('map-year',[...new Set(state.entries.map(e=>e.date.slice(0,4)))].sort().reverse());
 makeOptions('map-category',[...new Set(state.entries.map(e=>e.category))].sort((a,b)=>a.localeCompare(b,'es')));
 renderWeeks();renderStats();
 renderToMark();
 const n=$('entries');n.replaceChildren();
 const shown=state.entries.filter(e=>!whereFilter||e.where===whereFilter);
 for(const [k,title] of [['done','Hechos'],['pending','Pendientes'],['dropped','Lo dejamos pasar']]){
  const list=shown.filter(e=>e.status===k);if(!list.length)continue;
  // Plegado en dos niveles: el grupo y, dentro, cada plan en una línea que se abre al tocarla.
  const h=el('details','','journal-week entry-group group-'+k);h.open=openGroups.has(k);
  h.addEventListener('toggle',()=>{h.open?openGroups.add(k):openGroups.delete(k);});
  const sum=el('summary');sum.append(el('span',title,'group-title'),el('span',String(list.length),'group-count'));h.append(sum,...list.map(e=>entryLine(e)));n.append(h);
 }
 if(!state.entries.length)n.append(P('Todavía no habéis anotado ningún plan. Podéis añadir uno que ya hicisteis, en casa o fuera, o partir de un plan de la baraja o de la agenda.'));
 else if(!shown.length)n.append(P(whereFilter==='casa'?'Todavía no hay planes en casa en el diario.':'Todavía no hay planes fuera de casa en el diario.'));
 $('export').disabled=!state.entries.length;renderExport();fit();
}
const recDialog=$('rec-dialog'),recForm=$('rec-write'),recExport=$('recollections-export-form');
let recEntry=null,recBusy=false,recFocus=null,recChanged=false;
const tzFmt=new Intl.DateTimeFormat('es-ES',{dateStyle:'medium',timeStyle:'short',timeZone:'Europe/Madrid'});
function renderRecollections(){
 const root=$('rec-people');root.replaceChildren();
 for(const who of ['mario','diana',...Object.keys(names).filter(k=>/^x\d+$/.test(k))]){
  if(!names[who])continue;
  if(who!==names.yo&&/^x/.test(who)&&!recEntry.recollections?.[who])continue;
  const data=recEntry.recollections?.[who],node=el('article','','journal-item');
  node.append(el('strong','Recuerdo de '+names[who]));
  if(!data)node.append(P('Aún no hay recuerdo guardado.'));
  else{
   if(data.text)node.append(P(data.text,'journal-note'));
   if(data.file){const a=el('a','Descargar '+data.file.name);a.href='/api/diario/recuerdo/'+encodeURIComponent(recEntry.id)+'/'+who;node.append(a);}
   if(data.dateUpdated)node.append(P('Actualizado: '+tzFmt.format(new Date(data.dateUpdated))));
  }
  root.append(node);
 }
 const mine=recEntry.recollections?.[state.who];
 recForm.reset();recForm.elements.namedItem('text').value=mine?.text||'';
 $('rec-remove-file').hidden=!mine?.file;$('rec-remove').hidden=!mine;
 $('rec-export-one').disabled=!Object.keys(recEntry.recollections||{}).length;
 $('rec-write-label').textContent=mine?'Editar mi recuerdo':'Escribir mi recuerdo';
}
function openRecollections(entry){
 recEntry=entry;recFocus=document.activeElement;recChanged=false;
 $('rec-title').textContent='Recuerdos de '+entry.title;
 $('rec-subtitle').textContent=fmt(entry.date)+' · Los dos podéis leerlos; cada uno edita solo el suyo.';
 $('rec-msg').textContent='';renderRecollections();recDialog.showModal();
}
async function recAction(type){
 if(recBusy)return;
 recBusy=true;$('rec-save').disabled=true;$('rec-remove').disabled=true;$('rec-msg').textContent='Guardando…';
 try{
  const payload={type,id:recEntry.id};
  if(type==='save'){
   payload.text=recForm.elements.namedItem('text').value;
   payload.removeFile=recForm.elements.namedItem('removeFile').checked;
   const file=$('rec-document').files[0];
   if(file){
    if(file.size>5*1024*1024)throw Error('El documento puede pesar hasta 5 MB.');
    if(!/\.(pdf|docx)$/i.test(file.name))throw Error('Elige un PDF o un Word (.docx).');
    const base64=await new Promise((resolve,reject)=>{
     const reader=new FileReader();reader.onload=()=>resolve(String(reader.result).split(',')[1]);reader.onerror=()=>reject(Error('No se pudo leer el documento.'));reader.readAsDataURL(file);
    });
    payload.file={name:file.name,base64};
   }
  }
  const reply=await request(payload,'/api/diario/recuerdo');
  recEntry.recollections=reply.recollections;recChanged=true;renderRecollections();
  $('rec-msg').textContent=type==='remove'?'Tu recuerdo se ha borrado.':'Tu recuerdo se ha guardado.';
 }catch(e){$('rec-msg').textContent=e.message;}finally{recBusy=false;$('rec-save').disabled=false;$('rec-remove').disabled=false;}
}
$('rec-close').addEventListener('click',()=>{if(!recBusy)recDialog.close();});
recDialog.addEventListener('cancel',e=>{if(recBusy)e.preventDefault();});
recDialog.addEventListener('close',()=>{if(recChanged)render();if(recFocus?.isConnected)recFocus.focus();});
recForm.addEventListener('submit',e=>{e.preventDefault();recAction('save');});
$('rec-remove').addEventListener('click',()=>{if(confirm('¿Borrar solo tu recuerdo y su documento?'))recAction('remove');});
function renderExport(){
 const list=recExport.elements.namedItem('plan'),prev=list.value;
 const rows=state.entries.filter(e=>Object.keys(e.recollections||{}).length);
 list.replaceChildren(new Option('Selecciona un plan',''),...rows.map(e=>new Option(fmt(e.date)+' · '+e.title,e.id)));
 if(rows.some(e=>e.id===prev))list.value=prev;
 if(!recExport.elements.namedItem('week').value)recExport.elements.namedItem('week').value=state.asOf;
 if(!recExport.elements.namedItem('month').value)recExport.elements.namedItem('month').value=state.asOf.slice(0,7);
}
function displayExportFields(){
 const choice=recExport.elements.namedItem('mode').value;
 for(const id of ['plan','week','month','start','end']){
  const show=choice===id||(choice==='range'&&['start','end'].includes(id));
  $('rec-'+id).hidden=!show;recExport.elements.namedItem(id).disabled=!show;
 }
}
recExport.elements.namedItem('mode').addEventListener('change',displayExportFields);displayExportFields();
async function downloadRec(q,msg){
 msg.textContent='Preparando el ZIP…';
 try{
  const route='/api/diario/recuerdos.zip?',args=new URLSearchParams(q);
  const check=await request(null,route+args+'&check=1');
  const a=el('a');a.href=route+args;a.download='Recuerdos-de-Bico.zip';document.body.append(a);a.click();a.remove();
  msg.textContent='Descarga iniciada · '+check.count+' '+(check.count===1?'recuerdo':'recuerdos')+'.';
 }catch(e){msg.textContent=e.message;}
}
$('rec-export-one').addEventListener('click',()=>downloadRec({id:recEntry.id},$('rec-msg')));
recExport.addEventListener('submit',e=>{
 e.preventDefault();const p=Object.fromEntries(new FormData(recExport)),msg=$('recollections-export-msg');
 if(p.mode==='plan'){if(!p.plan){msg.textContent='Selecciona un plan.';return;}downloadRec({id:p.plan},msg);return;}
 let start=p.start,end=p.end;
 if(p.mode==='week'&&p.week){
  const d=new Date(p.week+'T00:00:00Z');d.setUTCDate(d.getUTCDate()-(d.getUTCDay()+6)%7);start=d.toISOString().slice(0,10);d.setUTCDate(d.getUTCDate()+6);end=d.toISOString().slice(0,10);
 }
 if(p.mode==='month'&&p.month){
  start=p.month+'-01';const d=new Date(start+'T00:00:00Z');d.setUTCMonth(d.getUTCMonth()+1,0);end=d.toISOString().slice(0,10);
 }
 if(!start||!end||start>end){msg.textContent='Elige un periodo de fechas válido.';return;}downloadRec({start,end},msg);
});
function openForm({entry,item,status}={}){
 if(!state)return;
 returnFocus=document.activeElement;form.reset();pinCleared=false;pinEdited=false;$('entry-error').textContent='';
 f('id').value=entry?.id||'';f('ref').value=entry?.ref||item?.ref||'';
 f('title').value=entry?.title??item?.title??'';f('category').value=entry?.category??item?.category??'';
 f('status').value=status||entry?.status||'done';
 f('where').value=entry?.where||item?.where||'fuera';
 const src=entry?.source??item, inheritedMaps=src?.maps||'';
 f('maps').value=entry?.maps??(mapsLike(inheritedMaps)?inheritedMaps:'');
 f('web').value=entry?.web??src?.web??(!mapsLike(inheritedMaps)?inheritedMaps:'');
 renderEditorGallery(entry);
 f('date').value=status==='done'&&entry?.status==='pending'?state.asOf:entry?.date||(item?.date&&item.date<=state.asOf?item.date:state.asOf);
 const pin=entry?entry.pin:item?.suggested;
 f('place').value=entry?.place??pin?.place??item?.place?.split(' · ')[0]??'';
 f('lat').value=pin?.lat??'';f('lng').value=pin?.lng??'';f('precision').value=pin?.precision||'';showCoords();
 f('repeat').value=entry?.repeat||'';f('reason').value=entry?.reason||'';f('note').value=entry?.note||'';
 $('entry-heading').textContent=entry?'Editar el plan':'Añadir un plan';$('remove-entry').hidden=!entry;
 $('entry-coordinates').open=false;
 $('entry-location').textContent=pin?(pin.precision==='localidad'?'Punto aproximado: centro de la localidad.':'El lugar tiene un punto en el mapa.'):'Si escribes una localidad conocida, Bico puede sugerir su centro.';
 f('place').setAttribute('list','diario-lugares');
 if(!$('diario-lugares')){const list=el('datalist');list.id='diario-lugares';for(const [name] of state.places)list.append(new Option(name,name));form.append(list);}
 homeHint();
 dialog.showModal();
}
function homeNote(){$('home-note').textContent=state.home?'':'Aún no hay casa guardada: pega sus coordenadas abajo y pulsa «Guardar este punto como casa».';}
function useHome(){
 if(!state.home){homeNote();$('entry-coordinates').open=true;f('coords').focus();return;}
 f('where').value='casa';f('maps').value='';setExact(state.home,'Ubicación de casa.');
}
async function saveHome(){
 const c=f('lat').value&&f('lng').value?{lat:+f('lat').value,lng:+f('lng').value}:parseCoords(f('coords').value);
 if(!c){$('entry-error').textContent='Primero pon las coordenadas de casa (por ejemplo 43.3859, -8.4065).';return;}
 try{state=await request({type:'home',lat:c.lat,lng:c.lng});setExact(c,'Guardada como casa. El botón «📍 En casa» la usará siempre.');homeNote();$('entry-error').textContent='';}
 catch(e){$('entry-error').textContent=e.message;}
}
function homeHint(){
 homeNote();
 if(f('where').value!=='casa'||f('lat').value||f('maps').value)return;
 if(state.home){setExact(state.home,'Ubicación de casa. Puedes cambiarla para este plan.');return;}
 // Sin casa guardada: reutiliza la del último plan en casa que la tenga.
 const home=state.entries.filter(e=>e.where==='casa'&&e.pin?.precision==='exacta').sort((a,b)=>b.date.localeCompare(a.date))[0];
 if(home)setExact(home.pin,'Usamos la ubicación de casa de «'+home.title+'». Puedes cambiarla.');
 else $('entry-location').textContent='En casa: pega el enlace de Maps o las coordenadas de casa. Bico las recordará para los próximos planes en casa.';
}
function fillTown(){
 const name=normal(f('place').value);
 const m=state.places.find(([v,,,aliases])=>[v,...(aliases||[])].some(n=>normal(n)===name));
 if(m){pinCleared=false;f('lat').value=m[1];f('lng').value=m[2];f('precision').value='localidad';showCoords();$('entry-location').textContent='Punto aproximado: centro de '+m[0]+'.';}
 else if(f('precision').value==='localidad'){clearPin();$('entry-location').textContent='Localidad sin punto sugerido. Puedes indicar las coordenadas.';}
}
function clearPin(){pinCleared=true;f('lat').value='';f('lng').value='';f('precision').value='';f('coords').value='';$('entry-location').textContent='Se guardará sin punto en el mapa.';}
async function save(payload){
 if(saving)return;saving=true;$('save-entry').disabled=true;$('remove-entry').disabled=true;
 try{state=await request(payload);const saved=state.entries.find(x=>x.id===state.savedId);if(saved){openEntries.add(saved.id);openGroups.add(saved.status);}dialog.close();render();notify(payload.type==='remove'?'Plan borrado.':'Guardado en vuestro diario.');}
 catch(e){$('entry-error').textContent=e.message;}finally{saving=false;$('save-entry').disabled=false;$('remove-entry').disabled=false;}
}
$('new').addEventListener('click',()=>openForm());
$('close-entry').addEventListener('click',()=>{if(!saving)dialog.close();});
dialog.addEventListener('cancel',e=>{if(saving)e.preventDefault();});
dialog.addEventListener('close',()=>{if(galleryChanged){galleryChanged=false;render();}if(returnFocus?.isConnected)returnFocus.focus();});
$('clear-pin').addEventListener('click',clearPin);
$('use-home').addEventListener('click',useHome);
$('save-home').addEventListener('click',saveHome);
f('where').addEventListener('change',homeHint);
for(const b of document.querySelectorAll('.where-filter button'))b.addEventListener('click',()=>{whereFilter=b.dataset.where;for(const o of document.querySelectorAll('.where-filter button'))o.setAttribute('aria-pressed',String(o===b));if(state)render();});
f('place').addEventListener('change',fillTown);
f('maps').addEventListener('change',()=>{
 const c=parseCoords(f('maps').value);
 if(c){f('maps').value=coordsURL(c);setExact(c,'Coordenadas entendidas: punto exacto en el mapa.');return;}
 if(f('maps').value&&!pinEdited)$('entry-location').textContent='Bico sacará el punto del enlace al guardar.';
});
f('coords').addEventListener('input',()=>{
 const v=f('coords').value.trim();if(!v){clearPin();return;}
 const c=parseCoords(v);
 if(c){pinCleared=false;pinEdited=true;f('lat').value=c.lat;f('lng').value=c.lng;f('precision').value='exacta';$('entry-location').textContent='Punto ajustado a mano.';}
 else $('entry-location').textContent='Pega las coordenadas como las da Google Maps, por ejemplo 43.3859, -8.4065.';
});
async function preparePhoto(file){
 if(!file||!file.size)return null;
 if(file.size>15*1024*1024)throw Error('La foto pesa más de 15 MB. Elige una versión más pequeña.');
 let img;try{img=await createImageBitmap(file);}catch{throw Error('Elige una imagen JPG, PNG o WebP que pueda abrir este navegador.');}
 const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d',{alpha:false});
 try{
  for(const size of [1120,920,730,520,380]){
   const ratio=Math.min(1,size/Math.max(img.width,img.height));
   canvas.width=Math.max(1,Math.round(img.width*ratio));canvas.height=Math.max(1,Math.round(img.height*ratio));
   ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(img,0,0,canvas.width,canvas.height);
   const encoded=canvas.toDataURL('image/jpeg',.78);
   if(encoded.startsWith('data:image/jpeg;base64,')&&encoded.length<536000)return encoded.split(',')[1];
  }
 }finally{img.close();}
 throw Error('No se pudo reducir la foto. Prueba con otra.');
}
form.addEventListener('submit',async e=>{
 e.preventDefault();if(saving)return;
 {const c=parseCoords(f('maps').value);if(c){f('maps').value=coordsURL(c);if(!pinEdited)setExact(c,'Coordenadas entendidas.');}}
 if(f('maps').value&&!/^https?:\/\//i.test(f('maps').value.trim())){$('entry-error').textContent='En «Google Maps» pega el enlace del sitio o sus coordenadas (por ejemplo 43.3859, -8.4065).';return;}
 const p=Object.fromEntries(new FormData(form));delete p.coords;for(const k of ['lat','lng'])p[k]=p[k]===''?null:Number(p[k]);p.findPin=!pinCleared&&!pinEdited;
 const files=[...$('entry-photo').files],existing=state.entries.find(x=>x.id===p.id);
 if(files.length+(existing?.photos.length||0)>10){$('entry-error').textContent='Puedes guardar como máximo 10 fotos. Selecciona menos.';return;}
 if(!files.length){$('entry-error').textContent='';await save({...p,type:'save'});return;}
 saving=true;$('save-entry').disabled=true;$('remove-entry').disabled=true;$('entry-error').textContent='';
 let entry=null,count=0;
 try{
  state=await request({...p,type:'save'});entry=state.entries.find(x=>x.id===state.savedId);
  if(!entry)throw Error('No encontré el plan guardado. Recarga el diario.');
  f('id').value=entry.id;$('entry-heading').textContent='Editar el plan';$('remove-entry').hidden=false;
  galleryChanged=true;
  for(const file of files){
   $('entry-photo-state').textContent='Guardando foto '+(count+1)+' de '+files.length+'…';
   const coverData=await preparePhoto(file);
   if(!coverData)throw Error('Uno de los archivos está vacío.');
   Object.assign(entry,await photoAPI({type:'add',id:entry.id,coverData}));count++;
  }
  dialog.close();render();notify(files.length+' '+(files.length===1?'foto guardada.':'fotos guardadas.'));
 }catch(err){
  if(entry){
   $('entry-photo').value='';renderEditorGallery(entry);
   $('entry-error').textContent='El plan se guardó. '+count+' de '+files.length+' fotos añadidas en este intento. '+err.message+' Selecciona solo las que faltan para reintentar.';
  }else $('entry-error').textContent=err.message;
 }finally{saving=false;$('save-entry').disabled=false;$('remove-entry').disabled=false;}
});
$('remove-entry').addEventListener('click',()=>{if(confirm('¿Borrar este plan y sus fotos y recuerdos? No cambia vuestros votos ni la agenda.'))save({type:'remove',id:f('id').value});});
$('period').addEventListener('change',()=>{if(state)renderStats();});
$('export').addEventListener('click',()=>{
 if(!state)return;const cell=x=>'"'+(/^[\s\uFEFF]*[=+@-]/.test(String(x??''))?"'":'')+String(x??'').replace(/"/g,'""')+'"';
 const rows=[['Fecha','Estado','Dónde','Plan','Categoría','Lugar','Valoración','Motivo','Nota','Maps','Web'],...state.entries.map(e=>[e.date,statuses[e.status],wheres[e.where]||'',e.title,e.category,e.place,repeats[e.repeat],reasons[e.reason],e.note,e.maps??e.source?.maps,e.web??e.source?.web])];
 const url=URL.createObjectURL(new Blob(['\uFEFF'+rows.map(row=>row.map(cell).join(';')).join('\r\n')],{type:'text/csv;charset=utf-8'}));
 const a=Object.assign(el('a'),{href:url,download:'Diario-de-Bico.csv'});a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);
});
// Mapa: OpenStreetMap con Leaflet. Lejos se agrupa por ciudad; al acercar, cada plan con coordenadas exactas va en su sitio.
let map=null,layer=null;
const HOME=[43.25,-8.3];
function initMap(){
 if(map||!window.L)return;
 map=L.map('map-leaflet',{scrollWheelZoom:false,tap:true}).setView(HOME,8);map.attributionControl.setPrefix('Leaflet');
 L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'© OpenStreetMap'}).addTo(map);
 layer=L.layerGroup().addTo(map);map.on('zoomend',drawMap);
}
function pinIcon(count,label,kind){
 const root=el('div','','bico-pin '+kind);root.append(el('span',String(count)),el('b',label));
 return L.divIcon({html:root,className:'bico-pin-wrap',iconSize:[30,30],iconAnchor:[15,15]});
}
function groups(){
 const close=map&&map.getZoom()>=12,out=new Map();
 for(const e of filtered()){
  const t=townOf(e);
  if((close||e.where==='casa')&&e.pin?.precision==='exacta'){{const k=e.where==='casa'?'casa:'+e.pin.lat.toFixed(4)+','+e.pin.lng.toFixed(4):'e:'+e.id;const g=out.get(k)||{key:k,lat:e.pin.lat,lng:e.pin.lng,label:e.where==='casa'?'En casa':e.place||e.title,items:[]};g.items.push(e);out.set(k,g);continue;}}
  if(t){const g=out.get('t:'+t[0])||{key:'t:'+t[0],town:t[0],lat:t[1],lng:t[2],label:t[0],items:[]};g.items.push(e);out.set(g.key,g);continue;}
  if(e.pin){out.set('e:'+e.id,{key:'e:'+e.id,lat:e.pin.lat,lng:e.pin.lng,label:e.place||e.title,items:[e]});}
 }
 return [...out.values()];
}
function drawMap(){
 if(!map)return;layer.clearLayers();
 for(const g of groups()){
  const m=L.marker([g.lat,g.lng],{icon:pinIcon(g.items.length,g.label,g.items.every(e=>e.where==='casa')?'home':g.items.some(e=>e.status==='done')?'done':'pending'),title:g.label+' · '+g.items.length+(g.items.length===1?' plan':' planes'),keyboard:true});
  m.on('click',()=>g.town?showTown(g.town):showPins(g.items));m.addTo(layer);
 }
}
function fit(){
 initMap();if(!map){townList();return;}
 const pts=groups().map(g=>[g.lat,g.lng]);
 if(pts.length>1)map.fitBounds(pts,{padding:[40,40],maxZoom:11});else if(pts.length)map.setView(pts[0],11);else map.setView(HOME,8);
 drawMap();townList();
}
function townList(){
 const box=$('map-result'),count=new Map();let none=0;
 for(const e of filtered()){const t=townOf(e);if(!t){none++;continue;}count.set(t[0],(count.get(t[0])||0)+1);}
 const chips=el('div','','town-chips');
 for(const [name,n] of [...count].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0],'es')))chips.append(button(name+' · '+n,()=>showTown(name),'town-chip'));
 if(none)chips.append(button('Sin localidad · '+none,()=>showTown(null),'town-chip none'));
 box.replaceChildren(P(count.size?'Toca una ciudad para ver lo que hicisteis allí.':'Aún no hay planes con localidad para esta vista.'),chips);
}
function showTown(name){
 const items=filtered().filter(e=>(townOf(e)?.[0]??null)===name);
 const head=el('div','','town-head');head.append(el('h3',(name||'Sin localidad')+' · '+items.length+(items.length===1?' plan':' planes')),button('Ver todas',townList));
 const tip=name?[]:[P('Pega el enlace de Google Maps del sitio o escribe la localidad en «Lugar» y guarda: Bico lo colocará en el mapa.')];
 $('map-result').replaceChildren(head,...tip,...items.map(e=>entryBox(e,{mini:true})));
}
function showPins(group){
 const head=el('div','','town-head');head.append(el('h3',group.length===1?group[0].title:group.length+' planes'),button('Ver todas',townList));
 $('map-result').replaceChildren(head,...group.map(e=>entryBox(e,{mini:true})));
}
const xml=s=>String(s??'').replace(/[<>&'"]/g,c=>({'<':'&lt;','>':'&gt;','&':'&amp;',"'":'&apos;','"':'&quot;'}[c]));
$('map-kml').addEventListener('click',()=>{
 if(!state)return;
 const rows=state.entries.filter(e=>e.status!=='dropped').map(e=>{const t=townOf(e),pt=e.pin||(t&&{lat:t[1],lng:t[2]});return pt&&{e,pt};}).filter(Boolean);
 if(!rows.length){notify('No hay planes con ubicación para exportar.');return;}
 const folder=(name,list)=>'<Folder><name>'+name+'</name>'+list.map(({e,pt})=>'<Placemark><name>'+xml(e.title)+'</name><description>'+xml([fmt(e.date),e.category,e.place,repeats[e.repeat],e.note,e.maps??e.source?.maps,e.web??e.source?.web].filter(Boolean).join('\n'))+'</description><styleUrl>#'+(e.status==='done'?'hecho':'pendiente')+'</styleUrl><Point><coordinates>'+pt.lng+','+pt.lat+',0</coordinates></Point></Placemark>').join('')+'</Folder>';
 const kml='<?xml version="1.0" encoding="UTF-8"?><kml xmlns="http://www.opengis.net/kml/2.2"><Document><name>O diario de Bico</name>'+
  '<Style id="hecho"><IconStyle><color>ff485b30</color></IconStyle></Style><Style id="pendiente"><IconStyle><color>ff384f9a</color></IconStyle></Style>'+
  folder('Lo que hicimos fuera',rows.filter(r=>r.e.status==='done'&&r.e.where!=='casa'))+folder('En casa',rows.filter(r=>r.e.status==='done'&&r.e.where==='casa'))+folder('Pendientes',rows.filter(r=>r.e.status==='pending'))+'</Document></kml>';
 const url=URL.createObjectURL(new Blob([kml],{type:'application/vnd.google-earth.kml+xml'}));
 const a=Object.assign(el('a'),{href:url,download:'Diario-de-Bico.kml'});a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);
 $('map-kml-help').hidden=false;
});
$('map-fit').addEventListener('click',fit);
for(const id of ['map-type','map-year','map-category'])$(id).addEventListener('change',fit);
request().then(s=>{state=s;notify('');render();const ref=new URLSearchParams(location.search).get('plan');const item=state.sources.find(i=>i.ref===ref);if(item){const entry=state.entries.find(e=>e.id===item.entry);openForm(entry?{entry}:{item,status:'done'});}}).catch(e=>notify(e.message));
})();
