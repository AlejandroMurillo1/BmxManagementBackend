# Reglas de Base de Datos y Stack Tecnológico

1. **Stack Obligatorio:**
   - Framework: NestJS + TypeScript.
   - ORM y DB: TypeORM + PostgreSQL 16.
   - Auth: `@nestjs/passport`, `passport-jwt`, `@nestjs/jwt`, `cookie-parser`, `argon2`. Estrategia: Access Token JWT (15 min) + Refresh Token en Cookie `HttpOnly`.
   - Validación/Config: `class-validator`, `class-transformer`, `@nestjs/config`, `zod`.
   - Transversal: `@nestjs/event-emitter`, `@nestjs/swagger`, `nestjs-pino`, `helmet`, `@nestjs/throttler`.
2. **Esquemas y Migraciones:**
   - Un `schema` de PostgreSQL por Bounded Context: `iam`, `equipment`, `training`, `timetrials`, `physical`.
   - `synchronize: false` SIEMPRE. Todo cambio de esquema debe ir en migraciones SQL versionadas (`src/database/migrations/`).
3. **Reglas de Integridad del MER (`docs/architecture/mer.puml`):**
   - `iam.athlete_profiles.user_id` es `NOT NULL, UNIQUE`.
   - `training.training_sessions` debe tener FK compuesta `(cycle_id, organization_id)` hacia `training.training_cycles (id, organization_id)`.
   - `timetrials.time_trial_blocks` NO tiene `track_id` (se hereda de `training_sessions`).
   - `timetrials.time_trial_rounds.id` es generado en cliente (UUID) como clave de idempotencia para sincronización offline.
   - Campos polimórficos (`splits`, `bike_snapshot`, `extra_metrics`) usan tipo `JSONB`.