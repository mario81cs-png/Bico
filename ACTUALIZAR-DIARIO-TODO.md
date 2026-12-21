# Bico 1.19.0 · El diario recoge todo lo que hacéis

## Qué cambia
- **Por marcar**: arriba del diario aparecen los planes acordados en la baraja que aún no habéis anotado, con «Lo hicimos», «Para otra vez» y «No lo hicimos». Al marcarlos pasan al diario.
- **En casa / Fuera**: cada plan lleva su etiqueta. Las cartas de «Cocina internacional en casa» y «Planes en casa» vienen como «En casa». Los planes en casa no guardan punto en el mapa.
- **Lo que hicimos** va antes del mapa, con filtro Todo / En casa / Fuera y el botón «＋ Añadir un plan».
- El mapa muestra solo planes fuera de casa. Las estadísticas separan planes hechos en casa y fuera. El CSV añade la columna «Dónde».
- En el diario ya no se habla de «salidas», sino de «planes».
- Portada: cuando hay plan acordado aparece «Apuntar en el diario», que abre el formulario ya relleno.

## Archivos
- Nuevos: `public/diario-115.js`, `public/diario-115.css`, `public/citas-191.js`, `test/diario-todo.test.cjs`.
- Cambiados: `lib/diario.cjs` (campo `where` y lista `toMark`), `public/diario.html`, `public/index.html`, `public/viajes.html`, `app.cjs` (lista de recursos), textos de `lib/diario-album.cjs` y `lib/diario-recuerdos.cjs`, `test/agenda-layout.test.cjs`, `package.json`.
- Se conservan `diario-114.*` y `citas-190.js` para móviles con la versión anterior en caché.

## Datos
- No hay migración. Las entradas antiguas no se reescriben: si no tienen `where`, se muestran como «En casa» o «Fuera» según su categoría.
- `where` solo se guarda al crear o editar una entrada.

## Despliegue (solo con el ok de Mario)
1. Copia de seguridad de la base `u810044173_bico` y del código actual.
2. Hostinger → sitio de Bico → Despliegues → subir este ZIP (package.json en la raíz), Node 24, entrada `server.cjs`.
3. Comprobar con los dos perfiles: diario, Por marcar, fotos de un plan, portada.

# Bico 1.19.1 · Entrar directo aunque la app esté dormida
- Hostinger duerme la app cuando nadie la usa. Antes, el primer acceso mostraba al momento el texto «Bico está iniciando…» (error 503) y había que recargar.
- Ahora el primer acceso espera hasta 12 s a que la base esté lista y entra directo. Si tarda más, se ve una página de Bico («Bico está espertando…») que se recarga sola cada 2,5 s.
- Archivo: `lib/boot.cjs`. Pruebas nuevas en `test/boot.test.cjs`.
