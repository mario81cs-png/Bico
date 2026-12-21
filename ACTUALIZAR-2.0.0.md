# Bico 2.0.0 · Cuentas

## Qué cambia
- Registro con correo, nombre de usuario y contraseña. Se entra con correo o usuario.
- Bico para una persona sola o para dos. Desde Opciones se invita a UNA persona (por correo o con enlace, válido 7 días).
- Desvincularse (Opciones avanzadas, hay que escribir DESVINCULAR): cada uno se queda con una copia; el nombre del otro no aparece en planes, recuerdos ni exportaciones salvo que lo vuelvas a mostrar en «Personas de antes».
- Si te vuelves a vincular con la misma persona, Bico pregunta si recuperar todo como antes o empezar de cero.
- Borrar cuenta, cambiar correo y contraseña, recuperar contraseña por correo.
- Quitado el acceso con Google (no se usaba).

## Al desplegar
- La primera vez, Bico crea sus tablas nuevas y COPIA los datos de Mario y Diana desde la tabla antigua (bico_shared_state_v1), que no se toca.
- Mario y Diana entran con su usuario (Mario / Diana) y su contraseña de siempre (MARIO_PASSWORD / DIANA_PASSWORD). Hay que volver a entrar una vez en cada móvil.
- Hacer copia de seguridad antes.

## Variables nuevas (opcionales)
- BICO_SMTP_HOST, BICO_SMTP_PORT, BICO_SMTP_USER, BICO_SMTP_PASSWORD, BICO_SMTP_FROM: para enviar invitaciones y recuperar contraseña. Sin ellas, la invitación se comparte con enlace y «He olvidado la contraseña» no funciona.
- BICO_SESSION_SECRET: firma de sesiones (si falta, se deriva de la contraseña de la BD).
- BICO_PUBLIC_URL: dirección pública para los enlaces (si falta, se usa la de BICO_PUSH_SUBJECT).

## Pendiente antes de abrirlo a otra gente
- public/privacidad.html es un BORRADOR: faltan nombre fiscal, NIF, correo de contacto y confirmar dónde se guardan los datos.

## Volver atrás
- Se puede volver a 1.23.2 subiendo su ZIP: lee la tabla antigua, que sigue intacta, pero no verá lo que se haya hecho con la 2.0.0.
