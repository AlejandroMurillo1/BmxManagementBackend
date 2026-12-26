# Plan de Implementación — Suite Exhaustiva de Pruebas en Postman (Holeshot MVP)

> **Fuente de verdad del contrato HTTP:** [`docs/openapi.json`](./openapi.json) (**45 rutas**, **60 operaciones HTTP**, **67 esquemas DTO**), generado automáticamente desde los metadatos reales de NestJS/Swagger mediante `pnpm openapi:generate`.
> **Estrategia de construcción:** Incremental **módulo por módulo** (6 etapas secuenciales aprobables y verificables), consolidando una colección Postman v2.1 ejecutable tanto manualmente en **Postman Desktop/Web** como de forma automatizada por consola (**Newman / Postman CLI**).

---

## 1. Objetivos y Estándares de Calidad de la Suite

1. **Cobertura 100% de Operaciones (`60/60`):** Cada uno de los 60 endpoints de `docs/openapi.json` contará con pruebas de *Happy Path* (`200`/`201`/`204`) y pruebas negativas representativas (`400` validación DTO, `401` autenticación, `403` RBAC/alcance jerárquico, `404` no encontrado, `409` conflicto/unicidad, `422` invariantes de dominio).
2. **Idempotencia en Re-ejecución Local:** Un *Pre-request Script* raíz generará un identificador único por corrida (`{{runId}}`) para correos, nombres de organizaciones, pistas y ejercicios personalizados, permitiendo ejecutar la colección múltiples veces contra `postgres-dev` sin colisiones `409` residuales.
3. **Encadenamiento Determinista sin Copiar/Pegar:** Los *Post-response Scripts* (`pm.test` + `pm.collectionVariables.set`) propagarán automáticamente JWTs, cookies `refresh_token`, UUIDs de organizaciones, perfiles, bicicletas, ciclos, sesiones, bloques, rondas y mediciones entre carpetas.
4. **Aserciones Estandarizadas por Request:**
   - Código de estado HTTP exacto y tiempo de respuesta razonable (`< 2000 ms`).
   - Presencia obligatoria del header de trazabilidad `x-correlation-id`.
   - Validación estructural del payload exitoso o del sobre estándar de error `ErrorResponseBody` (`statusCode`, `error`, `code`, `message`, `correlationId`, `timestamp`, `path`).
   - Verificación explícita de reglas matemáticas y de negocio del dominio BMX (*California Gearing / Rollout / Gain Ratio*, *sRPE*, inmutabilidad de `bike_snapshot`, *Relative Strength Ratio*, tasa de asistencia *D14*, recuperación entre rondas y jerarquía `SELECTION > CLUB > PRIVATE`).

---

## 2. Estructura de Archivos a Construir

```text
postman/
├── holeshot-bmx-api.postman_collection.json          # Colección maestra Postman v2.1 (construida etapa por etapa)
└── environments/
    └── holeshot-local.postman_environment.json       # Variables de entorno local (baseUrl, seeds fijos, credenciales de corrida)
```

### Consideración Operativa de Rate Limiting (`AUTH_THROTTLE_LIMIT`)
- En configuración por defecto (`AUTH_THROTTLE_LIMIT=5` por ventana de `60s`), el *throttler* `auth` protege `/api/v1/auth/register` y `/api/v1/auth/login` frente a fuerza bruta.
- Para ejecutar el **Collection Runner completo de extremo a extremo** sin pausas artificiales de 60 segundos al registrar los actores de prueba, se documentará iniciar el servidor local de pruebas con `AUTH_THROTTLE_LIMIT=50` en `.env`, reservando un caso dedicado para validar el bloqueo `429` cuando se ejecuta con el límite estricto por defecto (`5`).

---

## 3. Modelo Multi-Actor para Validar RBAC (`SELECTION > CLUB > PRIVATE`)

La Etapa P1 registrará y autenticará **7 actores con roles diferenciados**, almacenando sus `accessToken` e identificadores en variables de colección para reutilizarlos en las Etapas P2–P6:

