# ShipNow API

API REST de ShipNow organizada en capas (**Router → Controller → Service → Repository → Model**). El proyecto incluye gestión de usuarios, pedidos y entregas, endpoints de prueba con datos mock, manejo centralizado de errores y logging con Winston.

## Requisitos

- Node.js 18 o superior.
- MongoDB local o Atlas.
- Variables de entorno configuradas en `.env`.

## Instalación y ejecución

```bash
git clone <url-del-repositorio>
cd ShipNow
npm install
```

Copiar `.env.example` a `.env` y completar los valores requeridos:

| Variable | Descripción |
|---|---|
| `PORT` | Puerto del servidor |
| `NODE_ENV` | Entorno (`development` o `production`) |
| `MONGODB_URI` | Cadena de conexión a MongoDB |
| `JWT_SECRET` | Variable requerida por la configuración actual; no implica que JWT esté implementado |

Iniciar el servidor:

```bash
npm run dev
# o
npm start
```

El servidor utiliza el puerto configurado en `PORT` (8080 en la configuración de ejemplo). La API se monta bajo `/api`.

## Documentación interactiva Swagger / OpenAPI

Con el servidor iniciado, abrir:

**http://localhost:8080/api/docs**

Swagger UI permite consultar y probar los endpoints documentados. La especificación OpenAPI se configura por separado de las rutas en `src/config/swagger.js`; la interfaz se monta desde `app.js`.

La documentación está agrupada en estos tags:

- **Users:** listado, detalle, creación, actualización, eliminación y validación de credenciales.
- **Orders:** listado, detalle, creación, actualización y eliminación de pedidos.
- **Deliveries:** listado, detalle, consulta por repartidor, asignación y actualización de estado/prioridad.
- **Mocks:** previsualización de usuarios, repartidores, pedidos y entregas; inserción de datos de prueba.
- **Logger:** endpoint técnico para generar registros de prueba en los niveles del logger.

Se incluyen schemas reutilizables para `User`, `Order`, `Delivery`, `OrderItem`, `ErrorResponse` y `SuccessResponse`, además de esquemas de entrada para crear usuarios y pedidos.

## Endpoints principales

Las rutas siguientes se expresan relativas a `http://localhost:8080/api`.

### Users — `/user`

| Método | Ruta | Descripción |
|---|---|---|
| GET | `/user` | Lista usuarios. Filtro opcional `?role=customer`, `driver` o `admin`. |
| GET | `/user/:uid` | Obtiene un usuario por ID. |
| POST | `/user` | Crea un usuario. Requiere `firstName`, `lastName`, `email` y `password` (mínimo 8 caracteres); `role` es opcional. |
| POST | `/user/login` | Valida `email` y `password`. No emite tokens. |
| PUT | `/user/:uid` | Actualiza un usuario. |
| DELETE | `/user/:uid` | Elimina un usuario. |

Ejemplo de body para crear usuario:

```json
{
  "firstName": "Ana",
  "lastName": "Pérez",
  "email": "ana.perez@test.com",
  "password": "Coder123!",
  "role": "customer"
}
```

### Orders — `/orders`

| Método | Ruta | Descripción |
|---|---|---|
| GET | `/orders` | Lista pedidos. Filtro opcional `?customer=<id>`. |
| GET | `/orders/:oid` | Obtiene un pedido por ID. |
| POST | `/orders` | Crea un pedido y su entrega asociada. |
| PUT | `/orders/:oid` | Actualiza un pedido mientras su entrega siga en `pending`. |
| DELETE | `/orders/:oid` | Elimina un pedido y su entrega asociada si sigue en `pending`. |

Ejemplo de body para crear pedido:

```json
{
  "customer": "<id-de-un-usuario-customer>",
  "deliveryAddress": "Av. Colón 1234, Córdoba",
  "items": [
    { "name": "Caja mediana", "quantity": 2, "price": 1500 },
    { "name": "Cinta de embalar", "quantity": 1, "price": 500 }
  ]
}
```

El `total` se calcula en el servidor; no se envía en el body.

### Deliveries — `/deliveries`

