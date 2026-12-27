# Piso

Reprograma las labores de un contratista rural cuando llueve o se rompe una máquina, y consigue la conformidad de cada cliente. "No hay piso" es como se dice en el campo que el lote está demasiado blando para entrar.

## Cómo funciona

1. Un sensor (o el simulador) manda una lectura. Si supera el umbral, aparece un **aviso**.
2. El contratista lo confirma, o registra un imprevisto a mano.
3. El sistema calcula una **propuesta** y marca lo que termina fuera de plazo.
4. Al aprobarla, prepara un mensaje de WhatsApp con un enlace para cada cliente.
5. El cliente acepta o pide otra fecha, sin crear una cuenta. Todo queda en el historial.

## Levantarlo

```bash
docker compose up --build
```

Abrí http://localhost:8080 y entrá con `demo@piso.example` y la clave `piso-demo`. Para volver a los datos de ejemplo: `docker compose down -v`.

Simular sensores (Node 22): `node simulador/simular.mjs 5`

Para arrancar sin datos y usar los primeros pasos, borrá `db/02-ejemplo.sql` antes de crear la base.

## Arquitectura

```
Navegador ──REST──> WildFly (Jakarta EE 11) ──JPA──> PostgreSQL
Sensores ──REST──>        │     ▲
                          └─JMS─┘
```

| Cola | La consume | Qué hace |
|---|---|---|
| `lectura.recibida` | `AlRecibirLectura` | Decide si la lectura merece un aviso |
| `imprevisto.registrado` | `AlRegistrarImprevisto` | Calcula la nueva agenda |
| `confirmacion.recordatorio` | `AlVencerPlazo` | Llega con demora (24 h) y marca al cliente que no respondió |

Decisiones que vale la pena mirar:

- **El mensaje lleva solo un id.** El consumidor lee el estado actual, y si ya se procesó no hace nada.
- **Base y cola en la misma transacción (JTA).** No queda un imprevisto guardado sin mensaje, ni al revés.
- **Un candado por agenda.** `agenda_candado` serializa los cambios: dos aprobaciones simultáneas no pisan trabajos.
- **El planificador es Java puro.** `Planificador` no conoce la base ni el servidor, y se prueba en milisegundos.
- **Sesiones en el servidor.** La cookie es `HttpOnly` y `SameSite=Strict`; la base guarda solo el resumen del token. Las claves usan PBKDF2 y hay bloqueo tras 5 intentos.
- **El sensor sugiere y una persona decide.** Mide un punto; el lote puede variar mucho.

### Regla de reprogramación

Los trabajos que no chocan con un imprevisto no se tocan. Los afectados van, de a uno, al primer hueco de una máquina de la misma labor. Primero el de fecha límite más cercana; si empatan, el más próximo al trabajo anterior de su máquina.

## Pruebas

```bash
mvn verify                                   # unitarias
docker compose down -v && docker compose up -d --build
cd e2e && npm ci && npx playwright install chromium && npx playwright test
```

Las de Playwright necesitan la base recién creada.

## SonarCloud

Creá el proyecto en SonarCloud y cargá en GitHub el secreto `SONAR_TOKEN` y las variables `SONAR_ORG` y `SONAR_PROJECT`. Desactivá el análisis automático, que choca con el de CI.

## Configuración

| Variable | Para qué | Valor local |
|---|---|---|
| `PISO_NOMBRE`, `PISO_EMAIL`, `PISO_CLAVE` | Primer usuario; se crea solo si no hay ninguno | `demo@piso.example`, `piso-demo` |
| `PISO_CLAVE_SENSOR` | Enviar lecturas | `sensor-demo` |
| `PISO_DB_URL`, `PISO_DB_USUARIO`, `PISO_DB_CLAVE` | Base de datos | ver `compose.yaml` |
| `PISO_RECORDATORIO` | Demora del recordatorio (ISO 8601) | `PT24H` |

## Límites de esta versión

- Una sola empresa por instalación. No hay registro abierto ni recuperación de clave por correo.
- Antes de publicarla hace falta HTTPS (un proxy delante que envíe `X-Forwarded-Proto`).
- Los umbrales de lluvia y humedad (`ReglaDePiso`) son de ejemplo y hay que calibrarlos.
- Se planifica por día completo. No se parte un trabajo que ya empezó.
- `demo/api.js` reemplaza al servidor para publicar la pantalla sola. Repite las reglas en JavaScript: si cambia el planificador, hay que actualizarlo.

## Lo que sigue

Varias empresas, recuperación de clave, envío automático por WhatsApp, nodo real con ESP32 y LoRa, estado de caminos y calidad del GPS.