| Actor | Variables generadas | Rol / Alcance en el dominio |
|---|---|---|
| **Presidente Club A** | `clubPresidentToken`, `clubPresidentUserId` | Creador y `PRESIDENT` de **Club A** (`{{clubAId}}`). Invita entrenadores y revoca membresías. |
| **Coach Club A** | `clubCoachToken`, `clubCoachUserId` | `COACH` activo en **Club A**. Gestiona ciclos, sesiones, asistencia, rondas y 1RM verificados del club. |
| **Coach Auxiliar Club A** | `auxCoachToken`, `auxCoachMembershipId` | `COACH` secundario en **Club A** cuya membresía se revoca al final para probar el corte inmediato `403`. |
| **Coach Selección S** | `selectionCoachToken`, `selectionCoachUserId` | Creador/`PRESIDENT` de **Selección S** (`{{selectionId}}`). Valida lectura transversal `SELECTION > CLUB`. |
| **Coach Club Rival B** | `rivalCoachToken`, `rivalClubId` | `PRESIDENT` de **Club Rival B**. Valida aislamiento multi-tenant (`403 ATHLETE_ACCESS_DENIED`). |
| **Atleta 1 (Doble Membresía)** | `athlete1Token`, `athlete1ProfileId` | `ATHLETE` activo en **Club A** y en **Selección S**. Registra bicis, sesiones autónomas `PRIVATE` y 1RM propios. |
| **Atleta 2 (Solo Club A) + Autónomo** | `athlete2Token`, `athlete2ProfileId`, `soloAthleteToken`, `soloAthleteProfileId` | Segundo atleta para ranking en *leaderboards* de Club A, más un atleta 100% autónomo (`0` organizaciones). |

### UUIDs Fijos de Catálogos Seed Precargados en el Entorno
- **Llantas (`equipment.tire_specs`):** `10000000-0000-4000-8000-000000000006` (*Maxxis Torch 20 x 1.75*), `...0001` (*Tioga Fastr X 20 x 1.60*).
- **Pistas (`timetrials.tracks`):** `20000000-0000-4000-8000-000000000001` (*Pista Challenger Cali*), `...0002` (*Pista Supercross Mariana Pajón Medellín*).
- **Tipos de prueba (`timetrials.test_types`):** `30000000-0000-4000-8000-000000000001` (*Vuelta Completa*), `...0002` (*Holeshot*).
- **Ejercicios (`physical.exercises`):** `40000000-0000-4000-8000-000000000001` (*Sentadilla Trasera*), `...0002` (*Peso Muerto*), `...0004` (*Power Clean*).

---

## 4. Plan Secuencial de Construcción (6 Etapas Módulo por Módulo)

Cada etapa se implementará, probará contra el backend real + PostgreSQL en Docker y se validará antes de pasar a la siguiente.

### Etapa P1 — Entorno Base, `00 - Health` y `01 - IAM` (22 operaciones)
**Endpoints cubiertos (`docs/openapi.json`):**
1. `GET /api/v1/health`
2. `POST /api/v1/auth/register` · `POST /api/v1/auth/login` · `POST /api/v1/auth/refresh` · `GET /api/v1/auth/me` · `POST /api/v1/auth/logout`
3. `POST /api/v1/athlete-profiles/me` · `GET /api/v1/athlete-profiles/me` · `PATCH /api/v1/athlete-profiles/me`
4. `POST /api/v1/organizations` · `GET /api/v1/organizations/mine` · `GET /api/v1/organizations/{organizationId}` · `GET /api/v1/organizations/{organizationId}/members`
5. `POST /api/v1/organizations/{organizationId}/invitations` · `GET /api/v1/organizations/{organizationId}/invitations` · `POST /api/v1/organizations/{organizationId}/invitations/{invitationId}/revoke` · `GET /api/v1/invitations/mine` · `POST /api/v1/invitations/{invitationId}/accept` · `POST /api/v1/invitations/{invitationId}/decline` · `POST /api/v1/invitations/accept` (por token)
6. `POST /api/v1/organizations/{organizationId}/memberships/{membershipId}/revoke` · `POST /api/v1/organizations/{organizationId}/leave`

