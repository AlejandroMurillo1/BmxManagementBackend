# Reglas de TDD y Testing

1. **Ciclo estricto Red -> Green -> Refactor:**
   - Ningún archivo de producción (`*.service.ts`, `*.controller.ts`, `*.repository.ts`) puede crearse antes de que exista su test (`*.spec.ts`) fallando por ausencia de implementación.
2. **Herramientas:**
   - Unitarios e Integración: Jest + `@swc/jest`.
   - E2E: Supertest (`test/e2e/`).
3. **Ubicación:**
   - Unitarios (`*.spec.ts`): junto al archivo que prueban dentro de `src/modules/<modulo>/`.
   - Integración (`*.int-spec.ts`): en `test/integration/` contra PostgreSQL real en Docker.
   - E2E (`*.e2e-spec.ts`): en `test/e2e/`.
4. **Cobertura mínima:** `>= 90%` en statements, branches, functions y lines por módulo.
5. **Matriz obligatoria por funcionalidad:**
   - Happy paths.
   - Edge cases (valores límite, nulos, listas vacías, idempotencia/duplicados).
   - Pruebas negativas (errores de dominio, permisos RBAC denegados, payloads inválidos).