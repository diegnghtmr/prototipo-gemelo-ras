# Prototipo del gemelo digital RAS (etapa cero)

**Demostración pública:** https://diegnghtmr.github.io/prototipo-gemelo-ras/ (interfaz con datos simulados; no está conectada al broker ni a una base de datos).

Prototipo pequeño pero con las herramientas de un proyecto real. Hace dos cosas, sin mezclarlas:

1. **Fuente `broker`**: recibe las lecturas del broker MQTT de la plataforma actual (solo se suscribe).
2. **Fuente `prueba`**: muestra cómo se vería el tablero con los datos de prueba de Montería 2024.

Cada lectura guarda su origen y la interfaz permite elegir cuál ver.

Pila: Python 3.12+, FastAPI, paho-mqtt 2, PostgreSQL con TimescaleDB (psycopg 3), React 19 + TypeScript + Vite + Tailwind 4 + shadcn/ui + TanStack Query, Docker Compose.

## Estructura

```
backend/        API, ingesta, importador, emulador, migraciones y pruebas (uv + pytest)
frontend/       tablero React
mosquitto/      configuración del broker local de pruebas
compose.yaml    servicios y perfiles
```

Arquitectura del backend (hexagonal, pequeña): `domain/` (reglas puras de mensajes y lecturas), `ports/` (contrato del repositorio), `adapters/` (PostgreSQL y memoria), `ingest/` (suscriptor MQTT), `api/` (FastAPI) y `tools/` (importador y emulador).

## Interfaz

El tablero sigue el sistema de diseño «Planilla RAS», descrito en `frontend/DESIGN.md` (tokens, tipografía, componentes y reglas) e implementado en `frontend/src/index.css`. La auditoría de la interfaz anterior está en `frontend/docs/auditoria-ui.md` y las fichas de pantalla, con el mapa de navegación y los estados, en `frontend/docs/pantallas.md`.

- **Monitoreo** (`#/monitoreo`): estaciones, la planilla de lecturas del estanque elegido (último valor, tendencia y mínimo y máximo en el rango) y el gráfico de la variable elegida, con su vista de tabla.
- **Ingesta** (`#/ingesta`): recorrido de los datos (recibidos, válidos, en cuarentena, lecturas guardadas), estado del servicio y mensajes filtrables por estado.
- **Traza del dato**: cada lectura abre el mensaje MQTT original que la produjo, con su clave resaltada.

Tipografía: Atkinson Hyperlegible Next y Mono, empaquetadas con la aplicación (no se descargan al abrir el tablero).

La demostración pública se construye con `vite build --mode mock` (los datos los simula MSW en el navegador) y se despliega en GitHub Pages con `.github/workflows/pages.yml` en cada envío a `main`.

## Garantía: nunca publica en el broker real

- El suscriptor (`gemelo.ingest`) solo se suscribe; no contiene ninguna llamada de publicación (una prueba lo verifica).
- El emulador solo publica en un Mosquitto local. Su host por defecto es `localhost`, **no lee `MQTT_HOST`**, y rechaza cualquier otro host salvo `mosquitto` (el servicio de Compose) a menos que se pase `--allow-host` de forma explícita.
- La dirección y las credenciales del broker real no están en el repositorio: van en `.env`, que Git ignora.

## Modos y perfiles de Docker Compose

| Perfil | Servicios | Para qué |
| --- | --- | --- |
| (ninguno) | `db`, `api`, `web` | Base de datos, API y tablero |
| `test` | `mosquitto`, `ingest-test`, `emulator` | Datos de Montería por el mismo camino de ingesta, hacia un Mosquitto local |
| `real` | `ingest-broker` | Suscripción al broker real configurado en `.env` |

```bash
docker compose up -d --build                        # db + api + web
docker compose --profile test up -d --build         # + Mosquitto local, ingesta y emulador
docker compose --profile real up -d --build         # + ingesta desde el broker real (requiere .env)
```

