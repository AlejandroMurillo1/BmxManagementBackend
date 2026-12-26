# Estado del Proyecto y Hoja de Ruta — Holeshot BMX Racing Backend

> **Versión actual:** `MVP v1.0` (rama `develop`)
> **Estado:** **100% Operativo y Verificado** (Fases 0 a 6 + Contrato OpenAPI 3.0 + Suite Exhaustiva en Postman)

---

## 1. Resumen Ejecutivo de Métricas del MVP v1.0

| Indicador | Resultado Actual |
|---|---|
| **Bounded Contexts implementados** | `6` módulos (`iam`, `equipment`, `training`, `timetrials`, `physical`, `analytics`) + núcleo `shared` |
| **Esquemas PostgreSQL 16 (3FN)** | `5` esquemas aislados (`iam`, `equipment`, `training`, `timetrials`, `physical`) |
| **Migraciones SQL + Seeds oficiales** | `11` migraciones reversibles (`12` llantas ETRTO, `4` pistas Colombia, `4` tipos de prueba, `5` ejercicios base) |
| **Superficie HTTP (OpenAPI 3.0)** | `45` rutas · `60` operaciones RESTful · `67` esquemas DTO ([`docs/openapi.json`](./openapi.json)) |
| **Tests Unitarios y de Arquitectura** | `146 / 146` suites en verde (`524` tests · `~99.16%` cobertura de sentencias) |
| **Tests de Integración (PostgreSQL real)** | `25 / 25` suites en verde (`76` tests · `100%` cobertura de repositorios/queries) |
| **Tests End-to-End (Supertest)** | `12 / 12` suites en verde (`30` escenarios transversales de negocio) |
| **Suite Automatizada Postman** | `60 / 60` operaciones cubiertas (`170` requests · `508` aserciones idempotentes en verde) |

---

## 2. ¿Qué Tenemos Hoy? (Alcance Funcional Implementado)

### 2.1 Identidad, Organizaciones y Gobernanza (`iam`)
- Registro, inicio de sesión, rotación de `Refresh Token` en cookie `HttpOnly` (`argon2id`), cierre de sesión e inspección de sesión activa (`/auth/me`).
- Perfiles de atleta (`1:1` con usuario) con categoría competitiva, género y fecha de nacimiento.
- Organizaciones tipo `CLUB` y `SELECTION` con roles `PRESIDENT`, `COACH` y `ATHLETE`.
- Flujo completo de invitaciones **dentro de la aplicación** (`/invitations/mine` → `accept` / `decline` / `revoke`) y aceptación por token de un solo uso.
- **Reglas de membresía activas:** un atleta solo puede pertenecer a **1 club activo** a la vez, pero puede integrar simultáneamente una **selección**; protección del último presidente activo y corte inmediato de acceso (`403`) al revocar o abandonar una membresía sin borrar historial deportivo.

### 2.2 Equipamiento Mecánico y Transmisión (`equipment`)
- Catálogo precargado de llantas BMX ETRTO (`20"` y Cruiser `24"`).
- Calculadora pura de relaciones de transmisión: *Rollout* (metros), *California Gearing / Gear Inches* (pulgadas) y *Gain Ratio* (con longitud de biela en mm).
- CRUD de bicicletas por atleta con validación de compatibilidad aro/llanta, promoción atómica de bicicleta primaria bajo transacción y archivado lógico para preservar referencias históricas.

### 2.3 Planificación, Asistencia y Carga Interna (`training`)
- Ciclos de entrenamiento organizacionales y personales (`organization_id IS NULL`).
- Sesiones grupales (con pre-generación automática de asistencias `PENDING` para atletas activos del club/selección) y sesiones autónomas `PRIVATE` (auto-confirmadas `PRESENT`), protegidas por clave foránea compuesta `(cycle_id, organization_id)`.
- Asistencia en dos pasos (`RSVP` previo → llamado a lista del entrenador) y reporte post-sesión de fatiga (`RPE 1..10`) con cálculo derivado de carga `sRPE`.

### 2.4 Cronometraje en Milisegundos y Snapshots (`timetrials`)
- Catálogo de pistas verificadas de Colombia y registro comunitario (`isVerified = false`) con unicidad *case-insensitive*.
- Tipos de prueba globales (*Vuelta Completa*, *Holeshot*, *Primera Recta*, *Partidor*) y personalizados por organización.
- Bloques de cronometraje (`PHOTOCELL`, `TRANSPONDER`, `MANUAL_STOPWATCH`, clima/pista) y rondas estrictamente en **milisegundos** con `splits` crecientes.
- **Congelamiento inmutable de `bike_snapshot` (`JSONB`):** cada ronda congela la geometría, llantas, PSI y fórmulas de transmisión vigentes al instante de correr; cambios posteriores a la bicicleta jamás alteran récords pasados.
- Invalidación auditada (`isValid = false` + motivo obligatorio) sin borrado físico.