| Método | Ruta | Descripción |
|---|---|---|
| GET | `/deliveries` | Lista entregas. Admite filtros `status`, `driver` y `priority`. |
| GET | `/deliveries/:did` | Obtiene una entrega por ID. |
| GET | `/deliveries/driver/:driverId` | Lista entregas de un repartidor. |
| PATCH | `/deliveries/:did/assign` | Asigna un repartidor. Body: `{ "driver": "<id>" }`. |
| PATCH | `/deliveries/:did/status` | Actualiza el estado. Body: `{ "status": "in_transit" }`. |
| PATCH | `/deliveries/:did/priority` | Actualiza la prioridad. Body: `{ "priority": "high" }`. |

Estados documentados por el modelo/servicio: `pending`, `assigned`, `in_transit`, `delivered`. Las transiciones de estado están restringidas por las reglas del servicio. Prioridades: `low`, `normal`, `high`.

### Carga de archivos — documentos y comprobantes

La carga se realiza con Multer mediante una configuración centralizada en `src/middlewares/upload.middleware.js`. Los archivos se almacenan en el servidor y MongoDB conserva únicamente sus metadatos.

**Configuración actual**

- Tamaño máximo: **5 MB por archivo**.
- Formatos admitidos: **PDF (`application/pdf`), JPG (`image/jpeg`) y PNG (`image/png`)**.
- Se permite un archivo por petición.
- Los nombres físicos se generan con timestamp, número aleatorio y extensión original.
- Las carpetas se crean automáticamente: `uploads/documents/` y `uploads/proofs/`.
- `uploads/` está excluida de Git mediante `.gitignore`; los archivos cargados no deben subirse al repositorio.

**Endpoints**

| Método | Ruta | Campo de archivo | Campos adicionales |
|---|---|---|---|
| POST | `/user/:uid/documents` | `document` | `documentType`: `identity`, `license` u `other` |
| POST | `/deliveries/:did/proof` | `proof` | No requiere campos adicionales |

Ambos endpoints reciben `multipart/form-data`.

Ejemplo de documento de usuario con cURL:

```bash
curl -X POST http://localhost:8080/api/user/ID_USUARIO/documents \
  -F "documentType=identity" \
  -F "document=@./dni.pdf"
```

Ejemplo de comprobante de entrega:

```bash
curl -X POST http://localhost:8080/api/deliveries/ID_ENTREGA/proof \
  -F "proof=@./comprobante.pdf"
```

El endpoint de documentos verifica que exista el usuario y que `documentType` pertenezca a los valores permitidos. El endpoint de comprobantes verifica que exista la entrega asociada. Si falla la asociación en base de datos, se intenta eliminar el archivo físico para evitar archivos huérfanos.

Los metadatos almacenados incluyen nombre original, nombre generado, ruta relativa, MIME type, tamaño en bytes y fecha de carga. Los documentos de usuario incluyen además `documentType`. Estos datos quedan embebidos en `User.documents` y `Delivery.proofs`; el contenido binario no se guarda en MongoDB.

Los errores de archivo utilizan el contrato centralizado (`status`, `code`, `message`, `details`). Se contemplan archivo requerido, tipo no permitido, tamaño excedido, campo inesperado, tipo de documento inválido, entidad inexistente y fallo al persistir los metadatos.

La documentación de ambos endpoints está disponible en Swagger (`/api/docs`) como `multipart/form-data`.

### Mocks — `/mocks`

Los endpoints de previsualización generan datos simulados y no los insertan en MongoDB. El parámetro `qty` es opcional, por defecto vale `5` y debe ser un entero entre `1` y `50`.

| Método | Ruta | Descripción |
|---|---|---|
| GET | `/mocks/users?qty=5` | Previsualiza usuarios mock. Admite `role` opcional. |
| GET | `/mocks/drivers?qty=5` | Previsualiza repartidores mock. |
| GET | `/mocks/orders?qty=5` | Previsualiza pedidos mock. |
| GET | `/mocks/deliveries?qty=5` | Previsualiza entregas mock. |
| POST | `/mocks/seed` | Inserta datos de prueba en MongoDB. |

