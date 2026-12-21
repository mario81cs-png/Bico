# Bico 1.20.1 · Puntos de Maps más fiables y planes en casa en el mapa

- Enlaces cortos compartidos desde la app del móvil (`maps.app.goo.gl/…?g_st=…`) suelen llevar a `maps.google.com/maps?q=Nombre,+dirección&ftid=…`, sin coordenadas en la URL. Ahora Bico:
  1. sigue también la página de consentimiento de Google (parámetro `continue`),
  2. si la página final no redirige, lee las coordenadas del HTML de Google (`staticmap?center=` o `APP_INITIALIZATION_STATE`),
  3. si aun así no hay coordenadas, busca una localidad conocida en el texto del enlace (p. ej. «A Coruña») y pone el punto aproximado.
- Planes **en casa** también salen en el mapa, con burbuja burdeos «En casa» siempre separada. Para colocarlos, pega el enlace de Maps de casa.
- La exportación a Google My Maps incluye la carpeta «En casa».
- Archivos: `lib/diario.cjs`, `public/diario-117.*`, `public/diario.html`, `app.cjs`, pruebas en `test/diario-mapa.test.cjs` y `test/diario-todo.test.cjs`.
- Planes ya guardados: Editar → Guardar para que se vuelva a leer el enlace.
- Coordenadas pegadas tal cual: el campo «Google Maps» y el nuevo campo único «Coordenadas» aceptan `43.3859, -8.4065` y `43°23'09.2"N 8°24'23.4"W`. Al pegarlas en «Google Maps» se convierten en un enlace de Maps con ese punto.
- Casa recordada: al crear un plan «En casa» sin ubicación, Bico usa el punto del último plan en casa que lo tenga (se puede cambiar). No se guarda nada nuevo en la base.
- Interfaz: `public/diario-118.*`.
