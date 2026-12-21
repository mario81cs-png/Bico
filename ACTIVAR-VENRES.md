# Bico · Recordatorios de los viernes

**Qué hacen:** a las 10:00, 18:00 y 21:00, hora de Galicia, Bico comprueba si una persona ya votó en la carta y la otra todavía no. Solo avisa a la que falta, si lo activó. No avisa si nadie votó, si los dos ya votaron o si la semana está cerrada. El de las 21:00 es el último aviso, no el fin de la votación. Cada franja tiene sus propias frases (40, 30 y 15), y el mensaje no revela el voto.

## 1. Redistribuye el ZIP nuevo
Sube **Bico-Hostinger-1.7.1-Avisos-pastel.zip** en el sitio de Bico. Conserva las variables, la base y la tarea del jueves. No hay ninguna clave nueva que configurar.

## 2. Elige el móvil que recibe los avisos
En Chrome, entra en Bico con tu perfil, abre **Avisos de Bico** y pulsa **Activar aquí** en la tarjeta del viernes. Diana hace lo mismo en su propio móvil si quiere recibirlos. Si un navegador aún no tiene permiso, primero pulsa **Activar avisos**. Esta opción es independiente del aviso cuando la otra persona vota y del aviso del jueves.

## 3. Añade otra tarea en Hostinger
1. En el panel del sitio de Bico abre **Avanzado → Cron jobs**.
2. Mantén **Node.js** y no toques el prefijo gris que Hostinger rellena automáticamente. En el campo blanco escribe **`scripts/venres.cjs`**.
3. Selecciona **Minuto: 0 (hora en punto)** · **Hora: Cada hora** · **Día: Todos** · **Mes: Todos** · **Día de la semana: Viernes**.
4. Pulsa **Guardar**. Si aparece como expresión, debería decir `0 * * * 5`. La tarea del jueves se queda como está con `scripts/xoves.cjs`.

Aunque Hostinger compruebe cada hora del viernes en UTC, Bico solo puede enviar en las tres horas de Galicia indicadas. Guardar la tarea no envía un aviso. «Enviar prueba» sigue enviando solo el mensaje de prueba, nunca un recordatorio para la otra persona.

[Guía oficial de tareas cron de Hostinger](https://www.hostinger.com/support/how-to-run-cron-jobs-for-node-js-websites-at-hostinger/)
