# Bico 1.21.0 — botón «En casa»

- Nuevo botón «📍 En casa» en el formulario de cada plan: pone el plan como «En casa» y usa la ubicación de casa guardada.
- La ubicación de casa se guarda una vez desde «Ajustar el punto del mapa» → «Guardar este punto como casa». Queda en la base de datos de Bico (no en el código).
- Los planes nuevos marcados como «En casa» cogen esa ubicación solos.
- Se aceptan coordenadas con coma decimal (43,3623, -8,4115).
- Sin migración de base de datos. Despliegue igual que 1.20.x.
