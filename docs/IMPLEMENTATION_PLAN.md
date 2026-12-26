# Plan de Implementación Maestro — Backend MVP Holeshot (BMX Racing)

> **Audiencia:** Agente Implementador. **Modo de ejecución:** secuencial, fase por fase, tarea por tarea.
> **Fuentes de verdad (en orden de precedencia):** `docs/domain-context.md` → `docs/architecture/mer.puml` → `.agent/rules/*.md` → este documento.
> Si una instrucción de este plan contradice una fuente de mayor precedencia, **DETENTE** y reporta la contradicción antes de continuar.

---

## Índice

- [§A. Discrepancias detectadas en el repositorio](#a-discrepancias-detectadas-en-el-repositorio)
- [§B. Decisiones de diseño (ADR-lite)](#b-decisiones-de-diseño-adr-lite)
- [§C. Convenciones globales (aplican a TODAS las fases)](#c-convenciones-globales-aplican-a-todas-las-fases)
- [Fase 0 — Bootstrap e Infraestructura Base](#fase-0--bootstrap-e-infraestructura-base)
- [Fase 1 — Módulo `iam`](#fase-1--módulo-iam)
- [Fase 2 — Módulo `equipment`](#fase-2--módulo-equipment)
- [Fase 3 — Módulo `training`](#fase-3--módulo-training)
- [Fase 4 — Módulo `timetrials`](#fase-4--módulo-timetrials)
- [Fase 5 — Módulo `physical`](#fase-5--módulo-physical)
- [Fase 6 — Módulo `analytics` y Suite E2E Completa](#fase-6--módulo-analytics-y-suite-e2e-completa)
- [§Z. Apéndices](#z-apéndices)

---

## §A. Discrepancias detectadas en el repositorio

| # | Hallazgo | Resolución obligatoria |
|---|---|---|
| A1 | La regla de testing se llama `.agent/rules/testing-and-tdd.md` (no `tdd-and-testing.md`). | Se usa el archivo existente. No renombrar. |
| A2 | El contexto de dominio está en `docs/domain-context.md` (no `docs/DOMAIN_CONTEXT.md`). | Se usa el archivo existente. No renombrar. |
| A3 | `oxlint.json` tiene `"@typescript-eslint/no-explicit-any": "off"`, contradiciendo la regla "Prohibido `any`". | Fase 0 lo cambia a `"error"`. |
| A4 | `jest.config.ts` y `test/jest-e2e.json` usan `ts-jest`; la regla exige `@swc/jest`. | Fase 0 los reemplaza por configs `.js` con `@swc/jest` y desinstala `ts-jest`. |
| A5 | `.github/workflows/ci.yml` fija `pnpm` v9 mientras `pnpm-workspace.yaml` usa `allowBuilds` (pnpm ≥ 10). `argon2` y `@swc/core` necesitan build nativo. | Fase 0 añade `"packageManager"` a `package.json` con la versión local de pnpm, elimina `version: 9` del workflow (la action la lee de `packageManager`) y agrega `argon2` y `@swc/core` a `allowBuilds`. |
| A6 | El CI ejecuta `pnpm migration:run`, `pnpm test:int`, `pnpm test:e2e` que aún no existen en `package.json`. | Fase 0 crea esos scripts con los nombres exactos. |
| A7 | El MER define columnas `TIMESTAMP`. Los registros offline provienen de dispositivos en distintas zonas horarias. | Toda columna `TIMESTAMP` del MER se implementa como `TIMESTAMPTZ`. `DATE` se mantiene `DATE`. |
| A8 | `training.training_sessions.track_id` referencia `timetrials.tracks`, pero `timetrials` se construye en la Fase 4. | La FK `fk_training_sessions_track` se agrega en una migración de la Fase 4 (`AddTrainingSessionTrackFk`). |
| A9 | La FK compuesta `(cycle_id, organization_id)` con `MATCH SIMPLE` **no se evalúa** cuando `organization_id IS NULL` (sesión autónoma). | Se agrega además la FK simple `fk_training_sessions_cycle (cycle_id)` y la regla de aplicación `CYCLE_SCOPE_MISMATCH` (ver Fase 3). |

---

## §B. Decisiones de diseño (ADR-lite)

Estas decisiones cierran ambigüedades. El implementador **no** debe reinterpretarlas.

| ID | Decisión | Motivo |
|---|---|---|
| D1 | **Modelos de dominio puros** (`domain/entities/*.entity.ts`, sin decoradores) + **entidades ORM** en `infrastructure/persistence/entities/*.orm-entity.ts` + **mappers**. | Cumple "domain sin dependencias de framework" y "infrastructure: repositorios y mappers". |
| D2 | **Sin path aliases.** Imports relativos. Un módulo solo puede importar de otro módulo a través de su barrel `src/modules/<modulo>/index.ts`. Lo verifica `test/architecture/module-boundaries.spec.ts`. | Evita configurar alias en `tsc`, `nest build`, SWC y TypeORM CLI. |
| D3 | Enums en DB como `VARCHAR + CHECK (col IN (...))`, no `CREATE TYPE`. | Evolución de enums con migraciones simples y reversibles. |
| D4 | Refresh token **stateless** (JWT firmado con `JWT_REFRESH_SECRET`, claim `typ: "refresh"`, TTL 7 días) en cookie `refresh_token`, **rotado** en cada `/auth/refresh`. No se crea tabla de refresh tokens (el MER no la define). Logout = borrar cookie. | Respeta el MER. La revocación inmediata se logra porque `JwtStrategy` consulta `users.is_active` y los roles **nunca** viajan en el token. |
| D5 | Los **roles NO se incluyen en el JWT**. `OrgRoleGuard` consulta membresías activas en cada request. | "Revocar corta el acceso inmediatamente" (domain-context §3). |
| D6 | **Jerarquía `SELECTION > CLUB` (lectura de datos con `visibility = ORGANIZATION`)**: un staff (`COACH`/`PRESIDENT` activo) de una org `O` donde el atleta es `ATHLETE` activo puede leer: si `O.type = SELECTION` → registros de **cualquier origen**; si `O.type = CLUB` → solo registros cuyo origen (`training_sessions.organization_id`) es `O` o `NULL` (autónomo). `PRIVATE` solo lo lee el dueño. | Traducción determinista de la matriz RBAC (domain-context §3). |
| D7 | **Origen de los datos físicos** (`one_rm_records`, `body_measurements`): no tienen `visibility` ni org; se tratan como `{ visibility: ORGANIZATION, originOrganizationId: null }`. | El MER no define visibilidad para `physical`. |
| D8 | **Invitaciones**: el token plano (32 bytes `base64url`) se devuelve **una sola vez** en la respuesta de creación; en DB se guarda su `sha256` hex en `invitations.token`. No hay envío de email en el MVP (se publica el evento `iam.invitation.created` como punto de extensión). TTL por defecto 7 días (`INVITATION_TTL_DAYS`). | Seguridad + alcance del MVP. |
| D9 | Al aceptar una invitación con `target_role = ATHLETE`, si el usuario no tiene `athlete_profile`, se crea uno vacío en la misma transacción. | Evita fricción; `user_id NOT NULL UNIQUE` se mantiene. |
| D10 | Al crear una sesión de organización se crean filas `session_attendances` con `rsvp_status = PENDING` para todos los `ATHLETE` activos de la organización. | Habilita el flujo RSVP en 2 pasos. |
| D11 | `bike_snapshot` lo construye el **servidor** en el momento de la sincronización a partir de `bike_setups` (vía `EquipmentFacade`) + presiones del día enviadas por el cliente. Si la ronda no trae `bikeSetupId`, se usa la bici primaria activa del atleta; si no existe, la ronda se rechaza con `BIKE_SETUP_REQUIRED` (sin abortar el lote). | `bike_snapshot` es `NOT NULL`; evita confiar en gearing calculado por el cliente. |
| D12 | Inmutabilidad de `time_trial_rounds` garantizada **en DB** por trigger: solo `is_valid` e `invalidation_reason` pueden cambiar; `DELETE` prohibido. | "Modificar una bici jamás altera estadísticas históricas" + auditoría. |
| D13 | Sincronización offline: estructura inválida (DTO) → `400` para todo el lote; reglas de negocio/permiso → rechazo **por ítem** (`REJECTED` + `errorCode`) con `200`. Una transacción por bloque, un `SAVEPOINT` por ronda. | Idempotencia sin abortar lotes completos (domain-context §5). |
| D14 | Tasa de asistencia = `PRESENT / (PRESENT + ABSENT) × 100` (2 decimales); `INJURED` y `EXCUSED` no penalizan; `null` si el denominador es 0. | Métrica determinista para dashboards. |
| D15 | Seeds van **dentro de migraciones versionadas** con UUIDs fijos. | El CI solo ejecuta `migration:run`; seeds reproducibles. |
| D16 | Valores de `tire_specs` derivados por fórmula ETRTO: `diámetro_mm = BSD + 2 × ancho_mm` (BSD 406 para 20", 507 para 24"), `circunferencia = π × diámetro_mm`. Los mismos valores por medida para todas las marcas. | No se dispone de mediciones de rollout reales; reemplazables por migración futura. |
| D17 | Las 4 pistas seed se cargan con `length_meters` y `surface_type` en `NULL` (no se inventan datos). | Exactitud de datos. |
| D18 | El evento `timetrials.round.recorded` se publica en el MVP **sin consumidores obligatorios** (punto de extensión para notificaciones/caché). | Evita inventar reglas de negocio no documentadas. |

---

## §C. Convenciones globales (aplican a TODAS las fases)

### C.1 Protocolo TDD por tarea (obligatorio)

Para **cada** tarea `Tn.m`:

1. **RED** — Crear el `.spec.ts` / `.int-spec.ts` indicado con TODA su matriz. Ejecutar `pnpm test -- <ruta-del-spec>` (o `pnpm test:int -- <ruta>`) y confirmar que **falla** por ausencia de implementación (`Cannot find module` o aserciones fallidas).
2. **GREEN** — Crear el/los archivos de implementación indicados con el código mínimo que pase todos los casos.
3. **REFACTOR** — Limpiar (SOLID, nombres, duplicación) manteniendo verde.
4. Commit: `test(<modulo>): <tarea> red` (opcional) y `feat(<modulo>): <tarea>` (obligatorio). Un commit por tarea.

> Archivos **declarativos sin lógica** (enums, interfaces, `*.orm-entity.ts`, `*.module.ts`, `index.ts`, DTOs de request) pueden crearse dentro de la tarea que los usa, sin spec propio. Los DTOs con validaciones relevantes tienen spec propio cuando la tarea lo indica.

### C.2 Estructura estándar de un módulo

```
src/modules/<modulo>/
├── index.ts                         # Barrel PÚBLICO: Module, Facade, tipos de Facade, enums/decoradores públicos, eventos
├── <modulo>.module.ts               # @Module({ exports: [<Modulo>Facade] })  ← ÚNICO export
├── domain/
│   ├── entities/<x>.entity.ts       # Modelo puro: constructor privado, static create(), static restore(), métodos de negocio
│   ├── enums/<x>.enum.ts
│   ├── errors/<modulo>.errors.ts    # Fábricas de errores con código estable
│   ├── events/<x>.event.ts          # Payloads de eventos de dominio (públicos vía index.ts)
│   ├── repositories/<x>.repository.interface.ts   # Interface + Symbol token
│   └── services/<x>.service.ts      # Servicios/Políticas puras (sin Nest, sin TypeORM)
├── application/
│   ├── <modulo>.facade.ts
│   ├── <modulo>.facade.types.ts
│   ├── services/<x>.service.ts      # Casos de uso (dependen de interfaces vía tokens)
│   └── views/<x>.view.ts            # Tipos de salida de casos de uso
├── infrastructure/
│   └── persistence/
│       ├── entities/<x>.orm-entity.ts + index.ts   # export const <MODULO>_ORM_ENTITIES = [...]
│       ├── mappers/<x>.mapper.ts                   # static toDomain(orm) / toOrm(domain)
│       └── repositories/typeorm-<x>.repository.ts
├── presentation/
│   ├── controllers/<x>.controller.ts
│   └── dto/<x>.dto.ts | <x>.response.dto.ts
└── testing/                         # Fixtures/builders SOLO para specs (excluido de build y coverage)
```

### C.3 Reglas de código

1. **Cero `any`** (lint `error` + `module-boundaries.spec.ts`). Usar `unknown` + narrowing.
2. **Imports cross-módulo** solo vía `../../<otro-modulo>` (resuelve `index.ts`) o `../../<otro-modulo>/index`. Prohibido `../../<otro>/domain|application|infrastructure|presentation/...`.
3. `domain/` no importa `@nestjs/*`, `typeorm`, `express`, `class-validator`, `class-transformer`, ni carpetas `application|infrastructure|presentation`.
4. `application/` no importa `infrastructure/` (excepto el `*.module.ts` que cablea providers). Además, toda `XxxFacade` (`*.facade.ts`) actúa exclusivamente como punto de entrada público que delega en Application Services (`application/services/*.service.ts`); tiene **prohibido** inyectar o importar repositorios, entidades de dominio o servicios de dominio directamente (`ARCH-09`).
5. Entidades ORM: referencias cross-contexto como **columna UUID escalar** (`@Column({ name: 'athlete_id', type: 'uuid' })`), nunca `@ManyToOne` hacia entidades de otro módulo. Toda propiedad de relación intra-módulo se tipa con `Relation<X>` (de `typeorm`) para evitar TDZ con SWC.
6. Nombres de columnas explícitos en snake_case: `@Column({ name: 'first_name' })`. Sin `NamingStrategy`.
7. Columnas `NUMERIC` usan `NumericTransformer` (`src/shared/infrastructure/typeorm/numeric.transformer.ts`) → `number | null` en TS.
8. **Repositorios:** interface en `domain/repositories/<x>.repository.interface.ts`:
   ```ts
   export const USER_REPOSITORY = Symbol('USER_REPOSITORY');
   export interface UserRepository { /* firmas */ }
   ```
   Implementación `TypeOrm<X>Repository` obtiene el `EntityManager` vía `TransactionalEntityManager.getManager()` (transparente a transacciones).
9. **Transacciones:** `UnitOfWork.run(async () => {...})` (token `UNIT_OF_WORK`). Llamada anidada ⇒ `SAVEPOINT`.
10. **Eventos de dominio:** `EventEmitter2.emitAsync(EVENT_NAME, payload)` **después** de que `unitOfWork.run()` resuelva (nunca dentro de la transacción).
11. **Tiempo:** nunca `new Date()` en dominio/aplicación. Inyectar `Clock` (token `CLOCK`). En specs: `FixedClock` en `2026-01-15T12:00:00.000Z`.
12. **IDs:** generados en `create()` de dominio con `randomUUID()` de `node:crypto`, excepto `time_trial_blocks.id` y `time_trial_rounds.id` (los provee el cliente).
13. **Errores de dominio:** nunca lanzar `HttpException` desde `domain/` ni `application/`. Usar fábricas de `domain/errors/<modulo>.errors.ts` que retornan subclases de `DomainError` (§C.5).
14. Controllers: sin lógica; validan con DTOs, delegan al servicio, mapean `View → ResponseDto` con `ResponseDto.from(view)`. Decorar con `@ApiTags`, `@ApiBearerAuth`, `@ApiOkResponse/@ApiCreatedResponse`, `@ApiResponse` de errores.
15. Rutas bajo prefijo global `api/v1`. Paginación estándar: query `limit` (1..100, default 20), `offset` (≥0, default 0); respuesta `{ items, total, limit, offset }` (`Paginated<T>` en `src/shared/application/paginated.ts`).
16. UUIDs en DTOs: `@IsUUID('all')`. Fechas solo-día: `@Matches(/^\d{4}-\d{2}-\d{2}$/)` + `@IsDateString({ strict: true })`. Timestamps: `@IsISO8601({ strict: true })`.

### C.4 Contrato HTTP de error (único para toda la API)

```ts
// src/shared/presentation/errors/error-response.ts
export interface ErrorResponseBody {
  statusCode: number;           // 400 | 401 | 403 | 404 | 409 | 410 | 422 | 429 | 500 | 503
  error: string;                // Reason phrase: 'Bad Request', 'Conflict', ...
  code: string;                 // Código estable SCREAMING_SNAKE_CASE (p.ej. 'EMAIL_ALREADY_REGISTERED')
  message: string;
  details?: Record<string, unknown> | Array<Record<string, unknown>>;
  correlationId: string;
  timestamp: string;            // ISO-8601 (Clock)
  path: string;
}
```

### C.5 Jerarquía de errores de dominio

```ts
// src/shared/domain/errors/domain-error.ts
export abstract class DomainError extends Error {
  protected constructor(public readonly code: string, message: string, public readonly details?: Record<string, unknown>) {}
}
export class ValidationDomainError   extends DomainError {} // → 422
export class BusinessRuleViolationError extends DomainError {} // → 422
export class NotFoundError           extends DomainError {} // → 404
export class ConflictError           extends DomainError {} // → 409
export class ForbiddenError          extends DomainError {} // → 403
export class UnauthorizedError       extends DomainError {} // → 401
export class GoneError               extends DomainError {} // → 410
```
(Las subclases exponen constructor público `(code, message, details?)`.)

### C.6 Convenciones de tests

- Nombres: `describe('<Clase>')` → `describe('<método>()')` → `it('should <resultado> when <condición>')`. Patrón AAA.
- IDs de casos en las matrices (`IAM-AUTH-01`) se incluyen como prefijo del `it(...)`: `it('[IAM-AUTH-01] should ...')`. Trazabilidad obligatoria.
- Mocks: `jest.Mocked<Interface>` construidos a mano en el spec o en `src/modules/<m>/testing/`. Prohibido mockear el módulo bajo prueba.
- Unit tests nunca tocan red ni DB. Int tests usan la DB `postgres-test` (puerto `5434` local, `5432` en CI).
- Leyenda de matrices: **H** = Happy path · **E** = Edge case · **N** = Negativo / RBAC / payload inválido.

### C.7 Infraestructura de tests de integración / E2E

- `test/setup/load-env.ts` (`setupFiles`): si existe `.env.test`, `process.loadEnvFile('.env.test')` (no sobrescribe variables ya definidas → el CI manda).
- `test/setup/global-setup.ts` (`globalSetup`): conecta con `createTestDataSource()`, ejecuta `DROP SCHEMA IF EXISTS physical, timetrials, training, equipment, iam CASCADE; DROP TABLE IF EXISTS public.typeorm_migrations;` y luego `dataSource.runMigrations()`. Cierra la conexión.
- `test/utils/test-data-source.ts`: `createTestDataSource()` → `DataSource` con `ALL_MIGRATIONS` (array explícito) y la concatenación de los arrays `<MODULO>_ORM_ENTITIES` disponibles. Nunca globs.
- `test/utils/db-cleaner.ts`: `cleanDatabase(ds)` en `beforeEach`. **Nunca `TRUNCATE ... CASCADE`** (borraría seeds referenciados). Orden final (cada fase agrega sus líneas en la posición indicada):
  ```sql
  TRUNCATE TABLE timetrials.time_trial_rounds;                    -- F4 (TRUNCATE no dispara el trigger de DELETE por fila)
  DELETE FROM timetrials.time_trial_blocks;                       -- F4
  DELETE FROM physical.one_rm_records;                            -- F5
  DELETE FROM physical.body_measurements;                         -- F5
  DELETE FROM physical.exercises WHERE is_system_default = false; -- F5
  DELETE FROM training.session_attendances;                       -- F3
  DELETE FROM training.training_sessions;                         -- F3
  DELETE FROM training.training_cycles;                           -- F3
  DELETE FROM timetrials.test_types WHERE is_system_default = false; -- F4
  DELETE FROM timetrials.tracks WHERE created_by IS NOT NULL;     -- F4
  DELETE FROM equipment.bike_setups;                              -- F2
  DELETE FROM iam.invitations;                                    -- F1
  DELETE FROM iam.organization_memberships;                       -- F1
  DELETE FROM iam.organizations;                                  -- F1
  DELETE FROM iam.athlete_profiles;                               -- F1
  DELETE FROM iam.users;                                          -- F1
  ```
- `test/utils/create-test-app.ts`: `createTestApp()` → `Test.createTestingModule({ imports: [AppModule] }).compile()`, `app = moduleRef.createNestApplication()`, `configureApp(app)`, `await app.init()`.
- `test/factories/sql.factories.ts`: funciones `insertX(ds, overrides?)` vía SQL parametrizado (cada fase añade las suyas) para preparar datos rápido en int/e2e.

### C.8 Comandos canónicos (definidos en Fase 0)

| Comando | Acción |
|---|---|
| `pnpm db:up` | `docker compose up -d --wait postgres-dev postgres-test` |
| `pnpm db:down` | `docker compose down` |
| `pnpm lint` | `oxlint src/ test/` |
| `pnpm typecheck` | `tsc --noEmit -p tsconfig.json` (equivale a `pnpm exec tsc --noEmit`) |
| `pnpm test` | Unit tests (`jest -c jest.config.js`) |
| `pnpm test:cov` | Unit tests + coverage con umbrales ≥ 90% |
| `pnpm test:int` | `jest -c test/jest-int.config.js --runInBand --coverage` |
| `pnpm test:e2e` | `jest -c test/jest-e2e.config.js --runInBand` |
| `pnpm migration:run` | `nest build && typeorm migration:run -d dist/database/data-source.js` |
| `pnpm migration:revert` | `nest build && typeorm migration:revert -d dist/database/data-source.js` |
| `pnpm migration:show` | `nest build && typeorm migration:show -d dist/database/data-source.js` |
| `pnpm build` | `nest build` |

Ejecutar migraciones contra la DB de test: `NODE_ENV=test pnpm migration:run` (el data source carga `.env.test` cuando `NODE_ENV=test`).

### C.9 Definition of Done GENÉRICO (se repite al final de cada fase con sus particularidades)

```bash
pnpm db:up
pnpm lint                         # 0 errores, 0 warnings nuevos
pnpm typecheck                    # 0 errores
pnpm test:cov                     # 100% verde; global y por módulo ≥ 90% (statements, branches, functions, lines)
NODE_ENV=test pnpm migration:run  # sin errores
pnpm test:int                     # 100% verde; coverage de repositorios ≥ 90%
pnpm test:e2e                     # 100% verde
# Reversibilidad: revertir N veces (N = migraciones de la fase) y volver a aplicar
NODE_ENV=test pnpm migration:revert   # × N
NODE_ENV=test pnpm migration:run
pnpm build                        # compilación limpia
```
Además: workflow `.agent/workflows/arch-audit.md` en verde. **No se avanza de fase con un solo comando en rojo.**

---

## Fase 0 — Bootstrap e Infraestructura Base

### 0.1 Objetivo
Dejar un esqueleto NestJS ejecutable con configuración validada por Zod, PostgreSQL dev/test en Docker, pipeline transversal (filtros, pipe, interceptor, middleware), Swagger, health check, TypeORM con migraciones, `UnitOfWork`, Jest/SWC con umbral ≥ 90% y test de arquitectura.

### 0.2 Dependencias (comandos exactos)

```bash
pnpm add @nestjs/config @nestjs/typeorm typeorm pg @nestjs/swagger @nestjs/event-emitter @nestjs/throttler \
  @nestjs/passport passport passport-jwt @nestjs/jwt cookie-parser argon2 \
  class-validator class-transformer zod nestjs-pino pino-http helmet
pnpm add -D @swc/core @swc/jest @types/passport-jwt @types/cookie-parser pino-pretty
pnpm remove ts-jest
```
> Verificar que cada paquete `@nestjs/*` declare `peerDependencies` compatibles con `@nestjs/common@^12`. Si alguno no es compatible, **DETENTE** y reporta (no forzar con `--force`).

`pnpm-workspace.yaml`:
```yaml
allowBuilds:
  '@parcel/watcher': true
  '@swc/core': true
  argon2: true
```

### 0.3 Migraciones y Seeds

| Archivo | Clase | `up` | `down` |
|---|---|---|---|
| `src/database/migrations/1765000000000-CreateSchemas.ts` | `CreateSchemas1765000000000` | `CREATE SCHEMA IF NOT EXISTS iam; ... equipment; ... training; ... timetrials; ... physical;` | `DROP SCHEMA IF EXISTS physical RESTRICT; ... timetrials; ... training; ... equipment; ... iam;` (orden inverso) |

`src/database/migrations/index.ts`: `export const ALL_MIGRATIONS = [CreateSchemas1765000000000];` (cada fase agrega sus clases **en orden**).

`src/database/data-source.ts` (CLI): carga `.env.test` si `NODE_ENV=test`, si no `.env` (solo si el archivo existe, con `process.loadEnvFile`), valida con `parseEnv(process.env)`, y exporta `default new DataSource({ type: 'postgres', ..., entities: [], migrations: ALL_MIGRATIONS, migrationsTableName: 'typeorm_migrations', synchronize: false })`.

### 0.4 Archivos a crear / modificar

```
docker-compose.yml
.env.example
.env.test                                  # Se versiona (solo credenciales locales de Docker)
.gitignore                                 # (mod) mantener .env ignorado; NO ignorar .env.test
oxlint.json                                # (mod) no-explicit-any: "error"
package.json                               # (mod) scripts §C.8 + "packageManager"
pnpm-workspace.yaml                        # (mod)
tsconfig.json                              # (mod) "include": ["src", "test"]
tsconfig.build.json                        # (mod) exclude también "src/**/testing/**"
jest.config.js                             # (nuevo; se elimina jest.config.ts)
test/jest-int.config.js                    # (nuevo)
test/jest-e2e.config.js                    # (nuevo; se elimina test/jest-e2e.json)
.github/workflows/ci.yml                   # (mod) quitar `version: 9`
src/main.ts                                # (mod)
src/app.module.ts                          # (mod)
src/app.controller.ts, src/app.service.ts, src/app.controller.spec.ts, test/app.e2e-spec.ts   # (ELIMINAR)
src/bootstrap/configure-app.ts + configure-app.spec.ts
src/bootstrap/swagger.ts + swagger.spec.ts
src/config/env.schema.ts + env.schema.spec.ts
src/config/app-config.service.ts + app-config.service.spec.ts
src/config/config.module.ts               # AppConfigModule (@Global) → provee AppConfigService
src/database/typeorm-options.factory.ts + typeorm-options.factory.spec.ts
src/database/data-source.ts
src/database/migrations/index.ts
src/database/migrations/1765000000000-CreateSchemas.ts
src/shared/domain/errors/domain-error.ts + domain-error.spec.ts
src/shared/domain/clock.ts                 # interface Clock { now(): Date } + CLOCK token + SystemClock
src/shared/domain/rounding.ts + rounding.spec.ts
src/shared/domain/visibility.enum.ts       # enum Visibility { ORGANIZATION='ORGANIZATION', PRIVATE='PRIVATE' }
src/shared/application/unit-of-work.port.ts   # UNIT_OF_WORK + interface UnitOfWork
src/shared/application/paginated.ts
src/shared/infrastructure/typeorm/numeric.transformer.ts + numeric.transformer.spec.ts
src/shared/infrastructure/typeorm/transactional-entity-manager.ts + transactional-entity-manager.spec.ts
src/shared/infrastructure/typeorm/typeorm-unit-of-work.ts + typeorm-unit-of-work.spec.ts
src/shared/infrastructure/shared-infrastructure.module.ts   # @Global: CLOCK, UNIT_OF_WORK, TransactionalEntityManager
src/shared/presentation/correlation/correlation-id.ts + correlation-id.spec.ts      # resolveCorrelationId()
src/shared/presentation/middleware/correlation-id.middleware.ts + .spec.ts
src/shared/presentation/errors/error-response.ts + error-response.spec.ts          # buildErrorResponse()
src/shared/presentation/filters/global-exception.filter.ts + .spec.ts
src/shared/presentation/filters/typeorm-exception.filter.ts + .spec.ts
src/shared/presentation/pipes/validation.pipe.factory.ts + .spec.ts
src/shared/presentation/interceptors/logging.interceptor.ts + .spec.ts
src/shared/presentation/decorators/public.decorator.ts                               # IS_PUBLIC_KEY + @Public()
src/shared/presentation/dto/pagination-query.dto.ts + .spec.ts
src/shared/presentation/throttling/auth-throttle.ts + auth-throttle.spec.ts          # @AuthThrottle() + shouldSkipAuthThrottle()
src/shared/health/health.controller.ts + health.controller.spec.ts
src/shared/health/health.module.ts
src/shared/testing/fixed-clock.ts
src/shared/testing/passthrough-unit-of-work.ts
test/setup/load-env.ts
test/setup/global-setup.ts
test/utils/test-data-source.ts
test/utils/db-cleaner.ts
test/utils/create-test-app.ts
test/factories/sql.factories.ts            # vacío con export {} (se llena desde F1)
test/architecture/module-boundaries.spec.ts
test/integration/database/schemas.int-spec.ts
test/integration/shared/typeorm-unit-of-work.int-spec.ts
test/e2e/app/app-bootstrap.e2e-spec.ts
```

#### `docker-compose.yml` (especificación exacta)

| Servicio | Imagen | Puerto host | DB / usuario / password | Extras |
|---|---|---|---|---|
| `postgres-dev` | `postgres:16-alpine` | `5432:5432` | `bmx_racing_dev` / `bmx_dev` / `bmx_dev_password` | volumen `pgdata-dev`, healthcheck `pg_isready -U bmx_dev` (10s/5s/5) |
| `postgres-test` | `postgres:16-alpine` | `5434:5432` | `bmx_racing_test` / `bmx_test` / `bmx_test_password` (= CI) | `tmpfs: /var/lib/postgresql/data`, mismo healthcheck |

#### Variables de entorno (`src/config/env.schema.ts`, Zod)

| Variable | Tipo / Regla | Default |
|---|---|---|
| `NODE_ENV` | `enum(development, test, production)` | `development` |
| `PORT` | int 1..65535 (coerce) | `3000` |
| `DATABASE_HOST` | string min 1 | — (requerida) |
| `DATABASE_PORT` | int (coerce) | `5432` |
| `DATABASE_USER` / `DATABASE_PASSWORD` / `DATABASE_NAME` | string min 1 | — (requeridas) |
| `DATABASE_LOGGING` | `enum('true','false')` → boolean (**no usar `z.coerce.boolean`**) | `false` |
| `JWT_SECRET` | string min 32 | — |
| `JWT_REFRESH_SECRET` | string min 32, **distinto** de `JWT_SECRET` (`superRefine`) | — |
| `JWT_ACCESS_TTL_SECONDS` | int > 0 | `900` |
| `JWT_REFRESH_TTL_SECONDS` | int > 0 | `604800` |
| `COOKIE_SECURE` | `enum('true','false')` → boolean; **debe ser `true` si `NODE_ENV=production`** | `false` |
| `CORS_ORIGINS` | string CSV → `string[]` de URLs | `http://localhost:5173` |
| `THROTTLE_TTL_MS` / `THROTTLE_LIMIT` | int > 0 | `60000` / `100` |
| `AUTH_THROTTLE_LIMIT` | int > 0 | `5` |
| `LOG_LEVEL` | `enum(fatal,error,warn,info,debug,trace,silent)` | `info` |
| `INVITATION_TTL_DAYS` | int 1..30 | `7` |
| `SWAGGER_ENABLED` | `enum('true','false')` → boolean | `true` (en `production` default `false`) |

`.env.test`: valores de `postgres-test` (host `localhost`, puerto `5434`), secretos de ≥ 32 chars, `LOG_LEVEL=silent`, `AUTH_THROTTLE_LIMIT=1000`, `THROTTLE_LIMIT=10000`.

#### `jest.config.js` (unit)

- `rootDir: '.'`, `roots: ['<rootDir>/src', '<rootDir>/test/architecture']`, `testRegex: '.*\\.spec\\.ts$'` (no captura `.int-spec.ts` ni `.e2e-spec.ts`).
- `transform: { '^.+\\.ts$': ['@swc/jest', { jsc: { parser: { syntax: 'typescript', decorators: true }, transform: { legacyDecorator: true, decoratorMetadata: true }, target: 'es2023', keepClassNames: true }, module: { type: 'commonjs' } }] }`.
- `collectCoverageFrom: ['src/**/*.ts', '!src/main.ts', '!src/**/*.module.ts', '!src/**/index.ts', '!src/database/migrations/**', '!src/database/data-source.ts', '!src/**/testing/**', '!src/**/*.orm-entity.ts', '!src/**/*.repository.interface.ts', '!src/**/infrastructure/persistence/repositories/**', '!src/**/infrastructure/queries/**']`.
- `coverageThreshold: { global: { statements: 90, branches: 90, functions: 90, lines: 90 } }`. **Cada fase agrega** la entrada por módulo `'./src/modules/<modulo>/': { statements: 90, branches: 90, functions: 90, lines: 90 }` (no antes: Jest falla si la ruta no tiene archivos).

#### `test/jest-int.config.js` / `test/jest-e2e.config.js`

- Mismo `transform`. `rootDir: '..'`. `setupFiles: ['<rootDir>/test/setup/load-env.ts']`, `globalSetup: '<rootDir>/test/setup/global-setup.ts'`, `testTimeout: 30000`.
- Int: `roots: ['<rootDir>/test/integration']`, `testRegex: '\\.int-spec\\.ts$'`, `collectCoverageFrom: ['src/**/infrastructure/persistence/repositories/**/*.ts', 'src/**/infrastructure/queries/**/*.ts', 'src/shared/infrastructure/typeorm/**/*.ts']`, `coverageThreshold.global` = 90 en las 4 métricas.
- E2E: `roots: ['<rootDir>/test/e2e']`, `testRegex: '\\.e2e-spec\\.ts$'`, sin coverage.

#### `configureApp(app)` (orden exacto)
1. `app.setGlobalPrefix('api/v1')`.
2. `app.use(helmet())`, `app.use(cookieParser())`.
3. `app.enableCors({ origin: config.corsOrigins, credentials: true })`.
4. `app.useGlobalPipes(createValidationPipe())`.
5. `app.useGlobalFilters(new GlobalExceptionFilter(clock, logger), new TypeOrmExceptionFilter(clock, logger))` — Nest evalúa los filtros globales en orden inverso: el `TypeOrmExceptionFilter` (específico) atiende primero. Lo verifica `configure-app.spec.ts`.
6. `app.useGlobalInterceptors(new ClassSerializerInterceptor(app.get(Reflector)), app.get(LoggingInterceptor))`.
7. `app.useLogger(app.get(Logger))` (nestjs-pino).
8. Si `SWAGGER_ENABLED` → `setupSwagger(app)` en `api/docs` (JSON en `api/docs-json`).
9. `app.enableShutdownHooks()`.

`AppModule` importa: `AppConfigModule`, `ConfigModule.forRoot({ isGlobal: true, validate: parseEnv, envFilePath: process.env.NODE_ENV === 'test' ? '.env.test' : '.env' })` (las variables ya presentes en `process.env` tienen prioridad sobre el archivo, por lo que el CI no necesita `.env`), `LoggerModule.forRootAsync` (pino: `level`, `genReqId` usando `resolveCorrelationId` y asignando `req.correlationId` + header `x-correlation-id`, `redact: ['req.headers.authorization', 'req.headers.cookie', 'req.body.password', 'res.headers["set-cookie"]']`, `pino-pretty` solo en development), `TypeOrmModule.forRootAsync({ useFactory: buildTypeOrmOptions })`, `EventEmitterModule.forRoot({ wildcard: false, delimiter: '.' })`, `ThrottlerModule.forRootAsync` (throttlers `default` y `auth` — ver T0.13), `SharedInfrastructureModule`, `HealthModule`. Providers: `{ provide: APP_GUARD, useClass: ThrottlerGuard }`, `LoggingInterceptor`. `configure(consumer)`: `consumer.apply(CorrelationIdMiddleware).forRoutes('*')`.

### 0.5 Contratos del Shared Kernel

```ts
// src/shared/domain/clock.ts
export const CLOCK = Symbol('CLOCK');
export interface Clock { now(): Date; }

// src/shared/application/unit-of-work.port.ts
export const UNIT_OF_WORK = Symbol('UNIT_OF_WORK');
export interface UnitOfWork { run<T>(work: () => Promise<T>): Promise<T>; }   // anidado ⇒ SAVEPOINT

// src/shared/application/paginated.ts
export interface Paginated<T> { items: T[]; total: number; limit: number; offset: number; }

// src/shared/domain/rounding.ts
export function roundTo(value: number, decimals: number): number; // Math.round((value + Number.EPSILON) * 10^d) / 10^d

// src/shared/presentation/correlation/correlation-id.ts
export const CORRELATION_ID_HEADER = 'x-correlation-id';
export function resolveCorrelationId(headerValue: string | string[] | undefined): string;

// src/shared/presentation/pipes/validation.pipe.factory.ts
export function createValidationPipe(): ValidationPipe;   // whitelist, forbidNonWhitelisted, transform, exceptionFactory

// src/shared/presentation/throttling/auth-throttle.ts
export const AUTH_THROTTLE_KEY = 'auth-throttle';
export const AuthThrottle: () => MethodDecorator;
export function shouldSkipAuthThrottle(ctx: ExecutionContext, reflector: Reflector): boolean;
```

Eventos de dominio: ninguno en esta fase.

### 0.6 Orden TDD estricto

**T0.1 — Tooling (sin lógica)**
Instalar dependencias (§0.2), crear `jest.config.js`, `test/jest-int.config.js`, `test/jest-e2e.config.js`, `docker-compose.yml`, `.env.example`, `.env.test`, modificar `package.json`, `oxlint.json`, `tsconfig*.json`, `ci.yml`, `pnpm-workspace.yaml`; eliminar scaffolding (`app.controller*`, `app.service.ts`, `test/app.e2e-spec.ts`, `jest.config.ts`, `test/jest-e2e.json`). Verificar `pnpm db:up` (ambos contenedores `healthy`).

**T0.2 — `src/shared/domain/rounding.spec.ts` → `rounding.ts`**

| ID | Tipo | Escenario | Esperado |
|---|---|---|---|
| SH-RND-01 | H | `roundTo(4.27562, 2)` | `4.28` |
| SH-RND-02 | E | `roundTo(1.005, 2)` (error binario clásico) | `1.01` |
| SH-RND-03 | E | `roundTo(51.54625, 2)` | `51.55` |
| SH-RND-04 | E | `roundTo(0, 2)` y `roundTo(-1.234, 2)` | `0`, `-1.23` |
| SH-RND-05 | N | `decimals` negativo o no entero | lanza `RangeError` |

**T0.3 — `src/config/env.schema.spec.ts` → `env.schema.ts`** (`export const envSchema`, `export type Env`, `export function parseEnv(raw: Record<string, unknown>): Env`)

| ID | Tipo | Escenario | Esperado |
|---|---|---|---|
| CFG-01 | H | Todas las requeridas válidas | Objeto tipado con defaults aplicados (`PORT=3000`, `JWT_ACCESS_TTL_SECONDS=900`, ...) |
| CFG-02 | H | `CORS_ORIGINS='http://a.com,http://b.com'` | `['http://a.com','http://b.com']` |
| CFG-03 | E | `DATABASE_LOGGING='false'` | `false` (no `true` por coerce) |
| CFG-04 | E | `NODE_ENV=production` sin `SWAGGER_ENABLED` | `SWAGGER_ENABLED=false` |
| CFG-05 | N | Falta `DATABASE_HOST` | Lanza `Error` cuyo mensaje lista `DATABASE_HOST` |
| CFG-06 | N | `JWT_SECRET` de 31 chars | Error |
| CFG-07 | N | `JWT_REFRESH_SECRET === JWT_SECRET` | Error `JWT_REFRESH_SECRET must differ` |
| CFG-08 | N | `NODE_ENV=production` y `COOKIE_SECURE=false` | Error |
| CFG-09 | N | `PORT='abc'` / `INVITATION_TTL_DAYS=0` | Error |
| CFG-10 | N | `LOG_LEVEL='verbose'` | Error |

**T0.4 — `src/config/app-config.service.spec.ts` → `app-config.service.ts` + `config.module.ts`**
Getters tipados: `nodeEnv`, `isProduction`, `port`, `database` (objeto), `jwt` (`{ accessSecret, refreshSecret, accessTtlSeconds, refreshTtlSeconds }`), `cookieSecure`, `corsOrigins`, `throttle` (`{ ttlMs, limit, authLimit }`), `logLevel`, `invitationTtlDays`, `swaggerEnabled`.

| ID | Tipo | Escenario | Esperado |
|---|---|---|---|
| CFG-SVC-01 | H | `ConfigService` mock con env válido | Cada getter retorna el valor tipado |
| CFG-SVC-02 | E | `NODE_ENV=production` | `isProduction === true` |

**T0.5 — `src/shared/domain/errors/domain-error.spec.ts` → `domain-error.ts`**

| ID | Tipo | Escenario | Esperado |
|---|---|---|---|
| SH-ERR-01 | H | `new ConflictError('X_CODE','msg',{a:1})` | `instanceof DomainError`, `code`, `message`, `details`, `name === 'ConflictError'` |
| SH-ERR-02 | H | Cada una de las 7 subclases | `instanceof Error` y su clase concreta |
| SH-ERR-03 | E | Sin `details` | `details === undefined` |

**T0.6 — `src/shared/presentation/correlation/correlation-id.spec.ts` → `correlation-id.ts`**

| ID | Tipo | Escenario | Esperado |
|---|---|---|---|
| SH-CID-01 | H | Header UUID válido | Se reutiliza |
| SH-CID-02 | H | Header `abc-DEF-12345678` (regex `^[A-Za-z0-9-]{8,64}$`) | Se reutiliza |
| SH-CID-03 | E | Header ausente / vacío | Nuevo UUID v4 |
| SH-CID-04 | E | Header como array `['id1-xxxxxxxx','id2']` | Usa el primero si es válido |
| SH-CID-05 | N | Header con inyección (`"abc\n<script>"`, 65 chars) | Nuevo UUID (descarta el header) |

**T0.7 — `src/shared/presentation/middleware/correlation-id.middleware.spec.ts` → `correlation-id.middleware.ts`**

| ID | Tipo | Escenario | Esperado |
|---|---|---|---|
| SH-CIDM-01 | H | `req.correlationId` ya fijado por pino | No lo cambia; asegura header de respuesta igual |
| SH-CIDM-02 | H | Sin `req.correlationId` | Lo resuelve, lo asigna y setea `x-correlation-id` en la respuesta; llama `next()` una vez |

(Declarar `correlationId?: string` en `src/shared/presentation/types/express.d.ts` vía *module augmentation* de `express-serve-static-core`.)

**T0.8 — `src/shared/presentation/errors/error-response.spec.ts` → `error-response.ts`** (`buildErrorResponse({ status, code, message, details?, request, clock })`)

| ID | Tipo | Escenario | Esperado |
|---|---|---|---|
| SH-RESP-01 | H | status 409 | `error: 'Conflict'`, `timestamp` = clock ISO, `path` = `req.originalUrl`, `correlationId` = `req.correlationId` |
| SH-RESP-02 | E | Sin `details` | La clave `details` no existe en el objeto |
| SH-RESP-03 | E | `req.correlationId` indefinido | `correlationId: 'unknown'` |

**T0.9 — `src/shared/presentation/filters/global-exception.filter.spec.ts` → `global-exception.filter.ts`** (`@Catch()`)

| ID | Tipo | Escenario | Esperado |
|---|---|---|---|
| SH-GEF-01 | H | `NotFoundError('USER_NOT_FOUND')` | 404, `code: 'USER_NOT_FOUND'` |
| SH-GEF-02 | H | Mapeo de cada subclase | Validation/BusinessRule→422, Conflict→409, Forbidden→403, Unauthorized→401, Gone→410 |
| SH-GEF-03 | H | `BadRequestException({ code:'VALIDATION_FAILED', message, details })` | 400 y preserva `code`/`details` |
| SH-GEF-04 | H | `HttpException` sin `code` (p.ej. `NotFoundException` de ruta inexistente, `ThrottlerException`) | `code` derivado: 404→`NOT_FOUND`, 429→`TOO_MANY_REQUESTS`, 401→`UNAUTHORIZED`, 403→`FORBIDDEN` |
| SH-GEF-05 | E | `HttpException` con respuesta string | `message` = string |
| SH-GEF-06 | N | `new Error('boom')` | 500, `code:'INTERNAL_SERVER_ERROR'`, `message:'Internal server error'` (no filtra `boom`), log `error` con stack |
| SH-GEF-07 | N | Valor no-Error lanzado (`throw 'x'`) | 500 sin romper el filtro |
| SH-GEF-08 | E | `DomainError` con `details` | `details` presente en el body |

**T0.10 — `src/shared/presentation/filters/typeorm-exception.filter.spec.ts` → `typeorm-exception.filter.ts`** (`@Catch(QueryFailedError, EntityNotFoundError)`)

| ID | Tipo | Escenario (`driverError.code`) | Esperado |
|---|---|---|---|
| SH-TEF-01 | H | `23505` con `constraint: 'uq_users_email'` | 409 `UNIQUE_VIOLATION`, `details.constraint = 'uq_users_email'` |
| SH-TEF-02 | H | `23503` | 422 `FOREIGN_KEY_VIOLATION` + `constraint` |
| SH-TEF-03 | H | `23514` | 422 `CHECK_VIOLATION` + `constraint` |
| SH-TEF-04 | H | `23502` | 422 `NOT_NULL_VIOLATION` + `column` |
| SH-TEF-05 | H | `22P02` | 400 `INVALID_INPUT_SYNTAX` |
| SH-TEF-06 | H | `P0001` (trigger) | 409 `IMMUTABLE_RECORD` |
| SH-TEF-07 | H | `EntityNotFoundError` | 404 `NOT_FOUND` |
| SH-TEF-08 | N | Código desconocido (`40P01`) | 500 `DATABASE_ERROR`, sin SQL ni parámetros en el body; log `error` |
| SH-TEF-09 | N | Body nunca contiene `query`, `parameters` ni `detail` del driver | Verificado con `expect(body).not.toHaveProperty(...)` |

**T0.11 — `src/shared/presentation/pipes/validation.pipe.factory.spec.ts` → `validation.pipe.factory.ts`** (usar un DTO de prueba local con `@IsInt() @Min(1) n` y un anidado `@ValidateNested() @Type(...) child`)

| ID | Tipo | Escenario | Esperado |
|---|---|---|---|
| SH-VP-01 | H | Payload válido `{ n: '5' }` con `transform` | Instancia con `n === 5` |
| SH-VP-02 | N | Propiedad extra `{ n: 1, hacker: true }` | `BadRequestException`, `code:'VALIDATION_FAILED'`, `details` incluye `{ field: 'hacker' }` |
| SH-VP-03 | N | Error anidado `{ child: { x: -1 } }` | `details[].field === 'child.x'` (ruta con puntos; arrays como `items.0.x`) |
| SH-VP-04 | E | Body vacío `{}` | Lista todos los campos requeridos |

**T0.12 — `src/shared/presentation/interceptors/logging.interceptor.spec.ts` → `logging.interceptor.ts`** (inyecta `PinoLogger`)

| ID | Tipo | Escenario | Esperado |
|---|---|---|---|
| SH-LOG-01 | H | Handler OK | `logger.info` con `{ correlationId, method, path, statusCode, durationMs, userId? }` |
| SH-LOG-02 | E | Request sin usuario autenticado | `userId` ausente |
| SH-LOG-03 | N | Handler lanza `HttpException(404)` | `logger.warn` con `statusCode: 404`; el error se re-lanza intacto |
| SH-LOG-04 | N | Handler lanza `Error` | `logger.error` con `statusCode: 500`; re-lanza |
| SH-LOG-05 | E | Contexto no-HTTP | Pasa sin loguear |

**T0.13 — `src/shared/presentation/throttling/auth-throttle.spec.ts` → `auth-throttle.ts`**
Throttlers en `ThrottlerModule.forRootAsync`: `[{ name: 'default', ttl: THROTTLE_TTL_MS, limit: THROTTLE_LIMIT }, { name: 'auth', ttl: THROTTLE_TTL_MS, limit: AUTH_THROTTLE_LIMIT, skipIf: (ctx) => shouldSkipAuthThrottle(ctx, reflector) }]`.

| ID | Tipo | Escenario | Esperado |
|---|---|---|---|
| SH-THR-01 | H | Handler con `@AuthThrottle()` | `shouldSkipAuthThrottle` → `false` |
| SH-THR-02 | H | Handler sin decorador | `true` |
| SH-THR-03 | E | Decorador a nivel de clase | `false` para todos sus handlers |

**T0.14 — `src/shared/infrastructure/typeorm/numeric.transformer.spec.ts` → `numeric.transformer.ts`**

| ID | Tipo | Escenario | Esperado |
|---|---|---|---|
| SH-NUM-01 | H | `from('1554.77')` | `1554.77` |
| SH-NUM-02 | E | `from(null)` / `to(null)` | `null` |
| SH-NUM-03 | H | `to(4.5)` | `4.5` |
| SH-NUM-04 | N | `from('abc')` | lanza `TypeError` |

**T0.15 — `src/shared/infrastructure/typeorm/transactional-entity-manager.spec.ts` + `typeorm-unit-of-work.spec.ts` → implementaciones**
`TransactionalEntityManager` usa `AsyncLocalStorage<{ queryRunner: QueryRunner; depth: number }>`. `getManager()` retorna `queryRunner.manager` del contexto o `dataSource.manager`.

| ID | Tipo | Escenario | Esperado |
|---|---|---|---|
| SH-UOW-01 | H | `run(fn)` OK | `connect → startTransaction → fn → commitTransaction → release`; retorna el valor de `fn` |
| SH-UOW-02 | N | `fn` lanza | `rollbackTransaction → release`; re-lanza el mismo error |
| SH-UOW-03 | H | Dentro de `run`, `getManager()` | Retorna `queryRunner.manager` |
| SH-UOW-04 | H | Fuera de `run`, `getManager()` | Retorna `dataSource.manager` |
| SH-UOW-05 | E | `run` anidado OK | `SAVEPOINT sp_1` → `RELEASE SAVEPOINT sp_1`; un solo `commit` externo |
| SH-UOW-06 | N | `run` anidado falla | `ROLLBACK TO SAVEPOINT sp_1`, re-lanza; el externo puede continuar y commitear |
| SH-UOW-07 | E | `release` siempre se ejecuta aunque `rollback` falle | `release` llamado |

**T0.16 — `src/database/typeorm-options.factory.spec.ts` → `typeorm-options.factory.ts`** (`buildTypeOrmOptions(config: AppConfigService): TypeOrmModuleOptions`)

| ID | Tipo | Escenario | Esperado |
|---|---|---|---|
| SH-TO-01 | H | Config válida | `type:'postgres'`, credenciales, `synchronize: false`, `migrationsRun: false`, `autoLoadEntities: true`, `migrationsTableName: 'typeorm_migrations'` |
| SH-TO-02 | E | `DATABASE_LOGGING=true` | `logging: ['query','error']`; si `false` → `['error']` |
| SH-TO-03 | N | Cualquier entorno | `synchronize` **nunca** `true` (assert explícito) |

**T0.17 — `src/shared/presentation/dto/pagination-query.dto.spec.ts` → `pagination-query.dto.ts`**

| ID | Tipo | Escenario | Esperado |
|---|---|---|---|
| SH-PAG-01 | H | `{}` | `limit=20`, `offset=0` |
| SH-PAG-02 | E | `limit='100'`, `offset='0'` | Aceptado, convertidos a número |
| SH-PAG-03 | N | `limit=0`, `limit=101`, `offset=-1`, `limit='a'` | Errores de validación |

**T0.18 — `src/shared/health/health.controller.spec.ts` → `health.controller.ts` + `health.module.ts`** (`GET /health`, `@Public()`, ejecuta `SELECT 1` vía `DataSource`)

| ID | Tipo | Escenario | Esperado |
|---|---|---|---|
| SH-HC-01 | H | DB responde | `{ status: 'ok', database: 'up' }` |
| SH-HC-02 | N | `query` lanza | `ServiceUnavailableException` → 503 `{ code: 'SERVICE_UNAVAILABLE' }` |

**T0.19 — `src/bootstrap/swagger.spec.ts` → `swagger.ts`** (`setupSwagger(app)`; título `Holeshot BMX Racing API`, versión `1.0.0`, `addBearerAuth()`, `addCookieAuth('refresh_token')`)

| ID | Tipo | Escenario | Esperado |
|---|---|---|---|
| SH-SW-01 | H | App de prueba mínima | `SwaggerModule.setup` llamado con `'api/docs'` y documento con título/versión correctos |
| SH-SW-02 | H | Documento | Contiene esquemas de seguridad `bearer` y `cookie` |

**T0.20 — `src/bootstrap/configure-app.spec.ts` → `configure-app.ts`** (app Nest mínima con un controller dummy, sin DB, `supertest`)

| ID | Tipo | Escenario | Esperado |
|---|---|---|---|
| SH-APP-01 | H | `GET /api/v1/dummy` | 200; headers de Helmet (`x-content-type-options: nosniff`, sin `x-powered-by`) |
| SH-APP-02 | H | Request con `x-correlation-id: test-correlation-1` | Respuesta lo devuelve igual |
| SH-APP-03 | N | `GET /api/v1/no-existe` | 404 con `ErrorResponseBody` completo |
| SH-APP-04 | N | `POST /api/v1/dummy` con campo extra | 400 `VALIDATION_FAILED` |
| SH-APP-05 | N | Handler dummy lanza `QueryFailedError` 23505 | 409 `UNIQUE_VIOLATION` (prueba el orden de filtros) |
| SH-APP-06 | E | `SWAGGER_ENABLED=false` | `GET /api/docs-json` → 404 |

**T0.21 — `src/main.ts` / `src/app.module.ts`** (sin spec unitario: excluidos de coverage; cubiertos por E2E T0.24).

**T0.22 — `test/architecture/module-boundaries.spec.ts`** (escanea `src/**/*.ts` con `fs` + regex de `import ... from '...'` y `require(...)`)

| ID | Tipo | Regla | Esperado |
|---|---|---|---|
| ARCH-01 | N | Archivo en `src/modules/A/**` importa `src/modules/B/<subcarpeta>/**` | Falla listando archivo y línea |
| ARCH-02 | N | `src/modules/*/domain/**` importa `@nestjs/*`, `typeorm`, `express`, `class-validator`, `class-transformer` o `../application|infrastructure|presentation` | Falla |
| ARCH-03 | N | `src/modules/*/application/**` importa `../infrastructure/**` | Falla |
| ARCH-04 | N | Patrones `: any`, `as any`, `<any>`, `any[]` en `src/**` | Falla |
| ARCH-05 | N | `*.module.ts` de un módulo con `exports` distinto de `[<Modulo>Facade]` (`analytics`: sin `exports`) | Falla |
| ARCH-06 | N | Archivo no-spec importa `**/testing/**` | Falla |
| ARCH-07 | N | Uso de `synchronize: true` en `src/**` | Falla |
| ARCH-08 | H | Estado actual del repo | Pasa |

Cada regla se valida también con **fixtures en memoria** (strings de código ficticios pasados a la función `findViolations(files)`), para probar que la regla detecta violaciones (casos N) y no da falsos positivos (caso H).

### 0.7 Tests de Integración (DB real)

**T0.23 — `test/setup/*`, `test/utils/*` + `test/integration/database/schemas.int-spec.ts` + `test/integration/shared/typeorm-unit-of-work.int-spec.ts`**

| ID | Tipo | Escenario | Esperado |
|---|---|---|---|
| INT-DB-01 | H | `information_schema.schemata` | Contiene `iam, equipment, training, timetrials, physical` |
| INT-DB-02 | H | `public.typeorm_migrations` | Contiene `CreateSchemas1765000000000` |
| INT-UOW-01 | H | `run()` inserta en tabla probe `public.__uow_probe` (creada en `beforeAll`, eliminada en `afterAll`) | Fila persistida |
| INT-UOW-02 | N | `run()` inserta y lanza | 0 filas (rollback real) |
| INT-UOW-03 | E | Externo inserta A, anidado inserta B y lanza (capturado), externo commitea | Existe A, no existe B |
| INT-UOW-04 | H | Repositorio usando `getManager()` dentro de `run()` | Ve los datos no commiteados de la misma transacción |

### 0.8 Tests E2E

**T0.24 — `test/e2e/app/app-bootstrap.e2e-spec.ts`** (`createTestApp()`)

| ID | Tipo | Escenario | Esperado |
|---|---|---|---|
| E2E-APP-01 | H | `GET /api/v1/health` | 200 `{ status:'ok', database:'up' }` + header `x-correlation-id` |
| E2E-APP-02 | H | `GET /api/docs-json` | 200, `info.title === 'Holeshot BMX Racing API'` |
| E2E-APP-03 | N | `GET /api/v1/unknown` | 404 con envelope §C.4 |
| E2E-APP-04 | H | Headers de seguridad | `x-content-type-options`, `x-frame-options` presentes |

### 0.9 Definition of Done — Fase 0

```bash
pnpm db:up
pnpm lint
pnpm typecheck
pnpm test:cov                       # global ≥ 90%
NODE_ENV=test pnpm migration:run
pnpm test:int
pnpm test:e2e
NODE_ENV=test pnpm migration:revert # × 1 (CreateSchemas)
NODE_ENV=test pnpm migration:run
pnpm migration:run                  # contra postgres-dev
pnpm build
pnpm start:dev                      # manual: GET http://localhost:3000/api/v1/health → 200 y /api/docs carga; luego detener
```
Checklist: ✅ `ts-jest` eliminado · ✅ `no-explicit-any: error` · ✅ `module-boundaries.spec.ts` verde · ✅ CI con scripts existentes.

---

## Fase 1 — Módulo `iam`

### 1.1 Objetivo
Identidad (registro/login con `argon2id`), JWT de acceso (15 min) + refresh token rotado en cookie `HttpOnly`, perfiles de atleta, organizaciones (`CLUB`/`SELECTION`), membresías multi-rol, invitaciones, `JwtAuthGuard` global, `OrgRoleGuard` (roles por organización + acceso a atleta con jerarquía `SELECTION > CLUB`) e `IamFacade`.

### 1.2 Migraciones

**`src/database/migrations/1765000100000-CreateIamTables.ts`** — clase `CreateIamTables1765000100000`.

```sql
-- up
CREATE TABLE iam.users (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email          varchar(254) NOT NULL,
  password_hash  varchar(255) NOT NULL,
  first_name     varchar(100) NOT NULL,
  last_name      varchar(100) NOT NULL,
  is_active      boolean      NOT NULL DEFAULT true,
  created_at     timestamptz  NOT NULL DEFAULT now(),
  updated_at     timestamptz  NOT NULL DEFAULT now(),
  CONSTRAINT uq_users_email UNIQUE (email),
  CONSTRAINT ck_users_email_lowercase CHECK (email = lower(email)),
  CONSTRAINT ck_users_names_not_blank CHECK (length(btrim(first_name)) > 0 AND length(btrim(last_name)) > 0)
);

CREATE TABLE iam.athlete_profiles (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     uuid        NOT NULL,
  birth_date  date        NULL,
  gender      varchar(10) NULL,
  category    varchar(50) NULL,
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_athlete_profiles_user UNIQUE (user_id),
  CONSTRAINT fk_athlete_profiles_user FOREIGN KEY (user_id) REFERENCES iam.users(id) ON DELETE RESTRICT,
  CONSTRAINT ck_athlete_profiles_gender CHECK (gender IS NULL OR gender IN ('MALE','FEMALE','OTHER')),
  CONSTRAINT ck_athlete_profiles_birth_date CHECK (birth_date IS NULL OR birth_date >= DATE '1900-01-01')
);

CREATE TABLE iam.organizations (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name        varchar(120) NOT NULL,
  type        varchar(10)  NOT NULL,
  city        varchar(100) NULL,
  is_active   boolean      NOT NULL DEFAULT true,
  created_by  uuid         NOT NULL,
  created_at  timestamptz  NOT NULL DEFAULT now(),
  CONSTRAINT fk_organizations_created_by FOREIGN KEY (created_by) REFERENCES iam.users(id) ON DELETE RESTRICT,
  CONSTRAINT ck_organizations_type CHECK (type IN ('CLUB','SELECTION')),
  CONSTRAINT ck_organizations_name_not_blank CHECK (length(btrim(name)) >= 2)
);
CREATE INDEX ix_organizations_created_by ON iam.organizations (created_by);

CREATE TABLE iam.organization_memberships (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id          uuid        NOT NULL,
  organization_id  uuid        NOT NULL,
  role             varchar(10) NOT NULL,
  status           varchar(10) NOT NULL DEFAULT 'ACTIVE',
  joined_at        timestamptz NOT NULL DEFAULT now(),
  updated_by       uuid        NULL,
  CONSTRAINT uq_memberships_user_org_role UNIQUE (user_id, organization_id, role),
  CONSTRAINT fk_memberships_user FOREIGN KEY (user_id) REFERENCES iam.users(id) ON DELETE RESTRICT,
  CONSTRAINT fk_memberships_organization FOREIGN KEY (organization_id) REFERENCES iam.organizations(id) ON DELETE RESTRICT,
  CONSTRAINT fk_memberships_updated_by FOREIGN KEY (updated_by) REFERENCES iam.users(id) ON DELETE RESTRICT,
  CONSTRAINT ck_memberships_role CHECK (role IN ('ATHLETE','COACH','PRESIDENT')),
  CONSTRAINT ck_memberships_status CHECK (status IN ('ACTIVE','REVOKED','LEFT'))
);
CREATE INDEX ix_memberships_org_role_status ON iam.organization_memberships (organization_id, role, status);
CREATE INDEX ix_memberships_user_status ON iam.organization_memberships (user_id, status);

CREATE TABLE iam.invitations (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id  uuid         NOT NULL,
  invited_email    varchar(254) NOT NULL,
  target_role      varchar(10)  NOT NULL,
  token            varchar(64)  NOT NULL,           -- sha256 hex del token plano (D8)
  status           varchar(10)  NOT NULL DEFAULT 'PENDING',
  expires_at       timestamptz  NOT NULL,
  invited_by       uuid         NOT NULL,
  created_at       timestamptz  NOT NULL DEFAULT now(),
  CONSTRAINT uq_invitations_token UNIQUE (token),
  CONSTRAINT fk_invitations_organization FOREIGN KEY (organization_id) REFERENCES iam.organizations(id) ON DELETE RESTRICT,
  CONSTRAINT fk_invitations_invited_by FOREIGN KEY (invited_by) REFERENCES iam.users(id) ON DELETE RESTRICT,
  CONSTRAINT ck_invitations_email_lowercase CHECK (invited_email = lower(invited_email)),
  CONSTRAINT ck_invitations_target_role CHECK (target_role IN ('ATHLETE','COACH','PRESIDENT')),
  CONSTRAINT ck_invitations_status CHECK (status IN ('PENDING','ACCEPTED','REVOKED','EXPIRED')),
  CONSTRAINT ck_invitations_token_format CHECK (token ~ '^[0-9a-f]{64}$'),
  CONSTRAINT ck_invitations_expiry CHECK (expires_at > created_at)
);
CREATE UNIQUE INDEX uq_invitations_one_pending ON iam.invitations (organization_id, invited_email, target_role) WHERE status = 'PENDING';
CREATE INDEX ix_invitations_org_status ON iam.invitations (organization_id, status);

-- down (orden inverso)
DROP TABLE iam.invitations; DROP TABLE iam.organization_memberships; DROP TABLE iam.organizations;
DROP TABLE iam.athlete_profiles; DROP TABLE iam.users;
```
Seeds: ninguno.

### 1.3 Archivos a crear

```
src/shared/domain/errors/common.errors.ts + common.errors.spec.ts      # athleteProfileRequired() → ForbiddenError('ATHLETE_PROFILE_REQUIRED')
src/modules/iam/
├── index.ts
├── iam.module.ts
├── domain/
│   ├── entities/user.entity.ts + .spec.ts
│   ├── entities/athlete-profile.entity.ts + .spec.ts
│   ├── entities/organization.entity.ts + .spec.ts
│   ├── entities/organization-membership.entity.ts + .spec.ts
│   ├── entities/invitation.entity.ts + .spec.ts
│   ├── enums/gender.enum.ts | organization-type.enum.ts | membership-role.enum.ts | membership-status.enum.ts | invitation-status.enum.ts
│   ├── errors/iam.errors.ts + iam.errors.spec.ts
│   ├── events/invitation-created.event.ts | membership-revoked.event.ts
│   ├── repositories/user.repository.interface.ts | athlete-profile.repository.interface.ts | organization.repository.interface.ts
│   │                membership.repository.interface.ts | invitation.repository.interface.ts
│   └── services/role-policy.service.ts + .spec.ts
│                services/athlete-read-scope.service.ts + .spec.ts
├── application/
│   ├── iam.facade.ts + iam.facade.spec.ts
│   ├── iam.facade.types.ts
│   ├── ports/password-hasher.port.ts          # PASSWORD_HASHER
│   ├── ports/invitation-token.port.ts         # INVITATION_TOKEN_SERVICE
│   ├── services/auth-token.service.ts + .spec.ts
│   ├── services/auth.service.ts + .spec.ts
│   ├── services/athlete-profile.service.ts + .spec.ts
│   ├── services/organization.service.ts + .spec.ts
│   ├── services/invitation.service.ts + .spec.ts
│   ├── services/membership.service.ts + .spec.ts
│   └── views/auth.view.ts | athlete-profile.view.ts | organization.view.ts | membership.view.ts | invitation.view.ts
├── infrastructure/
│   ├── persistence/entities/{user,athlete-profile,organization,organization-membership,invitation}.orm-entity.ts + index.ts (IAM_ORM_ENTITIES)
│   ├── persistence/mappers/{user,athlete-profile,organization,organization-membership,invitation}.mapper.ts + .spec.ts (×5)
│   ├── persistence/repositories/typeorm-{user,athlete-profile,organization,membership,invitation}.repository.ts (×5)
│   ├── security/argon2-password-hasher.ts + .spec.ts
│   ├── security/sha256-invitation-token.service.ts + .spec.ts
│   └── security/jwt.strategy.ts + .spec.ts
├── presentation/
│   ├── controllers/auth.controller.ts + .spec.ts
│   ├── controllers/athlete-profile.controller.ts + .spec.ts
│   ├── controllers/organization.controller.ts + .spec.ts
│   ├── controllers/invitation.controller.ts + .spec.ts
│   ├── controllers/membership.controller.ts + .spec.ts
│   ├── cookies/refresh-cookie.ts + .spec.ts
│   ├── decorators/current-user.decorator.ts + .spec.ts          # @CurrentUser() → AuthenticatedUser
│   ├── decorators/org-access.decorators.ts + .spec.ts           # @OrgRoles(), @AthleteAccess(), @OrgAccessContext(), @AthleteScope()
│   ├── guards/jwt-auth.guard.ts + .spec.ts
│   ├── guards/org-role.guard.ts + .spec.ts
│   ├── types/authenticated-user.ts                              # AuthenticatedUser + augmentación de Request
│   └── dto/register.dto.ts(+spec) | login.dto.ts | auth.response.dto.ts | me.response.dto.ts
│           create-athlete-profile.dto.ts | update-athlete-profile.dto.ts(+spec) | athlete-profile.response.dto.ts
│           create-organization.dto.ts(+spec) | organization.response.dto.ts | list-members-query.dto.ts | member.response.dto.ts
│           create-invitation.dto.ts(+spec) | accept-invitation.dto.ts | list-invitations-query.dto.ts | invitation.response.dto.ts
└── testing/iam.fixtures.ts                                       # builders: aUser(), anAthleteProfile(), anOrganization(), aMembership(), anInvitation()
test/integration/iam/iam-schema.int-spec.ts
test/integration/iam/typeorm-{user,athlete-profile,organization,membership,invitation}.repository.int-spec.ts
test/utils/auth.helper.ts                                         # registerUser(app, overrides) → { accessToken, refreshCookie, userId, athleteProfileId }
test/e2e/iam/auth.e2e-spec.ts
test/e2e/iam/auth-throttling.e2e-spec.ts
test/e2e/iam/organizations-rbac.e2e-spec.ts
```

### 1.4 Contratos de dominio (firmas)

```ts
// Entidades (todas con: private constructor(props), static create(...), static restore(props), getters de solo lectura, toSnapshot(): Props)
User.create(input: { email: string; passwordHash: string; firstName: string; lastName: string }, clock: Clock): User
  // email → trim().toLowerCase(); nombres → trim(), 1..100; deactivate(clock): void
AthleteProfile.create(input: { userId: string; birthDate?: string | null; gender?: Gender | null; category?: string | null }, clock: Clock): AthleteProfile
  update(patch: Partial<{ birthDate: string | null; gender: Gender | null; category: string | null }>, clock: Clock): void
Organization.create(input: { name: string; type: OrganizationType; city?: string | null; createdBy: string }, clock: Clock): Organization
OrganizationMembership.create(input: { userId: string; organizationId: string; role: MembershipRole }, clock: Clock): OrganizationMembership
  isActive(): boolean; revoke(byUserId: string): void; leave(byUserId: string): void; reactivate(byUserId: string, clock: Clock): void
Invitation.create(input: { organizationId: string; invitedEmail: string; targetRole: MembershipRole; tokenHash: string; invitedBy: string; ttlDays: number }, clock: Clock): Invitation
  isExpired(now: Date): boolean; accept(acceptingEmail: string, now: Date): void; revoke(): void; markExpired(): void

// Políticas puras
export class RolePolicyService {
  isStaff(roles: readonly MembershipRole[]): boolean;                                   // COACH | PRESIDENT
  canInvite(actorRoles: readonly MembershipRole[], targetRole: MembershipRole): boolean;
  canRevoke(actorRoles: readonly MembershipRole[], targetRole: MembershipRole): boolean;
}
export class AthleteReadScopeService {
  resolve(input: { isOwner: boolean; sharedStaffOrganizations: ReadonlyArray<{ organizationId: string; organizationType: OrganizationType }> }): AthleteReadScope;
  canRead(scope: AthleteReadScope, target: RecordAccessTarget): boolean;
}

// Repositorios (interfaces)
UserRepository:            findById(id) | findByEmail(email) | existsByEmail(email): Promise<boolean> | save(user): Promise<void>
                           findAuthContext(userId): Promise<{ userId; email; isActive; athleteProfileId: string | null } | null>
AthleteProfileRepository:  findById(id) | findByUserId(userId) | findByIds(ids): Promise<AthleteProfileWithName[]> | save(profile)
OrganizationRepository:    findById(id) | save(org)
MembershipRepository:      findById(id) | findOne(userId, orgId, role) | findActiveByUserAndOrg(userId, orgId): Promise<OrganizationMembership[]>
                           findActiveOrganizationsOfUser(userId): Promise<Array<{ organization: Organization; roles: MembershipRole[] }>>
                           countActiveByRole(orgId, role): Promise<number>
                           listByOrganization(orgId, filter: { status?: MembershipStatus; role?: MembershipRole }, page: { limit; offset }): Promise<{ items: MemberRow[]; total: number }>
                           isActiveAthleteOf(athleteProfileId, orgId): Promise<boolean>
                           listActiveAthleteProfileIds(orgId): Promise<string[]>
                           findSharedStaffOrganizations(staffUserId, athleteProfileId): Promise<Array<{ organizationId; organizationType }>>
                           save(m) | saveMany(ms)
InvitationRepository:      findById(id) | findByTokenHash(hash) | findPending(orgId, email, role) | listByOrganization(orgId, status?) | save(inv)
```

> SQL clave de `findSharedStaffOrganizations` (el vínculo atleta↔membresía es `athlete_profiles.user_id = organization_memberships.user_id`):
> ```sql
> SELECT DISTINCT o.id AS organization_id, o.type AS organization_type
> FROM iam.organization_memberships staff
> JOIN iam.organizations o ON o.id = staff.organization_id AND o.is_active
> JOIN iam.organization_memberships ath ON ath.organization_id = o.id AND ath.role = 'ATHLETE' AND ath.status = 'ACTIVE'
> JOIN iam.athlete_profiles ap ON ap.user_id = ath.user_id AND ap.id = $2
> WHERE staff.user_id = $1 AND staff.role IN ('COACH','PRESIDENT') AND staff.status = 'ACTIVE';
> ```

### 1.5 Contrato de la Facade, API pública y Eventos

```ts
// src/modules/iam/application/iam.facade.types.ts
export interface AuthContext { userId: string; email: string; isActive: boolean; athleteProfileId: string | null; }
export interface UserSummary { id: string; email: string; firstName: string; lastName: string; isActive: boolean; }
export interface AthleteProfileSummary { id: string; userId: string; firstName: string; lastName: string; birthDate: string | null; gender: Gender | null; category: string | null; }
export interface OrganizationSummary { id: string; name: string; type: OrganizationType; city: string | null; isActive: boolean; }
export interface OrganizationAccess { organizationId: string; organizationType: OrganizationType; roles: MembershipRole[]; }
export type AthleteReadScope =
  | { kind: 'OWNER' }
  | { kind: 'STAFF'; allOrigins: boolean; originOrganizationIds: string[] }   // allOrigins=true si es staff de alguna SELECTION compartida
  | { kind: 'NONE' };
export interface RecordAccessTarget { visibility: Visibility; originOrganizationId: string | null; }

// src/modules/iam/application/iam.facade.ts
@Injectable()
export class IamFacade {
  getAuthContext(userId: string): Promise<AuthContext | null>;
  getUserSummary(userId: string): Promise<UserSummary | null>;
  getAthleteProfile(athleteProfileId: string): Promise<AthleteProfileSummary | null>;
  getAthleteProfileByUserId(userId: string): Promise<AthleteProfileSummary | null>;
  getAthleteProfiles(athleteProfileIds: string[]): Promise<AthleteProfileSummary[]>;   // [] si ids vacío (sin query)
  getOrganization(organizationId: string): Promise<OrganizationSummary | null>;
  getOrganizationAccess(userId: string, organizationId: string): Promise<OrganizationAccess | null>; // null si la org no existe
  getActiveRoles(userId: string, organizationId: string): Promise<MembershipRole[]>;
  isStaffOf(userId: string, organizationId: string): Promise<boolean>;
  isActiveAthleteOf(athleteProfileId: string, organizationId: string): Promise<boolean>;
  listActiveAthleteProfileIds(organizationId: string): Promise<string[]>;
  isStaffOfAthlete(actorUserId: string, athleteProfileId: string): Promise<boolean>;     // staff activo en org donde el atleta es ATHLETE activo
  canManageAthlete(actorUserId: string, athleteProfileId: string): Promise<boolean>;     // dueño OR isStaffOfAthlete
  getAthleteReadScope(viewerUserId: string, athleteProfileId: string): Promise<AthleteReadScope>;
  canReadAthleteRecord(viewerUserId: string, athleteProfileId: string, target: RecordAccessTarget): Promise<boolean>;
}
```

**`src/modules/iam/index.ts`** exporta exclusivamente: `IamModule`, `IamFacade`, todos los tipos de `iam.facade.types.ts`, enums `Gender`, `OrganizationType`, `MembershipRole`, decoradores `OrgRoles`, `AthleteAccess`, `OrgAccessContext`, `AthleteScope`, `CurrentUser`, guard `OrgRoleGuard`, tipo `AuthenticatedUser`, eventos `IAM_EVENTS`, `InvitationCreatedEvent`, `MembershipRevokedEvent`.
`@Module({ exports: [IamFacade] })`. `JwtAuthGuard` se registra como `APP_GUARD` dentro de `IamModule` (no se exporta).

**Decoradores de acceso** (`org-access.decorators.ts`):
```ts
export type OrgAccessRequirement =
  | { kind: 'ORG_ROLE'; roles: MembershipRole[]; source: 'params' | 'body' | 'query'; key: string }
  | { kind: 'ATHLETE'; mode: 'READ' | 'WRITE'; key: string };
export function OrgRoles(roles: MembershipRole[], options?: { source?: 'params' | 'body' | 'query'; key?: string }): MethodDecorator & ClassDecorator; // default params.organizationId; aplica SetMetadata + UseGuards(OrgRoleGuard) + ApiForbiddenResponse
export function AthleteAccess(mode: 'READ' | 'WRITE', key?: string): MethodDecorator;   // default params.athleteId
export const OrgAccessContext: () => ParameterDecorator;   // request.orgAccess: OrganizationAccess
export const AthleteScope: () => ParameterDecorator;       // request.athleteAccess: { athleteProfileId; scope: AthleteReadScope }
```

**Eventos de dominio** (`IAM_EVENTS`):

| Nombre | Payload | Emisor | Consumidores MVP |
|---|---|---|---|
| `iam.invitation.created` | `InvitationCreatedEvent { invitationId, organizationId, invitedEmail, targetRole, invitedBy, expiresAt: string }` (sin token) | `InvitationService.create` | Ninguno (extensión: email) |
| `iam.membership.revoked` | `MembershipRevokedEvent { membershipId, userId, organizationId, role, revokedBy, occurredAt: string }` | `MembershipService.revoke` | Ninguno |

### 1.6 Endpoints

| Método | Ruta (`/api/v1` +) | Acceso | Body/Query | Respuesta |
|---|---|---|---|---|
| POST | `/auth/register` | `@Public() @AuthThrottle()` | `RegisterDto` | 201 `AuthResponseDto` + `Set-Cookie` |
| POST | `/auth/login` | `@Public() @AuthThrottle()` | `LoginDto` | 200 `AuthResponseDto` + `Set-Cookie` |
| POST | `/auth/refresh` | `@Public() @AuthThrottle()` | cookie `refresh_token` | 200 `AuthResponseDto` + nueva cookie |
| POST | `/auth/logout` | `@Public()` | — | 204 + cookie expirada |
| GET | `/auth/me` | JWT | — | 200 `MeResponseDto` |
| POST | `/athlete-profiles/me` | JWT | `CreateAthleteProfileDto` | 201 |
| GET / PATCH | `/athlete-profiles/me` | JWT | `UpdateAthleteProfileDto` (PATCH) | 200 |
| POST | `/organizations` | JWT | `CreateOrganizationDto` | 201 |
| GET | `/organizations/mine` | JWT | — | 200 `[{ organization, roles }]` |
| GET | `/organizations/:organizationId` | `@OrgRoles([ATHLETE, COACH, PRESIDENT])` | — | 200 |
| GET | `/organizations/:organizationId/members` | `@OrgRoles([COACH, PRESIDENT])` | `ListMembersQueryDto` | 200 `Paginated<MemberResponseDto>` |
| POST | `/organizations/:organizationId/invitations` | `@OrgRoles([COACH, PRESIDENT])` | `CreateInvitationDto` | 201 `{ invitation, token }` |
| GET | `/organizations/:organizationId/invitations` | `@OrgRoles([COACH, PRESIDENT])` | `?status` | 200 |
| POST | `/organizations/:organizationId/invitations/:invitationId/revoke` | `@OrgRoles([COACH, PRESIDENT])` | — | 200 |
| POST | `/invitations/accept` | JWT | `AcceptInvitationDto { token }` | 200 `MembershipResponseDto` |
| POST | `/organizations/:organizationId/memberships/:membershipId/revoke` | `@OrgRoles([COACH, PRESIDENT])` | — | 200 |
| POST | `/organizations/:organizationId/leave` | `@OrgRoles([ATHLETE, COACH, PRESIDENT])` | — | 204 |

`AuthResponseDto = { accessToken, tokenType: 'Bearer', expiresIn: 900, user: { id, email, firstName, lastName }, athleteProfileId: string | null }`.
Cookie: `refresh_token`, `HttpOnly`, `Secure = COOKIE_SECURE`, `SameSite=Strict`, `Path=/api/v1/auth`, `Max-Age = JWT_REFRESH_TTL_SECONDS`.

**Catálogo de errores `iam`** (`iam.errors.ts`):

| Código | Clase (HTTP) |
|---|---|
| `EMAIL_ALREADY_REGISTERED` | Conflict (409) |
| `INVALID_CREDENTIALS`, `REFRESH_TOKEN_MISSING`, `REFRESH_TOKEN_INVALID` | Unauthorized (401) |
| `USER_NOT_FOUND`, `ATHLETE_PROFILE_NOT_FOUND`, `ORGANIZATION_NOT_FOUND`, `INVITATION_NOT_FOUND`, `MEMBERSHIP_NOT_FOUND` | NotFound (404) |
| `ATHLETE_PROFILE_ALREADY_EXISTS`, `INVITATION_NOT_PENDING`, `INVITATION_ALREADY_PENDING`, `ALREADY_MEMBER`, `MEMBERSHIP_NOT_ACTIVE`, `LAST_PRESIDENT` | Conflict (409) |
| `INSUFFICIENT_ORG_ROLE`, `ATHLETE_ACCESS_DENIED`, `INVITATION_EMAIL_MISMATCH`, `INVITATION_ROLE_NOT_ALLOWED`, `MEMBERSHIP_REVOKE_NOT_ALLOWED` | Forbidden (403) |
| `INVITATION_EXPIRED` | Gone (410) |
| `ORGANIZATION_INACTIVE` | BusinessRuleViolation (422) |
| `INVALID_BIRTH_DATE`, `INVALID_NAME`, `INVALID_EMAIL` | ValidationDomain (422) |

### 1.7 Orden TDD estricto

**T1.1 — `common.errors.spec.ts` + `iam.errors.spec.ts` → `common.errors.ts`, `iam.errors.ts`, enums**

| ID | Tipo | Escenario | Esperado |
|---|---|---|---|
| IAM-ERR-01 | H | Tabla con cada fábrica del catálogo §1.6 | Retorna la clase y `code` exactos |
| IAM-ERR-02 | H | `athleteProfileRequired()` | `ForbiddenError`, `ATHLETE_PROFILE_REQUIRED` |

**T1.2 — `user.entity.spec.ts` → `user.entity.ts`**

| ID | Tipo | Escenario | Esperado |
|---|---|---|---|
| IAM-USR-01 | H | `create` válido | `id` UUID, `isActive=true`, `createdAt=updatedAt=clock.now()` |
| IAM-USR-02 | E | Email `'  Rider@Mail.COM '` | `'rider@mail.com'` |
| IAM-USR-03 | E | Nombres con espacios / exactamente 100 chars | trim; aceptado |
| IAM-USR-04 | N | Nombre vacío tras trim / 101 chars | `INVALID_NAME` |
| IAM-USR-05 | N | Email sin `@` | `INVALID_EMAIL` |
| IAM-USR-06 | H | `deactivate(clock)` | `isActive=false`, `updatedAt` actualizado |
| IAM-USR-07 | H | `restore(props)` | No revalida ni altera props |

**T1.3 — `athlete-profile.entity.spec.ts` → `athlete-profile.entity.ts`**

| ID | Tipo | Escenario | Esperado |
|---|---|---|---|
| IAM-ATH-01 | H | `create({ userId })` | Campos opcionales `null` |
| IAM-ATH-02 | H | `create` completo | Persiste `birthDate`, `gender`, `category` trim |
| IAM-ATH-03 | E | `birthDate` = hoy (clock) | Aceptado |
| IAM-ATH-04 | N | `birthDate` futura / `< 1900-01-01` / formato `15-01-2010` | `INVALID_BIRTH_DATE` |
| IAM-ATH-05 | E | `category` `''` | Se normaliza a `null` |
| IAM-ATH-06 | H | `update({ gender: null })` | Solo cambia `gender`, actualiza `updatedAt` |

**T1.4 — `organization.entity.spec.ts` → `organization.entity.ts`**

| ID | Tipo | Escenario | Esperado |
|---|---|---|---|
| IAM-ORG-01 | H | `create` CLUB / SELECTION | `isActive=true`, `createdBy` |
| IAM-ORG-02 | E | Nombre de 2 y 120 chars | Aceptado |
| IAM-ORG-03 | N | Nombre de 1 o 121 chars | `INVALID_NAME` |

**T1.5 — `organization-membership.entity.spec.ts` → `organization-membership.entity.ts`**

| ID | Tipo | Escenario | Esperado |
|---|---|---|---|
| IAM-MEM-01 | H | `create` | `status=ACTIVE`, `joinedAt=now`, `updatedBy=null` |
| IAM-MEM-02 | H | `revoke(by)` desde ACTIVE | `REVOKED`, `updatedBy=by` |
| IAM-MEM-03 | H | `leave(by)` desde ACTIVE | `LEFT` |
| IAM-MEM-04 | H | `reactivate(by)` desde REVOKED y desde LEFT | `ACTIVE`, `joinedAt=now`, `updatedBy=by` |
| IAM-MEM-05 | N | `revoke`/`leave` desde REVOKED o LEFT | `MEMBERSHIP_NOT_ACTIVE` |
| IAM-MEM-06 | N | `reactivate` desde ACTIVE | `ALREADY_MEMBER` |

**T1.6 — `invitation.entity.spec.ts` → `invitation.entity.ts`**

| ID | Tipo | Escenario | Esperado |
|---|---|---|---|
| IAM-INV-01 | H | `create(ttlDays=7)` | `PENDING`, `expiresAt = now + 7d`, email en minúsculas |
| IAM-INV-02 | H | `accept('X@mail.com', now)` con email igual (case-insensitive) | `ACCEPTED` |
| IAM-INV-03 | E | `now === expiresAt` | `isExpired = true` (límite inclusivo) |
| IAM-INV-04 | N | `accept` expirada | Cambia a `EXPIRED` y lanza `INVITATION_EXPIRED` |
| IAM-INV-05 | N | `accept` con status ACCEPTED/REVOKED/EXPIRED | `INVITATION_NOT_PENDING` |
| IAM-INV-06 | N | `accept` con otro email | `INVITATION_EMAIL_MISMATCH` (status sigue PENDING) |
| IAM-INV-07 | H/N | `revoke()` desde PENDING / desde ACCEPTED | `REVOKED` / `INVITATION_NOT_PENDING` |

**T1.7 — `role-policy.service.spec.ts` → `role-policy.service.ts`**

| ID | Tipo | Actor | Objetivo | `canInvite` / `canRevoke` |
|---|---|---|---|---|
| IAM-POL-01 | H | `[PRESIDENT]` | ATHLETE / COACH / PRESIDENT | `true` |
| IAM-POL-02 | H | `[COACH]` | ATHLETE | `true` |
| IAM-POL-03 | N | `[COACH]` | COACH / PRESIDENT | `false` |
| IAM-POL-04 | N | `[ATHLETE]` | cualquiera | `false` |
| IAM-POL-05 | E | `[]` | cualquiera | `false` |
| IAM-POL-06 | E | `[ATHLETE, COACH]` | ATHLETE | `true` (unión de roles) |
| IAM-POL-07 | H | `isStaff([ATHLETE])` / `isStaff([COACH])` | — | `false` / `true` |

**T1.8 — `athlete-read-scope.service.spec.ts` → `athlete-read-scope.service.ts`** (implementa D6)

| ID | Tipo | Escenario | Esperado |
|---|---|---|---|
| IAM-SCP-01 | H | `isOwner=true` | `{ kind: 'OWNER' }` |
| IAM-SCP-02 | H | Staff de SELECTION S | `{ STAFF, allOrigins: true, originOrganizationIds: [S] }` |
| IAM-SCP-03 | H | Staff de CLUB C | `{ STAFF, allOrigins: false, originOrganizationIds: [C] }` |
| IAM-SCP-04 | E | Staff de C1, C2 y S | `allOrigins: true`, ids `[C1, C2, S]` ordenados |
| IAM-SCP-05 | N | Sin owner ni staff | `{ kind: 'NONE' }` |
| IAM-SCP-06 | H | `canRead(OWNER, PRIVATE)` | `true` |
| IAM-SCP-07 | N | `canRead(STAFF selección, PRIVATE)` | `false` |
| IAM-SCP-08 | H | `canRead(STAFF club C, ORGANIZATION origen C)` | `true` |
| IAM-SCP-09 | N | `canRead(STAFF club C, ORGANIZATION origen S)` | `false` (jerarquía) |
| IAM-SCP-10 | N | `canRead(STAFF club C1, ORGANIZATION origen C2)` | `false` |
| IAM-SCP-11 | H | `canRead(STAFF selección, ORGANIZATION origen C)` | `true` |
| IAM-SCP-12 | E | `canRead(STAFF club C, ORGANIZATION origen null)` | `true` |
| IAM-SCP-13 | N | `canRead(NONE, ORGANIZATION)` | `false` |

**T1.9 — `test/integration/iam/iam-schema.int-spec.ts` → migración `CreateIamTables`** (+ actualizar `ALL_MIGRATIONS`, `db-cleaner.ts`, `sql.factories.ts`: `insertUser`, `insertAthleteProfile`, `insertOrganization`, `insertMembership`, `insertInvitation`)

| ID | Tipo | Constraint | Esperado |
|---|---|---|---|
| INT-IAM-01 | N | Email duplicado | `23505` `uq_users_email` |
| INT-IAM-02 | N | Email con mayúsculas | `23514` `ck_users_email_lowercase` |
| INT-IAM-03 | N | `athlete_profiles.user_id = NULL` | `23502` |
| INT-IAM-04 | N | Segundo perfil para el mismo usuario | `23505` `uq_athlete_profiles_user` |
| INT-IAM-05 | N | Perfil con `user_id` inexistente | `23503` `fk_athlete_profiles_user` |
| INT-IAM-06 | N | `gender='X'`, `organizations.type='TEAM'`, `role='ADMIN'`, `status='DELETED'` | `23514` con el `ck_*` correspondiente |
| INT-IAM-07 | H | Mismo usuario COACH y ATHLETE en la misma org | Ambas filas insertadas |
| INT-IAM-08 | N | Misma `(user, org, role)` dos veces | `23505` `uq_memberships_user_org_role` |
| INT-IAM-09 | N | Dos invitaciones PENDING `(org, email, role)` | `23505` `uq_invitations_one_pending` |
| INT-IAM-10 | E | Segunda invitación igual con la primera en REVOKED | Permitida |
| INT-IAM-11 | N | `token` no hex-64 / `expires_at <= created_at` | `23514` |
| INT-IAM-12 | N | `DELETE` de un usuario con membresía | `23503` (RESTRICT: el historial nunca se borra) |
| INT-IAM-13 | H | Índices `ix_memberships_org_role_status`, `ix_memberships_user_status`, `ix_invitations_org_status` | Existen en `pg_indexes` |

**T1.10 — Mappers: `{user,athlete-profile,organization,organization-membership,invitation}.mapper.spec.ts` → ORM entities + mappers**

| ID | Tipo | Escenario | Esperado |
|---|---|---|---|
| IAM-MAP-01 | H | `toOrm(toDomain(orm))` por cada entidad | Igualdad estructural (round-trip) |
| IAM-MAP-02 | E | Campos nulos (`birthDate`, `gender`, `category`, `city`, `updatedBy`) | Se preservan como `null` (no `undefined`) |
| IAM-MAP-03 | E | `birth_date` llega como `'2010-05-01'` (string de `pg`) | Dominio mantiene `'2010-05-01'` |

**T1.11 — `argon2-password-hasher.spec.ts` → `argon2-password-hasher.ts`** (port `PasswordHasher { hash(plain): Promise<string>; verify(hash: string | null, plain): Promise<boolean> }`; `argon2id`, `memoryCost: 19456`, `timeCost: 2`, `parallelism: 1`)

| ID | Tipo | Escenario | Esperado |
|---|---|---|---|
| IAM-HASH-01 | H | `hash('Secr3tPass!')` | Empieza con `$argon2id$`, distinto del plano |
| IAM-HASH-02 | E | Dos hashes del mismo plano | Distintos (salt) |
| IAM-HASH-03 | H | `verify(hash, plano)` | `true` |
| IAM-HASH-04 | N | `verify(hash, 'otro')` | `false` |
| IAM-HASH-05 | N | `verify('no-es-hash', x)` | `false` (no lanza) |
| IAM-HASH-06 | E | `verify(null, x)` | `false` y ejecuta verificación contra hash dummy (spy sobre `argon2.verify` llamado 1 vez) |

**T1.12 — `sha256-invitation-token.service.spec.ts` → `sha256-invitation-token.service.ts`** (port `InvitationTokenService { generate(): { plain: string; hash: string }; hash(plain: string): string }`)

| ID | Tipo | Escenario | Esperado |
|---|---|---|---|
| IAM-TOK-01 | H | `generate()` | `plain` base64url de 43 chars; `hash` = `/^[0-9a-f]{64}$/` |
| IAM-TOK-02 | H | `hash(plain)` dos veces | Determinista e igual a `generate().hash` |
| IAM-TOK-03 | E | 1000 `generate()` | Sin colisiones |

**T1.13 — `auth-token.service.spec.ts` → `auth-token.service.ts`** (usa `JwtService` real con secretos de prueba)

| ID | Tipo | Escenario | Esperado |
|---|---|---|---|
| IAM-JWT-01 | H | `signAccessToken({ userId, email })` | Payload `{ sub, email, typ: 'access' }`, `exp - iat = 900` |
| IAM-JWT-02 | H | `signRefreshToken(userId)` | `{ sub, typ: 'refresh' }`, firmado con `JWT_REFRESH_SECRET`, `exp - iat = 604800` |
| IAM-JWT-03 | H | `verifyRefreshToken(valido)` | `{ userId }` |
| IAM-JWT-04 | N | `verifyRefreshToken(accessToken)` | `REFRESH_TOKEN_INVALID` (secreto/`typ` distinto) |
| IAM-JWT-05 | N | Refresh expirado (jest fake timers / `iat` manipulado) | `REFRESH_TOKEN_INVALID` |
| IAM-JWT-06 | N | Token alterado / basura | `REFRESH_TOKEN_INVALID` |

**T1.14 — `refresh-cookie.spec.ts` → `refresh-cookie.ts`** (`buildRefreshCookieOptions(config)`, `buildClearRefreshCookieOptions(config)`, `REFRESH_COOKIE_NAME = 'refresh_token'`)

| ID | Tipo | Escenario | Esperado |
|---|---|---|---|
| IAM-CK-01 | H | Opciones | `httpOnly: true`, `sameSite: 'strict'`, `path: '/api/v1/auth'`, `maxAge: 604800000` |
| IAM-CK-02 | E | `COOKIE_SECURE=true` / `false` | `secure` refleja el valor |
| IAM-CK-03 | H | Clear | Mismo `path`, `maxAge: 0` |

**T1.15 — `auth.service.spec.ts` → `auth.service.ts`**
Métodos: `register(input): Promise<AuthResult>`, `login(email, password): Promise<AuthResult>`, `refresh(refreshToken: string | undefined): Promise<AuthResult>`, `me(userId): Promise<MeView>`. `AuthResult = { accessToken, refreshToken, expiresIn, user, athleteProfileId }`.

| ID | Tipo | Escenario | Esperado |
|---|---|---|---|
| IAM-AUTH-01 | H | `register` con `createAthleteProfile=true` | En `unitOfWork.run`: guarda `User` (hash) + `AthleteProfile`; retorna tokens y `athleteProfileId` |
| IAM-AUTH-02 | H | `register` con `createAthleteProfile=false` | Sin perfil; `athleteProfileId=null` |
| IAM-AUTH-03 | E | Email `' A@B.co '` | Busca/guarda `'a@b.co'` |
| IAM-AUTH-04 | N | Email existente | `EMAIL_ALREADY_REGISTERED`; `hash` no se llama |
| IAM-AUTH-05 | H | `login` correcto | Tokens; `verify(hash, pwd)` |
| IAM-AUTH-06 | N | Email inexistente | `INVALID_CREDENTIALS`; `verify(null, pwd)` llamado (anti-timing) |
| IAM-AUTH-07 | N | Password incorrecto | `INVALID_CREDENTIALS` |
| IAM-AUTH-08 | N | Usuario inactivo con password correcto | `INVALID_CREDENTIALS` |
| IAM-AUTH-09 | H | `refresh(valido)` | Nuevos access + refresh (rotación) |
| IAM-AUTH-10 | N | `refresh(undefined)` / `''` | `REFRESH_TOKEN_MISSING` |
| IAM-AUTH-11 | N | `refresh(invalido)` | `REFRESH_TOKEN_INVALID` |
| IAM-AUTH-12 | N | `refresh` de usuario desactivado o inexistente | `REFRESH_TOKEN_INVALID` |
| IAM-AUTH-13 | H | `me(userId)` | Usuario + perfil + membresías activas `[{ organizationId, organizationName, organizationType, role }]` |
| IAM-AUTH-14 | N | `me` de usuario inexistente | `USER_NOT_FOUND` |

**T1.16 — `athlete-profile.service.spec.ts` → `athlete-profile.service.ts`** (`createForUser`, `getByUserId`, `updateForUser`)

| ID | Tipo | Escenario | Esperado |
|---|---|---|---|
| IAM-APS-01 | H | Crear perfil para usuario sin perfil | Guardado y retornado |
| IAM-APS-02 | N | Ya existe | `ATHLETE_PROFILE_ALREADY_EXISTS` |
| IAM-APS-03 | N | `get`/`update` sin perfil | `ATHLETE_PROFILE_NOT_FOUND` |
| IAM-APS-04 | H | `update` parcial | Solo campos enviados |
| IAM-APS-05 | N | `update` con `birthDate` futura | `INVALID_BIRTH_DATE` |

**T1.17 — `organization.service.spec.ts` → `organization.service.ts`** (`create`, `listMine`, `getById`, `listMembers`)

| ID | Tipo | Escenario | Esperado |
|---|---|---|---|
| IAM-ORGS-01 | H | `create` | En una transacción: `Organization` + membresía `PRESIDENT` ACTIVE del creador |
| IAM-ORGS-02 | N | Falla al guardar la membresía | Error propagado (rollback delegado a UoW; `PassthroughUnitOfWork` re-lanza) |
| IAM-ORGS-03 | H | `listMine` | Orgs activas con roles agrupados |
| IAM-ORGS-04 | E | `listMine` sin membresías (atleta autónomo) | `[]` |
| IAM-ORGS-05 | H | `getById` existente / `listMembers` con filtros y paginación | Datos y `total` correctos |
| IAM-ORGS-06 | N | `getById` inexistente | `ORGANIZATION_NOT_FOUND` |

**T1.18 — `invitation.service.spec.ts` → `invitation.service.ts`** (`create(actor, orgId, email, role)`, `accept(actor, token)`, `revoke(actor, orgId, invitationId)`, `list(orgId, status?)`)

| ID | Tipo | Escenario | Esperado |
|---|---|---|---|
| IAM-INVS-01 | H | PRESIDENT invita COACH | Guarda hash; retorna `{ invitation, token: plain }`; emite `iam.invitation.created` **después** del commit (orden verificado con `mock.invocationCallOrder`) |
| IAM-INVS-02 | H | COACH invita ATHLETE | OK |
| IAM-INVS-03 | N | COACH invita COACH/PRESIDENT | `INVITATION_ROLE_NOT_ALLOWED` |
| IAM-INVS-04 | N | Ya existe PENDING igual | `INVITATION_ALREADY_PENDING` |
| IAM-INVS-05 | N | Email ya es miembro ACTIVE con ese rol | `ALREADY_MEMBER` |
| IAM-INVS-06 | N | Org inactiva | `ORGANIZATION_INACTIVE` |
| IAM-INVS-07 | H | `accept` válido sin membresía previa | Crea membresía ACTIVE; invitación `ACCEPTED`; misma transacción |
| IAM-INVS-08 | E | `accept` con membresía previa REVOKED/LEFT del mismo rol | `reactivate` (no inserta nueva fila) |
| IAM-INVS-09 | E | `accept` rol ATHLETE sin perfil | Crea `AthleteProfile` vacío (D9) |
| IAM-INVS-10 | N | Token desconocido | `INVITATION_NOT_FOUND` |
| IAM-INVS-11 | N | Expirada | Persiste `EXPIRED` (fuera de la transacción fallida) y lanza `INVITATION_EXPIRED` |
| IAM-INVS-12 | N | Email del actor distinto | `INVITATION_EMAIL_MISMATCH` |
| IAM-INVS-13 | N | Ya aceptada / revocada | `INVITATION_NOT_PENDING` |
| IAM-INVS-14 | N | Membresía ACTIVE con ese rol al aceptar | `ALREADY_MEMBER` |
| IAM-INVS-15 | H/N | `revoke` por PRESIDENT / COACH sobre invitación COACH | OK / `INVITATION_ROLE_NOT_ALLOWED` |
| IAM-INVS-16 | N | `revoke` de invitación de otra org | `INVITATION_NOT_FOUND` |

**T1.19 — `membership.service.spec.ts` → `membership.service.ts`** (`revoke(actor, orgId, membershipId)`, `leave(actor, orgId)`)

| ID | Tipo | Escenario | Esperado |
|---|---|---|---|
| IAM-MEMS-01 | H | COACH revoca ATHLETE | `REVOKED`, `updatedBy=actor`; emite `iam.membership.revoked` post-commit |
| IAM-MEMS-02 | H | PRESIDENT revoca COACH | OK |
| IAM-MEMS-03 | N | COACH revoca COACH/PRESIDENT | `MEMBERSHIP_REVOKE_NOT_ALLOWED` |
| IAM-MEMS-04 | N | Membresía de otra org / inexistente | `MEMBERSHIP_NOT_FOUND` |
| IAM-MEMS-05 | N | Revocar al último PRESIDENT activo | `LAST_PRESIDENT` |
| IAM-MEMS-06 | N | Ya REVOKED | `MEMBERSHIP_NOT_ACTIVE` |
| IAM-MEMS-07 | H | `leave` de usuario con roles COACH+ATHLETE | Ambas → `LEFT` |
| IAM-MEMS-08 | N | `leave` del último PRESIDENT | `LAST_PRESIDENT` (nada cambia) |
| IAM-MEMS-09 | E | `leave` con 2 PRESIDENT activos | Permitido |
| IAM-MEMS-10 | N | `leave` sin membresías activas | `MEMBERSHIP_NOT_FOUND` |

**T1.20 — `iam.facade.spec.ts` → `iam.facade.ts`** (repositorios + políticas mockeadas)

| ID | Tipo | Escenario | Esperado |
|---|---|---|---|
| IAM-FAC-01 | H | `getAuthContext` / `getUserSummary` / `getAthleteProfile*` / `getOrganization` | Mapeo a tipos de Facade (sin exponer entidades) |
| IAM-FAC-02 | E | `getAthleteProfiles([])` | `[]` sin invocar repositorio |
| IAM-FAC-03 | H | `getOrganizationAccess` con roles | `{ organizationId, organizationType, roles }` |
| IAM-FAC-04 | E | `getOrganizationAccess` sin roles activos | `{ ..., roles: [] }` |
| IAM-FAC-05 | N | `getOrganizationAccess` org inexistente | `null` |
| IAM-FAC-06 | H | `canManageAthlete` dueño | `true` sin consultar staff |
| IAM-FAC-07 | H/N | `canManageAthlete` staff compartido / sin vínculo | `true` / `false` |
| IAM-FAC-08 | N | `canManageAthlete` con membresía staff REVOKED (repo retorna `[]`) | `false` |
| IAM-FAC-09 | H | `getAthleteReadScope` | Delega en `AthleteReadScopeService.resolve` con `isOwner` y `findSharedStaffOrganizations` |
| IAM-FAC-10 | N | `getAthleteReadScope` atleta inexistente | `{ kind: 'NONE' }` |
| IAM-FAC-11 | H | `canReadAthleteRecord` | Combina scope + `canRead` |
| IAM-FAC-12 | H | `isStaffOf`, `isActiveAthleteOf`, `listActiveAthleteProfileIds`, `isStaffOfAthlete` | Delegación correcta |

**T1.21 — `jwt.strategy.spec.ts` → `jwt.strategy.ts`** (`PassportStrategy(Strategy, 'jwt')`, `ExtractJwt.fromAuthHeaderAsBearerToken()`, `ignoreExpiration: false`)

| ID | Tipo | Escenario | Esperado |
|---|---|---|---|
| IAM-STR-01 | H | Payload `typ:'access'` de usuario activo | `AuthenticatedUser { userId, email, athleteProfileId }` |
| IAM-STR-02 | N | `typ:'refresh'` | `UnauthorizedException` |
| IAM-STR-03 | N | Usuario inexistente o `isActive=false` | `UnauthorizedException` (desactivación inmediata) |

**T1.22 — `jwt-auth.guard.spec.ts` → `jwt-auth.guard.ts`** (`extends AuthGuard('jwt')`)

| ID | Tipo | Escenario | Esperado |
|---|---|---|---|
| IAM-JG-01 | H | Handler o clase con `@Public()` | `true` sin invocar `super.canActivate` |
| IAM-JG-02 | H | Sin `@Public()` | Delega en `super.canActivate` |
| IAM-JG-03 | N | `handleRequest` con error o sin usuario | `UnauthorizedError('UNAUTHORIZED')` → 401 |

**T1.23 — `org-access.decorators.spec.ts` + `org-role.guard.spec.ts` → `org-access.decorators.ts`, `org-role.guard.ts`, `current-user.decorator.ts` (+spec)**

| ID | Tipo | Escenario | Esperado |
|---|---|---|---|
| IAM-ORG-G-01 | H | Sin metadata | `true` |
| IAM-ORG-G-02 | H | `ORG_ROLE [COACH]`, usuario COACH | `true`; `request.orgAccess` asignado |
| IAM-ORG-G-03 | E | `source:'body', key:'organizationId'` | Lee del body |
| IAM-ORG-G-04 | N | Param ausente / no-UUID | `BadRequestException` `ORGANIZATION_ID_REQUIRED` / `INVALID_ORGANIZATION_ID` |
| IAM-ORG-G-05 | N | Org inexistente | `ORGANIZATION_NOT_FOUND` (404) |
| IAM-ORG-G-06 | N | Org inactiva | `ORGANIZATION_INACTIVE` (422) |
| IAM-ORG-G-07 | N | Roles `[ATHLETE]` para requisito `[COACH, PRESIDENT]` | `INSUFFICIENT_ORG_ROLE` (403) |
| IAM-ORG-G-08 | N | Membresía revocada (roles `[]`) | `INSUFFICIENT_ORG_ROLE` |
| IAM-ORG-G-09 | H | `ATHLETE READ` dueño | `true`; `request.athleteAccess.scope.kind = 'OWNER'` |
| IAM-ORG-G-10 | H | `ATHLETE READ` staff de selección | `true`; scope `allOrigins: true` |
| IAM-ORG-G-11 | N | `ATHLETE READ` scope `NONE` | `ATHLETE_ACCESS_DENIED` (403) |
| IAM-ORG-G-12 | N | `ATHLETE *` atleta inexistente | `ATHLETE_PROFILE_NOT_FOUND` (404) |
| IAM-ORG-G-13 | H/N | `ATHLETE WRITE` con `canManageAthlete` true / false | `true` / `ATHLETE_ACCESS_DENIED` |
| IAM-ORG-G-14 | N | Request sin `user` (guard mal ordenado) | `UnauthorizedError` |
| IAM-CU-01 | H | `@CurrentUser()` factory | Retorna `request.user` |

**T1.24 — DTO specs → DTOs** (`register.dto.spec.ts`, `update-athlete-profile.dto.spec.ts`, `create-organization.dto.spec.ts`, `create-invitation.dto.spec.ts`; usar `plainToInstance` + `validate` con `whitelist/forbidNonWhitelisted`)

| ID | Tipo | Escenario | Esperado |
|---|---|---|---|
| IAM-DTO-01 | H | `RegisterDto` válido | 0 errores; email transformado a minúsculas |
| IAM-DTO-02 | N | Password < 10, > 128, sin dígito o sin letra (`/^(?=.*[A-Za-z])(?=.*\d).+$/`) | Error en `password` |
| IAM-DTO-03 | N | Email inválido / > 254 | Error |
| IAM-DTO-04 | E | `createAthleteProfile` omitido | Default `true` |
| IAM-DTO-05 | N | `gender='X'`, `birthDate='2010/01/01'` | Errores |
| IAM-DTO-06 | N | `CreateOrganizationDto.type='TEAM'`, `name` 1 char | Errores |
| IAM-DTO-07 | N | `CreateInvitationDto.targetRole='ADMIN'` | Error |
| IAM-DTO-08 | E | `UpdateAthleteProfileDto` vacío `{}` | Válido (todo opcional); `category: null` permitido |

**T1.25 — Controller specs → controllers** (servicios mockeados; `Test.createTestingModule` sin guards reales: `.overrideGuard(...)`)

| ID | Tipo | Escenario | Esperado |
|---|---|---|---|
| IAM-CTL-01 | H | `POST /auth/register` | Llama `authService.register`, `res.cookie('refresh_token', token, opts)`, body sin `refreshToken`, 201 |
| IAM-CTL-02 | H | `POST /auth/login` | 200 + cookie |
| IAM-CTL-03 | H | `POST /auth/refresh` | Lee `req.cookies.refresh_token`; setea cookie nueva |
| IAM-CTL-04 | H | `POST /auth/logout` | `res.clearCookie` con opciones de clear; 204 |
| IAM-CTL-05 | H | `GET /auth/me`, `/athlete-profiles/me` (GET/POST/PATCH) | Delegan con `user.userId` |
| IAM-CTL-06 | H | Organizaciones/invitaciones/membresías | Delegan con `actor`, `organizationId`, ids; mapean a ResponseDto |
| IAM-CTL-07 | N | Respuesta de auth | Nunca incluye `passwordHash` ni `refreshToken` |
| IAM-CTL-08 | H | Metadata | `@Public()` y `@AuthThrottle()` presentes en register/login/refresh (vía `Reflector`); `@OrgRoles` con roles exactos de §1.6 |

### 1.8 Tests de Integración (repositorios)

**T1.26 — `typeorm-*.repository.int-spec.ts` → `typeorm-*.repository.ts`** (instanciar `new TypeOrmXRepository(new TransactionalEntityManager(ds))`)

| ID | Repositorio | Escenario | Esperado |
|---|---|---|---|
| INT-IAMR-01 | User | `save` + `findById` / `findByEmail` / `existsByEmail` | Round-trip; `updatedAt` se actualiza en segundo `save` |
| INT-IAMR-02 | User | `findAuthContext` con y sin perfil | `athleteProfileId` correcto / `null` |
| INT-IAMR-03 | AthleteProfile | `findByUserId`, `findByIds` (incluye nombre del usuario) | Correcto; `findByIds([])` → `[]` |
| INT-IAMR-04 | Membership | `findActiveOrganizationsOfUser` | Excluye REVOKED/LEFT y orgs inactivas; agrupa roles |
| INT-IAMR-05 | Membership | `countActiveByRole` | Cuenta solo ACTIVE |
| INT-IAMR-06 | Membership | `listByOrganization` con filtros y paginación | `items` ordenados por `joined_at ASC, id ASC`, `total` correcto |
| INT-IAMR-07 | Membership | `isActiveAthleteOf` / `listActiveAthleteProfileIds` | Join `athlete_profiles.user_id`; excluye usuarios inactivos |
| INT-IAMR-08 | Membership | `findSharedStaffOrganizations` (escenario: atleta en Club C y Selección S; coach de C; coach de S; coach de otro club) | Coach C → `[C/CLUB]`; coach S → `[S/SELECTION]`; otro → `[]` |
| INT-IAMR-09 | Membership | Staff con membresía REVOKED | `[]` |
| INT-IAMR-10 | Invitation | `findByTokenHash`, `findPending`, `listByOrganization(status)` | Correcto |
| INT-IAMR-11 | Todos | `save` dentro de `UnitOfWork.run` que falla | Nada persistido |

### 1.9 Cableado y E2E

**T1.27 — `iam.module.ts`, `index.ts`, import en `AppModule`**: `TypeOrmModule.forFeature(IAM_ORM_ENTITIES)`, `PassportModule`, `JwtModule.registerAsync` (secreto de acceso, `expiresIn: JWT_ACCESS_TTL_SECONDS`), providers con tokens (`USER_REPOSITORY → TypeOrmUserRepository`, etc.), `RolePolicyService` y `AthleteReadScopeService` vía `useClass`, `{ provide: APP_GUARD, useClass: JwtAuthGuard }` (registrado **antes** de `ThrottlerGuard` no aplica: ambos globales; orden de providers: `ThrottlerGuard` en AppModule, `JwtAuthGuard` en IamModule). Agregar a `jest.config.js` el umbral `'./src/modules/iam/'`.

**T1.28 — E2E**

`test/e2e/iam/auth.e2e-spec.ts`

| ID | Tipo | Flujo | Esperado |
|---|---|---|---|
| E2E-AUTH-01 | H | register → `GET /auth/me` con Bearer | 201 + `Set-Cookie: refresh_token=...; HttpOnly; SameSite=Strict; Path=/api/v1/auth`; me 200 con `athleteProfile` |
| E2E-AUTH-02 | H | login → refresh con cookie | 200, nuevo `accessToken` y nueva cookie (valor distinto) |
| E2E-AUTH-03 | H | logout | 204, cookie con `Max-Age=0` / `Expires` pasado |
| E2E-AUTH-04 | N | Email duplicado | 409 `EMAIL_ALREADY_REGISTERED` |
| E2E-AUTH-05 | N | Password errónea / email inexistente | 401 `INVALID_CREDENTIALS` (mismo body) |
| E2E-AUTH-06 | N | `GET /auth/me` sin token / token alterado / refresh token usado como Bearer | 401 |
| E2E-AUTH-07 | N | Usuario desactivado vía SQL tras login | `GET /auth/me` → 401 inmediato |
| E2E-AUTH-08 | N | `POST /auth/refresh` sin cookie | 401 `REFRESH_TOKEN_MISSING` |
| E2E-AUTH-09 | N | Register con campo extra `isActive:false` | 400 `VALIDATION_FAILED` |

`test/e2e/iam/auth-throttling.e2e-spec.ts` — fija `process.env.AUTH_THROTTLE_LIMIT='3'` **antes** de `await import('../../../src/app.module')`.

| ID | Tipo | Flujo | Esperado |
|---|---|---|---|
| E2E-THR-01 | N | 4 logins fallidos seguidos | 4.º → 429 `TOO_MANY_REQUESTS` |
| E2E-THR-02 | H | `GET /health` tras el bloqueo | 200 (throttler `auth` solo aplica a rutas `@AuthThrottle`) |

`test/e2e/iam/organizations-rbac.e2e-spec.ts`

| ID | Tipo | Flujo | Esperado |
|---|---|---|---|
| E2E-ORG-01 | H | Usuario P crea CLUB | 201; `GET /organizations/mine` → rol `PRESIDENT` |
| E2E-ORG-02 | H | P invita a C como COACH → C acepta con token | 201 `{ token }`; accept 200; C en `/members` |
| E2E-ORG-03 | H | C invita a A como ATHLETE → A acepta | OK |
| E2E-ORG-04 | N | C invita COACH | 403 `INVITATION_ROLE_NOT_ALLOWED` |
| E2E-ORG-05 | N | A lista miembros | 403 `INSUFFICIENT_ORG_ROLE` |
| E2E-ORG-06 | N | Otro usuario acepta el token de A | 403 `INVITATION_EMAIL_MISMATCH` |
| E2E-ORG-07 | N | Token expirado (UPDATE `expires_at` vía SQL) | 410 `INVITATION_EXPIRED`; status en DB `EXPIRED` |
| E2E-ORG-08 | H/N | P revoca a C → C llama `GET /organizations/:id/members` | Revocación 200; C recibe 403 **en el siguiente request** |
| E2E-ORG-09 | N | P intenta `leave` siendo único PRESIDENT | 409 `LAST_PRESIDENT` |
| E2E-ORG-10 | E | A sale (`leave`) y es re-invitado y acepta | Misma fila de membresía reactivada (`count = 1`) |
| E2E-ORG-11 | N | `GET /organizations/not-a-uuid` | 400 `INVALID_ORGANIZATION_ID` |

### 1.10 Definition of Done — Fase 1

```bash
pnpm lint && pnpm typecheck
pnpm test:cov                         # global ≥ 90% y ./src/modules/iam/ ≥ 90%
NODE_ENV=test pnpm migration:run
pnpm test:int                         # INT-IAM-*, INT-IAMR-* verdes; coverage repos ≥ 90%
pnpm test:e2e                         # E2E-APP-*, E2E-AUTH-*, E2E-THR-*, E2E-ORG-*
NODE_ENV=test pnpm migration:revert   # × 1 (CreateIamTables)
NODE_ENV=test pnpm migration:run
pnpm build
```
Checklist: ✅ `iam.module.ts` exporta solo `IamFacade` · ✅ ningún JWT contiene roles · ✅ `password_hash` nunca aparece en respuestas (grep en specs de controller) · ✅ `module-boundaries.spec.ts` verde.

---

## Fase 2 — Módulo `equipment`

### 2.1 Objetivo
Catálogo de llantas (`tire_specs`, solo lectura en MVP), CRUD de bicicletas del atleta con regla de bici primaria única, servicio puro `GearingCalculatorService` (Rollout, Gear Inches/California Gearing, Gain Ratio) y `EquipmentFacade` capaz de construir el `bike_snapshot` inmutable que usará `timetrials`.

### 2.2 Migraciones y Seeds

**`1765000200000-CreateEquipmentTables.ts`** — `CreateEquipmentTables1765000200000`

```sql
CREATE TABLE equipment.tire_specs (
  id                          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  brand                       varchar(60)  NOT NULL,
  model                       varchar(80)  NOT NULL,
  size_label                  varchar(20)  NOT NULL,
  effective_circumference_mm  numeric(7,2) NOT NULL,
  effective_diameter_in       numeric(5,2) NOT NULL,
  is_system_default           boolean      NOT NULL DEFAULT false,
  CONSTRAINT uq_tire_specs_brand_model_size UNIQUE (brand, model, size_label),
  CONSTRAINT ck_tire_specs_size_label CHECK (size_label ~ '^(20|24) x [0-9]\.[0-9]{2}$'),
  CONSTRAINT ck_tire_specs_circumference CHECK (effective_circumference_mm > 0),
  CONSTRAINT ck_tire_specs_diameter CHECK (effective_diameter_in > 0)
);

CREATE TABLE equipment.bike_setups (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  athlete_id         uuid         NOT NULL,
  name               varchar(80)  NOT NULL,
  wheel_class        varchar(12)  NOT NULL,
  frame              varchar(80)  NULL,
  frame_size         varchar(20)  NULL,
  handlebar          varchar(80)  NULL,
  handlebar_rise_in  numeric(4,2) NULL,
  crank_length_mm    numeric(5,1) NOT NULL,
  chainring_teeth    integer      NOT NULL,
  rear_cog_teeth     integer      NOT NULL,
  rear_tire_id       uuid         NOT NULL,
  front_tire_id      uuid         NULL,
  default_psi_front  numeric(5,2) NULL,
  default_psi_rear   numeric(5,2) NULL,
  is_primary         boolean      NOT NULL DEFAULT false,
  is_active          boolean      NOT NULL DEFAULT true,
  created_at         timestamptz  NOT NULL DEFAULT now(),
  updated_at         timestamptz  NOT NULL DEFAULT now(),
  CONSTRAINT fk_bike_setups_athlete FOREIGN KEY (athlete_id) REFERENCES iam.athlete_profiles(id) ON DELETE RESTRICT,
  CONSTRAINT fk_bike_setups_rear_tire FOREIGN KEY (rear_tire_id) REFERENCES equipment.tire_specs(id) ON DELETE RESTRICT,
  CONSTRAINT fk_bike_setups_front_tire FOREIGN KEY (front_tire_id) REFERENCES equipment.tire_specs(id) ON DELETE RESTRICT,
  CONSTRAINT ck_bike_setups_wheel_class CHECK (wheel_class IN ('CLASS_20','CRUISER_24')),
  CONSTRAINT ck_bike_setups_crank CHECK (crank_length_mm > 0),
  CONSTRAINT ck_bike_setups_chainring CHECK (chainring_teeth > 0),
  CONSTRAINT ck_bike_setups_cog CHECK (rear_cog_teeth > 0),
  CONSTRAINT ck_bike_setups_rise CHECK (handlebar_rise_in IS NULL OR handlebar_rise_in BETWEEN 0 AND 15),
  CONSTRAINT ck_bike_setups_psi CHECK ((default_psi_front IS NULL OR default_psi_front > 0) AND (default_psi_rear IS NULL OR default_psi_rear > 0)),
  CONSTRAINT ck_bike_setups_primary_requires_active CHECK (NOT is_primary OR is_active)
);
CREATE UNIQUE INDEX uq_bike_setups_one_primary_per_athlete ON equipment.bike_setups (athlete_id) WHERE is_primary;
CREATE INDEX ix_bike_setups_athlete_active ON equipment.bike_setups (athlete_id, is_active);
-- down: DROP TABLE equipment.bike_setups; DROP TABLE equipment.tire_specs;
```

**`1765000200100-SeedTireSpecs.ts`** — `SeedTireSpecs1765000200100` (D16; `is_system_default = true`; `down` = `DELETE ... WHERE id IN (...)`)

| id | brand | model | size_label | circumference_mm | diameter_in |
|---|---|---|---|---|---|
| `10000000-0000-4000-8000-000000000001` | Tioga | Fastr X | 20 x 1.60 | 1530.84 | 19.18 |
| `10000000-0000-4000-8000-000000000002` | Tioga | Fastr X | 20 x 1.75 | 1554.77 | 19.48 |
| `10000000-0000-4000-8000-000000000003` | Tioga | Fastr X | 20 x 1.85 | 1570.73 | 19.68 |
| `10000000-0000-4000-8000-000000000004` | Tioga | Fastr X | 24 x 1.75 | 1872.08 | 23.46 |
| `10000000-0000-4000-8000-000000000005` | Maxxis | Torch | 20 x 1.60 | 1530.84 | 19.18 |
| `10000000-0000-4000-8000-000000000006` | Maxxis | Torch | 20 x 1.75 | 1554.77 | 19.48 |
| `10000000-0000-4000-8000-000000000007` | Maxxis | Torch | 20 x 1.85 | 1570.73 | 19.68 |
| `10000000-0000-4000-8000-000000000008` | Maxxis | Torch | 24 x 1.75 | 1872.08 | 23.46 |
| `10000000-0000-4000-8000-000000000009` | Vee Tire | Speedbooster | 20 x 1.60 | 1530.84 | 19.18 |
| `10000000-0000-4000-8000-000000000010` | Vee Tire | Speedbooster | 20 x 1.75 | 1554.77 | 19.48 |
| `10000000-0000-4000-8000-000000000011` | Vee Tire | Speedbooster | 20 x 1.85 | 1570.73 | 19.68 |
| `10000000-0000-4000-8000-000000000012` | Vee Tire | Speedbooster | 24 x 1.75 | 1872.08 | 23.46 |

> Derivación (D16): ancho 1.60" = 40.64 mm, 1.75" = 44.45 mm, 1.85" = 46.99 mm; diámetro = BSD + 2×ancho (406 → 487.28 / 494.90 / 499.98 mm; 507 → 595.90 mm); circunferencia = π×diámetro; pulgadas = mm / 25.4; redondeo a 2 decimales.

### 2.3 Archivos a crear

```
src/modules/equipment/
├── index.ts
├── equipment.module.ts
├── domain/
│   ├── entities/tire-spec.entity.ts + .spec.ts          # wheelSizeInches(): 20 | 24 (prefijo de size_label)
│   ├── entities/bike-setup.entity.ts + .spec.ts
│   ├── enums/wheel-class.enum.ts                        # CLASS_20 | CRUISER_24
│   ├── errors/equipment.errors.ts + .spec.ts
│   ├── repositories/tire-spec.repository.interface.ts | bike-setup.repository.interface.ts
│   ├── services/gearing-calculator.service.ts + .spec.ts
│   ├── services/bike-snapshot-builder.service.ts + .spec.ts
│   └── value-objects/bike-snapshot.ts                   # tipos BikeSnapshotV1, ComputedGearing, GearingInput
├── application/
│   ├── equipment.facade.ts + .spec.ts
│   ├── equipment.facade.types.ts
│   ├── services/tire-spec.service.ts + .spec.ts
│   ├── services/bike-setup.service.ts + .spec.ts
│   └── views/bike-setup.view.ts | tire-spec.view.ts
├── infrastructure/persistence/
│   ├── entities/tire-spec.orm-entity.ts | bike-setup.orm-entity.ts | index.ts (EQUIPMENT_ORM_ENTITIES)
│   ├── mappers/tire-spec.mapper.ts + .spec.ts | bike-setup.mapper.ts + .spec.ts
│   └── repositories/typeorm-tire-spec.repository.ts | typeorm-bike-setup.repository.ts
├── presentation/
│   ├── controllers/tire-spec.controller.ts + .spec.ts
│   ├── controllers/bike-setup.controller.ts + .spec.ts
│   ├── controllers/gearing.controller.ts + .spec.ts
│   └── dto/create-bike-setup.dto.ts(+spec) | update-bike-setup.dto.ts | list-bike-setups-query.dto.ts
│           gearing-preview.dto.ts(+spec) | bike-setup.response.dto.ts | tire-spec.response.dto.ts | computed-gearing.response.dto.ts
└── testing/equipment.fixtures.ts
src/database/migrations/1765000200000-CreateEquipmentTables.ts
src/database/migrations/1765000200100-SeedTireSpecs.ts
test/integration/equipment/equipment-schema.int-spec.ts
test/integration/equipment/typeorm-tire-spec.repository.int-spec.ts
test/integration/equipment/typeorm-bike-setup.repository.int-spec.ts
test/e2e/equipment/bike-setups.e2e-spec.ts
```

### 2.4 Contratos

```ts
// domain/value-objects/bike-snapshot.ts
export interface GearingInput { chainringTeeth: number; rearCogTeeth: number; rearTireCircumferenceMm: number; rearTireDiameterIn: number; crankLengthMm: number; }
export interface ComputedGearing { rolloutM: number; gearInches: number; gainRatio: number; }   // 2 decimales
export interface TireSnapshot { id: string; brand: string; model: string; sizeLabel: string; effectiveCircumferenceMm: number; effectiveDiameterIn: number; }
export interface BikeSnapshotV1 {
  schemaVersion: 1;
  bikeSetupId: string;
  name: string;
  wheelClass: WheelClass;
  frame: string | null; frameSize: string | null; handlebar: string | null; handlebarRiseIn: number | null;
  crankLengthMm: number; chainringTeeth: number; rearCogTeeth: number;
  rearTire: TireSnapshot; frontTire: TireSnapshot | null;
  psiFront: number | null; psiRear: number | null;          // presiones del día; si no se envían → defaults de la bici
  computedGearing: ComputedGearing;
  capturedAt: string;                                        // ISO-8601 (Clock del servidor)
}

// domain/services/gearing-calculator.service.ts  (sin decoradores; registrado con useClass)
export class GearingCalculatorService {
  compute(input: GearingInput): ComputedGearing;
  // ratio = chainring / cog
  // rolloutM   = roundTo(ratio * (circumferenceMm / 1000), 2)
  // gearInches = roundTo(ratio * diameterIn, 2)
  // gainRatio  = roundTo(ratio * ((diameterIn / 2) / (crankLengthMm / 25.4)), 2)
}

// domain/services/bike-snapshot-builder.service.ts
export class BikeSnapshotBuilderService {
  constructor(private readonly gearing: GearingCalculatorService) {}
  build(input: { bike: BikeSetup; rearTire: TireSpec; frontTire: TireSpec | null; psiFront?: number | null; psiRear?: number | null; capturedAt: Date }): BikeSnapshotV1; // retorna objeto Object.freeze profundo
}

// Entidad
BikeSetup.create(input: CreateBikeSetupProps, rearTire: TireSpec, frontTire: TireSpec | null, clock: Clock): BikeSetup
  update(patch, rearTire, frontTire, clock) | markPrimary(clock) | unmarkPrimary(clock) | archive(clock)

// Repositorios
TireSpecRepository:  findById(id) | findByIds(ids) | list(filter: { sizeLabel?: string }): Promise<TireSpec[]>   // orden brand, model, size_label
BikeSetupRepository: findById(id) | listByAthlete(athleteId, includeArchived: boolean) | findPrimaryByAthlete(athleteId)
                     countActiveByAthlete(athleteId) | clearPrimaryForAthlete(athleteId): Promise<void> | save(bike)
```

**`EquipmentFacade`** (`application/equipment.facade.ts`)

```ts
export interface BikeSetupSummary { id: string; athleteId: string; name: string; wheelClass: WheelClass; isPrimary: boolean; isActive: boolean; computedGearing: ComputedGearing; }
@Injectable()
export class EquipmentFacade {
  getBikeSetup(bikeSetupId: string): Promise<BikeSetupSummary | null>;
  getPrimaryBikeSetup(athleteId: string): Promise<BikeSetupSummary | null>;
  computeGearing(input: GearingInput): ComputedGearing;
  /** Lanza: BIKE_SETUP_NOT_FOUND | BIKE_SETUP_NOT_OWNED | BIKE_SETUP_REQUIRED. Acepta bicis archivadas (sync offline tardío). */
  buildBikeSnapshot(input: { athleteId: string; bikeSetupId: string | null; psiFront?: number | null; psiRear?: number | null }): Promise<BikeSnapshotV1>;
}
```
`index.ts` exporta: `EquipmentModule`, `EquipmentFacade`, `BikeSetupSummary`, `BikeSnapshotV1`, `ComputedGearing`, `GearingInput`, `TireSnapshot`, `WheelClass`.
**Eventos:** ninguno emitido ni consumido en el MVP (el snapshot se obtiene sincrónicamente vía Facade).

**Errores `equipment`:** `BIKE_SETUP_NOT_FOUND` (404) · `BIKE_SETUP_NOT_OWNED` (403) · `BIKE_SETUP_ARCHIVED` (409) · `BIKE_SETUP_REQUIRED`, `TIRE_SPEC_NOT_FOUND`, `TIRE_WHEEL_CLASS_MISMATCH`, `INVALID_GEARING_INPUT`, `INVALID_BIKE_SETUP` (422).

### 2.5 Endpoints (todos JWT; requieren `athleteProfileId` salvo tire-specs y preview → si falta: 403 `ATHLETE_PROFILE_REQUIRED`)

| Método | Ruta | Body/Query | Respuesta |
|---|---|---|---|
| GET | `/equipment/tire-specs` | `?sizeLabel` | 200 `TireSpecResponseDto[]` |
| GET | `/equipment/gearing-calculations` | `GearingCalculationQueryDto { chainringTeeth, rearCogTeeth, rearTireId, crankLengthMm }` | 200 `ComputedGearingResponseDto` |
| GET | `/equipment/bike-setups` | `?includeArchived=false` | 200 `BikeSetupResponseDto[]` (primaria primero, luego `created_at DESC`) |
| POST | `/equipment/bike-setups` | `CreateBikeSetupDto` | 201 |
| GET | `/equipment/bike-setups/:bikeSetupId` | — | 200 (404 si no es del atleta: anti-enumeración) |
| PATCH | `/equipment/bike-setups/:bikeSetupId` | `UpdateBikeSetupDto` (incluye promoción primaria `{ isPrimary: true }`) | 200 |
| DELETE | `/equipment/bike-setups/:bikeSetupId` | — | 204 (archiva: `is_active=false`, `is_primary=false`) |

`CreateBikeSetupDto`: `name` 1..80; `wheelClass` enum; `frame`/`handlebar` ≤ 80; `frameSize` ≤ 20; `handlebarRiseIn` 0..15 (2 dec.); `crankLengthMm` 100..200 (máx. 1 decimal); `chainringTeeth` int 20..60; `rearCogTeeth` int 10..25; `rearTireId` UUID; `frontTireId?` UUID; `defaultPsiFront?`/`defaultPsiRear?` 10..150 (2 dec.); `isPrimary?` boolean. `BikeSetupResponseDto` incluye `computedGearing`.

### 2.6 Orden TDD estricto

**T2.1 — `equipment.errors.spec.ts` → errores + enum `WheelClass`** (tabla código/clase, como IAM-ERR-01).

**T2.2 — `gearing-calculator.service.spec.ts` → `gearing-calculator.service.ts`** (cobertura 100%)

| ID | Tipo | Entrada (plato/piñón, llanta, biela) | Esperado `rolloutM / gearInches / gainRatio` |
|---|---|---|---|
| EQ-GEAR-01 | H | 44/16, 1554.77 mm / 19.48 in, 175 mm | `4.28 / 53.57 / 3.89` |
| EQ-GEAR-02 | H | 43/16, 1530.84 / 19.18, 170 | `4.11 / 51.55 / 3.85` |
| EQ-GEAR-03 | H | 41/18, 1872.08 / 23.46, 177.5 (cruiser) | `4.26 / 53.44 / 3.82` |
| EQ-GEAR-04 | E | Ratio 1:1 (16/16), 1000 mm / 20 in, 254 mm | `1.00 / 20.00 / 1.00` |
| EQ-GEAR-05 | E | Resultado con 3.er decimal = 5 (`51.54625`) | Redondeo half-up → `51.55` |
| EQ-GEAR-06 | N | `rearCogTeeth = 0` / negativo | `INVALID_GEARING_INPUT` (`details.field = 'rearCogTeeth'`) |
| EQ-GEAR-07 | N | `crankLengthMm = 0` / negativo | `INVALID_GEARING_INPUT` |
| EQ-GEAR-08 | N | `chainringTeeth = 0`, `circunferencia ≤ 0`, `diámetro ≤ 0` | `INVALID_GEARING_INPUT` |
| EQ-GEAR-09 | N | Dientes no enteros (`44.5`) / `NaN` / `Infinity` | `INVALID_GEARING_INPUT` |
| EQ-GEAR-10 | E | Pureza | Misma entrada ⇒ misma salida; no muta el input |

**T2.3 — `tire-spec.entity.spec.ts` → `tire-spec.entity.ts`**

| ID | Tipo | Escenario | Esperado |
|---|---|---|---|
| EQ-TIRE-01 | H | `size_label '20 x 1.75'` / `'24 x 1.75'` | `wheelSizeInches()` = 20 / 24 |
| EQ-TIRE-02 | H | `isCompatibleWith(CLASS_20)` con llanta 20" | `true`; con 24" → `false` |
| EQ-TIRE-03 | N | `restore` con label `'26 x 2.10'` | `INVALID_BIKE_SETUP` (defensivo) |

**T2.4 — `bike-setup.entity.spec.ts` → `bike-setup.entity.ts`**

| ID | Tipo | Escenario | Esperado |
|---|---|---|---|
| EQ-BIKE-01 | H | `create` CLASS_20 con llanta trasera 20" | `isActive=true`, `isPrimary=false` |
| EQ-BIKE-02 | N | CLASS_20 con trasera 24" / CRUISER_24 con trasera 20" | `TIRE_WHEEL_CLASS_MISMATCH` |
| EQ-BIKE-03 | N | Delantera incompatible con `wheelClass` | `TIRE_WHEEL_CLASS_MISMATCH` |
| EQ-BIKE-04 | E | Sin delantera | Aceptado (`frontTireId=null`) |
| EQ-BIKE-05 | N | `name` vacío/81 chars, dientes ≤ 0, biela ≤ 0 | `INVALID_BIKE_SETUP` |
| EQ-BIKE-06 | H | `markPrimary` / `unmarkPrimary` | Flags + `updatedAt` |
| EQ-BIKE-07 | N | `markPrimary` en archivada | `BIKE_SETUP_ARCHIVED` |
| EQ-BIKE-08 | H | `archive()` de primaria | `isActive=false` **y** `isPrimary=false` |
| EQ-BIKE-09 | N | `update` en archivada | `BIKE_SETUP_ARCHIVED` |
| EQ-BIKE-10 | E | `update` cambiando `wheelClass` sin cambiar llantas incompatibles | `TIRE_WHEEL_CLASS_MISMATCH` |

**T2.5 — `bike-snapshot-builder.service.spec.ts` → `bike-snapshot-builder.service.ts`**

| ID | Tipo | Escenario | Esperado |
|---|---|---|---|
| EQ-SNAP-01 | H | Bici completa + psi del día `{ front: 32, rear: 45 }` | Snapshot `schemaVersion: 1`, todos los campos, `psiFront=32`, `computedGearing` = EQ-GEAR-01, `capturedAt` ISO |
| EQ-SNAP-02 | E | psi del día omitidas | Usa `defaultPsiFront/Rear` de la bici |
| EQ-SNAP-03 | E | psi omitidas y sin defaults | `null` |
| EQ-SNAP-04 | E | Sin llanta delantera | `frontTire: null` |
| EQ-SNAP-05 | H | Inmutabilidad | `Object.isFrozen(snapshot)` y `Object.isFrozen(snapshot.computedGearing)`; mutar después la entidad `BikeSetup` no altera el snapshot |
| EQ-SNAP-06 | H | Gearing usa SOLO la llanta trasera | Cambiar la delantera no cambia `computedGearing` |

**T2.6 — Schema int-spec `equipment-schema.int-spec.ts` → migraciones `CreateEquipmentTables` + `SeedTireSpecs`** (+ `ALL_MIGRATIONS`, `db-cleaner`, `insertBikeSetup` en factories)

| ID | Tipo | Escenario | Esperado |
|---|---|---|---|
| INT-EQ-01 | H | Seed | 12 filas `is_system_default = true` con valores exactos de §2.2 |
| INT-EQ-02 | N | Segunda bici `is_primary=true` para el mismo atleta | `23505` `uq_bike_setups_one_primary_per_athlete` |
| INT-EQ-03 | E | Primarias en atletas distintos | Permitido |
| INT-EQ-04 | N | `is_primary=true, is_active=false` | `23514` `ck_bike_setups_primary_requires_active` |
| INT-EQ-05 | N | `rear_cog_teeth=0`, `chainring_teeth=-1`, `crank_length_mm=0`, `wheel_class='BMX'` | `23514` con `ck_*` correspondiente |
| INT-EQ-06 | N | `athlete_id` inexistente / `rear_tire_id` inexistente | `23503` |
| INT-EQ-07 | N | `size_label='26 x 2.10'` | `23514` `ck_tire_specs_size_label` |
| INT-EQ-08 | N | `DELETE` de una `tire_spec` usada | `23503` (RESTRICT) |

**T2.7 — Mappers specs → ORM entities + mappers** (round-trip; `numeric` → `number`; nulos preservados).

**T2.8 — `tire-spec.service.spec.ts` → `tire-spec.service.ts`**

| ID | Tipo | Escenario | Esperado |
|---|---|---|---|
| EQ-TS-01 | H | `list()` / `list({ sizeLabel: '20 x 1.75' })` | Delegación y mapeo a view |
| EQ-TS-02 | E | Filtro sin resultados | `[]` |

**T2.9 — `bike-setup.service.spec.ts` → `bike-setup.service.ts`**

| ID | Tipo | Escenario | Esperado |
|---|---|---|---|
| EQ-BS-01 | H | Primera bici del atleta (`countActive = 0`) | Se marca primaria automáticamente |
| EQ-BS-02 | H | Segunda bici con `isPrimary=true` | En UoW: `clearPrimaryForAthlete` **antes** de `save` (orden verificado) |
| EQ-BS-03 | E | Segunda bici sin `isPrimary` | `isPrimary=false`; no limpia primaria |
| EQ-BS-04 | N | Actor sin perfil de atleta | `ATHLETE_PROFILE_REQUIRED` |
| EQ-BS-05 | N | `rearTireId` / `frontTireId` inexistente | `TIRE_SPEC_NOT_FOUND` |
| EQ-BS-06 | H | `get`/`update` propia | View con `computedGearing` recalculado |
| EQ-BS-07 | N | `get`/`update`/`setPrimary`/`archive` de bici ajena | `BIKE_SETUP_NOT_FOUND` |
| EQ-BS-08 | H | `setPrimary` | UoW: limpia + marca |
| EQ-BS-09 | E | `setPrimary` sobre la que ya es primaria | Idempotente (sin escrituras) |
| EQ-BS-10 | H | `archive` de primaria | Archivada; no reasigna otra primaria |
| EQ-BS-11 | E | `archive` de ya archivada | Idempotente (204) |
| EQ-BS-12 | H | `list(includeArchived=false/true)` | Filtra correctamente |
| EQ-BS-13 | H | `previewGearing` | Usa llanta trasera del catálogo |

**T2.10 — `equipment.facade.spec.ts` → `equipment.facade.ts`**

| ID | Tipo | Escenario | Esperado |
|---|---|---|---|
| EQ-FAC-01 | H | `buildBikeSnapshot` con `bikeSetupId` propio | Snapshot completo |
| EQ-FAC-02 | E | `bikeSetupId = null` con primaria activa | Snapshot de la primaria |
| EQ-FAC-03 | N | `bikeSetupId = null` sin primaria | `BIKE_SETUP_REQUIRED` |
| EQ-FAC-04 | N | Bici de otro atleta | `BIKE_SETUP_NOT_OWNED` |
| EQ-FAC-05 | N | Bici inexistente | `BIKE_SETUP_NOT_FOUND` |
| EQ-FAC-06 | E | Bici archivada propia | Snapshot permitido |
| EQ-FAC-07 | H | `getBikeSetup`, `getPrimaryBikeSetup` (existente / `null`), `computeGearing` | Correcto |

**T2.11 — DTO specs (`create-bike-setup.dto.spec.ts`, `gearing-preview.dto.spec.ts`)**

| ID | Tipo | Escenario | Esperado |
|---|---|---|---|
| EQ-DTO-01 | H | Payload completo válido | 0 errores |
| EQ-DTO-02 | E | Límites exactos (plato 20 y 60, piñón 10 y 25, biela 100.0 y 200.0, 172.5) | Válidos |
| EQ-DTO-03 | N | Plato 19/61, piñón 9/26, biela 172.55 (2 decimales), `rearTireId` no-UUID | Errores por campo |
| EQ-DTO-04 | N | Campo extra `athleteId` (el atleta sale del token) | Error `forbidNonWhitelisted` |

**T2.12 — Controller specs → controllers** (delegación con `user.athleteProfileId`, códigos HTTP de §2.5, `DELETE` → 204, mapeo a ResponseDto con `computedGearing`).

### 2.7 Tests de Integración (repositorios)

**T2.13 — `typeorm-tire-spec.repository.int-spec.ts`, `typeorm-bike-setup.repository.int-spec.ts` → repositorios**

| ID | Tipo | Escenario | Esperado |
|---|---|---|---|
| INT-EQR-01 | H | `TireSpec.list()` | 12 seeds ordenadas `brand, model, size_label`; valores `number` |
| INT-EQR-02 | H | `BikeSetup.save` + `findById` | Round-trip con decimales exactos (`172.5`, `32.50`) |
| INT-EQR-03 | H | `clearPrimaryForAthlete` + `save(nueva primaria)` en `UnitOfWork.run` | Una sola primaria |
| INT-EQR-04 | N | Dos `setPrimary` concurrentes (`Promise.all`) sin limpiar | Uno falla con `23505` (la DB es la última línea de defensa) |
| INT-EQR-05 | H | `listByAthlete(includeArchived)`, `findPrimaryByAthlete`, `countActiveByAthlete` | Correctos |

### 2.8 E2E

**T2.14 — `equipment.module.ts` (importa `IamModule`? **No**: no lo necesita; usa `user.athleteProfileId` del token-context) + `index.ts` + `AppModule` + umbral `'./src/modules/equipment/'` + `test/e2e/equipment/bike-setups.e2e-spec.ts`**

| ID | Tipo | Flujo | Esperado |
|---|---|---|---|
| E2E-EQ-01 | H | `GET /equipment/tire-specs` | 12 llantas |
| E2E-EQ-02 | H | Crear bici 44/16 con Maxxis Torch 20x1.75, biela 175 | 201, `isPrimary=true`, `computedGearing = { rolloutM: 4.28, gearInches: 53.57, gainRatio: 3.89 }` |
| E2E-EQ-03 | H | Crear segunda bici `isPrimary=true` | La primera queda `isPrimary=false` |
| E2E-EQ-04 | N | Usuario B consulta bici de A | 404 `BIKE_SETUP_NOT_FOUND` |
| E2E-EQ-05 | N | CLASS_20 con llanta 24" | 422 `TIRE_WHEEL_CLASS_MISMATCH` |
| E2E-EQ-06 | N | Usuario sin perfil de atleta crea bici | 403 `ATHLETE_PROFILE_REQUIRED` |
| E2E-EQ-07 | H | `DELETE` → `GET` lista por defecto | No aparece; con `includeArchived=true` aparece archivada |
| E2E-EQ-08 | N | `rearCogTeeth: 0` | 400 `VALIDATION_FAILED` |
| E2E-EQ-09 | H | `POST /equipment/gearing/preview` | Mismos valores que EQ-GEAR-02 |

### 2.9 Definition of Done — Fase 2

```bash
pnpm lint && pnpm typecheck
pnpm test:cov                         # ./src/modules/equipment/ ≥ 90%; gearing-calculator.service.ts = 100%
NODE_ENV=test pnpm migration:run
pnpm test:int
pnpm test:e2e
NODE_ENV=test pnpm migration:revert   # × 2 (SeedTireSpecs, CreateEquipmentTables)
NODE_ENV=test pnpm migration:run
pnpm build
```
Checklist: ✅ `GearingCalculatorService` sin imports de `@nestjs/*` · ✅ `EquipmentModule` exporta solo `EquipmentFacade` · ✅ `bike_setups.athlete_id` es UUID escalar (sin `@ManyToOne` a `iam`).

---

## Fase 3 — Módulo `training`

### 3.1 Objetivo
Ciclos de entrenamiento (de organización o personales), sesiones de organización y autónomas con FK compuesta `(cycle_id, organization_id)`, asistencia en 2 pasos (RSVP del atleta + confirmación del entrenador), reporte de fatiga (`rpe_fatigue` 1..10), cálculo derivado de sRPE y `TrainingFacade`.

### 3.2 Migraciones

**`1765000300000-CreateTrainingTables.ts`** — `CreateTrainingTables1765000300000`

```sql
CREATE TABLE training.training_cycles (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id  uuid         NULL,
  name             varchar(120) NOT NULL,
  start_date       date         NOT NULL,
  end_date         date         NOT NULL,
  notes            text         NULL,
  created_by       uuid         NOT NULL,
  created_at       timestamptz  NOT NULL DEFAULT now(),
  CONSTRAINT uq_training_cycles_id_org UNIQUE (id, organization_id),          -- destino de la FK compuesta
  CONSTRAINT fk_training_cycles_organization FOREIGN KEY (organization_id) REFERENCES iam.organizations(id) ON DELETE RESTRICT,
  CONSTRAINT fk_training_cycles_created_by FOREIGN KEY (created_by) REFERENCES iam.users(id) ON DELETE RESTRICT,
  CONSTRAINT ck_training_cycles_dates CHECK (end_date >= start_date)
);
CREATE INDEX ix_training_cycles_org_start ON training.training_cycles (organization_id, start_date DESC);
CREATE INDEX ix_training_cycles_created_by ON training.training_cycles (created_by);

CREATE TABLE training.training_sessions (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id   uuid         NULL,
  cycle_id          uuid         NULL,
  track_id          uuid         NULL,              -- FK a timetrials.tracks se agrega en Fase 4 (A8)
  title             varchar(150) NOT NULL,
  session_type      varchar(12)  NOT NULL,
  scheduled_at      timestamptz  NOT NULL,
  duration_minutes  integer      NULL,
  visibility        varchar(12)  NOT NULL,
  status            varchar(12)  NOT NULL DEFAULT 'SCHEDULED',
  plan_notes        text         NULL,
  coach_summary     text         NULL,
  created_by        uuid         NOT NULL,
  created_at        timestamptz  NOT NULL DEFAULT now(),
  updated_at        timestamptz  NOT NULL DEFAULT now(),
  CONSTRAINT fk_training_sessions_organization FOREIGN KEY (organization_id) REFERENCES iam.organizations(id) ON DELETE RESTRICT,
  CONSTRAINT fk_training_sessions_cycle FOREIGN KEY (cycle_id) REFERENCES training.training_cycles(id) ON DELETE RESTRICT,
  CONSTRAINT fk_training_sessions_cycle_org FOREIGN KEY (cycle_id, organization_id)
    REFERENCES training.training_cycles(id, organization_id) ON DELETE RESTRICT,   -- MATCH SIMPLE (A9)
  CONSTRAINT fk_training_sessions_created_by FOREIGN KEY (created_by) REFERENCES iam.users(id) ON DELETE RESTRICT,
  CONSTRAINT ck_training_sessions_type CHECK (session_type IN ('TRACK','GATE_START','SPRINTS','TIME_TRIAL','OTHER')),
  CONSTRAINT ck_training_sessions_visibility CHECK (visibility IN ('ORGANIZATION','PRIVATE')),
  CONSTRAINT ck_training_sessions_status CHECK (status IN ('SCHEDULED','IN_PROGRESS','COMPLETED','CANCELLED')),
  CONSTRAINT ck_training_sessions_duration CHECK (duration_minutes IS NULL OR duration_minutes BETWEEN 1 AND 600),
  CONSTRAINT ck_training_sessions_autonomous_private CHECK (organization_id IS NOT NULL OR visibility = 'PRIVATE')
);
CREATE INDEX ix_training_sessions_org_scheduled ON training.training_sessions (organization_id, scheduled_at DESC);
CREATE INDEX ix_training_sessions_created_by_scheduled ON training.training_sessions (created_by, scheduled_at DESC);
CREATE INDEX ix_training_sessions_cycle ON training.training_sessions (cycle_id);
CREATE INDEX ix_training_sessions_track ON training.training_sessions (track_id);

CREATE TABLE training.session_attendances (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id     uuid        NOT NULL,
  athlete_id     uuid        NOT NULL,
  rsvp_status    varchar(10) NOT NULL DEFAULT 'PENDING',
  rsvp_at        timestamptz NULL,
  actual_status  varchar(10) NULL,
  rpe_fatigue    integer     NULL,
  athlete_notes  text        NULL,
  confirmed_by   uuid        NULL,
  updated_at     timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_session_attendances_session_athlete UNIQUE (session_id, athlete_id),
  CONSTRAINT fk_session_attendances_session FOREIGN KEY (session_id) REFERENCES training.training_sessions(id) ON DELETE RESTRICT,
  CONSTRAINT fk_session_attendances_athlete FOREIGN KEY (athlete_id) REFERENCES iam.athlete_profiles(id) ON DELETE RESTRICT,
  CONSTRAINT fk_session_attendances_confirmed_by FOREIGN KEY (confirmed_by) REFERENCES iam.users(id) ON DELETE RESTRICT,
  CONSTRAINT ck_session_attendances_rsvp CHECK (rsvp_status IN ('PENDING','GOING','NOT_GOING')),
  CONSTRAINT ck_session_attendances_rsvp_at CHECK (rsvp_status = 'PENDING' OR rsvp_at IS NOT NULL),
  CONSTRAINT ck_session_attendances_actual CHECK (actual_status IS NULL OR actual_status IN ('PRESENT','ABSENT','INJURED','EXCUSED')),
  CONSTRAINT ck_session_attendances_confirmation CHECK ((actual_status IS NULL) = (confirmed_by IS NULL)),
  CONSTRAINT ck_session_attendances_rpe_range CHECK (rpe_fatigue IS NULL OR rpe_fatigue BETWEEN 1 AND 10),
  CONSTRAINT ck_session_attendances_rpe_requires_present CHECK (rpe_fatigue IS NULL OR actual_status = 'PRESENT'),
  CONSTRAINT ck_session_attendances_notes_length CHECK (athlete_notes IS NULL OR length(athlete_notes) <= 1000)
);
CREATE INDEX ix_session_attendances_athlete ON training.session_attendances (athlete_id, session_id);
-- down: DROP TABLE training.session_attendances; DROP TABLE training.training_sessions; DROP TABLE training.training_cycles;
```
Seeds: ninguno.

### 3.3 Archivos a crear

```
src/modules/training/
├── index.ts
├── training.module.ts                    # imports: [IamModule, TypeOrmModule.forFeature(TRAINING_ORM_ENTITIES)]
├── domain/
│   ├── entities/training-cycle.entity.ts + .spec.ts
│   ├── entities/training-session.entity.ts + .spec.ts
│   ├── entities/session-attendance.entity.ts + .spec.ts
│   ├── enums/session-type.enum.ts | session-status.enum.ts | rsvp-status.enum.ts | actual-attendance-status.enum.ts
│   ├── errors/training.errors.ts + .spec.ts
│   ├── repositories/training-cycle.repository.interface.ts | training-session.repository.interface.ts | session-attendance.repository.interface.ts
│   ├── services/training-load-calculator.service.ts + .spec.ts       # sRPE puro
│   └── services/session-access-policy.service.ts + .spec.ts          # quién lee / gestiona una sesión
├── application/
│   ├── training.facade.ts + .spec.ts
│   ├── training.facade.types.ts
│   ├── services/training-cycle.service.ts + .spec.ts
│   ├── services/training-session.service.ts + .spec.ts
│   ├── services/attendance.service.ts + .spec.ts
│   └── views/training-cycle.view.ts | training-session.view.ts | attendance.view.ts
├── infrastructure/persistence/
│   ├── entities/training-cycle.orm-entity.ts | training-session.orm-entity.ts | session-attendance.orm-entity.ts | index.ts (TRAINING_ORM_ENTITIES)
│   ├── mappers/*.mapper.ts + .spec.ts (×3)
│   └── repositories/typeorm-training-cycle.repository.ts | typeorm-training-session.repository.ts | typeorm-session-attendance.repository.ts
├── presentation/
│   ├── controllers/training-cycle.controller.ts + .spec.ts
│   ├── controllers/training-session.controller.ts + .spec.ts
│   ├── controllers/attendance.controller.ts + .spec.ts
│   └── dto/create-training-cycle.dto.ts(+spec) | update-training-cycle.dto.ts | list-training-cycles-query.dto.ts
│           create-training-session.dto.ts(+spec) | update-training-session.dto.ts | list-training-sessions-query.dto.ts(+spec)
│           change-session-status.dto.ts | rsvp.dto.ts | confirm-attendances.dto.ts(+spec) | report-fatigue.dto.ts(+spec)
│           training-cycle.response.dto.ts | training-session.response.dto.ts | attendance.response.dto.ts
└── testing/training.fixtures.ts
src/database/migrations/1765000300000-CreateTrainingTables.ts
test/integration/training/training-schema.int-spec.ts
test/integration/training/typeorm-training-cycle.repository.int-spec.ts
test/integration/training/typeorm-training-session.repository.int-spec.ts
test/integration/training/typeorm-session-attendance.repository.int-spec.ts
test/e2e/training/org-session-attendance.e2e-spec.ts
test/e2e/training/autonomous-session.e2e-spec.ts
```

### 3.4 Contratos

```ts
// Entidades
TrainingCycle.create({ organizationId: string | null; name; startDate; endDate; notes?; createdBy }, clock)
  update(patch) ; isPersonal(): boolean
TrainingSession.createForOrganization({ organizationId; cycleId?; trackId?; title; sessionType; scheduledAt: Date; durationMinutes?; visibility?: Visibility /* default ORGANIZATION */; planNotes?; createdBy }, clock)
TrainingSession.createAutonomous({ cycleId?; trackId?; title; sessionType; scheduledAt; durationMinutes?; planNotes?; createdBy }, clock)  // visibility = PRIVATE, organizationId = null
  isAutonomous(): boolean
  changeStatus(next: SessionStatus, clock): void
  update(patch: { title?; scheduledAt?; durationMinutes?; trackId?; cycleId?; planNotes?; coachSummary? }, clock): void
SessionAttendance.createPending(sessionId, athleteId, clock)
SessionAttendance.createAutonomousPresent(sessionId, athleteId, creatorUserId, clock)   // rsvp GOING + rsvpAt + PRESENT + confirmedBy
  rsvp(status: GOING | NOT_GOING, clock) ; confirm(actual: ActualAttendanceStatus, byUserId, clock) ; reportFatigue(rpe: number, notes: string | null, clock)

// Servicios puros
export class TrainingLoadCalculatorService { computeSrpe(rpeFatigue: number | null, durationMinutes: number | null): number | null; }
export class SessionAccessPolicyService {
  canRead(input: { session: SessionAccessInfo; viewer: { userId: string; athleteProfileId: string | null; rolesInSessionOrg: MembershipRole[]; hasAttendance: boolean } }): boolean;
  canManage(input: { session: SessionAccessInfo; viewer: { userId: string; rolesInSessionOrg: MembershipRole[] } }): boolean;
}

// Repositorios
TrainingCycleRepository:     findById(id) | listByOrganization(orgId) | listPersonal(userId) | save(c)
TrainingSessionRepository:   findById(id) | findByIds(ids) | listForOrganization(orgId, filter, page, viewer) | listForUser(userId, athleteProfileId, filter, page) | save(s)
SessionAttendanceRepository: findBySessionAndAthlete(sessionId, athleteId) | listBySession(sessionId) | save(a) | saveMany(as)
```

**Reglas deterministas de la sesión**

| Regla | Detalle | Error |
|---|---|---|
| Transiciones válidas | `SCHEDULED→IN_PROGRESS`, `SCHEDULED→COMPLETED`, `SCHEDULED→CANCELLED`, `IN_PROGRESS→COMPLETED`, `IN_PROGRESS→CANCELLED`. `COMPLETED` y `CANCELLED` son terminales. | `INVALID_STATUS_TRANSITION` (409) |
| Edición | `CANCELLED` → nada editable. `COMPLETED` → solo `coachSummary` y `durationMinutes`. | `SESSION_NOT_EDITABLE` (409) |
| Autónoma | `organizationId = null` ⇒ `visibility = PRIVATE` (si el DTO envía `ORGANIZATION` → error); requiere `athleteProfileId`; crea asistencia PRESENT en la misma transacción. | `AUTONOMOUS_SESSION_MUST_BE_PRIVATE` (422), `ATHLETE_PROFILE_REQUIRED` (403) |
| De organización | Solo staff (`COACH`/`PRESIDENT` activo) de la org; crea asistencias `PENDING` para todos los ATHLETE activos (D10). | `SESSION_MANAGEMENT_DENIED` (403) |
| Ciclo | Sesión de org ⇒ `cycle.organizationId === session.organizationId`. Autónoma ⇒ `cycle.organizationId === null && cycle.createdBy === actor`. | `CYCLE_SCOPE_MISMATCH` (422), `TRAINING_CYCLE_NOT_FOUND` (422) |
| Lectura | Autónoma: solo creador. Org `ORGANIZATION`: cualquier miembro activo. Org `PRIVATE`: staff + atletas con fila de asistencia. Detalle: staff/creador ven todas las asistencias; atleta solo la propia. | `TRAINING_SESSION_NOT_FOUND` (404, anti-enumeración) |
| RSVP | Solo sesiones de org en `SCHEDULED`; atleta debe ser ATHLETE activo; si no tiene fila (se unió después) se crea. | `RSVP_NOT_APPLICABLE` (422), `SESSION_NOT_OPEN_FOR_RSVP` (409), `NOT_SESSION_PARTICIPANT` (403) |
| Confirmación (pasar lista) | Solo staff de la org; sesión no `CANCELLED`; todos los `athleteId` deben ser ATHLETE activos o tener fila; operación atómica (todo o nada). `confirm` con estado ≠ `PRESENT` limpia `rpe_fatigue`. | `SESSION_CANCELLED` (409), `NOT_SESSION_PARTICIPANT` (422, `details.athleteIds`), `ATTENDANCE_CONFIRMATION_NOT_APPLICABLE` (422 en autónomas) |
| Fatiga | Atleta propio; fila existente con `actual_status = PRESENT`; `rpe` entero 1..10; notas ≤ 1000; sesión no `CANCELLED`. | `ATTENDANCE_NOT_PRESENT` (422), `INVALID_RPE` (422), `SESSION_CANCELLED` (409) |

**`TrainingFacade`**

```ts
export interface SessionContext {
  id: string; organizationId: string | null; cycleId: string | null; trackId: string | null;
  visibility: Visibility; status: SessionStatus; sessionType: SessionType;
  scheduledAt: Date; durationMinutes: number | null; createdBy: string;
}
@Injectable()
export class TrainingFacade {
  getSessionContext(sessionId: string): Promise<SessionContext | null>;
  getSessionContexts(sessionIds: string[]): Promise<SessionContext[]>;     // [] sin query si vacío
  computeSrpe(rpeFatigue: number | null, durationMinutes: number | null): number | null;
}
```
`index.ts` exporta: `TrainingModule`, `TrainingFacade`, `SessionContext`, `SessionStatus`, `SessionType`.
**Eventos:** ninguno emitido ni consumido en el MVP.

### 3.5 Endpoints (todos JWT)

| Método | Ruta | Acceso (verificado en servicio vía `IamFacade`) | Respuesta |
|---|---|---|---|
| POST | `/training/cycles` | Org: staff · Personal: usuario con perfil | 201 |
| GET | `/training/cycles` | `?organizationId` → miembro activo; sin él → ciclos personales propios | 200 |
| PATCH | `/training/cycles/:cycleId` | Staff de su org / creador si personal | 200 |
| POST | `/training/sessions` | §3.4 | 201 `TrainingSessionResponseDto` (con asistencias visibles) |
| GET | `/training/sessions` | `ListTrainingSessionsQueryDto { organizationId?, from?, to?, status?, limit, offset }` | 200 `Paginated` (orden `scheduled_at DESC, id DESC`) |
| GET | `/training/sessions/:sessionId` | Regla de lectura | 200 (incluye `srpe` por asistencia) |
| PATCH | `/training/sessions/:sessionId` | `canManage` · campos parciales y/o transición `{ status }` | 200 |
| PUT | `/training/sessions/:sessionId/attendances` | Staff · `{ items: [{ athleteId, actualStatus }] }` (1..200, `athleteId` únicos) | 200 lista |
| PUT | `/training/sessions/:sessionId/attendances/me/rsvp` | Atleta participante · `{ rsvpStatus: GOING \| NOT_GOING }` | 200 |
| PUT | `/training/sessions/:sessionId/attendances/me/fatigue` | Atleta · `{ rpeFatigue: 1..10, athleteNotes?: ≤1000 }` | 200 |

`canManage`: sesión de org → staff de la org; autónoma → `createdBy === actor`.

### 3.6 Orden TDD estricto

**T3.1 — `training.errors.spec.ts` → errores + enums.**

**T3.2 — `training-load-calculator.service.spec.ts` → `training-load-calculator.service.ts`** (100%)

| ID | Tipo | Entrada `(rpe, duración)` | Esperado |
|---|---|---|---|
| TR-SRPE-01 | H | `(7, 60)` | `420` |
| TR-SRPE-02 | E | `(1, 1)` / `(10, 600)` | `1` / `6000` |
| TR-SRPE-03 | E | `(null, 60)` / `(7, null)` / `(null, null)` | `null` |
| TR-SRPE-04 | N | `(0, 60)`, `(11, 60)`, `(7.5, 60)` | `INVALID_RPE` |
| TR-SRPE-05 | N | `(7, 0)`, `(7, -5)` | `INVALID_DURATION` |

**T3.3 — `training-cycle.entity.spec.ts` → `training-cycle.entity.ts`**

| ID | Tipo | Escenario | Esperado |
|---|---|---|---|
| TR-CYC-01 | H | Ciclo de org / personal | `isPersonal()` false / true |
| TR-CYC-02 | E | `startDate === endDate` | Válido |
| TR-CYC-03 | N | `endDate < startDate` | `INVALID_CYCLE_DATES` (422) |
| TR-CYC-04 | N | Nombre vacío / > 120 | `INVALID_CYCLE` |

**T3.4 — `training-session.entity.spec.ts` → `training-session.entity.ts`**

| ID | Tipo | Escenario | Esperado |
|---|---|---|---|
| TR-SES-01 | H | `createForOrganization` sin visibilidad | `ORGANIZATION`, `SCHEDULED` |
| TR-SES-02 | H | `createAutonomous` | `organizationId=null`, `PRIVATE` |
| TR-SES-03 | H | Cada transición válida (tabla §3.4, 5 casos parametrizados) | Estado nuevo + `updatedAt` |
| TR-SES-04 | N | `COMPLETED→*`, `CANCELLED→*`, `IN_PROGRESS→SCHEDULED`, mismo estado | `INVALID_STATUS_TRANSITION` |
| TR-SES-05 | N | `update({ title })` en `CANCELLED` | `SESSION_NOT_EDITABLE` |
| TR-SES-06 | E | `update({ coachSummary, durationMinutes })` en `COMPLETED` | Permitido |
| TR-SES-07 | N | `update({ title })` en `COMPLETED` | `SESSION_NOT_EDITABLE` |
| TR-SES-08 | N | `durationMinutes` 0 / 601, título vacío / 151 | `INVALID_SESSION` |

**T3.5 — `session-attendance.entity.spec.ts` → `session-attendance.entity.ts`**

| ID | Tipo | Escenario | Esperado |
|---|---|---|---|
| TR-ATT-01 | H | `createPending` | `PENDING`, `rsvpAt=null`, `actual=null` |
| TR-ATT-02 | H | `createAutonomousPresent` | `GOING`, `rsvpAt=now`, `PRESENT`, `confirmedBy=creator` |
| TR-ATT-03 | H | `rsvp(GOING)` → `rsvp(NOT_GOING)` | Cambia y actualiza `rsvpAt` |
| TR-ATT-04 | H | `confirm(PRESENT, coach)` | `actual=PRESENT`, `confirmedBy=coach` |
| TR-ATT-05 | E | `confirm(ABSENT)` sobre fila PRESENT con `rpe=8` | `rpeFatigue=null` (mantiene invariante DB) |
| TR-ATT-06 | E | Atleta `NOT_GOING` confirmado `PRESENT` por coach | Permitido (la confirmación es la fuente de verdad) |
| TR-ATT-07 | H | `reportFatigue(8, 'piernas cargadas')` con PRESENT | Guardado |
| TR-ATT-08 | N | `reportFatigue` con `actual` null/ABSENT/INJURED/EXCUSED | `ATTENDANCE_NOT_PRESENT` |
| TR-ATT-09 | N | `reportFatigue(0 \| 11 \| 7.5)` | `INVALID_RPE` |
| TR-ATT-10 | E | `reportFatigue(1)` y `(10)`; notas de 1000 chars | Válidos |
| TR-ATT-11 | N | Notas de 1001 chars | `INVALID_ATTENDANCE_NOTES` |

**T3.6 — `session-access-policy.service.spec.ts` → `session-access-policy.service.ts`**

| ID | Tipo | Escenario | `canRead` / `canManage` |
|---|---|---|---|
| TR-ACC-01 | H | Autónoma, viewer = creador | `true` / `true` |
| TR-ACC-02 | N | Autónoma, viewer = coach del atleta | `false` / `false` |
| TR-ACC-03 | H | Org `ORGANIZATION`, viewer ATHLETE activo | `true` / `false` |
| TR-ACC-04 | H | Org cualquiera, viewer COACH o PRESIDENT | `true` / `true` |
| TR-ACC-05 | E | Org `PRIVATE`, ATHLETE con fila de asistencia | `true` / `false` |
| TR-ACC-06 | N | Org `PRIVATE`, ATHLETE sin fila | `false` / `false` |
| TR-ACC-07 | N | Org, viewer sin roles (no miembro o revocado) | `false` / `false` |

**T3.7 — `training-schema.int-spec.ts` → migración `CreateTrainingTables`** (+ `ALL_MIGRATIONS`, cleaner, factories `insertTrainingCycle`, `insertTrainingSession`, `insertAttendance`)

| ID | Tipo | Escenario | Esperado |
|---|---|---|---|
| INT-TR-01 | H | Sesión org O con ciclo de O | Insertada |
| INT-TR-02 | N | **Sesión org O con ciclo de org P** | `23503` `fk_training_sessions_cycle_org` |
| INT-TR-03 | N | Sesión org O con ciclo personal (org NULL) | `23503` `fk_training_sessions_cycle_org` |
| INT-TR-04 | N | Sesión autónoma con `cycle_id` inexistente | `23503` `fk_training_sessions_cycle` (A9) |
| INT-TR-05 | E | Sesión autónoma con ciclo personal / sesión org sin ciclo | Insertadas |
| INT-TR-06 | N | Sesión `organization_id NULL` y `visibility='ORGANIZATION'` | `23514` `ck_training_sessions_autonomous_private` |
| INT-TR-07 | N | Ciclo con `end_date < start_date` | `23514` `ck_training_cycles_dates` |
| INT-TR-08 | N | Asistencia duplicada `(session, athlete)` | `23505` `uq_session_attendances_session_athlete` |
| INT-TR-09 | N | `rpe_fatigue` 0 / 11 | `23514` `ck_session_attendances_rpe_range` |
| INT-TR-10 | N | `rpe_fatigue=5` con `actual_status='ABSENT'` o NULL | `23514` `ck_session_attendances_rpe_requires_present` |
| INT-TR-11 | N | `actual_status='PRESENT'` sin `confirmed_by` | `23514` `ck_session_attendances_confirmation` |
| INT-TR-12 | N | `rsvp_status='GOING'` sin `rsvp_at` | `23514` `ck_session_attendances_rsvp_at` |
| INT-TR-13 | N | `duration_minutes=0`, `session_type='RACE'`, `status='DONE'` | `23514` |
| INT-TR-14 | N | `athlete_id` inexistente en asistencia | `23503` |
| INT-TR-15 | H | Índices `ix_training_sessions_*`, `ix_session_attendances_athlete` | Existen |

**T3.8 — Mapper specs → ORM entities + mappers.**

**T3.9 — `training-cycle.service.spec.ts` → `training-cycle.service.ts`**

| ID | Tipo | Escenario | Esperado |
|---|---|---|---|
| TR-CS-01 | H | COACH crea ciclo de su org | Guardado con `createdBy` |
| TR-CS-02 | N | ATHLETE crea ciclo de org | `SESSION_MANAGEMENT_DENIED` |
| TR-CS-03 | H | Usuario con perfil crea ciclo personal | OK |
| TR-CS-04 | N | Usuario sin perfil crea ciclo personal | `ATHLETE_PROFILE_REQUIRED` |
| TR-CS-05 | H/N | `list(organizationId)` miembro / no miembro | Lista / `INSUFFICIENT_ORG_ROLE` |
| TR-CS-06 | N | `update` de ciclo personal ajeno | `TRAINING_CYCLE_NOT_FOUND` (404) |

**T3.10 — `training-session.service.spec.ts` → `training-session.service.ts`**

| ID | Tipo | Escenario | Esperado |
|---|---|---|---|
| TR-SS-01 | H | COACH crea sesión de org con 3 atletas activos | UoW: sesión + 3 asistencias `PENDING` (`saveMany`) |
| TR-SS-02 | E | Org sin atletas activos | Sesión creada, 0 asistencias |
| TR-SS-03 | N | ATHLETE crea sesión de org | `SESSION_MANAGEMENT_DENIED` |
| TR-SS-04 | H | Atleta crea sesión autónoma | `PRIVATE` + asistencia PRESENT (GOING, `confirmedBy`=actor) en la misma transacción |
| TR-SS-05 | N | Autónoma con `visibility: ORGANIZATION` | `AUTONOMOUS_SESSION_MUST_BE_PRIVATE` |
| TR-SS-06 | N | Autónoma sin perfil | `ATHLETE_PROFILE_REQUIRED` |
| TR-SS-07 | N | Sesión org con ciclo de otra org / autónoma con ciclo de org / con ciclo personal ajeno | `CYCLE_SCOPE_MISMATCH` |
| TR-SS-08 | N | `cycleId` inexistente | `TRAINING_CYCLE_NOT_FOUND` |
| TR-SS-09 | H | `getById` como staff | Todas las asistencias con `srpe` calculado |
| TR-SS-10 | E | `getById` como ATHLETE | Solo su asistencia |
| TR-SS-11 | N | `getById` sin acceso / inexistente | `TRAINING_SESSION_NOT_FOUND` |
| TR-SS-12 | H/N | `changeStatus` por staff / por ATHLETE | OK / `SESSION_MANAGEMENT_DENIED` |
| TR-SS-13 | H | `list` con `organizationId` (miembro) y sin él (propias + con asistencia) | Delegación correcta con filtros/paginación |
| TR-SS-14 | N | `list` con `from > to` | `INVALID_DATE_RANGE` (422) |
| TR-SS-15 | H/N | `update` campos permitidos / no permitidos por estado | OK / `SESSION_NOT_EDITABLE` |

**T3.11 — `attendance.service.spec.ts` → `attendance.service.ts`**

| ID | Tipo | Escenario | Esperado |
|---|---|---|---|
| TR-AS-01 | H | Atleta RSVP `GOING` en sesión `SCHEDULED` | Actualizado |
| TR-AS-02 | E | Atleta que se unió tras crear la sesión (sin fila) | Se crea fila y se aplica RSVP |
| TR-AS-03 | N | RSVP en sesión `IN_PROGRESS`/`COMPLETED`/`CANCELLED` | `SESSION_NOT_OPEN_FOR_RSVP` |
| TR-AS-04 | N | RSVP en autónoma | `RSVP_NOT_APPLICABLE` |
| TR-AS-05 | N | RSVP de no miembro / membresía revocada | `NOT_SESSION_PARTICIPANT` |
| TR-AS-06 | H | Coach confirma lista de 3 | UoW: 3 filas con `confirmedBy=coach` |
| TR-AS-07 | N | Lista con 1 atleta no participante | `NOT_SESSION_PARTICIPANT`, `details.athleteIds=[...]`, nada guardado |
| TR-AS-08 | N | Confirmación por ATHLETE / en sesión `CANCELLED` / en autónoma | `SESSION_MANAGEMENT_DENIED` / `SESSION_CANCELLED` / `ATTENDANCE_CONFIRMATION_NOT_APPLICABLE` |
| TR-AS-09 | H | Atleta reporta fatiga 8 siendo PRESENT | Guardado; respuesta incluye `srpe = 8 × duration` |
| TR-AS-10 | E | Fatiga con `duration_minutes = null` | Guardado; `srpe=null` |
| TR-AS-11 | N | Fatiga sin fila / no PRESENT | `ATTENDANCE_NOT_PRESENT` |
| TR-AS-12 | E | Re-reportar fatiga | Sobrescribe (último valor gana) |

**T3.12 — `training.facade.spec.ts` → `training.facade.ts`**

| ID | Tipo | Escenario | Esperado |
|---|---|---|---|
| TR-FAC-01 | H | `getSessionContext` existente | `SessionContext` completo |
| TR-FAC-02 | N | Inexistente | `null` |
| TR-FAC-03 | E | `getSessionContexts([])` | `[]` sin query |
| TR-FAC-04 | H | `computeSrpe` | Delega en `TrainingLoadCalculatorService` |

**T3.13 — DTO specs**

| ID | Tipo | Escenario | Esperado |
|---|---|---|---|
| TR-DTO-01 | H | `CreateTrainingSessionDto` válido (ISO `scheduledAt`) | 0 errores |
| TR-DTO-02 | N | `sessionType='RACE'`, `scheduledAt='mañana'`, `durationMinutes=0` | Errores |
| TR-DTO-03 | N | `ConfirmAttendancesDto` con `items=[]`, 201 items o `athleteId` duplicado | Errores |
| TR-DTO-04 | N | `ReportFatigueDto.rpeFatigue` = 0, 11, 7.5, `'8'` sin transform numérico válido | Errores (con `transform` `'8'` → 8 válido) |
| TR-DTO-05 | N | `ListTrainingSessionsQueryDto.status='X'`, `from='2026-13-01'` | Errores |

**T3.14 — Controller specs → controllers** (delegación, status codes de §3.5, `ResponseDto.from`).

### 3.7 Tests de Integración (repositorios)

**T3.15 — `typeorm-training-*.repository.int-spec.ts` → repositorios**

| ID | Tipo | Escenario | Esperado |
|---|---|---|---|
| INT-TRR-01 | H | `listForOrganization` con `from/to/status` + paginación | Orden `scheduled_at DESC, id DESC`; `total` correcto |
| INT-TRR-02 | E | `listForOrganization` como ATHLETE excluye `PRIVATE` sin asistencia | Correcto |
| INT-TRR-03 | H | `listForUser` | Autónomas propias + sesiones de org donde tiene fila; sin duplicados |
| INT-TRR-04 | H | `saveMany` de asistencias dentro de UoW que falla | 0 filas |
| INT-TRR-05 | H | `findBySessionAndAthlete`, `listBySession` | Correctos |
| INT-TRR-06 | H | `findByIds` sesiones | Solo existentes |

### 3.8 E2E

**T3.16 — `training.module.ts` + `index.ts` + `AppModule` + umbral `'./src/modules/training/'`**

`test/e2e/training/org-session-attendance.e2e-spec.ts`

| ID | Tipo | Flujo | Esperado |
|---|---|---|---|
| E2E-TR-01 | H | Coach crea ciclo + sesión de club (60 min) con 2 atletas activos | 201; 2 asistencias `PENDING` |
| E2E-TR-02 | H | Atleta A1 RSVP `GOING`, A2 `NOT_GOING` | 200 |
| E2E-TR-03 | H | Coach → `IN_PROGRESS`; pasa lista A1 `PRESENT`, A2 `EXCUSED` | 200 |
| E2E-TR-04 | H | A1 reporta fatiga 7 | 200, `srpe = 420` |
| E2E-TR-05 | N | A2 reporta fatiga | 422 `ATTENDANCE_NOT_PRESENT` |
| E2E-TR-06 | N | A1 intenta pasar lista | 403 `SESSION_MANAGEMENT_DENIED` |
| E2E-TR-07 | N | Coach crea sesión con ciclo de otra org | 422 `CYCLE_SCOPE_MISMATCH` |
| E2E-TR-08 | N | Usuario externo `GET /training/sessions/:id` | 404 |
| E2E-TR-09 | N | RSVP tras `COMPLETED` | 409 `SESSION_NOT_OPEN_FOR_RSVP` |
| E2E-TR-10 | N | `COMPLETED → IN_PROGRESS` | 409 `INVALID_STATUS_TRANSITION` |

`test/e2e/training/autonomous-session.e2e-spec.ts`

| ID | Tipo | Flujo | Esperado |
|---|---|---|---|
| E2E-TRA-01 | H | Atleta autónomo (0 membresías) crea sesión | 201, `visibility=PRIVATE`, asistencia propia `PRESENT` |
| E2E-TRA-02 | H | Reporta fatiga 6 en sesión de 45 min | `srpe = 270` |
| E2E-TRA-03 | N | Crea autónoma con `visibility: ORGANIZATION` | 422 `AUTONOMOUS_SESSION_MUST_BE_PRIVATE` |
| E2E-TRA-04 | N | Otro usuario lee la sesión | 404 |

### 3.9 Definition of Done — Fase 3

```bash
pnpm lint && pnpm typecheck
pnpm test:cov                         # ./src/modules/training/ ≥ 90%; training-load-calculator.service.ts = 100%
NODE_ENV=test pnpm migration:run
pnpm test:int                         # INT-TR-02/03/04 (FK compuesta) obligatoriamente verdes
pnpm test:e2e
NODE_ENV=test pnpm migration:revert   # × 1 (CreateTrainingTables)
NODE_ENV=test pnpm migration:run
pnpm build
```
Checklist: ✅ FK compuesta + FK simple presentes (`pg_constraint`) · ✅ sRPE nunca persistido · ✅ `TrainingModule` exporta solo `TrainingFacade`.

---

## Fase 4 — Módulo `timetrials`

### 4.1 Objetivo
Núcleo *offline-first* del MVP: catálogo de pistas (`tracks`, con seed de pistas verificadas de Colombia) y tipos de prueba (`test_types`, con seed global y tipos personalizados por organización), bloques de toma de tiempos (`time_trial_blocks`, heredando `track_id` de `training_sessions`), rondas (`time_trial_rounds`) con tiempos enteros en milisegundos, `bike_snapshot` (`JSONB`) inmutable construido por servidor vía `EquipmentFacade`, trigger de inmutabilidad en DB (D12), sincronización *offline* estrictamente idempotente (`POST /api/v1/timetrials/sync`) usando UUIDs generados por el cliente, publicación del evento `timetrials.round.recorded`, invalidación auditada de rondas y `TimeTrialsFacade`. Además, agrega la FK pendiente `training.training_sessions.track_id -> timetrials.tracks(id)` (A8).

### 4.2 Migraciones y Seeds

**`1765000400000-CreateTimeTrialsTables.ts`** — `CreateTimeTrialsTables1765000400000`

```sql
CREATE TABLE timetrials.tracks (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name           varchar(120) NOT NULL,
  city           varchar(100) NOT NULL,
  length_meters  integer      NULL,
  surface_type   varchar(12)  NULL,
  is_verified    boolean      NOT NULL DEFAULT false,
  created_by     uuid         NULL,
  created_at     timestamptz  NOT NULL DEFAULT now(),
  CONSTRAINT fk_tracks_created_by FOREIGN KEY (created_by) REFERENCES iam.users(id) ON DELETE RESTRICT,
  CONSTRAINT ck_tracks_name_not_blank CHECK (length(btrim(name)) >= 2),
  CONSTRAINT ck_tracks_city_not_blank CHECK (length(btrim(city)) >= 2),
  CONSTRAINT ck_tracks_length CHECK (length_meters IS NULL OR length_meters BETWEEN 50 AND 1000),
  CONSTRAINT ck_tracks_surface CHECK (surface_type IS NULL OR surface_type IN ('SOILTAC','DIRT','ASPHALT','MIXED'))
);
CREATE UNIQUE INDEX uq_tracks_name_city_ci ON timetrials.tracks (lower(btrim(name)), lower(btrim(city)));
CREATE INDEX ix_tracks_verified_city ON timetrials.tracks (is_verified, city);

CREATE TABLE timetrials.test_types (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id    uuid        NULL,
  name               varchar(80) NOT NULL,
  category           varchar(16) NOT NULL,
  distance_meters    integer     NULL,
  is_system_default  boolean     NOT NULL DEFAULT false,
  CONSTRAINT fk_test_types_organization FOREIGN KEY (organization_id) REFERENCES iam.organizations(id) ON DELETE RESTRICT,
  CONSTRAINT ck_test_types_name_not_blank CHECK (length(btrim(name)) >= 2),
  CONSTRAINT ck_test_types_category CHECK (category IN ('FULL_LAP','STRAIGHT','HOLESHOT','GATE_START','SPRINT','OTHER')),
  CONSTRAINT ck_test_types_distance CHECK (distance_meters IS NULL OR distance_meters BETWEEN 1 AND 2000),
  CONSTRAINT ck_test_types_default_scope CHECK (NOT is_system_default OR organization_id IS NULL)
);
CREATE UNIQUE INDEX uq_test_types_global_name_ci ON timetrials.test_types (lower(btrim(name))) WHERE organization_id IS NULL;
CREATE UNIQUE INDEX uq_test_types_org_name_ci ON timetrials.test_types (organization_id, lower(btrim(name))) WHERE organization_id IS NOT NULL;
CREATE INDEX ix_test_types_org ON timetrials.test_types (organization_id);

CREATE TABLE timetrials.time_trial_blocks (
  id               uuid PRIMARY KEY,                         -- UUID generado en cliente (offline-first)
  session_id       uuid        NOT NULL,
  test_type_id     uuid        NOT NULL,
  track_condition  varchar(10) NOT NULL,
  wind_condition   varchar(12) NULL,
  timing_method    varchar(20) NOT NULL,
  has_rivals       boolean     NOT NULL DEFAULT false,
  notes            text        NULL,
  created_by       uuid        NOT NULL,
  created_at       timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT fk_tt_blocks_session FOREIGN KEY (session_id) REFERENCES training.training_sessions(id) ON DELETE RESTRICT,
  CONSTRAINT fk_tt_blocks_test_type FOREIGN KEY (test_type_id) REFERENCES timetrials.test_types(id) ON DELETE RESTRICT,
  CONSTRAINT fk_tt_blocks_created_by FOREIGN KEY (created_by) REFERENCES iam.users(id) ON DELETE RESTRICT,
  CONSTRAINT ck_tt_blocks_track_condition CHECK (track_condition IN ('DRY','WET','MUDDY','LOOSE')),
  CONSTRAINT ck_tt_blocks_wind_condition CHECK (wind_condition IS NULL OR wind_condition IN ('NONE','HEADWIND','TAILWIND','CROSSWIND')),
  CONSTRAINT ck_tt_blocks_timing_method CHECK (timing_method IN ('PHOTOCELL','MANUAL_STOPWATCH','TRANSPONDER'))
);
CREATE INDEX ix_tt_blocks_session ON timetrials.time_trial_blocks (session_id);
CREATE INDEX ix_tt_blocks_test_type ON timetrials.time_trial_blocks (test_type_id);

CREATE TABLE timetrials.time_trial_rounds (
  id                   uuid PRIMARY KEY,                     -- UUID generado en cliente (clave de idempotencia)
  block_id             uuid        NOT NULL,
  athlete_id           uuid        NOT NULL,
  round_number         integer     NOT NULL,
  time_ms              integer     NOT NULL,
  reaction_time_ms     integer     NULL,
  rest_seconds         integer     NULL,
  splits               jsonb       NULL,
  bike_setup_id        uuid        NULL,
  bike_snapshot        jsonb       NOT NULL,
  is_valid             boolean     NOT NULL DEFAULT true,
  invalidation_reason  varchar(255) NULL,
  visibility           varchar(12) NOT NULL,
  recorded_at          timestamptz NOT NULL,
  recorded_by          uuid        NOT NULL,
  synced_at            timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT fk_tt_rounds_block FOREIGN KEY (block_id) REFERENCES timetrials.time_trial_blocks(id) ON DELETE RESTRICT,
  CONSTRAINT fk_tt_rounds_athlete FOREIGN KEY (athlete_id) REFERENCES iam.athlete_profiles(id) ON DELETE RESTRICT,
  CONSTRAINT fk_tt_rounds_bike_setup FOREIGN KEY (bike_setup_id) REFERENCES equipment.bike_setups(id) ON DELETE RESTRICT,
  CONSTRAINT fk_tt_rounds_recorded_by FOREIGN KEY (recorded_by) REFERENCES iam.users(id) ON DELETE RESTRICT,
  CONSTRAINT uq_tt_rounds_block_athlete_round UNIQUE (block_id, athlete_id, round_number),
  CONSTRAINT ck_tt_rounds_round_number CHECK (round_number >= 1),
  CONSTRAINT ck_tt_rounds_time_ms CHECK (time_ms > 0),
  CONSTRAINT ck_tt_rounds_reaction_time_ms CHECK (reaction_time_ms IS NULL OR reaction_time_ms > 0),
  CONSTRAINT ck_tt_rounds_rest_seconds CHECK (rest_seconds IS NULL OR rest_seconds >= 0),
  CONSTRAINT ck_tt_rounds_visibility CHECK (visibility IN ('ORGANIZATION','PRIVATE')),
  CONSTRAINT ck_tt_rounds_invalidation CHECK ((is_valid = true AND invalidation_reason IS NULL) OR (is_valid = false AND invalidation_reason IS NOT NULL AND length(btrim(invalidation_reason)) > 0))
);
-- Índices analíticos para Fase 6 (curva de evolución, PRs, recuperación, leaderboards)
CREATE INDEX ix_tt_rounds_athlete_recorded ON timetrials.time_trial_rounds (athlete_id, recorded_at DESC);
CREATE INDEX ix_tt_rounds_athlete_valid_time ON timetrials.time_trial_rounds (athlete_id, time_ms ASC) WHERE is_valid = true;
CREATE INDEX ix_tt_rounds_block_athlete_round ON timetrials.time_trial_rounds (block_id, athlete_id, round_number ASC);
CREATE INDEX ix_tt_rounds_valid_visibility ON timetrials.time_trial_rounds (visibility, block_id, time_ms ASC) WHERE is_valid = true;

-- Trigger de inmutabilidad (D12): solo is_valid e invalidation_reason pueden cambiar; DELETE prohibido
CREATE OR REPLACE FUNCTION timetrials.enforce_round_immutability() RETURNS trigger AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'time_trial_rounds rows cannot be deleted' USING ERRCODE = 'P0001';
  END IF;
  IF (
    NEW.id IS DISTINCT FROM OLD.id OR
    NEW.block_id IS DISTINCT FROM OLD.block_id OR
    NEW.athlete_id IS DISTINCT FROM OLD.athlete_id OR
    NEW.round_number IS DISTINCT FROM OLD.round_number OR
    NEW.time_ms IS DISTINCT FROM OLD.time_ms OR
    NEW.reaction_time_ms IS DISTINCT FROM OLD.reaction_time_ms OR
    NEW.rest_seconds IS DISTINCT FROM OLD.rest_seconds OR
    NEW.splits IS DISTINCT FROM OLD.splits OR
    NEW.bike_setup_id IS DISTINCT FROM OLD.bike_setup_id OR
    NEW.bike_snapshot IS DISTINCT FROM OLD.bike_snapshot OR
    NEW.visibility IS DISTINCT FROM OLD.visibility OR
    NEW.recorded_at IS DISTINCT FROM OLD.recorded_at OR
    NEW.recorded_by IS DISTINCT FROM OLD.recorded_by OR
    NEW.synced_at IS DISTINCT FROM OLD.synced_at
  ) THEN
    RAISE EXCEPTION 'time_trial_rounds immutable fields cannot be modified' USING ERRCODE = 'P0001';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_tt_rounds_immutability
BEFORE UPDATE OR DELETE ON timetrials.time_trial_rounds
FOR EACH ROW EXECUTE FUNCTION timetrials.enforce_round_immutability();

-- down:
DROP TRIGGER IF EXISTS trg_tt_rounds_immutability ON timetrials.time_trial_rounds;
DROP FUNCTION IF EXISTS timetrials.enforce_round_immutability();
DROP TABLE timetrials.time_trial_rounds;
DROP TABLE timetrials.time_trial_blocks;
DROP TABLE timetrials.test_types;
DROP TABLE timetrials.tracks;
```

**`1765000400100-AddTrainingSessionTrackFk.ts`** — `AddTrainingSessionTrackFk1765000400100` (A8)
- `up`: `ALTER TABLE training.training_sessions ADD CONSTRAINT fk_training_sessions_track FOREIGN KEY (track_id) REFERENCES timetrials.tracks(id) ON DELETE RESTRICT;`
- `down`: `ALTER TABLE training.training_sessions DROP CONSTRAINT IF EXISTS fk_training_sessions_track;`

**`1765000400200-SeedTracksAndTestTypes.ts`** — `SeedTracksAndTestTypes1765000400200` (D15, D17; `down` = `DELETE ... WHERE id IN (...)`)

Pistas verificadas de Colombia (`is_verified = true`, `length_meters = NULL`, `surface_type = NULL`, `created_by = NULL`):

| id | name | city |
|---|---|---|
| `20000000-0000-4000-8000-000000000001` | Pista Challenger Cali | Cali |
| `20000000-0000-4000-8000-000000000002` | Pista Supercross Mariana Pajón | Medellín |
| `20000000-0000-4000-8000-000000000003` | Pista PRD Bogotá | Bogotá |
| `20000000-0000-4000-8000-000000000004` | Pista Peñamonte | Ubaté |

Tipos de prueba globales (`organization_id = NULL`, `is_system_default = true`, `distance_meters = NULL`):

| id | name | category |
|---|---|---|
| `30000000-0000-4000-8000-000000000001` | Vuelta Completa | `FULL_LAP` |
| `30000000-0000-4000-8000-000000000002` | Holeshot | `HOLESHOT` |
| `30000000-0000-4000-8000-000000000003` | Primera Recta | `STRAIGHT` |
| `30000000-0000-4000-8000-000000000004` | Salida de Partidor | `GATE_START` |

### 4.3 Archivos a crear

```
src/modules/timetrials/
├── index.ts
├── timetrials.module.ts                  # imports: [IamModule, EquipmentModule, TrainingModule, TypeOrmModule.forFeature(TIMETRIALS_ORM_ENTITIES)]
├── domain/
│   ├── entities/track.entity.ts + .spec.ts
│   ├── entities/test-type.entity.ts + .spec.ts
│   ├── entities/time-trial-block.entity.ts + .spec.ts
│   ├── entities/time-trial-round.entity.ts + .spec.ts
│   ├── enums/surface-type.enum.ts | test-type-category.enum.ts | track-condition.enum.ts | wind-condition.enum.ts | timing-method.enum.ts
│   ├── errors/timetrials.errors.ts + .spec.ts
│   ├── events/round-recorded.event.ts
│   ├── repositories/track.repository.interface.ts | test-type.repository.interface.ts
│   │                time-trial-block.repository.interface.ts | time-trial-round.repository.interface.ts
│   └── value-objects/split-entry.ts      # { label: string; timeMs: number }
├── application/
│   ├── timetrials.facade.ts + .spec.ts
│   ├── timetrials.facade.types.ts
│   ├── services/track.service.ts + .spec.ts
│   ├── services/test-type.service.ts + .spec.ts
│   ├── services/time-trial-sync.service.ts + .spec.ts
│   ├── services/time-trial-query.service.ts + .spec.ts
│   └── views/track.view.ts | test-type.view.ts | time-trial-block.view.ts | time-trial-round.view.ts | sync-result.view.ts
├── infrastructure/persistence/
│   ├── entities/{track,test-type,time-trial-block,time-trial-round}.orm-entity.ts + index.ts (TIMETRIALS_ORM_ENTITIES)
│   ├── mappers/{track,test-type,time-trial-block,time-trial-round}.mapper.ts + .spec.ts (×4)
│   └── repositories/typeorm-{track,test-type,time-trial-block,time-trial-round}.repository.ts (×4)
├── presentation/
│   ├── controllers/track.controller.ts + .spec.ts
│   ├── controllers/test-type.controller.ts + .spec.ts
│   ├── controllers/time-trial.controller.ts + .spec.ts
│   └── dto/create-track.dto.ts(+spec) | list-tracks-query.dto.ts | track.response.dto.ts
│           create-test-type.dto.ts(+spec) | list-test-types-query.dto.ts | test-type.response.dto.ts
│           sync-time-trials.dto.ts(+spec) | sync-time-trials.response.dto.ts
│           invalidate-round.dto.ts(+spec) | list-rounds-query.dto.ts | time-trial-block.response.dto.ts | time-trial-round.response.dto.ts
└── testing/timetrials.fixtures.ts
src/database/migrations/1765000400000-CreateTimeTrialsTables.ts
src/database/migrations/1765000400100-AddTrainingSessionTrackFk.ts
src/database/migrations/1765000400200-SeedTracksAndTestTypes.ts
test/integration/timetrials/timetrials-schema.int-spec.ts
test/integration/timetrials/typeorm-{track,test-type,time-trial-block,time-trial-round}.repository.int-spec.ts
test/e2e/timetrials/offline-sync.e2e-spec.ts
test/e2e/timetrials/timetrials-visibility-rbac.e2e-spec.ts
```

### 4.4 Contratos

```ts
// domain/value-objects/split-entry.ts
export interface SplitEntry { label: string; timeMs: number; }   // label 1..40 chars, timeMs > 0 entero; máximo 10 splits, orden estrictamente creciente y último split <= round.timeMs

// Entidades
Track.create({ name, city, lengthMeters?, surfaceType?, createdBy }, clock): Track   // isVerified = false
TestType.createForOrganization({ organizationId, name, category, distanceMeters? }): TestType  // isSystemDefault = false
TimeTrialBlock.create({ id /* cliente */, sessionId, testTypeId, trackCondition, windCondition?, timingMethod, hasRivals, notes?, createdBy }, clock): TimeTrialBlock
TimeTrialRound.create({
  id /* cliente */, blockId, athleteId, roundNumber, timeMs, reactionTimeMs?, restSeconds?, splits?,
  bikeSetupId, bikeSnapshot: BikeSnapshotV1, visibility, recordedAt: Date, recordedBy
}, clock): TimeTrialRound   // isValid=true, invalidationReason=null, syncedAt=clock.now()
  invalidate(reason: string): void     // idempotente si ya está inválida? NO → lanza ROUND_ALREADY_INVALIDATED (409)

// Repositorios
TrackRepository:           findById(id) | existsByNameAndCity(name, city) | list(filter: { city?; verifiedOnly? }) | save(track)
TestTypeRepository:        findById(id) | existsByNameInScope(organizationId, name) | listAvailableForOrganization(orgId: string | null) | save(tt)
TimeTrialBlockRepository:  findById(id) | findByIds(ids) | listBySession(sessionId) | save(block)
TimeTrialRoundRepository:  findById(id) | findByIds(ids) | listByBlock(blockId) | listByAthlete(athleteId, filter, page)
                           save(round) | updateValidation(round): Promise<void>   // UPDATE explícito solo de is_valid e invalidation_reason
```

**Algoritmo determinista de `TimeTrialSyncService.sync(actor, dto)` (D11, D13):**

Entrada `SyncTimeTrialsDto`: `{ blocks: SyncBlockItemDto[] }` (1..20 bloques; cada bloque trae `id` UUID cliente, `sessionId`, `testTypeId`, condiciones, `rounds: SyncRoundItemDto[]` 0..200; cada ronda trae `id` UUID cliente, `athleteId`, `roundNumber`, `timeMs`, `reactionTimeMs?`, `restSeconds?`, `splits?`, `bikeSetupId?`, `psiFront?`, `psiRear?`, `visibility?`, `recordedAt`).

Para cada bloque `b` en `dto.blocks` (en una transacción `unitOfWork.run` por bloque):
1. Verificar si `b.id` ya existe en `time_trial_blocks`:
   - Si existe → validar que `actor` tenga permiso de escritura sobre su `sessionId` (si no → bloque `REJECTED` `SESSION_WRITE_DENIED`, sus rondas no se procesan). Marcar bloque como `ALREADY_SYNCED`.
   - Si no existe → validar:
     - `session = await trainingFacade.getSessionContext(b.sessionId)` → si null → `REJECTED` `TRAINING_SESSION_NOT_FOUND`.
     - Si `session.status === CANCELLED` → `REJECTED` `SESSION_CANCELLED`.
     - Permiso de escritura en la sesión: si sesión autónoma → `session.createdBy === actor.userId`; si sesión de org → `iamFacade.isStaffOf(actor.userId, session.organizationId)` OR (`actor.athleteProfileId !== null` y todas las rondas del bloque son del propio `actor.athleteProfileId` y es atleta activo de la org). Si no → `REJECTED` `SESSION_WRITE_DENIED`.
     - `testType = await testTypeRepo.findById(b.testTypeId)` → si null o (`testType.organizationId !== null && testType.organizationId !== session.organizationId`) → `REJECTED` `TEST_TYPE_NOT_FOUND`.
     - Persistir `TimeTrialBlock`, marcar bloque como `CREATED`.
2. Para cada ronda `r` en `b.rounds`, dentro de un **anidado** `unitOfWork.run()` (`SAVEPOINT`):
   - Si `r.id` ya existe en `time_trial_rounds`:
     - Verificar que pertenezca al mismo `block_id` y `athlete_id` (si coincide → `ALREADY_SYNCED`, **no** emitir evento ni tocar la fila; si el UUID ya existe con otro `block_id`/`athlete_id` → `REJECTED` `ROUND_ID_CONFLICT`).
   - Si no existe:
     - Validar permiso sobre `r.athleteId`: `actor.athleteProfileId === r.athleteId` OR (`session.organizationId !== null && await iamFacade.isStaffOf(actor.userId, session.organizationId) && await iamFacade.isActiveAthleteOf(r.athleteId, session.organizationId)`). Si no → `REJECTED` `ATHLETE_RECORD_DENIED`.
     - Determinar visibilidad: si sesión autónoma → forzar `PRIVATE` (si cliente envió `ORGANIZATION` → `REJECTED` `AUTONOMOUS_ROUND_MUST_BE_PRIVATE`); si sesión de org → `r.visibility ?? Visibility.ORGANIZATION`.
     - Construir `bikeSnapshot = await equipmentFacade.buildBikeSnapshot({ athleteId: r.athleteId, bikeSetupId: r.bikeSetupId ?? null, psiFront: r.psiFront, psiRear: r.psiRear })`. Errores (`BIKE_SETUP_REQUIRED`, `BIKE_SETUP_NOT_FOUND`, `BIKE_SETUP_NOT_OWNED`) → `REJECTED` con ese código.
     - Crear entidad `TimeTrialRound` (valida `timeMs > 0`, `splits` consistentes, etc.). Persistir; si viola `uq_tt_rounds_block_athlete_round` → `REJECTED` `DUPLICATE_ROUND_NUMBER`.
     - Marcar ronda como `CREATED` y acumular el payload de `RoundRecordedEvent` en lista en memoria `eventsToEmit`.
   - Si falla cualquier paso dentro del `SAVEPOINT`, el `SAVEPOINT` hace rollback, el bloque continúa con la siguiente ronda, y se registra `{ id: r.id, status: 'REJECTED', errorCode, message }`.
3. **Después** de que la transacción del bloque commitee, emitir cada evento acumulado con `eventEmitter.emitAsync(TIMETRIALS_EVENTS.ROUND_RECORDED, event)`.

Respuesta `SyncTimeTrialsResponseDto` (HTTP 200):
```ts
{
  summary: { blocksCreated: number; blocksAlreadySynced: number; blocksRejected: number; roundsCreated: number; roundsAlreadySynced: number; roundsRejected: number };
  blocks: Array<{ id: string; status: 'CREATED' | 'ALREADY_SYNCED' | 'REJECTED'; errorCode?: string; message?: string; rounds: Array<{ id: string; status: 'CREATED' | 'ALREADY_SYNCED' | 'REJECTED'; syncedAt?: string; errorCode?: string; message?: string }> }>;
}
```

**Contrato de `TimeTrialsFacade` y Eventos**

```ts
// src/modules/timetrials/application/timetrials.facade.types.ts
export interface TrackSummary { id: string; name: string; city: string; lengthMeters: number | null; surfaceType: SurfaceType | null; isVerified: boolean; }
export interface TestTypeSummary { id: string; organizationId: string | null; name: string; category: TestTypeCategory; distanceMeters: number | null; isSystemDefault: boolean; }

// src/modules/timetrials/application/timetrials.facade.ts
@Injectable()
export class TimeTrialsFacade {
  getTrack(trackId: string): Promise<TrackSummary | null>;
  trackExists(trackId: string): Promise<boolean>;
  getTestType(testTypeId: string): Promise<TestTypeSummary | null>;
}

// src/modules/timetrials/domain/events/round-recorded.event.ts
export const TIMETRIALS_EVENTS = { ROUND_RECORDED: 'timetrials.round.recorded' } as const;
export interface RoundRecordedEvent {
  roundId: string;
  blockId: string;
  sessionId: string;
  organizationId: string | null;
  trackId: string | null;
  testTypeId: string;
  athleteId: string;
  timeMs: number;
  visibility: Visibility;
  recordedAt: string;   // ISO-8601
  syncedAt: string;     // ISO-8601
}
```
`index.ts` exporta: `TimeTrialsModule`, `TimeTrialsFacade`, `TrackSummary`, `TestTypeSummary`, `SurfaceType`, `TestTypeCategory`, `TrackCondition`, `WindCondition`, `TimingMethod`, `TIMETRIALS_EVENTS`, `RoundRecordedEvent`.

**Catálogo de errores `timetrials`:** `TRACK_NOT_FOUND`, `TEST_TYPE_NOT_FOUND`, `TIME_TRIAL_BLOCK_NOT_FOUND`, `TIME_TRIAL_ROUND_NOT_FOUND` (404) · `TRACK_ALREADY_EXISTS`, `TEST_TYPE_ALREADY_EXISTS`, `ROUND_ALREADY_INVALIDATED`, `ROUND_ID_CONFLICT`, `DUPLICATE_ROUND_NUMBER`, `SESSION_CANCELLED` (409) · `SESSION_WRITE_DENIED`, `ATHLETE_RECORD_DENIED`, `ROUND_INVALIDATION_DENIED` (403) · `INVALID_TIME_MS`, `INVALID_SPLITS`, `INVALID_ROUND`, `AUTONOMOUS_ROUND_MUST_BE_PRIVATE`, `INVALID_INVALIDATION_REASON` (422).

### 4.5 Endpoints (todos JWT)

| Método | Ruta | Acceso | Body/Query | Respuesta |
|---|---|---|---|---|
| GET | `/timetrials/tracks` | JWT | `?city&verifiedOnly` | 200 `TrackResponseDto[]` |
| POST | `/timetrials/tracks` | JWT | `CreateTrackDto` | 201 (`isVerified: false`) |
| GET | `/timetrials/test-types` | JWT | `?organizationId` (si se pasa, valida membresía activa) | 200 (globales + de la org) |
| POST | `/timetrials/test-types` | `@OrgRoles([COACH, PRESIDENT], { source: 'body', key: 'organizationId' })` | `CreateTestTypeDto` | 201 |
| POST | `/timetrials/sessions/:sessionId/blocks` | JWT (escritura en sesión activa no cancelada) | `CreateTimeTrialBlockDto` | 201 `TimeTrialBlockSummaryResponseDto` |
| GET | `/timetrials/sessions/:sessionId/blocks` | JWT (lectura de sesión + filtrado de rondas por `IamFacade.canReadAthleteRecord`) | — | 200 `TimeTrialBlockResponseDto[]` |
| POST | `/timetrials/blocks/:blockId/rounds` | JWT (atleta propio o staff sobre atleta activo) | `RecordTimeTrialRoundDto` | 201 `TimeTrialRoundResponseDto` (`bike_snapshot` inmutable) |
| GET | `/timetrials/athletes/:athleteId/rounds` | `@AthleteAccess('READ')` | `ListRoundsQueryDto { trackId?, testTypeId?, from?, to?, includeInvalid?, limit, offset }` | 200 `Paginated<TimeTrialRoundResponseDto>` (filtrado por `@AthleteScope()`) |
| PATCH | `/timetrials/rounds/:roundId` | JWT (dueño o staff de la org de la sesión) | `InvalidateRoundDto { isValid: false, invalidationReason }` | 200 `TimeTrialRoundResponseDto` |

### 4.6 Orden TDD estricto

**T4.1 — `timetrials.errors.spec.ts` → errores + enums.**

**T4.2 — `track.entity.spec.ts` + `test-type.entity.spec.ts` → entidades**

| ID | Tipo | Escenario | Esperado |
|---|---|---|---|
| TT-TRK-01 | H | `Track.create` válido | `isVerified=false`, nombres con trim |
| TT-TRK-02 | N | `lengthMeters` = 49 o 1001; `name` de 1 char | `ValidationDomainError` |
| TT-TYP-01 | H | `TestType.createForOrganization` | `isSystemDefault=false`, `organizationId` asignado |
| TT-TYP-02 | N | `distanceMeters = 0` o `2001` | `ValidationDomainError` |

**T4.3 — `time-trial-block.entity.spec.ts` + `time-trial-round.entity.spec.ts` → entidades**

| ID | Tipo | Escenario | Esperado |
|---|---|---|---|
| TT-BLK-01 | H | `TimeTrialBlock.create` con UUID de cliente | Conserva `id` exacto; `createdAt = clock.now()` |
| TT-RND-01 | H | `TimeTrialRound.create` válido con splits `[{label:'Holeshot',timeMs:3120},{label:'Meta',timeMs:32450}]` y `timeMs=32450` | `isValid=true`, `syncedAt=clock.now()`, `recordedAt` intacto |
| TT-RND-02 | N | `timeMs = 0`, negativo o flotante (`32.5`) | `INVALID_TIME_MS` |
| TT-RND-03 | N | `reactionTimeMs = 0` o negativo; `restSeconds = -1`; `roundNumber = 0` | `INVALID_ROUND` |
| TT-RND-04 | N | Splits no crecientes (`[5000, 4900]`), split `> timeMs`, > 10 splits, o `label` vacío | `INVALID_SPLITS` |
| TT-RND-05 | H | `invalidate('Caída en peralte 2')` | `isValid=false`, `invalidationReason` con trim |
| TT-RND-06 | N | `invalidate` sobre ronda ya inválida | `ROUND_ALREADY_INVALIDATED` |
| TT-RND-07 | N | `invalidate('   ')` | `INVALID_INVALIDATION_REASON` |

**T4.4 — `timetrials-schema.int-spec.ts` → migraciones `CreateTimeTrialsTables`, `AddTrainingSessionTrackFk`, `SeedTracksAndTestTypes`** (+ `ALL_MIGRATIONS`, cleaner, factories `insertTrack`, `insertTestType`, `insertTimeTrialBlock`, `insertTimeTrialRound`)

| ID | Tipo | Escenario | Esperado |
|---|---|---|---|
| INT-TT-01 | H | Seeds | 4 pistas verificadas de Colombia (`length_meters=NULL`, `surface_type=NULL`) y 4 `test_types` globales |
| INT-TT-02 | N | `training.training_sessions` con `track_id` inexistente | `23503` `fk_training_sessions_track` (A8) |
| INT-TT-03 | N | `UPDATE time_trial_rounds SET time_ms = 1000` | `P0001` (trigger D12) |
| INT-TT-04 | N | `UPDATE time_trial_rounds SET bike_snapshot = '{}'` | `P0001` |
| INT-TT-05 | H | `UPDATE time_trial_rounds SET is_valid = false, invalidation_reason = 'Caída'` | Permitido por el trigger |
| INT-TT-06 | N | `DELETE FROM time_trial_rounds WHERE id = $1` | `P0001` |
| INT-TT-07 | N | `is_valid = false` con `invalidation_reason = NULL` | `23514` `ck_tt_rounds_invalidation` |
| INT-TT-08 | N | `time_ms = 0`, `reaction_time_ms = 0`, `rest_seconds = -1` | `23514` |
| INT-TT-09 | N | Duplicado `(block_id, athlete_id, round_number)` | `23505` `uq_tt_rounds_block_athlete_round` |
| INT-TT-10 | N | Dos `test_types` globales con mismo nombre (case-insensitive) | `23505` `uq_test_types_global_name_ci` |
| INT-TT-11 | H | Índices analíticos `ix_tt_rounds_*` | Existen en `pg_indexes` |

**T4.5 — Mapper specs → ORM entities + mappers** (round-trip con `splits` JSONB y `bike_snapshot` JSONB).

**T4.6 — `track.service.spec.ts` + `test-type.service.spec.ts` → servicios**

| ID | Tipo | Escenario | Esperado |
|---|---|---|---|
| TT-TS-01 | H/N | Crear pista única / duplicada `(name, city)` case-insensitive | Creada `isVerified=false` / `TRACK_ALREADY_EXISTS` |
| TT-TS-02 | H | Listar pistas con `city` y `verifiedOnly` | Delegación |
| TT-TT-01 | H/N | Crear `test_type` en org / duplicado en esa org | Creado / `TEST_TYPE_ALREADY_EXISTS` |
| TT-TT-02 | H/N | Listar `test_types` con `organizationId` siendo miembro / no miembro | Globales + org / `INSUFFICIENT_ORG_ROLE` |

**T4.7 — `time-trial-sync.service.spec.ts` → `time-trial-sync.service.ts`** (corazón de la Fase 4)

| ID | Tipo | Escenario | Esperado |
|---|---|---|---|
| TT-SYNC-01 | H | 1 bloque nuevo + 2 rondas nuevas en sesión de club por COACH | Bloque `CREATED`, 2 rondas `CREATED`, `buildBikeSnapshot` llamado 2 veces con `psiFront/Rear`, 2 eventos `timetrials.round.recorded` emitidos **después** del commit |
| TT-SYNC-02 | H | **Idempotencia**: reenvío exacto del mismo lote (bloque y rondas ya existen) | Bloque `ALREADY_SYNCED`, rondas `ALREADY_SYNCED`, 0 `save`, 0 eventos emitidos |
| TT-SYNC-03 | E | **Idempotencia parcial**: bloque existente + 1 ronda ya sincronizada + 1 ronda nueva | Bloque `ALREADY_SYNCED`, ronda 1 `ALREADY_SYNCED`, ronda 2 `CREATED`, 1 evento emitido |
| TT-SYNC-04 | E | **Aislamiento por SAVEPOINT**: ronda 1 válida, ronda 2 sin bici (`BIKE_SETUP_REQUIRED`), ronda 3 válida | Rondas 1 y 3 `CREATED`, ronda 2 `REJECTED` (`BIKE_SETUP_REQUIRED`); 2 eventos emitidos; HTTP 200 |
| TT-SYNC-05 | E | Ronda sin `bikeSetupId` | Llama `buildBikeSnapshot({ bikeSetupId: null })` → usa primaria |
| TT-SYNC-06 | H | Atleta autónomo sincroniza en su sesión autónoma | Bloque y rondas `CREATED` con `visibility = PRIVATE`, `recordedAt` preservado del cliente, `syncedAt = clock.now()` |
| TT-SYNC-07 | N | Atleta autónomo envía `visibility = ORGANIZATION` | Ronda `REJECTED` `AUTONOMOUS_ROUND_MUST_BE_PRIVATE` |
| TT-SYNC-08 | N | Bloque con `sessionId` inexistente o `CANCELLED` | Bloque `REJECTED` (`TRAINING_SESSION_NOT_FOUND` / `SESSION_CANCELLED`) |
| TT-SYNC-09 | N | COACH de otro club sincroniza en sesión de Club A | Bloque `REJECTED` `SESSION_WRITE_DENIED` |
| TT-SYNC-10 | N | COACH de Club A incluye ronda de atleta que no pertenece a Club A | Ronda `REJECTED` `ATHLETE_RECORD_DENIED`; otras rondas válidas del bloque sí se guardan |
| TT-SYNC-11 | N | UUID de ronda ya existente pero con distinto `blockId` o `athleteId` | Ronda `REJECTED` `ROUND_ID_CONFLICT` |
| TT-SYNC-12 | N | `testTypeId` de otra organización | Bloque `REJECTED` `TEST_TYPE_NOT_FOUND` |
| TT-SYNC-13 | E | Múltiples bloques: bloque 1 rechazado, bloque 2 válido | Bloque 1 `REJECTED`, bloque 2 `CREATED` (cada bloque en su transacción) |

**T4.8 — `time-trial-query.service.spec.ts` → `time-trial-query.service.ts`** (`listBlocksBySession`, `listRoundsByAthlete`, `invalidateRound`)

| ID | Tipo | Escenario | Esperado |
|---|---|---|---|
| TT-QRY-01 | H | `listBlocksBySession` para COACH | Incluye rondas `ORGANIZATION` y sus propias `PRIVATE`; excluye `PRIVATE` de otros |
| TT-QRY-02 | H | `listRoundsByAthlete` con scope `OWNER` | Todas sus rondas (incluye `PRIVATE`) |
| TT-QRY-03 | H | `listRoundsByAthlete` con scope `STAFF` de CLUB (`allOrigins: false`) | Solo rondas `ORGANIZATION` cuyo origen sea su club o `null` |
| TT-QRY-04 | H | `listRoundsByAthlete` con scope `STAFF` de SELECTION (`allOrigins: true`) | Todas las rondas `ORGANIZATION` de cualquier club; excluye `PRIVATE` |
| TT-QRY-05 | H/N | `invalidateRound` por dueño o staff de la org / por otro atleta o coach ajeno | `updateValidation` llamado / `ROUND_INVALIDATION_DENIED` |
| TT-QRY-06 | N | `invalidateRound` de ronda inexistente | `TIME_TRIAL_ROUND_NOT_FOUND` |

**T4.9 — `timetrials.facade.spec.ts` → `timetrials.facade.ts`** (`getTrack`, `trackExists`, `getTestType` — existente / `null`).

**T4.10 — DTO specs** (`create-track.dto.spec.ts`, `create-test-type.dto.spec.ts`, `sync-time-trials.dto.spec.ts`, `invalidate-round.dto.spec.ts`): validar límites de lote (`blocks` 1..20, `rounds` 0..200), UUIDs cliente obligatorios, `timeMs` entero ≥ 1, `recordedAt` ISO-8601 estricto, `splits` anidados, rechazo de propiedades extra.

**T4.11 — Controller specs → controllers** (delegación, `@OrgRoles`/`@AthleteAccess`, códigos 200/201, `ResponseDto.from`).

### 4.7 Tests de Integración (repositorios)

**T4.12 — `typeorm-{track,test-type,time-trial-block,time-trial-round}.repository.int-spec.ts` → repositorios**

| ID | Tipo | Escenario | Esperado |
|---|---|---|---|
| INT-TTR-01 | H | `Track.list` / `existsByNameAndCity` | Case-insensitive; filtra `verifiedOnly` y `city` |
| INT-TTR-02 | H | `TestType.listAvailableForOrganization(orgId)` | Devuelve 4 globales + los de `orgId`, excluye los de otra org |
| INT-TTR-03 | H | `TimeTrialRound.save` + `findById` | Preserva `bike_snapshot` JSONB y `splits` JSONB bit a bit |
| INT-TTR-04 | H | `updateValidation` | Solo toca `is_valid` e `invalidation_reason` (pasa el trigger de inmutabilidad) |
| INT-TTR-05 | H | `listByAthlete` con filtros de scope (`allOrigins`, `originOrganizationIds`, `includePrivate`, `includeInvalid`) | Filtrado exacto vía JOIN con `time_trial_blocks` y `training_sessions` (solo SQL de lectura) |

### 4.8 E2E

**T4.13 — `timetrials.module.ts` + `index.ts` + `AppModule` + umbral `'./src/modules/timetrials/'`**

`test/e2e/timetrials/offline-sync.e2e-spec.ts`

| ID | Tipo | Flujo | Esperado |
|---|---|---|---|
| E2E-TT-01 | H | Coach crea sesión con pista Cali → `POST /timetrials/sync` con 1 bloque y 2 rondas (UUIDs cliente) | 200, `blocksCreated=1`, `roundsCreated=2`; `bike_snapshot` contiene `computedGearing` de la bici del atleta |
| E2E-TT-02 | H | **Reintento idempotente**: repetir exactamente el mismo `POST /timetrials/sync` | 200, `blocksAlreadySynced=1`, `roundsAlreadySynced=2`, `roundsCreated=0`; filas totales en DB sin duplicar |
| E2E-TT-03 | H | **Inmutabilidad histórica**: atleta modifica su bici (cambia plato de 44 a 45) y la archiva → consultar ronda guardada | `bike_snapshot` conserva `chainringTeeth: 44` y gearing original intactos |
| E2E-TT-04 | E | Lote con 1 ronda válida y 1 ronda de atleta sin bici | 200, 1 `CREATED`, 1 `REJECTED` (`BIKE_SETUP_REQUIRED`) |
| E2E-TT-05 | H | `POST /timetrials/rounds/:id/invalidate` | 200, `isValid=false`, `invalidationReason` guardado |
| E2E-TT-06 | N | Payload con `timeMs: 32.5` | 400 `VALIDATION_FAILED` |

`test/e2e/timetrials/timetrials-visibility-rbac.e2e-spec.ts`

| ID | Tipo | Flujo | Esperado |
|---|---|---|---|
| E2E-TTR-01 | H | Atleta en Club C y Selección S registra tiempo `ORGANIZATION` en Club C y tiempo `PRIVATE` en sesión autónoma | Coach de Selección S ve el de Club C (no el `PRIVATE`); Coach de Club C ve el de Club C (no el `PRIVATE`); Coach de Club C2 recibe 403 |
| E2E-TTR-02 | N | Atleta intenta invalidar ronda de otro atleta | 403 `ROUND_INVALIDATION_DENIED` |

### 4.9 Definition of Done — Fase 4

```bash
pnpm lint && pnpm typecheck
pnpm test:cov                         # ./src/modules/timetrials/ ≥ 90%
NODE_ENV=test pnpm migration:run
pnpm test:int                         # INT-TT-02 (FK track), INT-TT-03..06 (trigger inmutabilidad) verdes
pnpm test:e2e                         # E2E-TT-*, E2E-TTR-* verdes
NODE_ENV=test pnpm migration:revert   # × 3 (SeedTracksAndTestTypes, AddTrainingSessionTrackFk, CreateTimeTrialsTables)
NODE_ENV=test pnpm migration:run
pnpm build
```
Checklist: ✅ `time_trial_blocks` NO tiene `track_id` · ✅ `bike_snapshot` congelado vía `EquipmentFacade` (sin importar repositorios de `equipment`) · ✅ evento `timetrials.round.recorded` emitido solo post-commit y nunca en duplicados · ✅ `TimeTrialsModule` exporta solo `TimeTrialsFacade`.

---

## Fase 5 — Módulo `physical`

### 5.1 Objetivo
Catálogo de ejercicios (`exercises`, con seed base de 5 ejercicios), registro de fuerza máxima (`one_rm_records`) con verificación automática (`is_verified = true` si `recorded_by` es staff activo de una organización del atleta; `false` si lo registra el propio atleta), antropometría (`body_measurements` con `extra_metrics` JSONB), servicio puro de cálculo de fuerza relativa (`1RM / peso corporal` más reciente con `recorded_at <= one_rm.recorded_at`) y `PhysicalFacade`.

### 5.2 Migraciones y Seeds

**`1765000500000-CreatePhysicalTables.ts`** — `CreatePhysicalTables1765000500000`

```sql
CREATE TABLE physical.exercises (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id    uuid        NULL,
  name               varchar(80) NOT NULL,
  category           varchar(16) NOT NULL,
  is_system_default  boolean     NOT NULL DEFAULT false,
  CONSTRAINT fk_exercises_organization FOREIGN KEY (organization_id) REFERENCES iam.organizations(id) ON DELETE RESTRICT,
  CONSTRAINT ck_exercises_name_not_blank CHECK (length(btrim(name)) >= 2),
  CONSTRAINT ck_exercises_category CHECK (category IN ('STRENGTH','POWER','PLYOMETRICS','CORE','OTHER')),
  CONSTRAINT ck_exercises_default_scope CHECK (NOT is_system_default OR organization_id IS NULL)
);
CREATE UNIQUE INDEX uq_exercises_global_name_ci ON physical.exercises (lower(btrim(name))) WHERE organization_id IS NULL;
CREATE UNIQUE INDEX uq_exercises_org_name_ci ON physical.exercises (organization_id, lower(btrim(name))) WHERE organization_id IS NOT NULL;
CREATE INDEX ix_exercises_org ON physical.exercises (organization_id);

CREATE TABLE physical.one_rm_records (
  id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  athlete_id          uuid         NOT NULL,
  exercise_id         uuid         NOT NULL,
  weight_kg           numeric(6,2) NOT NULL,
  measurement_method  varchar(16)  NOT NULL,
  is_verified         boolean      NOT NULL DEFAULT false,
  recorded_at         date         NOT NULL,
  recorded_by         uuid         NOT NULL,
  notes               text         NULL,
  created_at          timestamptz  NOT NULL DEFAULT now(),
  CONSTRAINT fk_one_rm_athlete FOREIGN KEY (athlete_id) REFERENCES iam.athlete_profiles(id) ON DELETE RESTRICT,
  CONSTRAINT fk_one_rm_exercise FOREIGN KEY (exercise_id) REFERENCES physical.exercises(id) ON DELETE RESTRICT,
  CONSTRAINT fk_one_rm_recorded_by FOREIGN KEY (recorded_by) REFERENCES iam.users(id) ON DELETE RESTRICT,
  CONSTRAINT ck_one_rm_weight_kg CHECK (weight_kg > 0 AND weight_kg <= 500),
  CONSTRAINT ck_one_rm_method CHECK (measurement_method IN ('ENCODER','DIRECT_TEST','ESTIMATED')),
  CONSTRAINT ck_one_rm_recorded_at CHECK (recorded_at >= DATE '2000-01-01')
);
CREATE INDEX ix_one_rm_athlete_exercise_date ON physical.one_rm_records (athlete_id, exercise_id, recorded_at DESC);
CREATE INDEX ix_one_rm_athlete_date ON physical.one_rm_records (athlete_id, recorded_at DESC);

CREATE TABLE physical.body_measurements (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  athlete_id     uuid         NOT NULL,
  weight_kg      numeric(5,2) NOT NULL,
  height_cm      numeric(5,2) NULL,
  body_fat_pct   numeric(4,2) NULL,
  extra_metrics  jsonb        NULL,
  recorded_at    date         NOT NULL,
  recorded_by    uuid         NOT NULL,
  created_at     timestamptz  NOT NULL DEFAULT now(),
  CONSTRAINT fk_body_measurements_athlete FOREIGN KEY (athlete_id) REFERENCES iam.athlete_profiles(id) ON DELETE RESTRICT,
  CONSTRAINT fk_body_measurements_recorded_by FOREIGN KEY (recorded_by) REFERENCES iam.users(id) ON DELETE RESTRICT,
  CONSTRAINT ck_body_measurements_weight_kg CHECK (weight_kg > 0 AND weight_kg <= 250),
  CONSTRAINT ck_body_measurements_height_cm CHECK (height_cm IS NULL OR height_cm BETWEEN 80 AND 250),
  CONSTRAINT ck_body_measurements_body_fat CHECK (body_fat_pct IS NULL OR body_fat_pct BETWEEN 2 AND 60),
  CONSTRAINT ck_body_measurements_recorded_at CHECK (recorded_at >= DATE '2000-01-01')
);
-- Índice clave para lookup de peso corporal más reciente <= fecha del 1RM
CREATE INDEX ix_body_measurements_athlete_date ON physical.body_measurements (athlete_id, recorded_at DESC, created_at DESC);
-- down: DROP TABLE physical.body_measurements; DROP TABLE physical.one_rm_records; DROP TABLE physical.exercises;
```

**`1765000500100-SeedExercises.ts`** — `SeedExercises1765000500100` (`organization_id = NULL`, `is_system_default = true`; `down` = `DELETE ... WHERE id IN (...)`)

| id | name | category |
|---|---|---|
| `40000000-0000-4000-8000-000000000001` | Sentadilla Trasera | `STRENGTH` |
| `40000000-0000-4000-8000-000000000002` | Peso Muerto | `STRENGTH` |
| `40000000-0000-4000-8000-000000000003` | Hip Thrust | `STRENGTH` |
| `40000000-0000-4000-8000-000000000004` | Power Clean | `POWER` |
| `40000000-0000-4000-8000-000000000005` | Press Banca | `STRENGTH` |

### 5.3 Archivos a crear

```
src/modules/physical/
├── index.ts
├── physical.module.ts                    # imports: [IamModule, TypeOrmModule.forFeature(PHYSICAL_ORM_ENTITIES)]
├── domain/
│   ├── entities/exercise.entity.ts + .spec.ts
│   ├── entities/one-rm-record.entity.ts + .spec.ts
│   ├── entities/body-measurement.entity.ts + .spec.ts
│   ├── enums/exercise-category.enum.ts | measurement-method.enum.ts
│   ├── errors/physical.errors.ts + .spec.ts
│   ├── repositories/exercise.repository.interface.ts | one-rm-record.repository.interface.ts | body-measurement.repository.interface.ts
│   └── services/relative-strength-calculator.service.ts + .spec.ts
├── application/
│   ├── physical.facade.ts + .spec.ts
│   ├── physical.facade.types.ts
│   ├── services/exercise.service.ts + .spec.ts
│   ├── services/one-rm.service.ts + .spec.ts
│   ├── services/body-measurement.service.ts + .spec.ts
│   └── views/exercise.view.ts | one-rm.view.ts | body-measurement.view.ts
├── infrastructure/persistence/
│   ├── entities/{exercise,one-rm-record,body-measurement}.orm-entity.ts + index.ts (PHYSICAL_ORM_ENTITIES)
│   ├── mappers/{exercise,one-rm-record,body-measurement}.mapper.ts + .spec.ts (×3)
│   └── repositories/typeorm-{exercise,one-rm-record,body-measurement}.repository.ts (×3)
├── presentation/
│   ├── controllers/exercise.controller.ts + .spec.ts
│   ├── controllers/one-rm.controller.ts + .spec.ts
│   ├── controllers/body-measurement.controller.ts + .spec.ts
│   └── dto/create-exercise.dto.ts(+spec) | list-exercises-query.dto.ts | exercise.response.dto.ts
│           create-one-rm.dto.ts(+spec) | list-one-rm-query.dto.ts | one-rm.response.dto.ts
│           create-body-measurement.dto.ts(+spec) | list-body-measurements-query.dto.ts | body-measurement.response.dto.ts
└── testing/physical.fixtures.ts
src/database/migrations/1765000500000-CreatePhysicalTables.ts
src/database/migrations/1765000500100-SeedExercises.ts
test/integration/physical/physical-schema.int-spec.ts
test/integration/physical/typeorm-{exercise,one-rm-record,body-measurement}.repository.int-spec.ts
test/e2e/physical/physical-records.e2e-spec.ts
```

### 5.4 Contratos

```ts
// domain/services/relative-strength-calculator.service.ts (sin dependencias de Nest/DB)
export class RelativeStrengthCalculatorService {
  /** Retorna roundTo(oneRmWeightKg / bodyWeightKg, 2), o null si bodyWeightKg es null. Valida ambos > 0. */
  compute(oneRmWeightKg: number, bodyWeightKg: number | null): number | null;
}

// Entidades
Exercise.createForOrganization({ organizationId, name, category }): Exercise
OneRmRecord.create({ athleteId, exerciseId, weightKg, measurementMethod, isVerified, recordedAt: string /* YYYY-MM-DD */, recordedBy, notes? }, clock): OneRmRecord
BodyMeasurement.create({ athleteId, weightKg, heightCm?, bodyFatPct?, extraMetrics?, recordedAt: string, recordedBy }, clock): BodyMeasurement

// Repositorios
ExerciseRepository:        findById(id) | existsByNameInScope(orgId, name) | listAvailableForOrganization(orgId: string | null) | save(e)
OneRmRecordRepository:     findById(id) | listByAthlete(athleteId, filter: { exerciseId?; from?; to?; verifiedOnly? }, page) | findLatestPerExercise(athleteId) | save(r)
BodyMeasurementRepository: findById(id) | listByAthlete(athleteId, filter: { from?; to? }, page)
                           findLatestOnOrBefore(athleteId: string, date: string): Promise<BodyMeasurement | null>   // ORDER BY recorded_at DESC, created_at DESC LIMIT 1
                           save(m)
```

**Regla de verificación de 1RM (`OneRmService.create`):**
- Autorización: `@AthleteAccess('WRITE')` valida `iamFacade.canManageAthlete(actor.userId, athleteId)`.
- Verificación: `const isStaff = await iamFacade.isStaffOfAthlete(actor.userId, athleteId);`
  - Si `isStaff === true` **y** `actor.athleteProfileId !== athleteId` → `isVerified = true`.
  - Si `actor.athleteProfileId === athleteId` (auto-registro, incluso si el usuario también es coach en su club) → `isVerified = false` (domain-context §5: *"Si el atleta registra su propio 1RM, `is_verified = false`"*).
- Fuerza relativa en la respuesta: consultar `bodyMeasurementRepo.findLatestOnOrBefore(athleteId, record.recordedAt)` y calcular `relativeStrengthRatio = relativeStrengthCalculator.compute(record.weightKg, latestBody?.weightKg ?? null)`.

**`PhysicalFacade`**

```ts
// src/modules/physical/application/physical.facade.types.ts
export interface LatestBodyWeightSummary { weightKg: number; recordedAt: string; }
export interface LatestOneRmSummary { exerciseId: string; exerciseName: string; weightKg: number; relativeStrengthRatio: number | null; isVerified: boolean; recordedAt: string; }

@Injectable()
export class PhysicalFacade {
  getLatestBodyWeight(athleteId: string, onOrBeforeDate?: string): Promise<LatestBodyWeightSummary | null>;
  getLatestOneRms(athleteId: string): Promise<LatestOneRmSummary[]>;
  computeRelativeStrength(oneRmWeightKg: number, bodyWeightKg: number | null): number | null;
}
```
`index.ts` exporta: `PhysicalModule`, `PhysicalFacade`, `LatestBodyWeightSummary`, `LatestOneRmSummary`, `ExerciseCategory`, `MeasurementMethod`.
**Eventos:** ninguno en el MVP.

**Catálogo de errores `physical`:** `EXERCISE_NOT_FOUND`, `ONE_RM_NOT_FOUND`, `BODY_MEASUREMENT_NOT_FOUND` (404) · `EXERCISE_ALREADY_EXISTS` (409) · `INVALID_WEIGHT`, `INVALID_MEASUREMENT`, `INVALID_RECORDED_DATE`, `INVALID_EXTRA_METRICS` (422).

### 5.5 Endpoints (todos JWT)

| Método | Ruta | Acceso | Body/Query | Respuesta |
|---|---|---|---|---|
| GET | `/physical/exercises` | JWT | `?organizationId` (valida membresía si se envía) | 200 (globales + org) |
| POST | `/physical/exercises` | `@OrgRoles([COACH, PRESIDENT], { source: 'body', key: 'organizationId' })` | `CreateExerciseDto` | 201 |
| POST | `/physical/athletes/:athleteId/one-rms` | `@AthleteAccess('WRITE')` | `CreateOneRmDto` | 201 `OneRmResponseDto` (incluye `relativeStrengthRatio`) |
| GET | `/physical/athletes/:athleteId/one-rms` | `@AthleteAccess('READ')` | `ListOneRmQueryDto { exerciseId?, from?, to?, verifiedOnly?, limit, offset }` | 200 `Paginated<OneRmResponseDto>` |
| POST | `/physical/athletes/:athleteId/body-measurements` | `@AthleteAccess('WRITE')` | `CreateBodyMeasurementDto` | 201 |
| GET | `/physical/athletes/:athleteId/body-measurements` | `@AthleteAccess('READ')` | `ListBodyMeasurementsQueryDto { from?, to?, limit, offset }` | 200 `Paginated<BodyMeasurementResponseDto>` |

### 5.6 Orden TDD estricto

**T5.1 — `physical.errors.spec.ts` → errores + enums.**

**T5.2 — `relative-strength-calculator.service.spec.ts` → `relative-strength-calculator.service.ts`** (100%)

| ID | Tipo | Entrada `(oneRmKg, bodyWeightKg)` | Esperado |
|---|---|---|---|
| PH-RS-01 | H | `(140, 70)` | `2` (`2.00`) |
| PH-RS-02 | H | `(125, 68.5)` | `1.82` |
| PH-RS-03 | E | `(100, null)` | `null` |
| PH-RS-04 | E | Redondeo half-up `(100.5, 60)` → `1.675` | `1.68` |
| PH-RS-05 | N | `oneRmKg <= 0` / `bodyWeightKg <= 0` / `NaN` | `INVALID_WEIGHT` |

**T5.3 — `{exercise,one-rm-record,body-measurement}.entity.spec.ts` → entidades**

| ID | Tipo | Escenario | Esperado |
|---|---|---|---|
| PH-EX-01 | H/N | `Exercise.createForOrganization` válido / nombre 1 char | OK / `ValidationDomainError` |
| PH-RM-01 | H | `OneRmRecord.create` válido | Persiste `weightKg`, `isVerified`, `recordedAt` |
| PH-RM-02 | N | `weightKg` 0 o 500.01; `recordedAt` futuro respecto a `clock` o `< 2000-01-01` | `INVALID_WEIGHT` / `INVALID_RECORDED_DATE` |
| PH-BM-01 | H | `BodyMeasurement.create` con `extraMetrics: { wingspanCm: 178 }` | OK |
| PH-BM-02 | N | `weightKg` 0 o 251; `heightCm` 79 o 251; `bodyFatPct` 1.9 o 60.1; `recordedAt` futuro | `INVALID_MEASUREMENT` / `INVALID_RECORDED_DATE` |
| PH-BM-03 | E | `extraMetrics` con > 20 claves o no-objeto plano | `INVALID_EXTRA_METRICS` |

**T5.4 — `physical-schema.int-spec.ts` → migraciones `CreatePhysicalTables` + `SeedExercises`** (+ `ALL_MIGRATIONS`, cleaner, factories `insertExercise`, `insertOneRmRecord`, `insertBodyMeasurement`)

| ID | Tipo | Escenario | Esperado |
|---|---|---|---|
| INT-PH-01 | H | Seed | 5 ejercicios globales con IDs y categorías exactas de §5.2 |
| INT-PH-02 | N | `one_rm_records.weight_kg = 0` o `501` | `23514` `ck_one_rm_weight_kg` |
| INT-PH-03 | N | `body_measurements.body_fat_pct = 65` | `23514` `ck_body_measurements_body_fat` |
| INT-PH-04 | N | `athlete_id` o `exercise_id` inexistente | `23503` |
| INT-PH-05 | N | Dos ejercicios globales con igual nombre (case-insensitive) | `23505` `uq_exercises_global_name_ci` |
| INT-PH-06 | H | Índice `ix_body_measurements_athlete_date` | Existe |

**T5.5 — Mapper specs → ORM entities + mappers** (round-trip con `numeric` → `number` y `extra_metrics` JSONB).

**T5.6 — `exercise.service.spec.ts`, `one-rm.service.spec.ts`, `body-measurement.service.spec.ts` → servicios**

| ID | Tipo | Escenario | Esperado |
|---|---|---|---|
| PH-EXS-01 | H/N | Crear ejercicio en org / duplicado / listar con org | OK / `EXERCISE_ALREADY_EXISTS` / globales + org |
| PH-RMS-01 | H | Coach activo del atleta registra 1RM | `isVerified = true`; consulta `findLatestOnOrBefore(athleteId, recordedAt)` y retorna `relativeStrengthRatio` |
| PH-RMS-02 | H | Atleta registra su propio 1RM (aun siendo coach en el club) | `isVerified = false` |
| PH-RMS-03 | E | Sin `body_measurement` previo a `recordedAt` (aunque exista uno posterior) | `relativeStrengthRatio = null` |
| PH-RMS-04 | N | `exerciseId` inexistente | `EXERCISE_NOT_FOUND` |
| PH-RMS-05 | H | `listByAthlete` con `verifiedOnly`, `exerciseId`, `from/to` | Cada ítem trae su `relativeStrengthRatio` calculado con el peso corporal vigente en la fecha de ese 1RM |
| PH-BMS-01 | H | Registrar y listar `body_measurements` | Orden `recorded_at DESC, created_at DESC` |

**T5.7 — `physical.facade.spec.ts` → `physical.facade.ts`** (`getLatestBodyWeight`, `getLatestOneRms`, `computeRelativeStrength`).

**T5.8 — DTO specs + Controller specs** (validación de rangos, `extraMetrics`, `@AthleteAccess('READ'|'WRITE')`, `@OrgRoles`).

### 5.7 Tests de Integración (repositorios)

**T5.9 — `typeorm-{exercise,one-rm-record,body-measurement}.repository.int-spec.ts` → repositorios**

| ID | Tipo | Escenario | Esperado |
|---|---|---|---|
| INT-PHR-01 | H | `BodyMeasurement.findLatestOnOrBefore(athleteId, '2026-01-15')` con registros en `2026-01-10`, `2026-01-15` y `2026-01-20` | Devuelve el del `2026-01-15` (ignora `2026-01-20`) |
| INT-PHR-02 | E | Dos mediciones en el mismo día `2026-01-15` | Devuelve la de mayor `created_at` |
| INT-PHR-03 | E | Solo existe medición en `2026-01-20` y se consulta `2026-01-15` | `null` |
| INT-PHR-04 | H | `OneRmRecord.findLatestPerExercise` | 1 fila (la más reciente) por cada ejercicio del atleta |

### 5.8 E2E

**T5.10 — `physical.module.ts` + `index.ts` + `AppModule` + umbral `'./src/modules/physical/'` + `test/e2e/physical/physical-records.e2e-spec.ts`**

| ID | Tipo | Flujo | Esperado |
|---|---|---|---|
| E2E-PH-01 | H | Atleta registra peso 70 kg el `2026-01-10` → registra su propio 1RM Sentadilla 140 kg el `2026-01-15` | 201, `isVerified=false`, `relativeStrengthRatio=2` |
| E2E-PH-02 | H | Coach del club registra 1RM Peso Muerto 161 kg el `2026-01-15` al mismo atleta | 201, `isVerified=true`, `relativeStrengthRatio=2.3` |
| E2E-PH-03 | E | Atleta registra 1RM el `2026-01-05` (antes de su primera medición de peso) | 201, `relativeStrengthRatio=null` |
| E2E-PH-04 | N | Coach de otro club intenta registrar 1RM al atleta | 403 `ATHLETE_ACCESS_DENIED` |
| E2E-PH-05 | H | Coach de Selección (donde el atleta es miembro) consulta `GET /physical/athletes/:id/one-rms` | 200 con ambos registros |

### 5.9 Definition of Done — Fase 5

```bash
pnpm lint && pnpm typecheck
pnpm test:cov                         # ./src/modules/physical/ ≥ 90%; relative-strength-calculator.service.ts = 100%
NODE_ENV=test pnpm migration:run
pnpm test:int                         # INT-PH-*, INT-PHR-* verdes
pnpm test:e2e                         # E2E-PH-* verdes
NODE_ENV=test pnpm migration:revert   # × 2 (SeedExercises, CreatePhysicalTables)
NODE_ENV=test pnpm migration:run
pnpm build
```
Checklist: ✅ Verificación automática `COACH`/`PRESIDENT` vs auto-registro cubierta · ✅ `PhysicalModule` exporta solo `PhysicalFacade`.

---

## Fase 6 — Módulo `analytics` y Suite E2E Completa

### 6.1 Objetivo
Construir el módulo de **solo lectura** `analytics` (sin tablas propias ni migraciones) que ejecuta consultas SQL parametrizadas optimizadas entre schemas para entregar: curvas de evolución, PRs con `bike_snapshot`, análisis de recuperación entre rondas, *leaderboards* de organización filtrables, dashboard de atleta y dashboard de entrenador. Cerrar el MVP con la **suite E2E integral cross-módulo** y la auditoría final.

### 6.2 Migraciones y Seeds
**Ninguna.** `analytics` no posee tablas ni modifica esquemas. Todos los índices analíticos requeridos ya fueron creados en las Fases 1–5.

### 6.3 Archivos a crear

```
src/modules/analytics/
├── index.ts                              # Exporta solo AnalyticsModule
├── analytics.module.ts                   # imports: [IamModule, TrainingModule, PhysicalModule]; SIN exports (módulo hoja)
├── domain/
│   ├── errors/analytics.errors.ts + .spec.ts
│   ├── repositories/analytics-query.repository.interface.ts   # ANALYTICS_QUERY_REPOSITORY
│   └── services/recovery-analyzer.service.ts + .spec.ts       # cálculo puro deltaMs / deltaPct entre rondas consecutivas
├── application/
│   ├── services/athlete-analytics.service.ts + .spec.ts
│   ├── services/leaderboard.service.ts + .spec.ts
│   ├── services/dashboard.service.ts + .spec.ts
│   └── views/evolution-point.view.ts | personal-record.view.ts | recovery-analysis.view.ts
│             leaderboard-entry.view.ts | athlete-dashboard.view.ts | coach-dashboard.view.ts
├── infrastructure/
│   └── queries/postgres-analytics-query.repository.ts         # SQL parametrizado de solo lectura vía DataSource.query
├── presentation/
│   ├── controllers/analytics.controller.ts + .spec.ts
│   └── dto/evolution-query.dto.ts(+spec) | pr-query.dto.ts | recovery-query.dto.ts
│           leaderboard-query.dto.ts(+spec) | dashboard-query.dto.ts
│           evolution.response.dto.ts | personal-record.response.dto.ts | recovery-analysis.response.dto.ts
│           leaderboard.response.dto.ts | athlete-dashboard.response.dto.ts | coach-dashboard.response.dto.ts
└── testing/analytics.fixtures.ts
test/integration/analytics/postgres-analytics-query.repository.int-spec.ts
test/e2e/analytics/analytics-and-dashboards.e2e-spec.ts
test/e2e/mvp-full-journey.e2e-spec.ts     # Flujo E2E maestro cross-módulo del MVP completo
```

> **Regla de arquitectura para `analytics`:** `PostgresAnalyticsQueryRepository` ejecuta únicamente `SELECT` parametrizados usando `DataSource.query()` (cero imports de ORM entities o repositorios de otros módulos). `AnalyticsModule` importa `IamModule` (para guards y scope), `TrainingModule` (solo si usa `TrainingFacade.computeSrpe`) y `PhysicalModule` (`PhysicalFacade.computeRelativeStrength`).

### 6.4 Contratos y Reglas de Consulta

```ts
// domain/services/recovery-analyzer.service.ts (puro, sin Nest/DB)
export interface BlockRoundSample { roundId: string; roundNumber: number; timeMs: number; restSeconds: number | null; }
export interface RecoveryTransition {
  fromRoundId: string; toRoundId: string; fromRoundNumber: number; toRoundNumber: number;
  restSeconds: number | null; deltaMs: number; deltaPct: number;   // deltaMs = to.timeMs - from.timeMs (<0 = mejoró); deltaPct = roundTo((deltaMs / from.timeMs) * 100, 2)
}
export class RecoveryAnalyzerService {
  analyzeBlock(rounds: readonly BlockRoundSample[]): { transitions: RecoveryTransition[]; bestRestBucket: string | null; avgDeltaMs: number | null };
  // Ordena por roundNumber ASC; calcula transiciones consecutivas; avgDeltaMs = roundTo(promedio, 2) o null si < 2 rondas.
}
```

**Reglas exactas de las 6 consultas SQL en `PostgresAnalyticsQueryRepository`:**

1. **Curva de evolución (`getEvolutionCurve`):**
   - `SELECT` sobre `timetrials.time_trial_rounds r` + `JOIN time_trial_blocks b` + `JOIN training.training_sessions s` + `LEFT JOIN timetrials.tracks t` + `JOIN timetrials.test_types tt`.
   - Filtros obligatorios: `r.athlete_id = $1`, `r.is_valid = true`, y **filtro de scope de visibilidad** derivado de `AthleteReadScope`:
     - `OWNER` → sin restricción de visibilidad.
     - `STAFF (allOrigins: true)` → `r.visibility = 'ORGANIZATION'`.
     - `STAFF (allOrigins: false, originOrganizationIds)` → `r.visibility = 'ORGANIZATION' AND (s.organization_id = ANY($orgs) OR s.organization_id IS NULL)`.
   - Filtros opcionales: `trackId` (`s.track_id`), `testTypeId` (`b.test_type_id`), `timingMethod` (`b.timing_method`), `from` / `to` (`r.recorded_at`). Orden: `r.recorded_at ASC, r.round_number ASC`.
2. **Récords Personales — PRs (`getPersonalRecords`):**
   - `DISTINCT ON (s.track_id, b.test_type_id)` ordenado por `(s.track_id, b.test_type_id, r.time_ms ASC, r.recorded_at ASC)`.
   - Mismo filtro `r.is_valid = true` + scope de visibilidad.
   - Retorna: `trackId`, `trackName`, `testTypeId`, `testTypeName`, `roundId`, `timeMs`, `recordedAt`, `timingMethod`, `bikeSnapshot`.
3. **Análisis de recuperación (`getBlockRoundsForRecovery`):**
   - Obtiene rondas válidas (`r.is_valid = true`) de un `blockId` y `athleteId` (respetando scope de visibilidad), ordenadas por `round_number ASC`, para pasarlas a `RecoveryAnalyzerService`.
4. **Leaderboards (`getOrganizationLeaderboard`):**
   - `organizationId` (Club o Selección) + `trackId` + `testTypeId` obligatorios; opcionales: `gender`, `category`, `timingMethod`, `from`, `to`, `limit` (default 50, máx 100), `offset`.
   - Atletas elegibles: miembros `ATHLETE` con `status = 'ACTIVE'` en `organizationId` (y `users.is_active = true`).
   - Rondas elegibles: `r.is_valid = true AND r.visibility = 'ORGANIZATION'`.
   - **Jerarquía `SELECTION > CLUB` en Leaderboard:**
     - Si `organization.type = 'SELECTION'` → considera rondas `ORGANIZATION` de cualquier origen de los atletas activos en la Selección.
     - Si `organization.type = 'CLUB'` → considera solo rondas cuyo `s.organization_id = organizationId OR s.organization_id IS NULL`.
   - Mejor tiempo por atleta (`DISTINCT ON (r.athlete_id)` orden `r.time_ms ASC, r.recorded_at ASC`), luego ranking global `ORDER BY best_time_ms ASC, recorded_at ASC` con `rank` (1-based) y `bikeSnapshot`.
5. **Dashboard de Atleta (`getAthleteDashboard`):**
   - Ventana configurable `days` (default 30, rango 7..365).
   - Agrega: (a) top PRs recientes (hasta 5), (b) carga semanal/ventana de sRPE (`SUM(a.rpe_fatigue * s.duration_minutes)` y promedio de `rpe_fatigue` sobre asistencias `PRESENT` en la ventana), (c) tasa de asistencia (D14: `PRESENT / (PRESENT + ABSENT) * 100`, `null` si denominador 0), (d) último peso corporal y últimos 1RMs con `relativeStrengthRatio`, (e) conteo de sesiones y rondas válidas en la ventana.
6. **Dashboard de Entrenador (`getCoachDashboard`):**
   - Para `organizationId` (requiere `@OrgRoles([COACH, PRESIDENT])`), ventana `days` (default 30, rango 7..365).
   - Agrega: (a) total de atletas activos, (b) tasa de asistencia grupal (D14) y sesiones realizadas en la ventana, (c) alertas de fatiga (atletas con `rpe_fatigue >= 8` en su última sesión `PRESENT` dentro de los últimos 7 días), (d) actividad reciente de rondas válidas y últimos PRs del grupo (excluyendo `PRIVATE` y respetando jerarquía `SELECTION > CLUB`).

**Facade / Eventos:** `analytics` no exporta Facade ni emite eventos (módulo hoja de solo lectura).

### 6.5 Endpoints (todos JWT)

| Método | Ruta | Acceso | Query | Respuesta |
|---|---|---|---|---|
| GET | `/analytics/athletes/:athleteId/evolution` | `@AthleteAccess('READ')` | `EvolutionQueryDto { trackId?, testTypeId?, timingMethod?, from?, to? }` | 200 `EvolutionPointResponseDto[]` |
| GET | `/analytics/athletes/:athleteId/prs` | `@AthleteAccess('READ')` | `PrQueryDto { trackId?, testTypeId? }` | 200 `PersonalRecordResponseDto[]` |
| GET | `/analytics/athletes/:athleteId/blocks/:blockId/recovery` | `@AthleteAccess('READ')` | — | 200 `RecoveryAnalysisResponseDto` |
| GET | `/analytics/organizations/:organizationId/leaderboard` | `@OrgRoles([ATHLETE, COACH, PRESIDENT])` | `LeaderboardQueryDto { trackId, testTypeId, gender?, category?, timingMethod?, from?, to?, limit?, offset? }` | 200 `Paginated<LeaderboardEntryResponseDto>` |
| GET | `/analytics/athletes/:athleteId/dashboard` | `@AthleteAccess('READ')` | `DashboardQueryDto { days? }` | 200 `AthleteDashboardResponseDto` |
| GET | `/analytics/organizations/:organizationId/coach-dashboard` | `@OrgRoles([COACH, PRESIDENT])` | `DashboardQueryDto { days? }` | 200 `CoachDashboardResponseDto` |

### 6.6 Orden TDD estricto

**T6.1 — `analytics.errors.spec.ts` → `analytics.errors.ts`** (`INVALID_DATE_RANGE` 422, `BLOCK_NOT_FOUND` 404).

**T6.2 — `recovery-analyzer.service.spec.ts` → `recovery-analyzer.service.ts`** (100%)

| ID | Tipo | Escenario | Esperado |
|---|---|---|---|
| AN-REC-01 | H | 3 rondas: `[32000 (rest null), 31500 (rest 180), 32100 (rest 60)]` | 2 transiciones: `deltaMs: -500 (-1.56%, rest 180)`, `deltaMs: +600 (+1.90%, rest 60)`; `avgDeltaMs: 50` |
| AN-REC-02 | E | 0 rondas o 1 ronda | `transitions: []`, `avgDeltaMs: null`, `bestRestBucket: null` |
| AN-REC-03 | E | Entrada desordenada (`roundNumber` 3, 1, 2) | Ordena por `roundNumber` antes de calcular |
| AN-REC-04 | E | `restSeconds = null` en todas | Transiciones calculadas con `restSeconds: null`, `bestRestBucket: null` |

**T6.3 — `athlete-analytics.service.spec.ts`, `leaderboard.service.spec.ts`, `dashboard.service.spec.ts` → servicios**

| ID | Tipo | Escenario | Esperado |
|---|---|---|---|
| AN-SVC-01 | H | `getEvolutionCurve` con scope `OWNER` vs `STAFF` | Pasa el scope al repositorio; valida `from <= to` |
| AN-SVC-02 | N | `getEvolutionCurve` con `from > to` | `INVALID_DATE_RANGE` |
| AN-SVC-03 | H | `getPersonalRecords` | Delega con scope y filtros |
| AN-SVC-04 | H/N | `getRecoveryAnalysis` con rondas / bloque sin rondas visibles | Delega en `RecoveryAnalyzerService` / `BLOCK_NOT_FOUND` |
| AN-SVC-05 | H | `getLeaderboard` para CLUB vs SELECTION | Pasa `organizationType` (desde `OrgAccessContext`) al repositorio |
| AN-SVC-06 | H | `getAthleteDashboard` con `PRESENT=4, ABSENT=1, INJURED=2` | `attendanceRatePct = 80` (D14: INJURED no penaliza) |
| AN-SVC-07 | E | `getAthleteDashboard` con `PRESENT=0, ABSENT=0, EXCUSED=2` | `attendanceRatePct = null` |
| AN-SVC-08 | H | `getCoachDashboard` | Agrega conteos, tasa grupal y alertas de fatiga (`rpe >= 8`) |

**T6.4 — DTO specs + Controller specs** (`evolution-query.dto.spec.ts`, `leaderboard-query.dto.spec.ts`, `analytics.controller.spec.ts`): `trackId` y `testTypeId` requeridos en leaderboard; `days` 7..365; decoradores `@AthleteAccess('READ')` y `@OrgRoles`.

### 6.7 Tests de Integración (consultas SQL reales en PostgreSQL)

**T6.5 — `postgres-analytics-query.repository.int-spec.ts` → `postgres-analytics-query.repository.ts`**

| ID | Tipo | Escenario | Esperado |
|---|---|---|---|
| INT-AN-01 | H | Curva de evolución con 3 rondas válidas + 1 inválida + 1 `PRIVATE` | `OWNER`: 3 válidas + 1 `PRIVATE` (excluye inválida); `STAFF` club: solo las `ORGANIZATION` del club |
| INT-AN-02 | H | PRs con múltiples rondas en 2 pistas y 2 tipos de prueba | 1 PR por combinación `(track, testType)` con el menor `time_ms` válido y su `bike_snapshot` exacto |
| INT-AN-03 | N | Ronda más rápida tiene `is_valid = false` | Excluida del PR (retorna la segunda más rápida que sí es válida) |
| INT-AN-04 | H | Leaderboard de CLUB con filtros `gender='FEMALE'` y `category='Junior'` | Excluye `is_valid=false`, `visibility='PRIVATE'`, otros clubes y atletas con membresía `REVOKED`; ranking 1..N |
| INT-AN-05 | H | **Leaderboard de SELECTION**: atleta compitió en Club C con tiempo `ORGANIZATION` | Aparece en el leaderboard de la Selección aunque la sesión sea de Club C |
| INT-AN-06 | H | Dashboard atleta: sRPE ventana + tasa de asistencia D14 + fuerza relativa | Cifras exactas contra filas insertadas |
| INT-AN-07 | H | Dashboard entrenador: alerta de fatiga `rpe >= 8` en últimos 7 días (excluye `rpe = 7` y registros de hace 10 días) | Lista exacta de alertas |

### 6.8 Suite E2E Completa

**T6.6 — `analytics.module.ts` + `index.ts` + `AppModule` + umbral `'./src/modules/analytics/'`**

`test/e2e/analytics/analytics-and-dashboards.e2e-spec.ts`

| ID | Tipo | Flujo | Esperado |
|---|---|---|---|
| E2E-AN-01 | H | Evolución, PRs y recuperación de un atleta con 3 rondas en un bloque | 200; PR = mejor ronda válida con `bike_snapshot`; 2 transiciones de recuperación |
| E2E-AN-02 | H | Leaderboard de Club y Leaderboard de Selección con filtros | 200; Selección agrega tiempos `ORGANIZATION` del Club; ambos excluyen `PRIVATE` e inválidas |
| E2E-AN-03 | H | Dashboard de atleta y dashboard de entrenador | 200 con métricas consistentes (sRPE, asistencia D14, fuerza relativa, alertas fatiga) |
| E2E-AN-04 | N | Atleta intenta `GET /analytics/organizations/:id/coach-dashboard` | 403 `INSUFFICIENT_ORG_ROLE` |
| E2E-AN-05 | N | Coach de Club B intenta ver evolución/PRs/dashboard de atleta de Club A | 403 `ATHLETE_ACCESS_DENIED` |

`test/e2e/mvp-full-journey.e2e-spec.ts` (Prueba de aceptación integral del MVP completo)

| ID | Tipo | Flujo End-to-End | Esperado |
|---|---|---|---|
| E2E-MVP-01 | H | Registro de Presidente, Coach de Club, Coach de Selección y 2 Atletas → creación de Club y Selección → invitaciones y aceptación → creación de bicicletas (verificación gearing) → creación de ciclo y sesión en Pista Cali → RSVP + confirmación + fatiga sRPE → `POST /timetrials/sync` offline + reintento idempotente → cambio de plato en la bici → invalidación de 1 ronda → registro de peso corporal + 1RM por atleta (no verificado) y por coach (verificado) → consulta de evolución, PRs, recuperación, leaderboards (Club y Selección) y ambos dashboards | Todos los pasos 2xx; 0 duplicados en reintento; `bike_snapshot` inmutable tras editar bici; PR excluye ronda invalidada; Selección ve tiempos de Club; fuerza relativa exacta |
| E2E-MVP-02 | N | Revocación de membresía del Coach de Club → siguiente request a coach-dashboard y a datos del atleta | 403 inmediato; el atleta conserva intacto todo su historial |
| E2E-MVP-03 | H | Atleta autónomo (0 organizaciones) ejecuta ciclo completo privado (bici → sesión autónoma → sync privado → 1RM + peso → evolución/PRs/dashboard propio) | 2xx en todo; inaccesible (403/404) para cualquier otro usuario |

### 6.9 Definition of Done — Fase 6 y Cierre del MVP

```bash
pnpm db:up
pnpm lint
pnpm typecheck
pnpm test:cov                         # global ≥ 90% y TODOS los módulos ≥ 90%
NODE_ENV=test pnpm migration:run
pnpm test:int                         # coverage de repositorios y queries ≥ 90%
pnpm test:e2e                         # incluye mvp-full-journey.e2e-spec.ts
# Reversibilidad total desde cero (10 migraciones)
for i in $(seq 1 10); do NODE_ENV=test pnpm migration:revert; done
NODE_ENV=test pnpm migration:run
pnpm build
```
Checklist final del MVP:
- ✅ `test/architecture/module-boundaries.spec.ts` en verde (cero imports cruzados internos, cero `any`, `synchronize: false`).
- ✅ Los 5 schemas (`iam`, `equipment`, `training`, `timetrials`, `physical`) + módulo `analytics` operativos.
- ✅ Todos los workflows de `.agent/workflows/` (`arch-audit.md`, `db-migration-check.md`, `tdd-feature.md`) satisfechos.

---

## §Z. Apéndices

### Z.1 Orden cronológico de migraciones (10 en total)

| # | Fase | Archivo | Propósito |
|---|---|---|---|
| 1 | F0 | `1765000000000-CreateSchemas.ts` | 5 schemas PostgreSQL |
| 2 | F1 | `1765000100000-CreateIamTables.ts` | `users`, `athlete_profiles`, `organizations`, `organization_memberships`, `invitations` |
| 3 | F2 | `1765000200000-CreateEquipmentTables.ts` | `tire_specs`, `bike_setups` |
| 4 | F2 | `1765000200100-SeedTireSpecs.ts` | 12 llantas BMX (ETRTO) |
| 5 | F3 | `1765000300000-CreateTrainingTables.ts` | `training_cycles`, `training_sessions` (FK compuesta), `session_attendances` |
| 6 | F4 | `1765000400000-CreateTimeTrialsTables.ts` | `tracks`, `test_types`, `time_trial_blocks`, `time_trial_rounds` + trigger inmutabilidad |
| 7 | F4 | `1765000400100-AddTrainingSessionTrackFk.ts` | FK `training_sessions.track_id -> timetrials.tracks(id)` |
| 8 | F4 | `1765000400200-SeedTracksAndTestTypes.ts` | 4 pistas Colombia + 4 `test_types` globales |
| 9 | F5 | `1765000500000-CreatePhysicalTables.ts` | `exercises`, `one_rm_records`, `body_measurements` |
| 10 | F5 | `1765000500100-SeedExercises.ts` | 5 ejercicios base |

### Z.2 Grafo de dependencias entre módulos (acíclico, solo vía `Facade`)

```
iam           ──▶ (ninguno)                         [exporta IamFacade]
equipment     ──▶ (ninguno)                         [exporta EquipmentFacade]
training      ──▶ iam                               [exporta TrainingFacade]
timetrials    ──▶ iam, equipment, training          [exporta TimeTrialsFacade]
physical      ──▶ iam                               [exporta PhysicalFacade]
analytics     ──▶ iam, training, physical           [no exporta nada — módulo hoja]
```

### Z.3 Catálogo consolidado de eventos de dominio

| Evento | Emisor | Momento | Consumidores MVP |
|---|---|---|---|
| `iam.invitation.created` | `InvitationService.create` | Post-commit | Extensión futura (email) |
| `iam.membership.revoked` | `MembershipService.revoke` | Post-commit | Extensión futura (auditoría/notificaciones) |
| `timetrials.round.recorded` | `TimeTrialSyncService.sync` | Post-commit (solo rondas `CREATED`, nunca `ALREADY_SYNCED`) | Extensión futura (notificaciones PR / caché) |
