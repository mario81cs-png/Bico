# Activar el aviso de Bico de los jueves a las 9:00

## Checkpoint 1 · Subir una sola versión
En Hostinger, entra en el sitio existente de Bico → **Despliegues → Redistribuir → Subir archivos nuevos**. Sube **Bico-Hostinger-1.7.1-Avisos-pastel.zip**. No crees otro sitio ni otra base. Conserva todas las variables que ya funcionan; también `BICO_PUSH_SUBJECT`. No hace falta ninguna nueva.

## Checkpoint 2 · Elegir el móvil
Entra en Bico desde Chrome, en el móvil que quieras usar. Abajo, abre **Avisos de Bico**. Si aún no tienes permiso de Chrome, pulsa **Activar avisos**. Después pulsa **Recibir aquí el aviso del jueves**. Repetidlo cada uno con vuestro perfil y móvil. Si eliges otro navegador, ese reemplaza al anterior para este aviso; la prueba manual seguirá disponible donde la hubieras activado. No pulses «Salir» si quieres conservar el aviso en ese navegador; cerrar la pestaña sí está bien.

## Checkpoint 3 · Programar el envío en Hostinger
En el sitio Node.js de Bico, ve a **Avanzado → Tareas cron**. Deja el sitio y WordPress separados. Añade una tarea con este comando completo, si sigues usando el dominio temporal:

```sh
/opt/alt/alt-nodejs24/root/bin/node --env-file=/home/u810044173/domains/kind-mediumblue-oyster-84.hostingersite.com/hbuilds/config/.env /home/u810044173/domains/kind-mediumblue-oyster-84.hostingersite.com/hbuilds/current/nodejs/scripts/xoves.cjs
```

Si Hostinger ya muestra el ejecutable de Node al principio, **no lo pegues dos veces**. Copia solo lo que empieza en `--env-file=`. Si el gestor muestra una ruta de usuario distinta, utiliza la ruta que muestra tu sitio. No abras ni copies el contenido de `.env`; la tarea lo lee sin mostrarlo.

En los campos del horario (Hostinger usa UTC), pon:

- Minuto: `*/15`
- Hora: `7,8`
- Día del mes y mes: `*` (todos)
- Día de la semana: `4` (jueves)

Las comprobaciones de las 7 y las 8 UTC cubren el cambio de hora. Bico solo envía a partir de las 9:00 de Galicia, una vez por persona y semana, a quien se haya apuntado. Normalmente sale a las 9:00; las siguientes comprobaciones cubren un retraso del cron. Antes de enviar, intenta refrescar la agenda. No manda nada fuera de la franja de las 9:00 a las 9:59, ni si ya habéis confirmado un plan o pasado la semana. No incluye votos ni planes en la notificación.

Si quieres comprobar el funcionamiento fuera de esa franja, usa **Enviar prueba** dentro de Bico. El aviso semanal no se envía al desplegar. Los recordatorios de viernes todavía no están programados.

[Guía oficial de Hostinger sobre tareas cron de Node.js](https://www.hostinger.com/support/how-to-run-cron-jobs-for-node-js-websites-at-hostinger/)
