'use strict';
(()=>{
 const panel=document.querySelector('#auto-fares'),list=document.querySelector('#auto-fare-list'),status=document.querySelector('#auto-fare-status');
 if(!panel||!list||!status)return;
 const eur=new Intl.NumberFormat('es-ES',{style:'currency',currency:'EUR',maximumFractionDigits:2});
 const dates=new Intl.DateTimeFormat('es-ES',{day:'numeric',month:'short',timeZone:'UTC'});
 const hours=new Intl.DateTimeFormat('es-ES',{hour:'2-digit',minute:'2-digit',timeZone:'Europe/Madrid'});
 const short=d=>dates.format(new Date(d+'T12:00:00Z'));
 const trip=(label,leg)=>label+' '+short(leg.out.slice(0,10))+' · '+leg.out.slice(11)+' → '+leg.arrival.slice(11)+(leg.out.slice(0,10)===leg.arrival.slice(0,10)?'':' ('+short(leg.arrival.slice(0,10))+')')+' · '+(leg.stops?leg.stops+' escala'+(leg.stops===1?'':'s'):'directo')+(leg.airline?' · '+leg.airline:'');
 let serial=0,busy=false,next=0,timer;
 const el=(tag,cls,content)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(content)n.textContent=content;return n;};
 async function load(){
  if(document.hidden||busy||Date.now()<next)return;
  next=Date.now()+25000;const seq=++serial;
  try{
   const r=await fetch('/api/vuelos-auto',{cache:'no-store'});if(!r.ok)return;
   const data=await r.json();if(seq!==serial||busy)return;
   const items=data.offers.filter(o=>o.expires>Date.now());list.replaceChildren();panel.hidden=!items.length;
   clearTimeout(timer);
   if(items.length)timer=setTimeout(()=>{panel.hidden=true;list.replaceChildren();},Math.max(0,Math.min(...items.map(o=>o.expires))-Date.now()));
   for(const o of items){
    const row=el('article','auto-fare'),title=el('strong',null,o.origin+' → '+o.name+' ('+o.dest+')'),price=el('strong','auto-fare-price',eur.format(o.price)+' los dos');
    const top=el('div','auto-fare-top');top.append(title,price);row.append(top,el('div',null,trip('Ida',o.going)),el('div',null,trip('Vuelta',o.returning)));
    row.append(el('small',null,'Consultado a las '+hours.format(new Date(o.checked))+' · '+(o.seller||'Google Vuelos')));
    const button=el('button',null,'Comprobar y abrir');button.type='button';
    button.onclick=async()=>{
     if(busy)return;
     busy=true;serial++;button.disabled=true;button.textContent='Comprobando…';status.hidden=true;
     try{
      const r=await fetch('/api/vuelos-auto/abrir',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id:o.id})});
      if(r.ok){const {url}=await r.json();location.assign(url);return;}
     }catch{}
     panel.hidden=true;list.replaceChildren();status.textContent='Bico ya no puede comprobar ese vuelo al mismo precio.';status.hidden=false;busy=false;
    };
    row.append(button);list.append(row);
   }
  }catch{ /* The agenda and deck still load independently. */ }
 }
 load();setInterval(load,30000);document.addEventListener('visibilitychange',load);
})();
