# Bico 1.10.0 · O diario de Bico

## Subir a Hostinger
1. Guarda una copia de vuestra base MySQL antes de redistribuir, como con cualquier actualización.
2. En el **mismo sitio de Bico**, entra en **Despliegues → Redistribuir → Subir archivos nuevos** y elige `Bico-Hostinger-1.10.0-Diario-y-mapa.zip`. Guarda el despliegue. No descomprimas el archivo para subirlo.
3. No cambies las variables, la base, los permisos de avisos ni las tareas de jueves y viernes. Esta versión usa los mismos datos, con un apartado nuevo en el registro compartido; no requiere ejecutar SQL.
4. Abre Bico y pulsa **Diario** arriba. Si el navegador no muestra el enlace, recarga la página.

## Una prueba que podéis hacer en un minuto
1. En **Diario → Añadir una salida**, añade una salida real o una de prueba, con un nombre y una fecha no futura. Escribe **Betanzos** como localidad y sal del campo. Se propone un pin aproximado. Guarda con **Lo hicimos**.
2. En el mapa, toca el pin: aparece la salida. Desde el otro perfil, abre **Diario** y comprueba que la veis ambos. Si era de prueba, entra en **Editar → Borrar salida**. Esto no borra votos ni cambia el historial de la baraja.
3. En **Diario por findes**, abre una semana y revisa su carta y la agenda archivada. Puedes llevar un plan al mapa con **Lo hicimos** o guardarlo para otra vez. Para comprobar un pendiente, cambia **Mostrar** en el mapa a **Nos quedó pendiente**.

## Qué se guarda
- Las cartas y acuerdos que ya existían siguen disponibles. Un acuerdo no se marca solo como salida realizada. Las agendas se archivan desde esta actualización, cuando se muestran en la baraja; no se reconstruyen las que ya se perdieron.
- Si los dos marcasteis el mismo evento, queda distinguido entre las opciones de la agenda archivada. Los favoritos individuales no se muestran. Las estadísticas de voto se actualizan cuando cierra el finde. El orden de voto y la coincidencia inicial solo cuentan si la app pudo registrarlos; no se deducen de votos antiguos.
- Las salidas son compartidas por Mario y Diana. Podéis guardar el recuerdo, si repetirías o el motivo de un cambio de plan. Se pueden exportar las salidas en CSV. Las notas no salen de Bico salvo que exportéis ese fichero. No hay fotos ni recorridos con varias paradas en esta primera versión.
- El mapa no pide GPS, no usa cuentas de Google Maps ni envía los pines a un proveedor de mapas. Indica si el pin es aproximado. Si no reconoce la localidad, podéis dejarlo sin pin o escribir latitud y longitud. El enlace a Google Maps sí abre un servicio externo, únicamente cuando lo pulsáis.
- Base cartográfica: [Natural Earth, 1:50m](https://www.naturalearthdata.com/downloads/50m-physical-vectors/), dominio público. El mapa es de recuerdos, no una herramienta de navegación.

Si necesitáis volver a la versión anterior, redistribuid el ZIP anterior en el mismo sitio. El diario deja de aparecer hasta volver a esta versión; los datos quedan en la base siempre que la conservéis.
