'use strict';
const fs=require('node:fs'),path=require('node:path');
const root=path.join(__dirname,'..','data'),classic=require('../data/baraja-clasica.json');
const generic='https://www.turismo.gal/que-facer';
const guides={
 'coruna':'https://www.visitcoruna.com/turismo/es/que-hacer-en-a-coruna',
 'hercules':'https://www.visitcoruna.com/turismo/es/que-hacer-en-a-coruna/visita-turistica/torre-de-hercules',
 'betanzos':'https://turismo.betanzos.es/',
 'ferrol':'https://visitferrol.com/',
 'costa':'https://visitacostadamorte.com/',
 'compostela':'https://www.santiagoturismo.com/',
 'lugo':'https://turismo.lugo.gal/',
 'eume':'https://patrimonionatural.xunta.gal/es/fragas-do-eume',
 'abastos':'https://www.visitcoruna.com/turismo/es/que-hacer-en-a-coruna/gastronomia',
};
const media={
 'Cinesa Marineda City, A Coruña':'https://www.cinesa.es/cines/marineda-city/',
 'Filmoteca de Galicia, A Coruña':'https://filmotecadegalicia.xunta.gal/es',
 'Museo de Belas Artes da Coruña':'https://museobelasartescoruna.xunta.gal/es',
 'Fundación Luis Seoane, A Coruña':'https://fundacionluisseoane.gal/',
 'MUNCYT, A Coruña':'https://www.muncyt.es/',
 'Garufa Club, A Coruña':'https://www.garufaclub.com/',
};
const defaults={
 cocina:'Votad el plato principal. Luego buscad una receta que os cuadre y haced una lista de ingredientes. No hace falta convertirlo en un menú entero.',
 casa:'Elegid una variante de entre las cuatro. Con un rato reservado a propósito ya tenéis plan.',
 cultura:'Comprobad la programación o la apertura antes de decidir. El sitio es una idea, no significa que haya función, estreno ni tributo ese día.',
 nature:'Comprobad ruta, tiempo, accesos y normas para perros. Elegid cuánto caminaréis antes de salir; Totó se suma solo donde esté permitido.',
 escapes:'Elegid una base para dormir una noche. Comparad coste de alojamiento y traslado y comprobad si admiten a Totó cuando vaya con vosotros.',
 special:'Comprobad si hay visita, plazas, fecha y precio antes de comprometeros. Bico no reserva nada.',
};
const categories={galicia:'Descubrir Galicia',cocina:'Cocina internacional en casa',fuera:'Comer fuera',cultura:'Cine y cultura',casa:'Planes en casa',nature:'Naturaleza y planes con Totó',escapes:'Escapadas',special:'Experiencias especiales'};
const size={galicia:74,cocina:64,fuera:54,cultura:26,casa:26,nature:24,escapes:14,special:10};
const slug=s=>s.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
const sources={fuera:'https://www.visitcoruna.com/turismo/es/que-hacer-en-a-coruna/gastronomia',galicia:generic,nature:'https://blog.turismo.gal/rutas-refrescantes-a-coruna/',cultura:'https://www.coruna.gal/informacionjuvenil/es/espacios/ocio-y-tiempo-libre/cultura'};
const noteBy={fuera:'Comprueba reseñas recientes, carta y horario. No es una reserva.',gale:'Comprueba si hay acceso público; para la excursión de día, verifica que el trayecto encaje.',nature:'Comprueba estado del camino y normas para Totó.',cultura:'Comprueba cartelera o agenda; no se garantiza que haya sesión.',escapes:'Comprueba disponibilidad y precio de la zona.',special:'Consulta horarios, condiciones y si hay plazas.'};
const holiday=(file,topic)=>file==='escapes'||file==='special'&&/agua templada|embarcación|regalo para los dos/.test(topic.toLowerCase());
function uniqueOptions(list,n=5){
 const seen=new Set(),out=[];
 for(const raw of list){const k=slug(raw);if(!k||seen.has(k))continue;seen.add(k);out.push(raw);if(out.length===n)break;}
 return out;
}
const catalog=classic.map(c=>c.id==='escapada-noche'?{...c,special:true}:c);
for(const [file,category] of Object.entries(categories)){
 const lines=fs.readFileSync(path.join(root,'baraja',file+'.txt'),'utf8').trim().split(/\r?\n/);
 let group=null,places=[],rot=0,count=0;
 for(const raw of lines){
  if(!raw||raw.startsWith('#'))continue;
  if(raw.startsWith('@')){const [key,x]=raw.slice(1).split('|');group=key;places=x.split(';');rot=0;continue;}
  const [title,rawText]=raw.split('|');
  let names,text;
  if(group){
   const shifted=places.map((_,j)=>places[(j+rot)%places.length]);rot=(rot+1)%places.length;
   names=uniqueOptions(shifted);text=rawText;
  }else{names=uniqueOptions(rawText.split(';'));text=defaults[file];}
  if(names.length<4||!text)throw Error('Faltan opciones en '+file+': '+title);
  const external=!['casa','cocina'].includes(file);
  const choices=names.map(rawName=>{
   const name=rawName.trim();
   const note=file==='galicia'?noteBy.gale:noteBy[file];
   const web=media[name]||(file==='galicia'?guides[group]||generic:file==='fuera'?(group.includes('ferrol')?guides.ferrol:group==='betanzos'?guides.betanzos:sources.fuera):sources[file]);
   return {name,...(external?{mapQuery:name.includes(',')?name:name+', España'}:{}),...(web?{web}:{}),...(note?{note}:{})};
  });
  catalog.push({id:file+'-'+slug(title),title,category,text,choices,...(holiday(file,title)?{special:true}:{})});
  count++;
 }
 if(count!==size[file])throw Error('Recuento '+file+' incorrecto: '+count);
}
if(catalog.length!==300||new Set(catalog.map(c=>c.id)).size!==300)throw Error('La baraja debe contener 300 identificadores distintos.');
fs.writeFileSync(path.join(root,'catalog.json'),JSON.stringify(catalog,null,2)+'\n');