Para `/mocks/seed`, se puede enviar `qty` y `collection` por query string o en el body JSON. `qty` por defecto es `10`; `collection` por defecto es `users`. Las colecciones admitidas por el servicio son `users`, `drivers`, `orders` y `deliveries`.

Ejemplo:

```json
{
  "qty": 5,
  "collection": "users"
}
```

Las cantidades fuera del rango válido y los valores de colección no admitidos se responden como errores de la API.

### Logger — `/logger-test`

`GET /logger-test` genera eventos de prueba para los niveles `debug`, `http`, `info`, `warning`, `error` y `fatal`. Devuelve un resumen de la prueba y la ruta lógica del directorio de logs (`logs/`). Es una herramienta de validación técnica, no una funcionalidad de negocio.

## Respuestas y errores

Las respuestas exitosas de los módulos de usuarios, pedidos y entregas suelen utilizar el formato:

```json
{
  "status": "success",
  "data": {}
}
```

Las respuestas de error de negocio y los errores internos procesados por el middleware incluyen `status`, `code`, `message` y `details`. La ruta inexistente usa `status` y `message`. Los códigos HTTP concretos dependen del error y del endpoint; Swagger documenta las respuestas previstas para cada operación.

Entre los casos manejados se encuentran datos inválidos, recursos inexistentes, credenciales inválidas en login, conflictos por datos duplicados, transiciones de estado no permitidas, cantidades inválidas para mocks y errores internos. No hay autenticación JWT aplicada a los endpoints en esta entrega.

## Logging

Winston escribe los registros en consola y en `logs/error.log`. El archivo se rota por tamaño (5 MB) y se conservan hasta cinco archivos según la configuración de Winston. El directorio `logs/` se crea automáticamente al inicializar el logger; no hace falta un archivo `.gitkeep`.

## Estructura relevante

```text
├── app.js
├── server.js
├── src/
│   ├── config/
│   │   ├── logger.js
│   │   └── swagger.js
│   ├── controllers/
│   ├── errors/
│   ├── middlewares/
│   ├── models/
│   ├── repositories/
│   ├── routes/
│   ├── services/
│   └── utils/
└── README.md
```

La documentación se mantiene en `src/config/swagger.js`, separada de la lógica de enrutamiento. Al probar operaciones que consultan o modifican datos, se necesita una conexión válida a MongoDB y los IDs referenciados deben existir.

## Testing funcional

La suite valida los endpoints principales mediante pruebas HTTP automatizadas, sin iniciar manualmente un puerto y sin utilizar la base de datos de desarrollo.

### Herramientas

- **Mocha:** organiza y ejecuta los casos de prueba.
- **Chai:** valida status HTTP, estructura del body y propiedades relevantes.
- **Supertest:** realiza peticiones HTTP directamente sobre la aplicación Express.
- **MongoDB Memory Server:** levanta una instancia MongoDB temporal en memoria para cada ejecución de la suite.

### Instalación y ejecución

Instalar las dependencias del proyecto: `npm install`. Luego ejecutar:

```bash
npm test
```

El script configura `NODE_ENV=test`, carga `tests/setup.js`, inicia MongoDB en memoria, conecta Mongoose y ejecuta todos los archivos `tests/*.test.js`. Al finalizar, elimina la base temporal, cierra la conexión y detiene el servidor MongoDB. No es necesario iniciar `npm run dev` ni `npm start`.

### Módulos cubiertos

- **Users:** listado de usuarios y respuesta 404 al consultar un usuario inexistente.
- **Orders:** listado, creación con cliente de prueba, consulta por ID, datos incompletos y pedido inexistente.
- **Deliveries:** actualización válida de estado y rechazo de un estado inválido.
- **Mocks:** previsualización de usuarios, repartidores, pedidos y entregas; inserción controlada con `/mocks/seed`; cantidades inválidas.
- **Logger:** respuesta del endpoint técnico y niveles informados.
- **Carga de archivos:** documento de usuario, archivo faltante, tipo de documento inválido, comprobante de entrega y entrega inexistente.
- **Swagger:** acceso a la interfaz de documentación en `/api/docs/`.
- **Rutas inexistentes:** respuesta 404 con el contrato estándar de error.

