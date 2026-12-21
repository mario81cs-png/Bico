'use strict';
(()=>{
 const {request}=bicoUI,$=id=>document.getElementById(id);
 const panel=$('push-panel'),on=$('push-on'),send=$('push-test'),off=$('push-off'),out=$('push-status'),th=$('push-thursday'),fr=$('push-friday'),vote=$('push-vote'),match=$('push-match');
 const capable=isSecureContext&&'serviceWorker' in navigator&&'Notification' in window&&'PushManager' in window;
 let cfg,reg,sub,active=false,weekly=false,friday=false,prefs={vote:false,match:false},busy=false;
 const say=s=>{out.textContent=s;};
 function card(button,key,isOn){
  button.disabled=busy||!active;
  button.textContent=isOn?'Desactivar aquí':'Activar aquí';
  button.setAttribute('aria-pressed',String(isOn));
  const tag=$('push-'+key+'-state');tag.textContent=!cfg?'Sin comprobar':isOn?'Activo aquí':'No activo aquí';tag.dataset.on=String(isOn);
 }
 function draw(){
  on.disabled=busy||!cfg?.enabled||!capable;send.disabled=busy||!active;off.disabled=busy||!active;
  card(th,'thursday',weekly);card(fr,'friday',friday);card(vote,'vote',prefs.vote);card(match,'match',prefs.match);
 }
 async function task(fn){if(busy)return;busy=true;draw();try{await fn();}catch(e){say(e?.message||'No se pudo completar la prueba.');}finally{busy=false;draw();}}
 function vapid(k){return Uint8Array.from(atob(k.replace(/-/g,'+').replace(/_/g,'/').padEnd(Math.ceil(k.length/4)*4,'=')),x=>x.charCodeAt(0));}
 async function check(){
  if(!capable){say('Abre Bico por HTTPS en Chrome de Android o de ordenador. El modo incógnito no sirve para la prueba.');return;}
  if(!cfg)cfg=await request('/api/push/config');
  if(!cfg.enabled){say('Los avisos de prueba aún no se han activado en Hostinger.');return;}
  reg=await navigator.serviceWorker.getRegistration('/');
  if(reg)void reg.update().catch(()=>{});
  sub=reg?await reg.pushManager.getSubscription():null;
  const status=sub?await request('/api/push/status',{endpoint:sub.endpoint}):{};active=!!status.active;weekly=!!status.thursdayActive;friday=!!status.fridayActive;prefs={vote:!!status.voteActive,match:!!status.matchActive};
  say(active?'Avisos de prueba activos en este navegador.':'Pulsa «Activar avisos» y acepta el permiso de Chrome.');
 }
 panel.addEventListener('toggle',()=>{if(panel.open)task(check);});
 on.addEventListener('click',()=>task(async()=>{
  const permission=await Notification.requestPermission();
  if(permission!=='granted'){say('Chrome no ha dado permiso para los avisos. Revisa los permisos de este sitio en Chrome.');return;}
  await navigator.serviceWorker.register('/bico-sw.js',{scope:'/'});
  reg=await navigator.serviceWorker.ready;
  sub=await reg.pushManager.getSubscription();
  if(!sub)sub=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:vapid(cfg.publicKey)});
  await request('/api/push/subscribe',{subscription:sub.toJSON()});
  await check();say('Puedes hacer una prueba o activar el aviso de carta nueva en este navegador.');
 }));
 send.addEventListener('click',()=>task(async()=>{
  if(!sub)return;say('Bico lo enviará en diez segundos. Ya puedes cerrar esta pestaña.');await request('/api/push/test',{endpoint:sub.endpoint});
  say('Chrome ha aceptado el envío. Mira la bandeja de notificaciones. Si quieres, cambia de pestaña.');
 }));
 th.addEventListener('click',()=>task(async()=>{
  if(!sub)return;const r=await request('/api/push/thursday',{endpoint:sub.endpoint,enabled:!weekly});
  weekly=r.thursdayActive;say(weekly?'Este navegador queda elegido para el aviso de carta nueva a las 9:00.':'No se enviará el aviso de carta nueva a este navegador.');
 }));
 fr.addEventListener('click',()=>task(async()=>{
  if(!sub)return;const r=await request('/api/push/friday',{endpoint:sub.endpoint,enabled:!friday});
  friday=r.fridayActive;say(friday?'Este es tu navegador para los recordatorios del día siguiente.':'Recordatorios del día siguiente desactivados aquí.');
 }));
 for(const [kind,button] of [['vote',vote],['match',match]])button.addEventListener('click',()=>task(async()=>{
  if(!sub)return;const r=await request('/api/push/activity',{endpoint:sub.endpoint,enabled:!prefs[kind],kind});
  prefs[kind]=r.active;say(r.active?'Aviso activado en este navegador.':'Aviso desactivado en este navegador.');
 }));
 off.addEventListener('click',()=>task(async()=>{
  if(!sub)return;await request('/api/push/remove',{endpoint:sub.endpoint});await sub.unsubscribe();
  sub=null;active=false;weekly=false;friday=false;prefs={vote:false,match:false};say('Avisos desactivados en este navegador.');
 }));
})();