Tablero en http://localhost:8080 y API en http://localhost:8000/api/health.

### Datos de prueba (fuente `prueba`)

El archivo `Data_Model_IoTMLCQ_2024.xlsx` (4.383 filas horarias) **no se distribuye con este repositorio**, porque su licencia no consta. Para usarlo, colóquelo en `data/` (ignorada por git) o indique otra ruta con la variable `DATASET_FILE`; el emulador lo monta de solo lectura.

- **Emulador** (`--profile test`): publica cada fila como mensaje `{"unidad_productiva", "estanque_id", "t_medida", "valores"}` en `ES/Monteria/1/MED/LECTURA`. En Compose recorre el histórico completo con sus fechas originales de 2024 (`--speed 0`), de modo que las 4.383 lecturas entran por el mismo camino de ingesta que usará el broker real. `--max-rate` (50 mensajes por segundo por defecto) limita el ritmo: sin ese límite, una ráfaga llena la cola de Mosquitto para el suscriptor y el broker descarta mensajes («Outgoing messages are being dropped»), como se comprobó en la primera prueba (1.504 de 4.383 guardados). Para una vista «en vivo», usar `--speed 3600 --shift-to-now` sobre una base vacía; no se debe mezclar con el histórico, porque la misma estación quedaría con fechas de 2024 y de hoy.
- **Observación del conjunto**: el oxígeno disuelto es casi constante dentro de cada mes (en junio, un único valor de 7,72 mg/L), así que la serie se ve en escalones. Es una característica de los datos, no del tablero.
- **Importador** (histórico completo directo a la base, idempotente; se puede repetir sin duplicar):

```bash
cd backend
DATABASE_URL=postgresql://gemelo:gemelo@localhost:5432/gemelo \
  uv run python -m gemelo.tools.importer --file "<ruta>/Data_Model_IoTMLCQ_2024.xlsx"
```

Emulador sin Docker (con un Mosquitto local en el puerto 1883):

```bash
cd backend
uv run python -m gemelo.tools.emulator --file "<ruta>/Data_Model_IoTMLCQ_2024.xlsx" --speed 600 --shift-to-now
```

Mapeo del conjunto: Dissolved Oxygen (mg/L) a `oxd`, Temperature (°C) a `t_agua`, Average Temperature (°C) a `t_amb`, pH a `ph`, Turbidity (NTU) a `turbidez`. Una celda vacía queda sin lectura; nunca se rellena con cero.

### Broker real (fuente `broker`)

Estado: **listo para conectar, sin conectar.** La dirección del broker no está en este repositorio: se configura en `.env` y hay que pedirla a los responsables de la plataforma, junto con si se requiere VPN.

Cuando se tenga la dirección y la autorización expresa para suscribirse solo en lectura:

1. Copiar `.env.example` a `.env` en la raíz del repositorio (`.env` está ignorado por git) y completar los valores del broker:

```dotenv
MQTT_HOST=<dirección del broker>
MQTT_PORT=1883
MQTT_TOPIC=ES/+/+/MED/LECTURA
MQTT_CLIENT_ID=gemelo-ras-ingest-broker
MQTT_USERNAME=
MQTT_PASSWORD=
MQTT_TLS=false
```

2. Si el broker solo es accesible por VPN, conectar la VPN en el equipo que corre Docker.
3. `docker compose --profile real up -d --build`.
4. En el tablero, elegir «Broker real». El estado de conexión aparece en el encabezado.

Sin `MQTT_HOST`, la ingesta del broker real se niega a arrancar («MQTT_HOST is required») y no intenta conectarse a ningún sitio.

El servicio usa identificador de cliente propio, sesión persistente (`clean_start=False`, caducidad de sesión de 7 días), suscripción con QoS 1, reconexión automática y confirma cada mensaje solo después de guardarlo. Tópico por defecto: `ES/+/+/MED/LECTURA`.

## Variables de entorno