Cada grupo limpia las colecciones que utiliza antes de sus pruebas. Los usuarios, pedidos y entregas necesarios se crean dentro de la propia suite; los endpoints de previsualización de mocks no insertan información en la base. Por eso, los tests no dependen de datos manuales ni del orden de ejecución.

### Base de datos y variables de entorno

No se requiere una instancia local ni Atlas para ejecutar los tests: `mongodb-memory-server` crea una base temporal aislada llamada `shipnow_test`. La URI se genera automáticamente y se asigna a `MONGODB_URI` antes de importar la aplicación.

El setup establece `NODE_ENV=test`, `PORT=0` y `JWT_SECRET` con valores exclusivos de testing. Si se desea personalizarlos, se puede crear `.env.test` a partir de `.env.test.example`; este archivo está excluido de Git. No se debe configurar aquí la URI de desarrollo: la suite la reemplaza por la URI temporal en memoria.

La aplicación Express se exporta desde `app.js` y el levantamiento del servidor permanece en `server.js`, por lo que Supertest puede importar la aplicación sin abrir un puerto manualmente.

## Performance, preparación para producción y Docker (Módulo 8)

### Listados y control de resultados

Los listados de usuarios (`GET /api/user`), pedidos (`GET /api/orders`) y entregas (`GET /api/deliveries` y `GET /api/deliveries/driver/:driverId`) están paginados en base de datos. Admiten:

- `page`: página solicitada, desde `1` (por defecto).
- `limit`: cantidad por página, `20` por defecto y máximo `100`.
- Filtros existentes: usuarios por `role`; pedidos por `customer`; entregas por `status`, `driver` y `priority`.

Ejemplo: `GET /api/orders?page=2&limit=10`. La respuesta conserva `data` como array e incorpora `pagination` con `page`, `limit`, `total` y `totalPages`. Los repositorios aplican `skip` y `limit` en MongoDB, y la cuenta se obtiene con `countDocuments` usando el mismo filtro.

Los mocks de previsualización mantienen un máximo de 50 registros por petición. El body JSON y los formularios URL-encoded tienen un límite de 1 MB.

### Archivos y uploads

Multer limita cada archivo a 5 MB, permite un único archivo por petición y restringe el MIME declarado a PDF, JPEG o PNG. Los errores de tamaño, tipo y campo se convierten al esquema centralizado de errores. Se comprueba además la entidad antes de asociar los metadatos y se elimina el archivo si falla esa asociación.

Los archivos se guardan fuera del repositorio, en `/tmp/shipnow-uploads` por defecto. Se puede definir `UPLOADS_DIR` para elegir otro directorio (por ejemplo, un volumen persistente montado en Docker); MongoDB conserva metadatos, no el binario. La carpeta `uploads/` histórica también está ignorada por Git y excluida de la imagen Docker. Este almacenamiento local no debe considerarse permanente ni compartido entre réplicas: para producción se debe montar un volumen persistente con permisos adecuados o migrar a almacenamiento de objetos. Los uploads no se versionan ni se incluyen en la imagen.

### Variables de entorno y validación al inicio

La configuración se centraliza en `src/config/env.config.js`. La aplicación valida al importar la configuración que existan `PORT`, `NODE_ENV`, `MONGODB_URI` y `JWT_SECRET`; también valida el rango del puerto y que el entorno sea `development`, `test` o `production`. Si falta una variable crítica o es inválida, el proceso falla al inicio con un mensaje identificable.

| Variable | Uso |
|---|---|
| `PORT` | Puerto HTTP (8080 por defecto en `.env.example`; en testing se usa 0) |
| `NODE_ENV` | `development`, `test` o `production` |
| `MONGODB_URI` | URI de conexión a MongoDB |
| `JWT_SECRET` | Secreto reservado para la integración de JWT; JWT todavía no está implementado |
| `LOG_LEVEL` | Nivel Winston (`fatal`, `error`, `warning`, `info`, `http`, `debug`); por defecto `debug` en desarrollo y `info` en producción |
| `EXTERNAL_SERVICE_URL` | URL opcional para integraciones externas futuras; actualmente no hay un servicio externo consumido por la API |
| `UPLOADS_DIR` | Directorio externo para almacenar binarios; por defecto `/tmp/shipnow-uploads` |

