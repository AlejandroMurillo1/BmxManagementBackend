# Contexto de Dominio y Reglas de Negocio — Plataforma BMX Racing (MVP)

## 1. Propósito del Sistema
Plataforma digital **performance-first** y **offline-first** para modernizar la gestión deportiva y el análisis de rendimiento en **BMX Racing**. Permite a atletas autónomos, clubes y selecciones departamentales/nacionales centralizar:
1. Configuraciones mecánicas de bicicletas y relación de transmisión (*gearing*).
2. Programación de sesiones, asistencia en dos pasos y carga interna (*sRPE*).
3. Toma de tiempos en pista (*Time Trials*) con soporte *offline* y congelamiento de contexto (*snapshots*).
4. Seguimiento de fuerza máxima (*1RM*) y antropometría para fuerza relativa.
5. Analítica de rendimiento, récords personales (PRs), recuperación entre rondas y *leaderboards*.

---

## 2. Alcance del MVP vs. Fuera de Alcance (Out of Scope)

### Dentro del MVP (Construir)
- Los 5 Bounded Contexts definidos en `docs/architecture/mer.puml`: `iam`, `equipment`, `training`, `timetrials`, `physical`.
- El módulo de solo lectura `analytics`.
- Catálogos precargados (*seeds*): llantas comunes de BMX, pistas principales de Colombia, tipos de prueba estándar y ejercicios base de fuerza.

### Fuera de Alcance (NO diseñar ni implementar en el MVP)
- **Módulos financieros:** Pagos de mensualidades, pasarelas de pago, facturación o suscripciones.
- **Cálculo automático de categoría UCI:** El campo `athlete_profiles.category` es texto libre opcional; no implementar lógica de cálculo por año de nacimiento.
- **Rutinas de gimnasio detalladas (series/repeticiones):** Se incorporarán en v1.2+ reutilizando `physical.exercises`.
- **Modo Race / API pública de competencias** y **análisis biomecánico por video/ML**.

---

## 3. Identidad, Organizaciones y Matriz RBAC (`iam`)

### Separación Identidad vs. Perfil Deportivo
- **`users`**: Representa a la persona autenticada. **Todos** los campos de auditoría (`created_by`, `updated_by`, `recorded_by`, `confirmed_by`, `invited_by`) referencian a `users.id`.
- **`athlete_profiles`**: Representa al deportista en pista. Tiene relación estricta `1 a 0..1` con `users` (`user_id` es `NOT NULL, UNIQUE`). No existen perfiles huérfanos sin cuenta.
- **Deportista Autónomo:** Un usuario con `athlete_profile` y **0 filas** en `organization_memberships` puede usar toda la app de forma privada (bicicletas, sesiones autónomas, *time trials* y métricas físicas).

### Organizaciones y Membresías
- Tipos de organización: `CLUB` y `SELECTION`.
- Roles contextuales en `organization_memberships`: `ATHLETE`, `COACH`, `PRESIDENT`.
- Un mismo `user_id` puede tener múltiples roles incluso dentro de la misma organización (`UNIQUE (user_id, organization_id, role)`), por ejemplo ser `COACH` y `ATHLETE` en un club, y `ATHLETE` en una selección.
- **Revocación segura:** Cambiar `invitations.status` o `organization_memberships.status` a `REVOKED` corta el acceso inmediatamente, pero **nunca borra** el historial deportivo del atleta (los datos pertenecen a `athlete_profiles.id`).

