## Novedades 1.20.0
Mapa OpenStreetMap agrupado por ciudades, coordenadas exactas desde enlaces de Google Maps y exportación a Google My Maps. Detalles en `ACTUALIZAR-MAPA.md`.

## Novedades 1.19.0
El diario recoge todo lo que hacéis, en casa y fuera, y muestra «Por marcar» los planes acordados. Detalles en `ACTUALIZAR-DIARIO-TODO.md`.

**Piloto 1.18.0:** Para activar el panel de vuelos, consulta [ACTUALIZAR-VUELOS-AUTOMATICOS.md](ACTUALIZAR-VUELOS-AUTOMATICOS.md).

# Actualización 1.17.0: tablón de ofertas de vuelos

Consulta [ACTUALIZAR-VUELOS.md](ACTUALIZAR-VUELOS.md). No busca automáticamente ni envía avisos.

# Actualización 1.16.0: agenda de proximidad

Consulta [ACTUALIZAR-AGENDA-AFINADA.md](ACTUALIZAR-AGENDA-AFINADA.md).

# Actualización 1.15.0: baraja de 300 cartas

Consulta [ACTUALIZAR-BARAJA.md](ACTUALIZAR-BARAJA.md).

# Actualización 1.14.0: recuerdos de cada perfil y exportación a ZIP

Consulta [ACTUALIZAR-CRONICAS.md](ACTUALIZAR-CRONICAS.md).

# Actualización 1.13.0: álbum de diez fotos por salida

Consulta [ACTUALIZAR-ALBUM.md](ACTUALIZAR-ALBUM.md).

# Actualización 1.12.0: recuerdos con foto y enlaces

Consulta [ACTUALIZAR-RECUERDOS.md](ACTUALIZAR-RECUERDOS.md). Incluye la encuesta de viajes y toda la baraja anterior.

# Actualización 1.11.0: encuesta de viajes y pausa de la baraja local

Consulta [ACTUALIZAR-VIAJES.md](ACTUALIZAR-VIAJES.md). Esta versión incluye el Diario y no necesita variables nuevas ni cambios en la base o las tareas.

# Actualización 1.10.0: diario y mapa de Bico

Consulta [ACTUALIZAR-DIARIO.md](ACTUALIZAR-DIARIO.md) para el despliegue y la prueba con los dos perfiles. No requiere variables nuevas ni cambios en la base o las tareas.

# Actualización 1.9.0: temporada, gastronomía, visitas y tributos

Redistribuye este ZIP sobre el mismo sitio de Bico: **Despliegues → Redistribuir → Subir archivos nuevos → Guardar**. No borres la base ni cambies variables, contraseñas o cron. Se conservan las votaciones, el historial y los avisos.

La agenda intenta actualizarse el jueves a las 9:00 (hora de Galicia) con la misma tarea xoves.cjs, aunque no haya avisos activados. Si la web está en uso de jueves a domingo, vuelve a consultar cuando corresponda. Si solo falla una fuente, conserva las demás. Sigue comprobando las fechas del fin de semana.

- Hasta 20 planes confirmados. Primero, gastronomía, mercados, patrimonio y visitas; sin excluir otras categorías.
- Refuerzo por calendario: Nadal, Entroido, Semana Santa (fecha móvil) y planes de primavera, verano y otoño. Una coincidencia de temporada solo cambia la prioridad, no inventa la fecha ni sustituye la agenda general.
- En música se reservan pocas plazas. Se da preferencia a tributos y versiones de rock clásico, en vez de destacar muchos conciertos genéricos.
- Nuevas fuentes automáticas de Turismo de Santiago, Ferrol Cultura, Visit Costa da Morte y el Concello de Carral. Las páginas de fechas expresas y sus enlaces oficiales se conservan. Se mantienen los canales anteriores y Ticketmaster queda opcional, con su clave.
- Incluye una selección contrastada de este primer fin de semana (4–6 dic 2026), que caduca. No añade una búsqueda libre en Facebook, periódicos o Eventbrite. No todas las fuentes cubren toda la agenda de Galicia; se muestran menos de 20 si no hay suficientes propuestas verificables.

