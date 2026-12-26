# Holeshot — BMX Racing Performance Platform (Backend API)

Backend modular para la gestión deportiva, mecánica, física y analítica de **BMX Racing**, diseñado para **clubes**, **selecciones regionales/nacionales** y **atletas autónomos**. Centraliza configuraciones mecánicas de bicicleta, planificación y carga de entrenamiento (`sRPE`), cronometraje en milisegundos con historial mecánico inmutable, fuerza máxima relativa y tableros analíticos bajo un modelo de visibilidad jerárquica `SELECTION > CLUB > PRIVATE`.

---

## Arquitectura y Stack Técnico

- **Arquitectura:** Monolito Modular guiado por **Domain-Driven Design (DDD)**, **Clean Architecture** y **TDD estricto**. Cada módulo encapsula sus capas (`domain`, `application`, `infrastructure`, `presentation`) y **solo expone su `Facade`** (validado automáticamente por tests de arquitectura).
- **Runtime & Framework:** Node.js, TypeScript 6, **NestJS 12**.
- **Persistencia:** **PostgreSQL 16** en Tercera Forma Normal (**3FN**) particionado en **5 esquemas lógicos** (`iam`, `equipment`, `training`, `timetrials`, `physical`) con **TypeORM** (`synchronize: false`, 11 migraciones SQL versionadas + catálogos seed).
- **Seguridad:** Contraseñas y tokens con `argon2id`, `Access Token` JWT (`15 min`) + `Refresh Token` rotativo en cookie `HttpOnly`, `Helmet`, CORS estricto, `@nestjs/throttler` y validación global de DTOs (`whitelist` + `forbidNonWhitelisted`).
- **Observabilidad y Contrato:** Validación fail-fast de entorno con `Zod`, trazabilidad `x-correlation-id`, logs estructurados JSON con `nestjs-pino`, sobre estándar de errores y especificación **OpenAPI 3.0** (`docs/openapi.json`).

---

## Módulos del Sistema (`60` operaciones RESTful)

| Módulo | Esquema DB | Responsabilidad Principal |
|---|---|---|
| **`iam`** | `iam` | Autenticación JWT + cookie `HttpOnly`, perfiles demográficos de atleta, organizaciones (`CLUB`, `SELECTION`), bandeja de invitaciones in-app/token y membresías (atleta en máximo 1 club activo + selección simultánea). |
| **`equipment`** | `equipment` | Catálogo ETRTO de llantas BMX, calculadora pura de transmisión (*Rollout*, *California Gearing / Gear Inches*, *Gain Ratio*), gestión de bicicletas, promoción atómica de bici primaria y archivado lógico. |
| **`training`** | `training` | Macrociclos/microciclos, sesiones grupales y autónomas (`PRIVATE`), flujo de asistencia en 2 pasos (`RSVP` → confirmación del entrenador) y cálculo de carga interna (`sRPE = RPE × minutos`). |
| **`timetrials`** | `timetrials` | Pistas de BMX (oficiales de Colombia y comunitarias), tipos de prueba, bloques climáticos/método de toma, rondas en milisegundos con `bike_snapshot` (`JSONB`) congelado e invalidación auditada. |
| **`physical`** | `physical` | Catálogo de ejercicios, mediciones antropométricas (`extraMetrics` JSONB), registros `1RM` con auto-verificación por staff y cálculo histórico de fuerza relativa (`1RM / peso corporal vigente`). |
| **`analytics`** | *(lectura)* | Módulo hoja de solo lectura: curvas de evolución, récords personales (PRs), recuperación fisiológica por rangos de descanso, *leaderboards* filtrables y dashboards consolidados de atleta y entrenador. |

---

## Puesta en Marcha Rápida

### 1. Requisitos previos
- **Node.js** `>= 22` y **pnpm** `>= 10`
- **Docker** y **Docker Compose**

### 2. Instalación y configuración
```bash
pnpm install
cp .env.example .env
```

### 3. Base de datos y migraciones
```bash
# Levanta PostgreSQL de desarrollo (5432) y pruebas (5434 en tmpfs)
pnpm db:up

# Compila y aplica las 11 migraciones SQL + seeds iniciales en postgres-dev
pnpm migration:run
```

### 4. Ejecutar el servidor
```bash
pnpm start:dev
```
- **Healthcheck:** `http://localhost:3000/api/v1/health`
- **Swagger UI:** `http://localhost:3000/api/docs` (cuando `SWAGGER_ENABLED=true`)

---

## Pruebas, OpenAPI y Colección Postman

| Comando | Descripción |
|---|---|
| `pnpm lint` | Análisis estático ultrarrápido con `oxlint` (`0` warnings/errores). |
| `pnpm typecheck` | Verificación estricta de tipos TypeScript (`tsc --noEmit`). |
| `pnpm test:cov` | Tests unitarios y de arquitectura con `@swc/jest` (umbral `>= 90%` global y por módulo). |
| `pnpm test:int` | Tests de integración de repositorios y constraints SQL reales contra `postgres-test`. |
| `pnpm test:e2e` | Flujos HTTP E2E completos con Supertest contra NestJS + PostgreSQL real. |
| `pnpm openapi:generate` | Regenera `docs/openapi.json` desde los metadatos reales de NestJS/Swagger. |
| `pnpm postman:build` | Compila la colección y el entorno local en `postman/`. |
| `pnpm postman:verify` | Levanta la API contra `postgres-test` y ejecuta los 170 requests (`508` aserciones) de Postman. |

### Uso en Postman Desktop / Web
1. Importa [`postman/holeshot-bmx-api.postman_collection.json`](./postman/holeshot-bmx-api.postman_collection.json) y [`postman/environments/holeshot-local.postman_environment.json`](./postman/environments/holeshot-local.postman_environment.json).
2. Selecciona el entorno **Holeshot BMX API — Local Development** (`baseUrl = http://localhost:3000`).
3. Si vas a correr las 7 carpetas seguidas con el **Collection Runner**, configura `AUTH_THROTTLE_LIMIT=50` en tu `.env` local para evitar el bloqueo anti-fuerza bruta por defecto (`5` registros/minuto). La colección genera un `{{runId}}` único en cada corrida, por lo que es 100% re-ejecutable sin limpiar la base de datos.

---

## Documentación del Proyecto

- [`docs/PROJECT_STATUS.md`](./docs/PROJECT_STATUS.md) — Estado actual del MVP v1.0, decisiones de alcance y hoja de ruta (`v1.1` – `v2.0`).
- [`docs/DOMAIN_CONTEXT.md`](./docs/DOMAIN_CONTEXT.md) — Reglas de negocio, jerarquía de visibilidad y fórmulas físicas/fisiológicas de BMX Racing.
- [`docs/openapi.json`](./docs/openapi.json) — Contrato HTTP OpenAPI 3.0 completo (`45` rutas, `60` operaciones, `67` esquemas).
- [`docs/POSTMAN_TEST_PLAN.md`](./docs/POSTMAN_TEST_PLAN.md) — Diseño multi-actor y matriz de escenarios de la suite de Postman.
- [`docs/architecture/mer.puml`](./docs/architecture/mer.puml) — Modelo Entidad-Relación completo en PlantUML.