### 2.5 Preparación Física y Fuerza Relativa (`physical`)
- Catálogo de ejercicios globales y personalizados por club/selección.
- Historial antropométrico (`peso`, `estatura`, `% grasa` y `extraMetrics` extensibles en `JSONB`).
- Registros `1RM` con **auto-verificación** cuando los registra un entrenador activo del atleta y cálculo automático del ratio de **fuerza relativa histórica** (`1RM / último peso corporal registrado en o antes de la fecha del test`).

### 2.6 Analítica Transversal y Dashboards (`analytics`)
- Jerarquía estricta de lectura `SELECTION > CLUB > PRIVATE` aplicada en todas las consultas SQL inter-esquema.
- Curvas de evolución temporal, récords personales (PRs) con `bikeSnapshot` asociado y análisis fisiológico de recuperación entre rondas por intervalos de descanso (`<120s`, `120-239s`, `240-359s`, `>=360s`).
- *Leaderboards* organizacionales filtrables por pista, prueba, género, categoría, método de toma y rango de fechas (`SELECTION` agrega automáticamente marcas `ORGANIZATION` logradas por sus atletas en sus clubes).
- Dashboard consolidado del atleta (tasa de asistencia regla `D14`, carga `sRPE`, rondas válidas, PRs, peso actual y últimos `1RM`) y dashboard del entrenador (métricas grupales y alertas automáticas de fatiga alta `RPE >= 8` en los últimos 7 días).

---

## 3. Funcionalidades Pospuestas Intencionalmente del MVP

1. **Sincronización Offline por Lotes (`POST /api/v1/timetrials/sync`):**
   - *Estado:* Pospuesta hasta conectar el cliente móvil/PWA con almacenamiento local en pista.
   - *Preparación actual:* La tabla `timetrials.time_trial_rounds` con PK UUID, los eventos de dominio y el constructor transaccional de `bike_snapshot` ya están listos para recibir lotes idempotentes generados por el cliente sin migraciones destructivas.
2. **Envío de Correos Transaccionales (Notificaciones por Email):**
   - *Estado:* Pospuesto para priorizar el flujo completo de invitaciones dentro de la app (`/invitations/mine`).
   - *Preparación actual:* `iam` ya genera tokens criptográficos de invitación de un solo uso y el backend cuenta con `@nestjs/event-emitter` configurado para suscribir un servicio de correo asíncrono.
3. **Restricción Multi-Club para Entrenadores:**
   - *Estado:* Mientras los atletas tienen restricción estricta de 1 solo club activo, para entrenadores se dejó flexible inicialmente (permitiendo casos excepcionales de asesoría en más de una organización).

---

## 4. Hoja de Ruta Propuesta (Próximas Versiones)

### Versión `v1.1` — Comunicaciones, Cuenta y Despliegue Cloud
- **Módulo `notifications` orientado a eventos:** envío de correos transaccionales (Resend / AWS SES) al registrarse y al recibir invitaciones con *deep-link* directo a la pantalla web de aceptación/rechazo.
- **Gestión avanzada de credenciales:** flujo de recuperación de contraseña (*forgot/reset password*), verificación de correo electrónico y revocación selectiva de sesiones activas por dispositivo.
- **Pipeline CI/CD y Producción:** flujo automatizado en GitHub Actions (`lint` + `typecheck` + `test:cov` + `test:int` + `test:e2e` + `postman:verify`), imagen Docker multi-stage y despliegue gestionado con *readiness/liveness probes*.

### Versión `v1.2` — Offline-First en Pista y Reportes Exportables
- **Endpoint batch idempotente `POST /api/v1/timetrials/sync`:** recepción de múltiples bloques y rondas cronometradas sin cobertura celular en pista, resolviendo reintentos por UUID de cliente.
- **Exportación de reportes:** generación de reportes PDF/CSV de controles de tiempos, asistencia y evolución física para cuerpos técnicos e institutos deportivos.
- **Gestión administrativa ampliada de catálogos:** flujo de verificación/curación de pistas comunitarias (`isVerified: false -> true`) y transferencia formal de presidencia dentro de una organización.

### Versión `v2.0` — Competencias Oficiales, Telemetría en Vivo y Analítica Predictiva
- **Módulo `competitions`:** gestión de mangas clasificatorias (*motos*), cuartos, semifinales, finales, carriles de partidor (`1..8`) y puntos de ranking.
- **Integración con hardware de pista en tiempo real:** ingesta directa desde decodificadores/fotoceldas (*MyLaps / Brower*) y transmisión en vivo de tiempos al dashboard del entrenador vía **WebSockets / SSE**.
- **Analítica cruzada avanzada:** correlación entre cambios de desarrollo mecánico (`rolloutM` / longitud de biela), evolución de fuerza relativa (`1RM / peso`) y mejora en tiempos de *Holeshot* / *Primera Recta*.
