# Workflow: Verificación de Migraciones e Integración DB

1. Asegurar que el contenedor de PostgreSQL de pruebas esté activo (`docker compose up -d`).
2. Ejecutar `pnpm migration:run` contra la base de datos de pruebas.
3. Ejecutar `pnpm test:int` verificando constraints (PKs, UKs, FK compuesta, JSONB y seeds).
4. Verificar que `pnpm migration:revert` y nuevamente `pnpm migration:run` funcionen sin errores.