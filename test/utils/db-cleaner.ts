import type { DataSource } from 'typeorm';

export async function cleanDatabase(_dataSource: DataSource): Promise<void> {
  // Phase 0 has only empty schemas. Phases 1-5 add table cleanup statements in FK order (§C.7).
}