# Actualización 1.8.0: agenda ampliada

1. En Hostinger, entra en el mismo sitio de Bico → Despliegues → Redistribuir → Subir archivos nuevos.
2. Elige este ZIP completo, conserva tus variables y guarda el despliegue. No toques la base ni las tareas cron.
3. Entra en Bico y abre «Ver agenda y marcar favoritos». La primera consulta tarda unos segundos; la carta sigue funcionando mientras. Cada plan enlaza a su ficha.

Fuentes automáticas: Cultura de Galicia (Xunta), Eventos y Ocio e Cultura del Concello da Coruña, Turismo de Oleiros y agenda del Concello de Sada. No se descargan imágenes ni programas completos. Ticketmaster es opcional: solo se consulta si configuras `BICO_TICKETMASTER_API_KEY` en las variables de Hostinger. No hace falta para las demás fuentes. Carballo y cartelera comercial no se activan en esta versión.

La selección favorece ferias y fiestas, patrimonio, visitas, exposiciones, teatro y cine, sin excluir otros planes. No se muestran planes fuera del finde. Las fichas duplicadas se agrupan cuando puede identificarse la coincidencia; se favorece el identificador que ya marcasteis. Si falla solo una fuente, se mantienen las otras y la última información disponible de esa fuente para ese finde. Se conserva el acceso privado, los votos, el historial y los avisos.

# Actualización 1.7.1: tarjetas pastel para los avisos

Cada aviso muestra si está activo en este navegador. La configuración, el dispositivo elegido, las dos tareas cron y la lógica de envío no cambian. Redistribuye este ZIP sobre el mismo sitio con las mismas variables.

# Actualización 1.7.0: recordatorios de los viernes

Lee ACTIVAR-VENRES.md para añadir la tarea cron y activar esta opción en cada móvil. Se conservan el acceso directo, la base y los avisos anteriores.

# Actualización 1.6.0: Bico en la pantalla de inicio y en la pestaña

- Redistribuye este ZIP en el mismo sitio de Bico. Conserva la base, las variables y la tarea del jueves. No cambia la configuración de los avisos ni el acceso privado.
- Android: abre la web de Bico en Chrome → menú de tres puntos → Añadir a pantalla de inicio. Si aparece «Instalar» o «Instalar aplicación», elígelo. Si ya tenías un acceso directo con otro icono, elimina solo ese acceso y créalo de nuevo. No borres datos de Chrome.
- Ordenador: recarga la web de Bico. Si Chrome todavía muestra el icono anterior, cierra esa pestaña y vuelve a abrirla. Si lo añades a marcadores, también usa el icono de la web.
- La portada se abre con tu sesión habitual en ese navegador. Si no has iniciado sesión o ha caducado, Bico te pide entrar. El acceso directo necesita internet; no guarda las cartas fuera de la web.

Guía oficial de Chrome: https://support.google.com/chrome/answer/9658361

# Actualización 1.5.4: botón pastel de la agenda

La agenda sigue antes de la carta. Ahora el botón de favoritos tiene estilo verde pastel, borde redondeado y no usa la flecha negra del navegador. La página carga archivos de estilo y comportamiento con nombre de versión para evitar que se mezclen con los de una publicación anterior. No cambia la lógica de voto ni la tarea cron. Redistribuye en el mismo sitio con la misma base y variables.

# Actualización 1.5.3: un aviso de voto en cada dirección

Redistribuye este ZIP en el mismo sitio. Conserva la base, las variables y la tarea del jueves. No hace falta otro cron.

