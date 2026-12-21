# Bico 1.18.0 · Vuelos automáticos (piloto)

1. Haz una copia de seguridad de la base de datos en Hostinger.
2. En el mismo sitio de Bico: **Despliegues → Redistribuir → Subir archivos nuevos**. Sube el ZIP completo. Mantén las variables y las tareas existentes.
3. Sin configuración nueva, la portada queda sin recuadro de vuelos. Para probarlo, obtén una clave de tu cuenta de [SerpApi](https://serpapi.com/pricing). Puedes usar el plan gratuito; Bico no compra nada ni activa otros planes.
4. En **Variables de entorno** añade `BICO_SERPAPI_KEY` con esa clave. No la pongas en el chat ni dentro del ZIP. Aplica cambios y abre Bico con tu usuario. No hace falta otra tarea cron.
5. La baraja, agenda, avisos, viajes y diario siguen como antes. Las fichas manuales ya guardadas no se borran, pero dejan de anunciarse en la portada (se pueden abrir directamente en `/vuelos.html`).

## Cómo decide qué sale

- Busca candidatos con fechas flexibles desde LCG y SCQ, hasta unos cuatro meses vista. Da preferencia a escapadas de viernes a sábado o domingo, sin excluir otros días.
- Muestra una sola oferta de **ida y vuelta, para dos adultos, hasta 120 € en total**, si una aerolínea devuelve una opción de compra en una consulta nueva en euros. No publica los resultados orientativos de Explore. Los extras pueden tener coste.
- El botón vuelve a consultar la opción antes de abrir Google Vuelos. Si ya no aparece, sube, o la consulta falla, Bico retira la oferta. Incluso una tarifa recién consultada puede cambiar al llegar al vendedor.
- Si no pasa la comprobación, no hay clave, o se agota el tope de consultas, no sale el recuadro. El piloto limita los intentos: no busca en todas las rutas ni garantiza encontrar todos los chollos. Guarda el contador por día de Galicia y comparte la búsqueda entre los dos perfiles; no hace consultas si nadie abre Bico.
- Probado con respuestas de prueba, no con plazas ni precios reales. Verifica una oferta en tu navegador antes de dar la conexión por confirmada. Skyscanner no se utiliza automáticamente.

Fuentes: [Google Explore vía SerpApi](https://serpapi.com/google-travel-explore-api), [Google Vuelos](https://serpapi.com/google-flights-api), [opciones de compra](https://serpapi.com/google-flights-booking-options).