Crear `.env` a partir de `.env.example` y reemplazar los valores de ejemplo. Nunca subir `.env`, credenciales, secretos, `node_modules`, logs, uploads ni coverage al repositorio. `.env.test.example` documenta el entorno de pruebas; la suite crea su propia base MongoDB en memoria y configura `MONGODB_URI` durante el setup.

### Health check

`GET /api/health` devuelve `status`, `environment`, `uptime` (segundos) y `timestamp` ISO 8601. No devuelve URI de MongoDB, secretos, credenciales ni configuración interna.

### Criterio de endpoints internos en producción

- **Mocks (`/api/mocks`) y logger test (`/api/logger-test`):** se montan únicamente cuando `NODE_ENV` no es `production`. En producción responden como rutas inexistentes (404). Se evita así exponer la inserción de datos de prueba y la generación deliberada de logs.
- **Swagger (`/api/docs`):** permanece habilitado también en producción para facilitar la consulta de la API. En un despliegue real puede protegerse detrás de autenticación o limitarse por red si la política operativa lo requiere.

### Ejecución local por entorno

Desarrollo:

```bash
cp .env.example .env
# Editar .env con URI y secreto propios
npm install
npm run dev
```

Producción local:

```bash
NODE_ENV=production PORT=8080 MONGODB_URI='mongodb://...' JWT_SECRET='reemplazar' LOG_LEVEL=info npm start
```

En Windows PowerShell, configurar esas variables con `$env:NOMBRE='valor'` antes de ejecutar `npm start`.

### Tests

```bash
npm install
npm test
```

Mocha, Chai y Supertest ejecutan la suite contra MongoDB Memory Server. No se requiere levantar manualmente MongoDB ni iniciar el servidor HTTP. Para tests se recomienda copiar `.env.test.example` a `.env.test` sólo si se necesitan ajustes locales; el setup establece los valores de test faltantes.

### Docker

Requisitos: Docker Engine/Desktop y una instancia MongoDB accesible desde el contenedor. Desde la raíz del proyecto:

Construir la imagen:

```bash
docker build -t shipnow-api:latest .
```

Ejecutar pasando las variables desde un archivo externo (crear un archivo local, por ejemplo `.env.docker`, con `PORT`, `NODE_ENV=production`, `MONGODB_URI` y `JWT_SECRET`):

```bash
docker run --name shipnow-api --env-file .env.docker -p 8080:8080 shipnow-api:latest
```

El puerto interno expuesto es `8080`; el mapeo `-p 8080:8080` publica la API en `http://localhost:8080`. `MONGODB_URI` debe apuntar a una base accesible desde el contenedor (no usar `localhost` para una base que corre en el host; usar `host.docker.internal` en Docker Desktop o el nombre del servicio en una red Docker). `PORT` debe coincidir con el puerto publicado dentro del contenedor.

Comprobaciones:

```bash
curl http://localhost:8080/api/health
curl http://localhost:8080/api/docs/
curl http://localhost:8080/api/user?limit=5
```

Para conservar archivos fuera del ciclo de vida del contenedor, montar un volumen y configurar `UPLOADS_DIR` apuntando a su ruta. Por ejemplo, agregar `-e UPLOADS_DIR=/var/lib/shipnow/uploads -v shipnow_uploads:/var/lib/shipnow/uploads` al comando `docker run`. Los logs se escriben en consola y en `logs/error.log`; en producción conviene centralizar la salida estándar del contenedor. `uploads/` es almacenamiento local transitorio en esta entrega: si se monta un volumen, debe ser persistente, respaldado y compartido si se ejecutan varias réplicas. No se copian `.env`, `.git`, `node_modules`, logs, uploads, coverage ni temporales a la imagen gracias a `.dockerignore`.

El contenedor ejecuta `npm start` (`node server.js`), conecta MongoDB antes de abrir el puerto y termina con código de error si falla la conexión o la configuración crítica.