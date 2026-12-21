'use strict';
(()=>{
const {$,E,P,date,button,request,cardView,history}=bicoUI;
const people=JSON.parse(document.querySelector('meta[name="bico-nombres"]')?.content||'{"mario":"Mario","diana":"Diana"}');
let current=null,busy=false;
function option(v,label){return Object.assign(E('option',label),{value:v});}
function endpoint(id,day){return id&&day?'/api/trips?'+new URLSearchParams({id,date:day}):'/api/trips';}
function error(e){const n=$('trip-error');n.textContent=e.message;n.hidden=false;}
function setChoices(id,day){const n=$('trip-day'),look=current.trips.find(x=>x.id===id);n.replaceChildren();n.disabled=!look;if(!look)return;
 let d=new Date(look.start+'T12:00:00Z'),last=new Date(look.end+'T12:00:00Z');
 while(d<=last){const s=d.toISOString().slice(0,10);n.append(option(s,date(s)));d=new Date(d.getTime()+86400000);}
 n.value=day||look.start;
}
function draw(){
 const sel=$('trip-select');sel.replaceChildren(option('','Selecciona un viaje'));
 for(const t of current.trips)sel.append(option(t.id,t.destination+' · '+date(t.start)+' – '+date(t.end)));
 sel.value=current.trip?.id||'';setChoices(sel.value,current.trip?.date);$('trip-profile').textContent=people[current.who];
 const s=current.trip,n=$('trip-card');n.replaceChildren();n.hidden=!s;$('trip-results').hidden=!s;
 if(!s)return;
 if(!s.open){n.append(E('h2','Una carta para el '+date(s.date)),P('Bico garda o plan. Podedes sacar unha carta para este día.','muted'),button('Sacar una carta',()=>send('draw')));}
 else cardView(n,s,send);
 history($('trip-history'),s.history);
}
async function show(id,day){if(busy)return;busy=true;$('trip-error').hidden=true;try{current=await request(endpoint(id,day));draw();}catch(e){error(e);}finally{busy=false;}}
async function send(type,payload,control){
 if(busy)return;busy=true;$('trip-error').hidden=true;if(control)control.disabled=true;
 try{current=await request('/api/trips',type==='create'?{type,...payload}:{type,id:current.trip.id,date:current.trip.date,payload});draw();}
 catch(e){error(e);}finally{busy=false;if(control)control.disabled=false;}
}
$('trip-create').addEventListener('submit',e=>{e.preventDefault();send('create',Object.fromEntries(new FormData(e.target)),e.submitter);});
$('trip-select').addEventListener('change',e=>{const id=e.target.value,s=current.trips.find(x=>x.id===id);show(id,s?.start);});
$('trip-day').addEventListener('change',e=>show(current.trip?.id,e.target.value));
show();
setInterval(async()=>{
 if(!current||!current.trip||busy||document.hidden||document.querySelector('#trip-card details[open]')||document.activeElement?.closest?.('#trip-card form'))return;
 const old=current,fetchArgs=endpoint(old.trip.id,old.trip.date);
 try{const fresh=await request(fetchArgs);if(current===old&&!busy&&JSON.stringify(fresh)!==JSON.stringify(old)){current=fresh;draw();}}
 catch(e){error(e);}
},10000);
})();