En Chrome, cada persona activa «Avisarme cuando vote la otra persona» dentro de «Avisos de Bico». Si ya lo tenía activo en 1.5.0 o 1.5.1, se conserva su elección. La primera vez que Mario vote en la carta, Diana recibe un aviso nombrándolo. La primera vez que Diana vote, Mario recibe uno nombrándola. Cada perfil rota 30 frases gallegas en data/avisos-xa-votou.json antes de repetir. Funciona en cualquier orden, coincidan o no. Los cambios de voto no vuelven a avisar. Solo dentro de Bico se ve si hubo acuerdo.

La agenda sigue aparte: «Avisarme si coincidimos en la agenda» es opcional, solo para eventos marcados por los dos. Los avisos del jueves y la prueba manual siguen igual. No hay avisos retroactivos ni recordatorios programados del viernes.

# Actualización 1.4.1: agenda más visible en móvil

Feiras e festas aparece dentro de la baraja compartida, justo antes de la carta. Muestra cuántos planes hay y hasta dos ejemplos sin abrir ningún menú. El resto y las casillas están en «Ver todos y marcar favoritos». La carta sigue siendo independiente.

Es una actualización acumulativa. Sube el ZIP en el mismo sitio con Redistribuir; conserva la base, las variables y, si ya la creaste, la tarea de Hostinger del jueves. Su ruta scripts/xoves.cjs no cambia. Si aún no tienes esa tarea, consulta ACTIVAR-XOVES.md.

# Actualización 1.3.0: aviso manual en Chrome

Incluye la agenda automática de la versión 1.2.0 y el arranque corregido de la 1.1.1. No crea otro sitio ni otra base.

1. En el mismo sitio de Bico, ve a Despliegues → Redistribuir → Subir archivos nuevos. Sube este ZIP y conserva las variables existentes y el archivo de entrada server.cjs.
2. En las variables añade BICO_PUSH_SUBJECT con la URL HTTPS del sitio de Bico, sin rutas ni parámetros. Por ejemplo: https://kind-mediumblue-oyster-84.hostingersite.com. No es una contraseña. No hace falta introducir claves: se generan en vuestra base automáticamente la primera vez.
3. En tu Chrome normal de Android u ordenador, entra con tu perfil. Al pie de la página, abre «Avisos de Bico · prueba», toca «Activar avisos» y concede el permiso. Pulsa «Enviar prueba». Tienes diez segundos para cerrar la pestaña y mirar si aparece el aviso en la bandeja de notificaciones. Diana puede repetir los mismos pasos en su propio móvil. No se envía al otro perfil. Si Chrome está silenciado en Android, revisa también los permisos de la app de Chrome.
4. Si Chrome acepta el envío, fíjate si te llega al cambiar de pestaña o salir de Bico. El mensaje es de prueba y no contiene votos ni planes. «Desactivar aquí» lo desactiva en ese navegador. Cerrar sesión también intenta retirar esa suscripción.
5. No actives la prueba en incógnito. Esta primera versión no cubre Safari ni Chrome para iPhone. Las notificaciones del jueves y del viernes no están programadas.

# Actualización 1.2.0: agenda que se actualiza al entrar

Se instala mediante Despliegues → Redistribuir → Subir archivos nuevos en el sitio de Bico existente. Conserva las seis variables, la base y el archivo de entrada server.cjs. No añadas un segundo sitio. No se requieren claves ni otra configuración.

De jueves a domingo, la primera entrada en Bico, y las entradas cuando ha pasado una hora desde la última consulta, refrescan la agenda en segundo plano desde la Axenda de Cultura de Galicia. Cambia de fin de semana automáticamente. La app muestra hasta 20 opciones disponibles, sin inventar información para alcanzar una cifra. Inserta tus ferias verificadas en agenda.json si no aparecen en la agenda oficial. Se muestran las fechas y enlaces; los eventos cancelados no salen. Si la fuente falla, se indica y se mantiene la última selección válida de ese mismo finde mientras siga vigente. No se hacen consultas con el sitio cerrado ni se envían notificaciones.