**Escenarios clave a verificar:**
- Registro de los 7 actores, login con emisión de cookie `HttpOnly` `refresh_token`, rotación de refresh token, lectura de `/auth/me` y logout limpiando cookie.
- Creación y actualización demográfica (`gender`, `category`, `birthDate`) de perfiles de atleta.
- Flujo completo de invitaciones in-app (`/invitations/mine` -> `accept` / `decline` / `revoke`) y por `token`.
- **Regla de negocio:** un atleta activo en Club A **sí** puede aceptar invitación a Selección S, pero recibe `409 ATHLETE_ALREADY_IN_CLUB` si intenta unirse simultáneamente a Club Rival B.
- Rechazos `400` (propiedad no permitida / contraseña débil), `401` (credenciales inválidas / sin Bearer), `403` (`COACH` intentando invitar a otro `COACH` o `PRESIDENT`) y `409` (email duplicado).

---

### Etapa P2 — Carpeta `02 - Equipment` (7 operaciones)
**Endpoints cubiertos:**
1. `GET /api/v1/equipment/tire-specs`
2. `GET /api/v1/equipment/gearing-calculations`
3. `POST /api/v1/equipment/bike-setups` · `GET /api/v1/equipment/bike-setups` · `GET /api/v1/equipment/bike-setups/{bikeSetupId}` · `PATCH /api/v1/equipment/bike-setups/{bikeSetupId}` · `DELETE /api/v1/equipment/bike-setups/{bikeSetupId}`

**Escenarios clave a verificar:**
- Listado de las 12 llantas ETRTO precargadas.
- Cálculo puro `44x16` con *Maxxis Torch 20 x 1.75* y biela `175 mm` → `rolloutM = 4.28`, `gearInches = 53.57`, `gainRatio = 3.89`.
- Creación de primera bicicleta de Atleta 1 (auto-asignada `isPrimary: true`), creación de segunda bici (`isPrimary: false`), promoción atómica a primaria (`PATCH { isPrimary: true }` verificando que la primera pase a `isPrimary: false`), y archivado lógico (`DELETE` -> `204`, verificando `?includeArchived=true`).
- Bicicleta primaria de Atleta 2 (`43x16`) y del Atleta Autónomo.
- Rechazos: usuario sin `athlete_profile` (`403 ATHLETE_PROFILE_REQUIRED`), `rearTireId` inexistente (`422 TIRE_SPEC_NOT_FOUND`), lectura de bici ajena (`404 BIKE_SETUP_NOT_FOUND`).

---

### Etapa P3 — Carpeta `03 - Training` (10 operaciones)
**Endpoints cubiertos:**
1. `POST /api/v1/training/cycles` · `GET /api/v1/training/cycles` · `PATCH /api/v1/training/cycles/{cycleId}`
2. `POST /api/v1/training/sessions` · `GET /api/v1/training/sessions` · `GET /api/v1/training/sessions/{sessionId}` · `PATCH /api/v1/training/sessions/{sessionId}`
3. `PUT /api/v1/training/sessions/{sessionId}/attendances/me/rsvp` · `PUT /api/v1/training/sessions/{sessionId}/attendances` · `PUT /api/v1/training/sessions/{sessionId}/attendances/me/fatigue`

