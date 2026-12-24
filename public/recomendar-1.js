'use strict';
// Botón «Compartir Bico»: recomienda la app con el enlace de su página.
(()=>{
  const URL_BICO='https://xn--mariodigital-dhb.com/bico';
  const TEXTO='Mira Bico: cada semana una carta con planes sorpresa para hacer en pareja o por tu cuenta. Es gratis.';
  for(const b of document.querySelectorAll('[data-recomendar]')){
    const st=document.getElementById(b.dataset.recomendar);
    const say=m=>{if(st){st.textContent=m;st.hidden=!m;}};
    b.addEventListener('click',async()=>{
      say('');
      if(navigator.share){
        try{await navigator.share({title:'Bico',text:TEXTO,url:URL_BICO});return;}
        catch(e){if(e&&e.name==='AbortError')return;}
      }
      try{await navigator.clipboard.writeText(TEXTO+' '+URL_BICO);say('Enlace copiado. Pégalo donde quieras.');}
      catch{say('Copia este enlace: mariñodigital.com/bico');}
    });
  }
})();