### Reglas de Visibilidad y Jerarquía (`SELECTION > CLUB`)
| Acción | `ATHLETE` | `COACH` (Club) | `COACH` (Selección) | `PRESIDENT` |
| :--- | :--- | :--- | :--- | :--- |
| Gestionar sus propias bicis y sesiones autónomas | Sí | Sí (si tiene perfil) | Sí (si tiene perfil) | Sí (si tiene perfil) |
| Crear/editar sesiones y pasar lista en su Org | No | Sí | Sí | Sí |
| Invitar miembros y revocar membresías en su Org | No | Sí (`ATHLETE`) | Sí (`ATHLETE`) | Sí (Todos los roles) |
| Registrar *Time Trials* y *1RM* a atletas de su Org | Solo propios | Sí | Sí | Sí |
| Leer datos con `visibility = PRIVATE` de otro atleta | No | No | No | No |
| Leer historial deportivo (`ORGANIZATION`) de atletas de su Org | Solo propio + Leaderboards | Solo atletas de su Club | **Todos los atletas activos en su Selección** (sin importar en qué Club se registró el tiempo) | Sí (de su Org) |

---

## 4. Fórmulas Matemáticas de Dominio (Servicios Puros)

Estas fórmulas deben implementarse en servicios puros de dominio (sin dependencias de NestJS/DB) y cubrirse al 100% con tests unitarios:

### A. Transmisión de Bicicleta (`equipment` -> `GearingCalculatorService`)
Todos los cálculos dependen estrictamente de la **llanta trasera** (`rear_tire_id`):
- **Rollout (metros por pedalada):**
  $$\text{Rollout (m)} = \left(\frac{\text{chainring\_teeth}}{\text{rear\_cog\_teeth}}\right) \times \left(\frac{\text{effective\_circumference\_mm}}{1000}\right)$$
- **Gear Inches / California Gearing (pulgadas):**
  $$\text{Gear Inches} = \left(\frac{\text{chainring\_teeth}}{\text{rear\_cog\_teeth}}\right) \times \text{effective\_diameter\_in}$$
- **Gain Ratio (adimensional, incluye largo de biela):**
  $$\text{Gain Ratio} = \left(\frac{\text{chainring\_teeth}}{\text{rear\_cog\_teeth}}\right) \times \left(\frac{\text{effective\_diameter\_in} / 2}{\text{crank\_length\_mm} / 25.4}\right)$$

> Redondeo estándar: `2` decimales para los tres valores. Validar que `rear_cog_teeth > 0` y `crank_length_mm > 0`.

### B. Carga Interna de Entrenamiento (`training` / `analytics`)
- **sRPE (Session RPE):** Valor derivado (no almacenado en DB):
  $$\text{sRPE} = \text{session\_attendances.rpe\_fatigue} \times \text{training\_sessions.duration\_minutes}$$
- `rpe_fatigue` debe validarse estrictamente en el rango entero `[1, 10]`.

### C. Fuerza Relativa (`physical` / `analytics`)
- **Relative Strength Ratio:** Valor derivado:
  $$\text{Fuerza Relativa} = \frac{\text{one\_rm\_records.weight\_kg}}{\text{body\_measurements.weight\_kg}}$$
- Para calcularla en una fecha dada, se toma el registro de `body_measurements` del atleta más reciente con `recorded_at <= one_rm_records.recorded_at`. Si no existe peso corporal registrado, retornar `null`.

---

## 5. Reglas Críticas por Módulo

### `equipment` (Estado Mutable vs. Snapshot Inmutable)
- `bike_setups` guarda la configuración **actual** del atleta. Solo una bicicleta por atleta puede tener `is_primary = true` a la vez (al marcar una nueva como primaria, la anterior pasa a `false` dentro de la misma transacción).
- Al registrar una ronda en `timetrials`, el sistema consulta `EquipmentFacade` y congela un objeto `JSONB` inmutable (`bike_snapshot`) con la configuración usada, las presiones del día (`psi_front`, `psi_rear`) y los resultados precalculados de `computed_gearing`. Modificar o archivar una bici después **jamás altera** estadísticas históricas.

