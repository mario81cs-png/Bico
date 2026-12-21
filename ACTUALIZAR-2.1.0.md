# Bico 2.1.0 · Día de la carta

Incluye todo lo de la 2.0.0 (cuentas; ver ACTUALIZAR-2.0.0.md) y además:

## Qué cambia
- En Opciones, «Cuándo llega la carta»: cada pareja elige el día en que se abre (lunes a domingo, a las 9:00)
  y si dura hasta el domingo o 7 días naturales. Es un ajuste compartido: lo ven y lo cambian los dos.
- Si ya hay una carta abierta, el cambio entra cuando termina, para no cortarla. Si no, entra ya.
- Cuentas nuevas: jueves y 7 días. Mario y Diana: siguen como siempre (jueves, hasta el domingo) hasta que lo cambien.
- El aviso de carta nueva llega ese día a las 9:00 («Xa é martes!») y el recadito, el día siguiente.
- Las pausas por viaje se aplican al ciclo elegido. La agenda de eventos sigue siendo la del finde (de jueves a domingo).

## Al desplegar (además de lo de la 2.0.0)
- Cambiar los DOS cron de Hostinger para que corran cada hora TODOS los días:
  - scripts/xoves.cjs: de `0 * * * 4` a `0 * * * *`
  - scripts/venres.cjs: de `0 * * * 5` a `0 * * * *`
  Cada script decide solo a quién le toca; fuera de su hora no hace nada.
