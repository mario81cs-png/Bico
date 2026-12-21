# Bico 1.20.2 — coordenadas de los enlaces «Compartir»

- Google ya no incluye coordenadas en los enlaces cortos ni en su página. Bico toma la dirección del sitio del enlace y la busca en OpenStreetMap (Nominatim) para poner el punto exacto.
- Si no lo encuentra, usa la localidad que va tras el código postal (antes «Rúa Santiago Rey…, A Coruña» acababa en Santiago).
- Un punto antiguo de localidad se recalcula al pulsar Editar → Guardar.
- Sin cambios en la base de datos. Despliegue igual que 1.20.1.