### `training` (Sesiones, Ciclos y Asistencia en 2 Pasos)
- **Sesión autónoma:** Se crea con `organization_id = NULL` y `visibility = PRIVATE`, y genera automáticamente la fila en `session_attendances` con `actual_status = PRESENT` para el atleta creador.
- **Asistencia en 2 pasos:** El atleta actualiza su intención (`rsvp_status`: `GOING` / `NOT_GOING`). El entrenador confirma la asistencia real en pista (`actual_status`: `PRESENT`, `ABSENT`, `INJURED`, `EXCUSED`), que es la fuente de verdad.
- **Integridad de Ciclos:** Si `cycle_id` no es `NULL`, PostgreSQL garantiza mediante la FK compuesta `(cycle_id, organization_id)` que la sesión y el ciclo pertenezcan a la misma organización.

### `timetrials` (Núcleo Offline-First)
- **Precisión de tiempo:** Todos los tiempos (`time_ms`, `reaction_time_ms`, `splits[].time_ms`) se almacenan como **enteros en milisegundos** (`> 0`). Nunca usar flotantes para tiempos.
- **Idempotencia en sincronización (`POST /api/v1/timetrials/sync`):**
  - El cliente genera los UUIDs de `time_trial_blocks` y `time_trial_rounds` localmente.
  - Si un lote de sincronización contiene UUIDs que ya existen en PostgreSQL (por reintento de red), el endpoint debe ser **estrictamente idempotente**: no duplicar registros ni abortar el lote completo; devolver el resumen de registros creados vs. ya sincronizados.
  - `recorded_at` conserva el timestamp exacto del dispositivo en pista; `synced_at` registra el timestamp del servidor al persistirse.
- **Rondas inválidas:** Si `is_valid = false` (ej. caída o error técnico), la ronda se conserva para auditoría, pero se **excluye automáticamente** de PRs, promedios y *leaderboards*.

### `physical` (Verificación de 1RM)
- Si `recorded_by` corresponde a un usuario con rol `COACH` o `PRESIDENT` activo en una organización a la que pertenece el atleta, `is_verified = true`.
- Si el atleta registra su propio 1RM, `is_verified = false`.

### `analytics` (Módulo de Solo Lectura)
No posee tablas propias. Ejecuta consultas SQL/QueryBuilder optimizadas de solo lectura entre schemas para entregar:
1. **Curva de evolución:** Serie temporal de `time_ms` filtrable por `athlete_id`, `track_id`, `test_type_id`, rango de fechas y `timing_method`.
2. **Récords Personales (PRs):** Mínimo `time_ms` válido por combinación de `(track_id, test_type_id)`, incluyendo el `bike_snapshot` con el que se logró.
3. **Análisis de recuperación:** Relación entre `rest_seconds` y la variación de `time_ms` entre rondas consecutivas dentro de un mismo `block_id`.
4. **Leaderboards:** Ranking por `organization_id` (Club o Selección), filtrable por `track_id`, `test_type_id`, `gender` y `category`, excluyendo rondas con `is_valid = false` o `visibility = PRIVATE`.

---

## 6. Catálogos Precargados (Seeds Iniciales)
- **`equipment.tire_specs`**: Llantas estándar de BMX Racing (`Tioga Fastr X`, `Maxxis Torch`, `Vee Tire Speedbooster`) en medidas `20 x 1.60`, `20 x 1.75`, `20 x 1.85` y `24 x 1.75` con sus circunferencias y diámetros efectivos reales.
- **`timetrials.tracks`**: Pistas principales verificadas de Colombia (ej. Pista Challenger Cali, Pista Supercross Mariana Pajón Medellín, Pista PRD Bogotá, Pista Peñamonte Ubaté).
- **`timetrials.test_types`**: `Vuelta Completa` (`FULL_LAP`), `Holeshot` (`HOLESHOT`), `Primera Recta` (`STRAIGHT`), `Salida de Partidor` (`GATE_START`).
- **`physical.exercises`**: `Sentadilla Trasera`, `Peso Muerto`, `Hip Thrust`, `Power Clean`, `Press Banca`.