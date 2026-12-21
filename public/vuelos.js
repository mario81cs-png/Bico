'use strict';
(()=>{
const $=id=>document.getElementById(id);
const E=(tag,text='',cls='')=>Object.assign(document.createElement(tag),{textContent:text,className:cls});
const form=$('fly-form'),dialog=$('fly-dialog'),val=n=>form.elements.namedItem(n);
const labels={LCG:'A Coruña (LCG)',SCQ:'Santiago (SCQ)'},names=JSON.parse(document.querySelector('meta[name="bico-nombres"]')?.content||'{"mario":"Mario","diana":"Diana"}');
const days=new Intl.DateTimeFormat('es-ES',{weekday:'short',day:'numeric',month:'short',year:'numeric',timeZone:'UTC'});
const checked=new Intl.DateTimeFormat('es-ES',{dateStyle:'short',timeStyle:'short',timeZone:'Europe/Madrid'});
const eur=new Intl.NumberFormat('es-ES',{style:'currency',currency:'EUR'});
const fmt=s=>days.format(new Date(s+'T12:00:00Z'));
let data=null,busy=false,returnFocus=null;
function action(label,fn,cls='ghost'){const b=E('button',label,cls);b.type='button';b.addEventListener('click',fn);return b;}
function external(label,href){const a=E('a',label);try{const u=new URL(href);if(u.protocol==='https:')a.href=u.href;}catch{}a.rel='noopener noreferrer';a.target='_blank';return a;}
function notify(s){$('fly-msg').hidden=!s;$('fly-msg').textContent=s;}
async function request(payload){
 const opts=payload?{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(payload)}:{cache:'no-store'};
 const r=await fetch('/api/vuelos',opts);if(r.status===401){location.assign('/login');throw Error('Vuelve a iniciar sesión.');}
 const body=await r.json();if(!r.ok)throw Error(body.error||'No se pudo guardar.');return body;
}
function makeCard(o){
 const c=E('article','','vuelo-card'),head=E('div','','section-top');
 head.append(E('h3',labels[o.origin]+' → '+o.destination+(o.destinationIata?' ('+o.destinationIata+')':'')),E('span',eur.format(o.cents/100),'price'));c.append(head);
 const badges=E('div','','row');
 if(o.deal)badges.append(E('span','Hasta 120 € para dos','tag'));
 if(o.short)badges.append(E('span',o.short,'tag'));
 if(!o.active)badges.append(E('span',o.archived?'Archivada':o.past?'Fecha pasada':'Precio pendiente de volver a comprobar','tag'));
 if(badges.children.length)c.append(badges);
 c.append(E('p',o.airline+' · Total de ida y vuelta para dos adultos','muted'));
 const ida=[o.outHour&&'sale '+o.outHour,o.outArrival&&'llega '+o.outArrival].filter(Boolean).join(' → ');
 const vuelta=[o.backHour&&'sale '+o.backHour,o.backArrival&&('llega '+o.backArrival+(o.overnight?' (+1 día)':''))].filter(Boolean).join(' → ');
 c.append(E('p','Ida: '+fmt(o.outDate)+(ida?' · '+ida:'')),E('p','Vuelta: '+fmt(o.backDate)+(vuelta?' · '+vuelta:'')+' · '+labels[o.origin]));
 if(o.origin==='SCQ')c.append(E('p','Aterriza en Santiago. Contad aparte el traslado a A Coruña.','muted'));
 c.append(E('p','Equipaje: '+o.bag,'muted'),E('p','Último precio visto'+(names[o.by]?' por '+names[o.by]:'')+' · '+checked.format(o.checked)+' (hora de Galicia). Puede cambiar.','muted'));
 if(o.event)c.append(E('p','Plan en destino: '+o.event));
 if(o.note)c.append(E('p',o.note,'muted'));
 const links=E('div','','row');
 links.append(external('Comprobar en la aerolínea ↗',o.booking));
 if(o.eventURL)links.append(external('Ver el plan ↗',o.eventURL));
 links.append(action(o.active?'Editar o volver a comprobar':'Volver a comprobar',()=>open(o)));
 if(!o.archived&&!o.past)links.append(action('Archivar',()=>change({type:'archive',id:o.id})));
 if(o.archived||o.past)links.append(action('Borrar',()=>{if(confirm('¿Borrar esta ficha del tablón compartido?'))change({type:'remove',id:o.id});}));
 c.append(links);return c;
}
function render(){
 const a=$('fly-recent'),b=$('fly-old-items'),origin=$('fly-origin').value,filter=$('fly-filter').value;
 const all=data.offers.filter(o=>!origin||o.origin===origin);
 const fresh=all.filter(o=>o.active&&(filter!=='deals'||o.deal)&&(filter!=='short'||o.short));
 const old=all.filter(o=>!o.active);
 a.replaceChildren(...fresh.map(makeCard));b.replaceChildren(...old.map(makeCard));$('fly-old').hidden=!old.length;
 if(!fresh.length)a.append(E('p',filter||origin?'No hay ofertas recientes para este filtro.':'Todavía no habéis guardado ninguna oferta reciente. Cuando veáis una que merezca la pena, añadidla aquí.','hint'));
}
function open(o){
 if(busy||!data)return;
 form.reset();$('fly-error').textContent='';returnFocus=document.activeElement;
 if(o){
  for(const name of ['id','origin','destination','destinationIata','airline','outDate','backDate','outHour','outArrival','backHour','backArrival','booking','event','eventURL','note'])val(name).value=o[name]??'';
  val('price').value=(o.cents/100).toFixed(2).replace('.',',');val('bag').value=o.bag;val('overnight').checked=o.overnight;
 }
 val('outDate').min=data.day;val('backDate').min=data.day;
 $('fly-heading').textContent=o?'Editar y volver a comprobar':'Guardar oferta comprobada';dialog.showModal();
}
async function change(p){
 if(busy)return;
 busy=true;$('fly-submit').disabled=true;$('fly-error').textContent='';
 try{data=await request(p);if(dialog.open)dialog.close();render();notify(p.type==='save'?'Oferta guardada con la hora de comprobación.':p.type==='archive'?'Oferta archivada.':'Oferta borrada.');}
 catch(e){if(dialog.open)$('fly-error').textContent=e.message;else notify(e.message);}
 finally{busy=false;$('fly-submit').disabled=false;}
}
$('fly-new').addEventListener('click',()=>open());
$('fly-close').addEventListener('click',()=>{if(!busy)dialog.close();});
dialog.addEventListener('cancel',e=>{if(busy)e.preventDefault();});
dialog.addEventListener('close',()=>{if(returnFocus?.isConnected)returnFocus.focus();});
for(const f of ['fly-origin','fly-filter'])$(f).addEventListener('change',()=>{if(data)render();});
form.addEventListener('submit',e=>{
 e.preventDefault();const p=Object.fromEntries(new FormData(form));
 change({...p,type:'save',checked:val('checked').checked,overnight:val('overnight').checked});
});
request().then(s=>{data=s;notify('');render();}).catch(e=>notify(e.message));
})();