Fuente: https://abertos.xunta.gal/catalogo/cultura-ocio-deporte/-/dataset/0045/axenda-cultura-galicia (CC BY-SA 4.0, selección adaptada).

# Actualización de arranque 1.1.1

En el sitio Bico existente, usa Despliegues → Volver a implementar → Subir nuevos archivos. Conserva la base y las seis variables existentes. Entrada server.cjs, Node.js 24.x y sin compilación. Si vuelve a fallar, consulta Registros de tiempo de ejecución: Bico informa del código de error sin mostrar contraseñas.

# Instalar Citas sorpresa con Bico en Hostinger

**Recomendación:** estrénala con un dominio temporal de Hostinger. Cuando los dos hayáis probado los votos, puedes conectar un subdominio como `bico.marinodigital.ch` si te apetece. Tu WordPress se queda donde está. No subas el ZIP al administrador de archivos de WordPress.

## 1. Crea una base de datos independiente

1. Entra en hPanel y selecciona el mismo plan de alojamiento donde pondrás Bico. Busca **Bases de datos → Gestión** en el panel del hosting. Si tu panel te pide crear antes el sitio, inicia el paso 2 y vuelve aquí antes de desplegar.
2. Crea una base y un usuario **nuevos**, dedicados a Bico. Asigna el usuario a la base con permisos para crear tablas y leer y escribir datos. No reutilices la base ni el usuario de WordPress.
3. Guarda el nombre completo de la base y el usuario, prefijo incluido, y su contraseña. Guárdalos en privado. No tienes que importar un archivo SQL: la aplicación crea su tabla al arrancar.

## 2. Sube el ZIP como aplicación Node.js

1. En **Sitios web → Añadir o crear sitio → Web App / Node.js**, elige tu plan, el dominio temporal y **Subir tus archivos**. Usa `Bico-Hostinger.zip` tal cual, sin descomprimir. El ZIP contiene `package.json` en su raíz.
2. Revisa la configuración: **Node.js 24.x**, gestor **npm**, directorio raíz del ZIP, tipo **Other**. Si aparece **Entry file**, escribe `server.cjs`. No hay paso de compilación ni directorio de salida. Si pide un comando de inicio, es `npm start`. Hostinger asigna el puerto.
3. Antes de pulsar **Deploy**, añade estas variables en **Environment variables**:

| Variable | Qué poner |
|---|---|
| `DB_HOST` | `127.0.0.1` para la MySQL del mismo plan |
| `DB_NAME` | Nombre completo de la base nueva |
| `DB_USER` | Usuario completo de la base nueva |
| `DB_PASSWORD` | Contraseña de la base |
| `MARIO_PASSWORD` | Contraseña exclusiva de Mario, 16 caracteres o más |
| `DIANA_PASSWORD` | Otra contraseña, distinta, de 16 caracteres o más |

`DB_PORT` es opcional, 3306 por defecto. Para la MySQL local de Hostinger deja `DB_SSL` sin definir. No guardes las contraseñas en el ZIP, no las escribas en el código y no mandes las dos claves juntas.
4. Pulsa **Deploy**. Abre el enlace HTTPS que te dé Hostinger. Los nombres de usuario son `mario` y `diana`; cada uno entra con su contraseña propia. Diana no necesita una cuenta de ChatGPT para esta instalación. Mándale el enlace cuando compruebes que funciona.

## 3. Prueba de aceptación (dos móviles)

- [ ] Abrir la dirección por HTTPS en una pestaña privada y verificar que sin acceso no se ven los planes.
- [ ] Abrir la carta casi a la vez desde los dos teléfonos: deben ver la misma.
- [ ] Votar distinto: no debe aparecer un acuerdo ni la opción exacta de la otra persona.
- [ ] Cambiar un voto para coincidir: aparece un único plan en los dos historiales.
- [ ] Proponer un sitio desde un móvil: debe aparecer en el otro sin que se vote por él automáticamente. Haz esta prueba antes de confirmar.
- [ ] Recargar los dos teléfonos y confirmar que el acuerdo sigue ahí.
- [ ] Verificar que el WordPress sigue abriendo normalmente.

