# ShipNow API

API REST para la gestión de usuarios, pedidos y entregas. Incluye operaciones CRUD, seguimiento del estado de las entregas, generación de datos simulados, carga de documentos y comprobantes, manejo global de errores, logging, documentación OpenAPI y pruebas funcionales.

## Tecnologías

- Node.js 22 y Express 5
- MongoDB y Mongoose
- Multer para la carga de archivos
- Winston para logging
- Swagger UI / OpenAPI 3
- Mocha, Chai y Supertest para testing
- MongoDB Memory Server para ejecutar pruebas sobre una base aislada
- Docker y Docker Compose

## Arquitectura

El proyecto separa responsabilidades en capas:

```text
Router → Controller → Service → Repository → Model → MongoDB
```

- **Routes:** declaran los endpoints y conectan middlewares con controllers.
- **Controllers:** reciben la solicitud HTTP, llaman al service correspondiente y construyen la respuesta.
- **Services:** contienen validaciones y reglas de negocio.
- **Repositories:** concentran las consultas y operaciones de persistencia.
- **Models:** definen los schemas de Mongoose.
- **Middlewares:** gestionan la carga de archivos, errores y rutas inexistentes.
- **Config:** centraliza variables de entorno, conexión a MongoDB, logger y Swagger.

Los routers no acceden directamente a MongoDB.

## Requisitos

- Node.js 22 o superior.
- npm.
- MongoDB local o una instancia MongoDB accesible.
- Docker Desktop y Docker Compose v2 (solo para la ejecución contenerizada).

## Variables de entorno

Copiar `.env.example` como `.env` y completar los valores del entorno:

```bash
cp .env.example .env
```

En PowerShell:

```powershell
Copy-Item .env.example .env
```

| Variable | Descripción | Valor de ejemplo |
|---|---|---|
| `PORT` | Puerto HTTP de la API | `8080` |
| `NODE_ENV` | Entorno de ejecución: `development`, `test` o `production` | `development` |
| `MONGODB_URI` | URI de conexión a MongoDB | `mongodb://localhost:27017/shipnow` |
| `JWT_SECRET` | Secreto requerido por la configuración del proyecto | Reemplazar por uno propio |
| `LOG_LEVEL` | Nivel mínimo de logging | `debug` |
| `EXTERNAL_SERVICE_URL` | URL opcional de un servicio externo | Vacío |
| `UPLOADS_DIR` | Directorio físico donde se guardan los archivos | `./uploads` |
| `UPLOAD_MAX_FILE_SIZE` | Tamaño máximo de archivo en bytes | `5242880` (5 MB) |
| `BODY_LIMIT` | Límite para cuerpos JSON y URL-encoded | `1mb` |

`JWT_SECRET` se valida como variable obligatoria por la configuración actual, pero esta entrega no implementa autenticación JWT.

Los valores de `.env.example` son de ejemplo: no usar secretos de ejemplo en producción. El archivo `.env` real no debe subirse al repositorio.

## Instalación y ejecución local

Instalar dependencias (incluidas las de desarrollo necesarias para los tests):

```bash
npm ci
```

Iniciar en modo desarrollo:

```bash
npm run dev
```

O iniciar el servidor:

```bash
npm start
```

La API utiliza el puerto definido en `PORT` y monta sus rutas bajo `/api`.

## Health check

Endpoint:

```http
GET /api/health
```

Ejemplo de respuesta:

```json
{
  "status": "ok",
  "environment": "development",
  "uptime": 120,
  "timestamp": "2026-12-07T12:00:00.000Z"
}
```

La propiedad del entorno se llama `environment`. Este endpoint también se utiliza en los health checks de Docker.

## Swagger / OpenAPI

Con la API en ejecución, abrir:

