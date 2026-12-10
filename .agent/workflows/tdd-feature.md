# Workflow: Implementación de Feature con TDD

1. Leer la fase y tarea exacta en `docs/IMPLEMENTATION_PLAN.md`.
2. Crear primero los archivos de test unitario (`*.spec.ts`) cubriendo happy paths, edge cases y casos negativos usando mocks de repositorios y Facades.
3. Ejecutar `pnpm test` y confirmar que los tests fallan (RED).
4. Implementar el código mínimo limpio en `domain/` y `application/` hasta que todos los tests pasen (GREEN).
5. Refactorizar aplicando Clean Code y SOLID sin romper los tests (REFACTOR).
6. Ejecutar `pnpm test:cov` y verificar cobertura `>= 90%` antes de pasar a la siguiente tarea.