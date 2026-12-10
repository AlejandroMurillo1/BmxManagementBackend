# Reglas de Arquitectura — Monolito Modular (NestJS + DDD)

1. **Bounded Contexts:** El sistema se divide en 5 módulos de dominio (`iam`, `equipment`, `training`, `timetrials`, `physical`) + 1 módulo de solo lectura (`analytics`).
2. **Capas obligatorias por módulo:**
   - `presentation/`: Controllers y DTOs (`class-validator`). Cero lógica de negocio.
   - `application/`: Services, Facade y Event Listeners. Orquesta casos de uso y depende de interfaces de repositorio (DIP).
   - `domain/`: Entidades, interfaces de repositorio, enums y servicios puros de dominio (sin dependencias de NestJS/HTTP).
   - `infrastructure/`: Repositorios concretos de TypeORM y mappers.
3. **Aislamiento estricto (Facade Pattern):**
   - Cada módulo SOLO exporta su `Facade` en `@Module({ exports: [XxxFacade] })`.
   - Prohibido importar entidades, repositorios o servicios internos de otro módulo.
   - La comunicación entre módulos ocurre únicamente vía `Facade` o eventos de dominio (`@nestjs/event-emitter`).
4. **Referencias Cross-Contexto:**
   - En TypeORM, las referencias a otros módulos son únicamente `UUID` escalares (sin `@ManyToOne` hacia entidades ajenas).
   - La integridad referencial se garantiza mediante `FOREIGN KEY` en las migraciones SQL.
5. **Clean Code & SOLID:**
   - Prohibido el uso de `any`.
   - Usar el pipeline nativo de NestJS: `JwtAuthGuard`, `OrgRoleGuard`, `ValidationPipe` (`whitelist: true`, `forbidNonWhitelisted: true`, `transform: true`), `ClassSerializerInterceptor`, `GlobalExceptionFilter` y `CorrelationIdMiddleware`.