**Importante:** si confirmas un plan en la base definitiva mientras haces la prueba, ese acuerdo queda registrado de verdad. La simulación de los dos perfiles en un navegador está en el boceto separado de ChatGPT. Para una prueba de puesta en marcha sin ensuciar el historial, usa una base de prueba y, cuando acabe, crea una base vacía y cambia las variables. No borres la base equivocada.

## 4. Mantén la instalación

- Para actualizar el código, guarda una copia de los archivos y exporta **solo la base de Bico** desde phpMyAdmin. Sube un ZIP nuevo con la misma estructura y conserva las variables para que el nuevo despliegue retome vuestro historial.
- Si el despliegue falla, abre los registros de ejecución y comprueba la versión de Node, el archivo de entrada y los prefijos de MySQL. Si la app no conecta a la base, revisa también que el usuario esté asignado a ella y que estén en el mismo plan. No compartas registros con secretos.
- Deja el WordPress y su DNS intactos. Si decides conectar un subdominio, usa **Connect domain** en el panel de la aplicación Bico, no el de WordPress.

Fuentes oficiales: [Subir una aplicación Node.js](https://www.hostinger.com/support/how-to-deploy-a-nodejs-website-in-hostinger/) · [Conectar MySQL](https://www.hostinger.com/support/connecting-a-hostinger-mysql-database-to-a-node-js-application/) · [Variables](https://www.hostinger.com/support/how-to-add-environment-variables-during-node-js-application-deployment/) · [Conectar dominio](https://www.hostinger.com/support/how-to-connect-a-custom-domain-to-a-node-js-application/).

## 5. Añadir cartas y ferias

- **Cartas:** `data/catalog.json` contiene la baraja inicial. Copia una entrada existente, elige un `id` nuevo y conserva la estructura. Pon una razón o nota útil y enlaza Maps o la guía oficial en las opciones. No edites los identificadores de cartas antiguas para reutilizarlos.
- **Ferias:** edita `data/agenda.json`. La clave es la fecha del jueves (AAAA-MM-DD) de ese fin de semana. Conserva un `id` distinto por evento dentro de cada jueves, el nombre, el municipio y las fechas visibles, y una fuente oficial donde ver el programa. Si una semana no tiene datos, la app muestra la agenda vacía. Revisa fechas y no reutilices programas caducados.
- **Viajes:** se crean dentro de Bico. Madrid viene con ideas iniciales; en otros destinos podéis añadir vuestras propias propuestas. No es un buscador automático de eventos.
- **Avisos:** `data/avisos-bico.json` conserva las 85 frases para cuando se implemente su envío. En este paquete no se envían notificaciones; tampoco hay búsqueda de vuelos, sincronización de reseñas ni cálculo automático del radio. Las 300 cartas siguen siendo el objetivo del catálogo.

La baraja semanal abre de jueves a domingo, según la hora peninsular. Para el primer ensayo, haz la prueba dentro de esa ventana. El ZIP arranca con 8 cartas y 40 opciones de partida; las sugerencias son un catálogo editable, no una consulta en vivo.
# Bico · acceso con Google y sesión de 60 días

Este ZIP **sustituye al anterior**. Conserva la misma base de Bico y el mismo historial. Funciona con dos perfiles; no hay registro abierto. Si configuras Google, desactiva la entrada por contraseña. Si no has configurado Google, sigue disponible el acceso privado `mario` / `diana` del manual original.

## 1. Empieza con vuestra URL HTTPS

Usa la guía original para separar Bico de WordPress y crear la base. Para Google, recomiendo que decidas primero el subdominio propio donde se va a quedar Bico. En estos pasos, `https://bico.marinodigital.ch` es solo un ejemplo: sustitúyelo por tu URL efectiva. No es una dirección ya publicada.

## 2. Crea el cliente web en Google

1. Abre [Google Auth Platform](https://console.cloud.google.com/auth/overview) con tu cuenta y selecciona o crea un proyecto para Bico.
2. En **Branding**, configura el nombre «Citas sorpresa con Bico» y el correo de soporte que quieras usar. Si te piden un dominio autorizado, indica el dominio propio que controla el subdominio.
3. En **Audience**, usa **External** para dos cuentas Gmail personales; no elijas **Personal**, que solo permite la cuenta del propietario. Si el proyecto está en pruebas, añade los dos Gmail en **Test users**.
4. En **Clients → Create client → Web application**, añade en **Authorized redirect URIs** la dirección exacta, incluido HTTPS: `https://bico.marinodigital.ch/auth/google/callback`. Para este flujo no necesitas añadir orígenes JavaScript. Guarda el ID y el secreto del cliente en privado.
5. La app solo pide `openid email`: no lee Gmail, Drive ni el calendario.

## 3. Añade las variables al despliegue de Hostinger

Conserva las de MySQL de la guía anterior. En **Environment variables**, añade:

| Variable | Valor |
|---|---|
| `PUBLIC_BASE_URL` | El origen exacto de tu sitio, por ejemplo `https://bico.marinodigital.ch`, sin ruta |
| `GOOGLE_CLIENT_ID` | ID del cliente web de Google |
| `GOOGLE_CLIENT_SECRET` | Secreto del cliente, solo en Hostinger |
| `MARIO_GOOGLE_EMAIL` | El Gmail exacto que Mario usará para entrar |
| `DIANA_GOOGLE_EMAIL` | El Gmail exacto que Diana usará para entrar |
| `SESSION_SECRET` | Clave aleatoria para Bico; genérala con el comando de abajo |

```sh
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

No publiques esos valores en el ZIP ni los pegues en el chat. Para el modo Google ya no se necesitan las variables de contraseña de Mario y Diana. Si aún no tienes el cliente de Google, deja fuera las seis variables de la tabla y conserva las contraseñas para poder seguir entrando mientras tanto. Si intentas activar Google con una configuración incompleta, la app no arranca en vez de abrir las cartas.

## 4. Sube y prueba

- [ ] Sube el ZIP nuevo como aplicación Node.js 24, tipo Other, entrada `server.cjs`. Mantén las credenciales de MySQL y la misma base para conservar vuestro historial.
- [ ] Abre la app en Chrome o en vuestro navegador habitual, no en la ventana interna de otra app. Sin sesión debe aparecer la pantalla de acceso, nunca las cartas.
- [ ] Entra en cada móvil con el Gmail de esa persona. Cierra la pestaña y vuelve a entrar: debe recuperar el perfil en el mismo navegador. Comprueba que otro Gmail no puede entrar.
- [ ] Pulsa **Cerrar sesión** en un dispositivo compartido. Si cerráis sesión, borráis las cookies, cambiáis de navegador o pasan 60 días de inactividad, tocará identificarse de nuevo.
- [ ] Si Google dice `redirect_uri_mismatch`, comprueba HTTPS, subdominio y ruta exactos. Si dice `access_denied`, revisa el correo que elegiste y **Audience**.

La sesión se renueva con el uso, como máximo una vez al día, y dura hasta 60 días de inactividad. Cambiar la lista de cuentas Gmail o la clave de sesión invalida las sesiones existentes tras redesplegar. La app no guarda contraseñas de Google ni tokens de acceso.

Fuentes oficiales: [Crear el cliente de Google](https://developers.google.com/workspace/guides/create-credentials) · [Pantalla de audiencia](https://support.google.com/cloud/answer/15549945) · [Variables en Hostinger](https://www.hostinger.com/support/how-to-add-environment-variables-during-node-js-application-deployment/).