**Escenarios clave a verificar:**
- Ciclo de entrenamiento de Club A y ciclo personal del Atleta Autónomo (`endDate < startDate` -> `422`).
- Sesión de Club A en *Pista Challenger Cali* (`60 min`): verifica creación automática de filas de asistencia `PENDING` para Atleta 1 y Atleta 2 (`D10`).
- Flujo de asistencia en 2 pasos: RSVP (`GOING`) de Atleta 1 -> confirmación de lista por Coach Club A (`PRESENT` para Atleta 1 y Atleta 2) -> reporte de fatiga `rpeFatigue: 9` de Atleta 1 verificando `srpe = 540` (`9 × 60`).
- Sesión autónoma (`organizationId` omitido -> `visibility: PRIVATE` y asistencia auto-confirmada `PRESENT`) + reporte de fatiga propio.
- Rechazos: mezcla de ciclo de otra organización (`422 CYCLE_SCOPE_MISMATCH`), reporte de fatiga sin asistencia `PRESENT` (`409`), lectura/escritura por Coach Rival (`403`/`404`).

---

### Etapa P4 — Carpeta `04 - Time Trials` (9 operaciones)
**Endpoints cubiertos:**
1. `GET /api/v1/timetrials/tracks` · `POST /api/v1/timetrials/tracks`
2. `GET /api/v1/timetrials/test-types` · `POST /api/v1/timetrials/test-types`
3. `POST /api/v1/timetrials/sessions/{sessionId}/blocks` · `GET /api/v1/timetrials/sessions/{sessionId}/blocks`
4. `POST /api/v1/timetrials/blocks/{blockId}/rounds` · `GET /api/v1/timetrials/athletes/{athleteId}/rounds` · `PATCH /api/v1/timetrials/rounds/{roundId}`

**Escenarios clave a verificar:**
- Pistas verificadas (`?verifiedOnly=true` -> 4 pistas Colombia) + creación de pista comunitaria (`isVerified: false`) + duplicado case-insensitive (`409 TRACK_ALREADY_EXISTS`).
- Tipos de prueba globales (4) + tipo personalizado de Club A (`Sprint 30m`).
- Registro de bloque *Holeshot* (`PHOTOCELL`) en sesión de Club A con 4 rondas para Atleta 1 (`3200 ms`, `3150 ms` con `restSeconds: 180`, `3210 ms` con `restSeconds: 60`, y `2950 ms` con `splits`) + 1 ronda para Atleta 2 (`3230 ms`).
- **Prueba de Inmutabilidad de `bike_snapshot`:** Atleta 1 actualiza su bicicleta cambiando el plato de `44` a `46` dientes -> al consultar las rondas ya grabadas, `bikeSnapshot.chainringTeeth` permanece congelado en `44` con `rolloutM: 4.28`.
- Invalidación auditada (`PATCH /timetrials/rounds/{roundId}` con `{ isValid: false, invalidationReason }`) sobre la ronda de `2950 ms` + rechazo `409 ROUND_ALREADY_INVALIDATED` al reintentar + rechazo `403 ROUND_INVALIDATION_DENIED` por otro atleta.
- Bloque y rondas `PRIVATE` en la sesión autónoma de Atleta 1 (`3080 ms`) -> verificación de visibilidad en `GET /timetrials/athletes/{athleteId}/rounds`: Atleta 1 ve `ORGANIZATION + PRIVATE`; Coach Selección S y Coach Club A ven solo `ORGANIZATION`; Coach Club Rival recibe `403`.

---

### Etapa P5 — Carpeta `05 - Physical` (6 operaciones)
**Endpoints cubiertos:**
1. `GET /api/v1/physical/exercises` · `POST /api/v1/physical/exercises`
2. `POST /api/v1/physical/athletes/{athleteId}/body-measurements` · `GET /api/v1/physical/athletes/{athleteId}/body-measurements`
3. `POST /api/v1/physical/athletes/{athleteId}/one-rms` · `GET /api/v1/physical/athletes/{athleteId}/one-rms`

