# Cambios de plant-console

Qué cambia en cada versión y por qué, para quien usa la consola. Formato: [semver](https://semver.org/lang/es/).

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
