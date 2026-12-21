# Bico 1.20.0 · Mapa OpenStreetMap por ciudades

## Qué cambia
- El mapa del diario usa OpenStreetMap (Leaflet 1.9.4, incluido en `public/leaflet-194.*`, licencia BSD en `public/leaflet-LICENSE.txt`). Sustituye al mapa de Natural Earth.
- De lejos, una burbuja por ciudad con el número de planes (verde: hechos; teja: pendientes). Desde el zoom 12, los planes con coordenadas exactas aparecen en su sitio.
- Debajo del mapa, lista de ciudades y grupo «Sin localidad». Tocar una ciudad muestra sus planes.
- El mapa abre en «Hechos y pendientes». Los planes en casa no salen.
- Coordenadas exactas desde los enlaces de Google Maps, también los cortos (`maps.app.goo.gl`): al guardar, el servidor abre el enlace una vez, solo hacia dominios de Google, fuera de la transacción de MySQL y con 4 s de límite. Si no lo consigue, el plan se guarda igual.
- Botón «Llevar a Google Maps»: descarga `Diario-de-Bico.kml` para importarlo en Google My Maps.
- CSP: `img-src` añade `data:` y `https://tile.openstreetmap.org`.

## Planes ya guardados
- Para que cojan el punto exacto: Editar → Guardar (sin tocar nada) en cada plan con enlace de Maps.

## Archivos
- Nuevos: `public/diario-116.*`, `public/leaflet-194.*`, `test/diario-mapa.test.cjs`.
- Cambiados: `lib/diario.cjs`, `app.cjs`, `public/diario.html`, `test/diario-todo.test.cjs`.