[http://localhost:8080/api/docs](http://localhost:8080/api/docs)

La especificación se mantiene en `src/config/swagger.js`. Incluye schemas reutilizables de usuario, pedido, entrega, errores y respuestas exitosas, además de los endpoints documentados de usuarios, pedidos, entregas, mocks, logger, health check y carga de archivos.

## Endpoints principales

Todas las rutas de esta sección se expresan relativas a `http://localhost:8080/api`. La documentación interactiva de Swagger es la referencia complementaria.

### Usuarios — `/user`

| Método | Ruta | Descripción |
|---|---|---|
| GET | `/user` | Listar usuarios. Admite `role`, `page` y `limit`. |
| GET | `/user/:uid` | Obtener usuario por ID. |
| POST | `/user` | Crear usuario. |
| POST | `/user/login` | Validar email y contraseña; no emite tokens. |
| PUT | `/user/:uid` | Actualizar usuario. |
| DELETE | `/user/:uid` | Eliminar usuario. |
| POST | `/user/:uid/documents` | Cargar documento asociado al usuario. |

### Pedidos — `/orders`

| Método | Ruta | Descripción |
|---|---|---|
| GET | `/orders` | Listar pedidos con paginación y filtro opcional por cliente. |
| GET | `/orders/:oid` | Obtener pedido por ID. |
| POST | `/orders` | Crear pedido y su entrega asociada. |
| PUT | `/orders/:oid` | Actualizar pedido mientras la entrega asociada siga pendiente. |
| DELETE | `/orders/:oid` | Eliminar pedido mientras la entrega asociada siga pendiente. |

Ejemplo de body para crear un pedido:

```json
{
  "customer": "ID_DE_USUARIO_CUSTOMER",
  "deliveryAddress": "Av. Colón 1234, Córdoba",
  "items": [
    { "name": "Caja mediana", "quantity": 2, "price": 1500 }
  ]
}
```

El total se calcula en el servidor a partir de los ítems.

### Entregas y seguimiento — `/deliveries`

| Método | Ruta | Descripción |
|---|---|---|
| GET | `/deliveries` | Listar entregas. Admite filtros por estado, repartidor y prioridad. |
| GET | `/deliveries/:did` | Obtener entrega por ID. |
| GET | `/deliveries/driver/:driverId` | Listar entregas de un repartidor. |
| PATCH | `/deliveries/:did/assign` | Asignar repartidor. |
| PATCH | `/deliveries/:did/status` | Actualizar estado de la entrega. |
| PATCH | `/deliveries/:did/priority` | Actualizar prioridad. |
| POST | `/deliveries/:did/proof` | Cargar comprobante de entrega. |

Estados contemplados: `pending`, `assigned`, `in_transit` y `delivered`. Las transiciones permitidas se validan en el service.

### Productos — `/products`

| Método | Ruta | Descripción |
|---|---|---|
| GET | `/products` | Listar productos. |
| GET | `/products/:pid` | Obtener producto por ID. |
| POST | `/products` | Crear producto. |
| PUT | `/products/:pid` | Actualizar producto. |
| DELETE | `/products/:pid` | Eliminar producto. |

### Mocks — `/mocks`

Los endpoints de previsualización generan datos simulados sin persistirlos. `qty` debe ser un entero entre 1 y 50.

| Método | Ruta | Descripción |
|---|---|---|
| GET | `/mocks/users?qty=5` | Previsualizar usuarios mock. |
| GET | `/mocks/drivers?qty=5` | Previsualizar repartidores mock. |
| GET | `/mocks/orders?qty=5` | Previsualizar pedidos mock. |
| GET | `/mocks/deliveries?qty=5` | Previsualizar entregas mock. |
| POST | `/mocks/seed` | Insertar datos simulados en la base conectada. |

Mocks y logger son endpoints técnicos y solo se montan cuando `NODE_ENV` no es `production`.

### Logger — `/logger-test`

`GET /logger-test` genera eventos de prueba para los niveles configurados de Winston. Es un endpoint técnico y no está disponible en producción.

### Health check — `/health`

`GET /health` dentro del prefijo `/api` permite comprobar que el proceso HTTP responde.

## Carga de archivos

Multer se configura de forma centralizada en `src/middlewares/upload.middleware.js`.

- Documentos de usuarios: `POST /api/user/:uid/documents`, campo `document` y campo adicional `documentType` (`identity`, `license` u `other`).
- Comprobantes de entregas: `POST /api/deliveries/:did/proof`, campo `proof`.
- Formatos admitidos: PDF, JPG y PNG.
- Tamaño máximo por archivo: 5 MB por defecto, configurable mediante `UPLOAD_MAX_FILE_SIZE`.
- Directorio físico: `UPLOADS_DIR`.
- MongoDB almacena metadatos del archivo, no el contenido binario.

Ejemplo con cURL para un documento:

```bash
curl -X POST http://localhost:8080/api/user/ID_USUARIO/documents \
  -F "documentType=identity" \
  -F "document=@./dni.pdf"
```

Ejemplo para un comprobante:

```bash
curl -X POST http://localhost:8080/api/deliveries/ID_ENTREGA/proof \
  -F "proof=@./comprobante.pdf"
```

La carpeta `uploads/` se mantiene sin archivos de prueba. Los archivos cargados localmente se excluyen de Git. En Docker Compose se utiliza un volumen para conservar los archivos entre recreaciones del contenedor.

## Manejo de errores

Los errores se procesan mediante middleware global y se devuelven como JSON con la estructura:

```json
{
  "status": "error",
  "code": "VALIDATION_ERROR",
  "message": "Los datos enviados no son válidos.",
  "details": null
}
```

Se contemplan errores de validación, recursos inexistentes, estados y transiciones inválidas, conflictos, cantidades inválidas de mocks, archivos requeridos, tipos y tamaños no permitidos, campos de carga inválidos y errores internos. Los errores inesperados se registran en el servidor; en producción no se exponen stack traces ni mensajes internos.

## Logging

Winston utiliza niveles diferenciados y genera:

- `logs/error.log`: errores y eventos de nivel superior.
- `logs/combined.log`: actividad general desde el nivel configurado.
- Consola: únicamente en `development`.

Los archivos generados dentro de `logs/` están excluidos de Git. El directorio se crea automáticamente si no existe.

## Testing funcional

Ejecutar:

```bash
npm test
```

La suite utiliza Mocha, Chai y Supertest. `tests/setup.js` inicia una instancia de MongoDB en memoria y conecta la aplicación a una base de datos de prueba independiente; no utiliza la base de desarrollo configurada en `.env`.

La primera ejecución de MongoDB Memory Server puede requerir descargar el binario de MongoDB si todavía no está disponible en el equipo. No se debe configurar la base de producción para ejecutar los tests.

Los casos cubren usuarios, pedidos, entregas y sus transiciones, mocks, infraestructura, Swagger, health check y carga de archivos.

## Docker

### Opción recomendada: Docker Compose

1. Crear el archivo `.env` desde el ejemplo y establecer un `JWT_SECRET` propio:

```powershell
Copy-Item .env.example .env
```

2. Construir la imagen y levantar API + MongoDB:

```bash
docker compose up --build -d
```

Si el equipo todavía utiliza el ejecutable independiente de Compose v1, el comando equivalente es `docker-compose up --build -d`.

La API espera a que MongoDB supere su health check antes de iniciar. Compose crea volúmenes persistentes para la base de datos y los archivos cargados.

3. Consultar el estado:

```bash
docker compose ps
docker compose logs -f api
```

4. Validar el health check:

```bash
curl http://localhost:8080/api/health
```

5. Detener los servicios:

```bash
docker compose down
```

Para eliminar también los datos persistidos en los volúmenes:

```bash
docker compose down -v
```

### Construcción y ejecución manual

La imagen utiliza un Dockerfile multi-stage y ejecuta la aplicación con un usuario sin privilegios:

```bash
docker build -t shipnow-api:latest .
```

Para ejecutar la API manualmente, se necesita una URI de MongoDB accesible desde el contenedor. `localhost` dentro del contenedor refiere al propio contenedor, no al equipo host:

```bash
docker run -d --name shipnow-container \
  -p 8080:8080 \
  --env-file .env \
  -e MONGODB_URI="mongodb://host.docker.internal:27017/shipnow" \
  -e UPLOADS_DIR="/app/uploads" \
  shipnow-api:latest
```

Si se utiliza MongoDB Atlas, configurar `MONGODB_URI` con la URI de Atlas y verificar que la red del despliegue permita la conexión.

Validar:

```bash
docker ps
docker logs shipnow-container
curl http://localhost:8080/api/health
```

La imagen incorpora un `HEALTHCHECK` que consulta `/api/health`. Docker Compose además define health checks para MongoDB y la API.

## Exclusiones del repositorio

No subir:

- `node_modules/`
- `.env` real ni otros archivos con secretos.
- Logs generados.
- Archivos locales dentro de `uploads/`.
- `coverage/`, `.nyc_output/` ni archivos temporales.

El repositorio incluye `.env.example` y archivos `.gitkeep` para conservar la estructura vacía de `logs/` y `uploads/`.