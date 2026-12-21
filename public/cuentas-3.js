'use strict';
// Pantallas de cuenta: entrar, registro, invitación, opciones y contraseña.
(()=>{
const $=id=>document.getElementById(id);
const E=(tag,txt='',cls='')=>Object.assign(document.createElement(tag),{textContent:txt,className:cls});
const q=new URLSearchParams(location.search);
const page=document.body.dataset.page;
async function api(url,body){
 const r=await fetch(url,body===undefined?{}:{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
 let data={};try{data=await r.json();}catch{}
 if(!r.ok)throw Object.assign(new Error(data.error||'No se pudo completar. Inténtalo de nuevo.'),{status:r.status,data});
 return data;
}
function show(id,msg){const n=$(id);if(!n)return;n.textContent=msg||'';n.hidden=!msg;}
// Ojo para ver la contraseña mientras se escribe.
const EYE='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>';
const EYE_OFF='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/><path d="M4 4l16 16"/></svg>';
function eyes(root=document){
 for(const i of root.querySelectorAll('input[type=password]:not([data-eye])')){
  i.dataset.eye='1';
  const wrap=E('span','','pw-wrap');i.replaceWith(wrap);wrap.append(i);
  const b=E('button','','pw-eye');b.type='button';b.innerHTML=EYE;b.setAttribute('aria-label','Mostrar contraseña');b.setAttribute('aria-pressed','false');
  b.addEventListener('click',()=>{const on=i.type==='password';i.type=on?'text':'password';b.innerHTML=on?EYE_OFF:EYE;b.setAttribute('aria-label',on?'Ocultar contraseña':'Mostrar contraseña');b.setAttribute('aria-pressed',String(on));i.focus();});
  i.form?.addEventListener('reset',()=>{i.type='password';b.innerHTML=EYE;b.setAttribute('aria-pressed','false');b.setAttribute('aria-label','Mostrar contraseña');});
  wrap.append(b);
 }
}
eyes();
function busy(form,on){for(const b of form.querySelectorAll('button:not(.pw-eye)'))b.disabled=on;}
function onSubmit(id,fn,errId='form-error'){
 const f=$(id);if(!f)return;
 f.addEventListener('submit',async ev=>{ev.preventDefault();show(errId,'');busy(f,true);
  try{await fn(Object.fromEntries(new FormData(f)),f);}catch(e){show(errId,e.message);}finally{busy(f,false);}});
}
const token=q.get('t')||'';
const validToken=/^[A-Za-z0-9_-]{20,80}$/.test(token);

if(page==='login'){
 const next=q.get('siguiente')||'';
 if(/^\/unirse\?t=[A-Za-z0-9_-]{20,80}$/.test(next)){$('siguiente').value=next;$('to-register').href='/registro?t='+encodeURIComponent(next.slice(9));}
}
if(page==='registro'){
 if(validToken){show('invite-note','Al crear la cuenta te unirás a la invitación que has recibido.');$('to-login').href='/login?siguiente='+encodeURIComponent('/unirse?t='+token);}
 onSubmit('register',async v=>{
  await api('/api/registro',{email:v.email,usuario:v.usuario,contraseña:v['contraseña'],privacidad:v.privacidad==='on',invitacion:validToken?token:''});
  location.assign('/');
 });
}
if(page==='olvide')onSubmit('forgot',async v=>{await api('/api/olvide',{email:v.email});show('form-ok','Si hay una cuenta con ese correo, te llegará un enlace en unos minutos.');});
if(page==='restablecer')onSubmit('reset',async v=>{await api('/api/restablecer',{t:q.get('t')||'',contraseña:v['contraseña']});location.assign('/');});

if(page==='unirse'){
 (async()=>{
  const box=$('invite-actions');
  try{
   if(!validToken)throw new Error('El enlace de invitación no es válido.');
   const d=await api('/api/invitacion?t='+encodeURIComponent(token));
   $('invite-title').textContent=d.from+' te invita a compartir Bico';
   $('invite-text').textContent='Tendréis la misma carta cada semana, votaréis los planes y llevaréis un diario juntos.';
   if(d.mine){$('invite-text').textContent='Ya compartes Bico con '+d.from+'.';box.append(Object.assign(E('a','Ir a Bico','btn'),{href:'/'}));return;}
   if(d.full){$('invite-text').textContent='Esta invitación ya no está disponible.';return;}
   if(!d.loggedIn){
    box.append(Object.assign(E('a','Crear mi cuenta','btn'),{href:'/registro?t='+encodeURIComponent(token)}),' ',
     Object.assign(E('a','Ya tengo cuenta','btn ghost'),{href:'/login?siguiente='+encodeURIComponent('/unirse?t='+token)}));
    return;
   }
   if(d.blocked){show('form-error',d.blocked);return;}
   const form=E('form','','proposal');
   if(d.again){
    const fs=E('fieldset');fs.append(E('legend','Ya compartiste Bico con '+d.from+'. ¿Cómo queréis seguir?'));
    for(const [v,t,checked] of [['si','Recuperar todo como antes, con nuestros nombres',true],['no','Empezar de cero',false]]){
     const l=E('label','','check'),i=Object.assign(document.createElement('input'),{type:'radio',name:'restore',value:v,checked});l.append(i,' '+t);fs.append(l);
    }
    form.append(fs);
   }
   if(d.history){
    const l=E('label','','check'),i=Object.assign(document.createElement('input'),{type:'checkbox',name:'confirm',required:true});
    l.append(i,' Entiendo que lo que tengo ahora en mi Bico individual no pasa a la pareja y se borra.');form.append(l);
   }
   form.append(E('button','Unirme','btn'));
   form.addEventListener('submit',async ev=>{ev.preventDefault();show('form-error','');busy(form,true);
    const v=Object.fromEntries(new FormData(form));
    try{await api('/api/invitacion/aceptar',{t:token,confirm:v.confirm==='on',restore:v.restore==='si'});location.assign('/');}
    catch(e){show('form-error',e.message);}finally{busy(form,false);}
   });
   box.append(form);
  }catch(e){$('invite-title').textContent='Invitación no disponible';show('form-error',e.message);}
 })();
}

if(page==='cuenta'){
 let state=null;
 const fmt=new Intl.DateTimeFormat('es-ES',{dateStyle:'medium'});
 function render(d){
  state=d;
  $('who').textContent='Has entrado como '+d.usuario+(d.email?' ('+d.email+')':'')+'.';
  document.querySelector('#email-form [name=email]').value=d.email||'';
  const body=$('share-body');body.replaceChildren();
  if(d.partner){
   body.append(E('p','Compartes Bico con '+d.partner.usuario+'. Solo se puede compartir con una persona a la vez.'));
  }else{
   body.append(E('p','Ahora usas Bico tú solo. Puedes invitar a una persona (tu pareja, un amigo, quien quieras) para compartir la carta, los planes y el diario.','muted'));
   if(d.invite){
    const p=E('p','Invitación enviada a '+d.invite.email+'. Caduca el '+fmt.format(new Date(d.invite.expires))+'.');
    const cancel=E('button','Anular invitación','ghost');cancel.type='button';
    cancel.addEventListener('click',async()=>{try{render(await api('/api/cuenta',{type:'cancel-invite'}));}catch(e){show('account-error',e.message);}});
    body.append(p,cancel);
   }
   const form=E('form','','proposal');form.id='invite-form';
   const l=E('label',d.invite?'Enviar a otro correo':'Correo de la persona');l.append(Object.assign(document.createElement('input'),{name:'email',type:'email',required:true,autocomplete:'off'}));
   form.append(l,E('button',d.invite?'Enviar otra invitación':'Invitar','btn'));
   const out=E('div','','invite-out');
   form.addEventListener('submit',async ev=>{ev.preventDefault();busy(form,true);out.replaceChildren();
    try{
     const r=await api('/api/cuenta',{type:'invite',email:new FormData(form).get('email')});
     render(r);
     const box=$('share-body').querySelector('.invite-out');
     box.append(E('p',r.emailed?'Le hemos enviado un correo. También puedes pasarle este enlace:':'Pásale este enlace (por WhatsApp, por ejemplo). Vale 7 días:','muted'));
     const link=Object.assign(document.createElement('input'),{value:r.link,readOnly:true,className:'invite-link'});
     const copy=E('button','Copiar enlace','ghost');copy.type='button';
     copy.addEventListener('click',async()=>{try{await navigator.clipboard.writeText(r.link);copy.textContent='Copiado';}catch{link.select();}});
     box.append(link,copy);
     if(navigator.share){const sh=E('button','Compartir…','ghost');sh.type='button';sh.addEventListener('click',()=>navigator.share({title:'Bico',text:'Te invito a compartir Bico conmigo',url:r.link}).catch(()=>{}));box.append(' ',sh);}
    }catch(e){out.append(E('p',e.message,'err'));}finally{busy(form,false);}
   });
   body.append(form,out);
  }
  const cf=$('cycle-form'),cy=d.cycle;
  if(cy&&!cf.dataset.dirty){cf.day.value=String((cy.pending||cy).day);for(const r of cf.mode)r.checked=r.value===(cy.pending||cy).mode;}
  const st=$('cycle-status'),long=m=>m==='siete'?'7 días':'hasta el domingo';
  if(cy?.pending){st.hidden=false;st.textContent='Ahora: los '+cy.dayName+', '+long(cy.mode)+'. El cambio empieza con la carta del '+cy.pending.dayName+' '+fmt.format(new Date(cy.pending.firstOpen+'T12:00:00'))+', para no cortar la carta que ya tenéis abierta.';}
  else if(cy){st.hidden=false;st.textContent='Ahora la carta se abre los '+cy.dayName+' a las 9:00 y dura '+long(cy.mode)+'.';}
  const past=$('past'),list=$('past-list');list.replaceChildren();past.hidden=!d.past.length;
  for(const p of d.past){
   const l=E('label','','check'),i=Object.assign(document.createElement('input'),{type:'checkbox',checked:p.show});
   i.addEventListener('change',async()=>{try{render(await api('/api/cuenta',{type:'show-past',key:p.key,show:i.checked}));}catch(e){show('account-error',e.message);}});
   l.append(i,' Mostrar a '+p.name+' en mis planes y recuerdos');list.append(l);
  }
  $('unlink-box').hidden=!d.partner;
  if(d.partner)$('unlink-text').textContent='Dejarás de compartir Bico con '+d.partner.usuario+'. Cada uno se queda con una copia de lo vivido, sin el nombre del otro, y podrá invitar a otra persona. Si algún día volvéis a vincularos, podréis recuperarlo todo como antes.';
 }
 api('/api/cuenta').then(render).catch(e=>{if(e.status===401)location.assign('/login');else show('account-error',e.message);});
 $('cycle-form').addEventListener('input',()=>{$('cycle-form').dataset.dirty='1';});
 onSubmit('cycle-form',async(v,f)=>{delete f.dataset.dirty;render(await api('/api/cuenta',{type:'cycle',day:Number(v.day),mode:v.mode}));},'cycle-error');
 onSubmit('email-form',async v=>{render(await api('/api/cuenta',{type:'email',email:v.email}));show('account-ok','Correo guardado.');},'account-error');
 onSubmit('password-form',async(v,f)=>{await api('/api/cuenta',{type:'password',actual:v.actual,nueva:v.nueva});f.reset();show('account-ok','Contraseña cambiada.');},'account-error');
 onSubmit('unlink-form',async v=>{await api('/api/cuenta',{type:'unlink',confirm:v.confirm});location.assign('/cuenta');},'advanced-error');
 onSubmit('delete-form',async v=>{
  if(!confirm('¿Seguro? Tu cuenta se borra para siempre.'))return;
  await api('/api/cuenta',{type:'delete',contraseña:v['contraseña']});location.assign('/login');
 },'advanced-error');
}
})();