**Escenarios clave a verificar:**
- Catálogo de 5 ejercicios globales + creación de ejercicio pliométrico personalizado en Club A.
- Registro antropométrico de Atleta 1 (`70 kg`, `176 cm`, `10.5%` grasa, `extraMetrics: { wingspanCm: 178 }`).
- **Verificación automática y fuerza relativa histórica:**
  - Atleta 1 auto-registra *Sentadilla Trasera* `140 kg` en fecha posterior al pesaje → `isVerified: false`, `relativeStrengthRatio: 2`.
  - Coach Club A registra *Peso Muerto* `161 kg` al Atleta 1 → `isVerified: true`, `relativeStrengthRatio: 2.3`.
  - Registro de 1RM en fecha **anterior** al primer pesaje → `relativeStrengthRatio: null`.
- Consulta paginada desde Coach Selección S (`?verifiedOnly=true` y completo) + rechazo `403 ATHLETE_ACCESS_DENIED` al Coach Club Rival.

---

### Etapa P6 — Carpeta `06 - Analytics & Dashboards` y Cierre Integral (6 operaciones -> 60/60)
**Endpoints cubiertos:**
1. `GET /api/v1/analytics/athletes/{athleteId}/evolution`
2. `GET /api/v1/analytics/athletes/{athleteId}/prs`
3. `GET /api/v1/analytics/athletes/{athleteId}/blocks/{blockId}/recovery`
4. `GET /api/v1/analytics/organizations/{organizationId}/leaderboard`
5. `GET /api/v1/analytics/athletes/{athleteId}/dashboard`
6. `GET /api/v1/analytics/organizations/{organizationId}/coach-dashboard`

**Escenarios clave a verificar:**
- Curva de evolución y PRs: confirma que el PR de Atleta 1 en Cali *Holeshot* es `3150 ms` (excluyendo la ronda invalidada de `2950 ms` y excluyendo la privada de `3080 ms` para entrenadores), conservando el `bikeSnapshot` congelado (`44x16`).
- Análisis de recuperación del bloque: `2` transiciones consecutivas (`-50 ms / -1.56%` con `180s` y `+60 ms / +1.9%` con `60s`) y `bestRestBucket = '120-239s'`.
- *Leaderboards* filtrables (`trackId`, `testTypeId`, `gender`, `category`): Club A rankea Atleta 1 (`#1`, `3150 ms`) y Atleta 2 (`#2`, `3230 ms`); Selección S agrega automáticamente el `3150 ms` logrado por Atleta 1 en Club A (`SELECTION > CLUB`), excluyendo `PRIVATE`.
- Dashboards:
  - `athlete/dashboard`: `attendanceRatePct = 100` (`D14`), `totalSrpeLoad`, `latestBodyWeight` (`70 kg`) y `latestOneRms` con `relativeStrengthRatio`.
  - `coach-dashboard`: `activeAthletesCount = 2`, `groupAttendanceRatePct = 100`, `fatigueAlerts` incluyendo a Atleta 1 (`rpeFatigue: 9 >= 8` en últimos 7 días), y rechazo `403 INSUFFICIENT_ORG_ROLE` si lo consulta un `ATHLETE`.
- **Prueba Final de Revocación en Vivo:** Presidente Club A revoca la membresía del Coach Auxiliar (`POST .../memberships/{id}/revoke`) y el siguiente request del Coach Auxiliar a `coach-dashboard` y al `dashboard` de Atleta 1 recibe `403` inmediato, mientras Selección S y Atleta 1 siguen consultando el historial intacto (`200`).
- **Verificación Automatizada End-to-End:** Ejecución completa de las 6 carpetas contra el servidor NestJS local y PostgreSQL validando `0` aserciones fallidas.

---

## 5. Criterio de Aceptación (DoD) por cada Etapa `Pn`

1. Todos los endpoints de la etapa presentes en `docs/openapi.json` están incluidos en la carpeta correspondiente de `postman/holeshot-bmx-api.postman_collection.json`.
2. Cada request posee descripciones claras, ejemplos reales de BMX Racing y scripts `pm.test(...)` sin variables huérfanas.
3. Ejecución real verificada contra la API corriendo sobre PostgreSQL con **100% de aserciones en verde** antes de solicitar confirmación para avanzar a la siguiente etapa.
