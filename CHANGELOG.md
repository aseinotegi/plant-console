# Cambios de plant-console

Qué cambia en cada versión y por qué, para quien usa la consola. Formato: [semver](https://semver.org/lang/es/).

## 1.5.0 — 18/12/2026

### Añadido
- Encima de cada página hay un enlace de vuelta a la parada de andersein.com que cuenta eso mismo: Visión lleva a «Qué es y cuánto marca», PLC a «El PLC dice lo suyo», y así las ocho. Desde la portada lleva a la ronda entera. Las ocho páginas del menú y las ocho paradas de la web se corresponden una a una.
(PR #21)

## 1.4.0 — 18/12/2026

### Cambiado
- La consola habla con la misma voz que andersein.com, para que quien llega desde la web note que sigue en el mismo sitio: títulos en Montserrat en mayúsculas, y en JetBrains Mono lo que es dato (cifras, horas, etiquetas de instrumento, menú y botones). El texto corrido sigue en Inter. Las esquinas pasan a ser rectas.
- Cada etiqueta de instrumento lleva delante su burbuja ISA con las letras de función (PT, PI, EXT…), en gris. Los colores de estado no cambian: gris lo normal, cian lo que se pulsa, ámbar un aviso, rojo una alarma.

### Añadido
- La cabecera empieza con la burbuja «AS · Ander Sein», que lleva de vuelta a andersein.com. Antes no había forma de volver a la web desde la demo.

### Arreglado
- Entre 721 y unos 1.215 px de ancho la cabecera no cabía y la página entera se podía desplazar de lado. Ahora se aprieta por pasos y, en una tableta en vertical, el menú se desliza dentro de la cabecera.
- En el móvil, la cabecera de Arquitectura salta de línea en vez de salirse de la pantalla.
(PR #20)

## 1.3.1 — 11/12/2026

### Cambiado
- La imagen de la vista previa del enlace es ahora una captura del Grafana público con dos sobrepresiones: la presión del PLC y la de la cámara, la alarma y la válvula cerrada por el robot. LinkedIn no deja poner imagen y enlace en el mismo post, así que la imagen tiene que salir de la vista previa. El fichero tiene nombre nuevo para que no salga la imagen vieja de la caché.
(#18, PR #19)

## 1.3.0 — 11/12/2026

### Añadido
- Al compartir el enlace de la demo (LinkedIn, WhatsApp…) sale una vista previa con título, descripción e imagen de la portada, en vez de «Consola de planta · Planta 1» a secas. La pestaña del navegador se llama «Sobrepresión en la línea 104, paso a paso».
- La dirección pública se cambia al construir con `PUBLIC_URL`. Si no es una dirección http o https limpia, la compilación falla, para que no se pueda colar HTML en la página.
(#16, PR #17)

## 1.2.2 — 10/12/2026

### Cambiado
- Se quita el pie de página. «Planta simulada» sigue en la cabecera y la visita guiada explica qué parte es simulada.
- Cada foto de archivo lleva su autor y su licencia junto a ella, también las miniaturas de Visión, como exige CC BY-SA. Si los créditos aún no han llegado, la foto no se enseña.
(#10, PR #12)

## 1.2.1 — 10/12/2026

### Arreglado
- La tarjeta «Histórico» de la portada mira el latido del historiador y ya no la última presión que la consola tiene en memoria. Si el historiador deja de dar señal más de 15 s, dice «Historiador sin señal»; si la base no responde, «Base de datos sin conexión».
- Visión distingue los puntos que el robot aún no ha visitado («Sin visitar») de las fotos que no se pudieron leer («No legible»), de un fallo del inspector («Fallo al leer») y de una foto que llegó caducada («Foto caducada»).
(#8, PR #13)

## 1.2.0 — 10/12/2026

### Aspecto nuevo
- La portada cuenta la sobrepresión paso a paso, en cinco pasos con su dato y su hora: sube la presión, la foto y
  el PLC coinciden, salta la regla, el robot cierra la XV-104 y baja la presión. Cuando acaba, se queda como
  «Último ciclo». Incluye una gráfica de los últimos 5 minutos, el esquema de la línea 104, la foto del PI-104
  comparada con el PLC y las alarmas activas.
- Fondo azul noche. Cian (`#22d3ee`) solo para lo que se puede pulsar, como en andersein.com. Gris para lo normal,
  rojo para alarma y ámbar para aviso. Inter servida por la propia consola (licencia OFL), sin CDN.
- Cada dato dice de cuándo es. Una lectura vieja sale tachada y en gris, nunca en rojo. Un valor solo lleva marca
  de alarma mientras la alarma está activa. Sin conexión aparece una banda arriba y los datos pasan a caducados.
- Cabecera con «Planta simulada» y banda de alarma con el paso en curso. En el móvil, barra de pestañas abajo y
  ninguna página se sale de la pantalla a 390 px.
- Visión se abre en el PI-104 y dice qué leyó, con qué confianza, si coincide con el PLC y qué modelo lee tu foto.
- Todos los textos están en castellano y reescritos con frases cortas.

### Por dentro
- La web se organiza por dominio (Screaming Architecture): `historia/`, `planta/`, `vision/`, `reglas/`…, más
  `compartido/`. Una prueba de arquitectura impide que la lógica importe React y que un dominio entre en las
  tripas de otro.
- 97 pruebas de la web: formato, edad de los datos, pasos de la historia, escala, contraste de colores, idioma y
  arquitectura.

La API, los topics, el modo escaparate, la CSP y los límites no cambian.
(aseinotegi/plant-console#4, PR #5)

## 1.1.0 — 10/12/2026

### Seguridad
- En modo escaparate, una foto subida se rechaza (429) **antes** de leerla si el visitante ya gastó su cupo, si
  hay otra subida o un análisis en curso, o si se pasa de tamaño. Así las subidas rechazadas no gastan memoria. El
  cuerpo de cada petición se corta mientras se lee aunque su cabecera mienta (413).
- La cabecera `CF-Connecting-IP` solo cuenta si la conexión llega de un proxy de confianza (`TRUSTED_PROXIES`;
  por defecto, loopback y redes privadas, donde vive el túnel). Quien llegue directo ya no puede hacerse pasar por
  otro visitante para saltarse los límites.
- Tope de conexiones en vivo por visitante (`MAX_SOCKETS_PER_VISITOR`, 20 por defecto en escaparate), para que un
  solo visitante no ocupe todas.

### Variables nuevas (opcionales)
`UPLOADS_AT_ONCE`, `MAX_SOCKETS_PER_VISITOR` y `TRUSTED_PROXIES`; ver el README. Las rutas y las respuestas de la
API no cambian. Fuera de la ruta de ensayos, el cuerpo de las peticiones queda limitado a 64 KiB.
(aseinotegi/plant-console#1, PR #2)
