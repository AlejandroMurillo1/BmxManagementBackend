# Workflow: Auditoría de Arquitectura Pre-Commit

1. Verificar que ningún módulo importe entidades, repositorios o servicios internos de otro módulo (solo `XxxFacade`).
2. Verificar que no existan usos de `any` en `src/`.
3. Ejecutar `pnpm lint` y confirmar 0 errores.
4. Ejecutar `pnpm exec tsc --noEmit` y confirmar 0 errores de tipado.
5. Ejecutar `pnpm build` y confirmar compilación limpia.