| Variable | Descripción | Por defecto |
| --- | --- | --- |
| `DATABASE_URL` | Conexión a PostgreSQL | (obligatoria) |
| `MQTT_HOST` / `MQTT_PORT` | Broker al que se suscribe la ingesta | vacío / `1883` |
| `MQTT_TOPIC` | Filtro de suscripción | `ES/+/+/MED/LECTURA` |
| `MQTT_CLIENT_ID` | Identificador de cliente | `gemelo-ras-ingest-<SOURCE>` |
| `MQTT_USERNAME` / `MQTT_PASSWORD` / `MQTT_TLS` | Credenciales y TLS | vacío / vacío / `false` |
| `SOURCE` | Origen que etiqueta las lecturas: `broker` o `prueba` | `broker` |
| `CORS_ORIGINS` | Orígenes permitidos del navegador | servidor de Vite (`localhost:5173`) |
| `DATASET_PATH` | Ruta del xlsx para el importador y el emulador | vacío |

La plantilla `.env.example` reúne todas las variables sin valores reales. El `.env` está ignorado por git y no debe subirse.

## Reglas de calidad que aplica (conciliación, tabla 20)

- Se guarda siempre el mensaje original (`raw_message`), válido o no.
- Lo inválido va a **cuarentena** con su error: JSON mal formado, falta de `valores`, `t_medida` o `estanque_id`, fecha no interpretable, o ningún valor numérico.
- Un valor no numérico (texto, nulo, booleano, NaN, infinito) se descarta y se anota en el error del mensaje; los demás valores del mismo mensaje se guardan.
- Nunca se inventan valores ni se rellenan huecos con ceros. Un cero real se conserva.
- Las claves desconocidas se guardan como lecturas sin unidad y se marcan (`known: false` en `/api/variables`); no se ignoran.
- Horas guardadas en UTC y mostradas en America/Bogota. Un `t_medida` sin zona se interpreta como America/Bogota.
- La estación se crea sola con el primer mensaje y queda como «sin configurar» (`configured = false`) hasta que alguien la dé de alta.
- Una lectura es única por origen, estación, variable e instante: un reenvío QoS 1 o una reimportación no la duplican, pero el mensaje original sí queda registrado.
- La clave de estación es `<origen>:<sitio del tópico>/<unidad productiva>/<estanque>`, así que las estaciones de `broker` y `prueba` nunca se confunden.

## API (prefijo `/api`)

`GET /health`, `GET /variables`, `GET /stations?source=`, `GET /readings/latest?source=&station=` (cada lectura trae `received_at` y `raw_message_id`, el mensaje original que la produjo), `GET /readings?source=&station=&variable=&from=&to=&bucket=`, `GET /messages?source=&status=&limit=`, `GET /messages/{id}`, `GET /summary?source=` (mensajes válidos y en cuarentena, lecturas, estaciones, primer y último mensaje) y el WebSocket `/api/ws?source=` (también en `/ws`), que empuja `{"type": "reading", "data": {...}}`. Las horas salen en ISO 8601 UTC. Documentación interactiva en `/docs`.

## Desarrollo y pruebas

Requisitos: Python 3.12 o superior y [uv](https://docs.astral.sh/uv/).

```bash
cd backend
uv sync
uv run pytest -q                 # no necesita Docker ni base de datos (adaptador en memoria)
uv run ruff check .
uv run uvicorn gemelo.api.main:app --reload     # requiere DATABASE_URL
uv run python -m gemelo.ingest.main             # requiere DATABASE_URL, MQTT_HOST y SOURCE
```

Pruebas de integración contra PostgreSQL (se omiten si `DATABASE_URL` no está definida):

```bash
DATABASE_URL=postgresql://gemelo:gemelo@localhost:5432/gemelo uv run pytest -m integration
```

La migración `backend/migrations/001_init.sql` se aplica sola al iniciar la API o la ingesta. Funciona en PostgreSQL común; si la extensión TimescaleDB existe, `reading` se convierte en hypertable sobre `time`.
