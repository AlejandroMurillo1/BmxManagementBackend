import * as fs from 'node:fs';
import * as path from 'node:path';

export interface SourceFileEntry {
  relativePath: string; // POSIX-normalized relative path from project root, e.g. 'src/modules/iam/domain/user.entity.ts'
  content: string;
}

export interface ArchitectureViolation {
  rule: string;
  file: string;
  line: number;
  message: string;
}

const FORBIDDEN_DOMAIN_PACKAGES = new Set([
  '@nestjs',
  'typeorm',
  'express',
  'class-validator',
  'class-transformer',
]);

interface ExtractedImport {
  specifier: string;
  line: number;
}

function lineNumberAt(content: string, index: number): number {
  return content.slice(0, index).split(/\r?\n/).length;
}

function extractImportsFromContent(content: string): ExtractedImport[] {
  const results: ExtractedImport[] = [];
  const staticImport = /\b(?:import|export)\b[\s\S]*?\bfrom\s*['"]([^'"]+)['"]/g;
  const sideEffectImport = /(?:^|\n)\s*import\s*['"]([^'"]+)['"]/g;
  const dynamicOrRequire = /\b(?:import|require)\s*\(\s*['"]([^'"]+)['"]\s*\)/g;

  for (const regex of [staticImport, sideEffectImport, dynamicOrRequire]) {
    let match: RegExpExecArray | null = regex.exec(content);
    while (match !== null) {
      if (match[1]) {
        results.push({
          specifier: match[1],
          line: lineNumberAt(content, match.index),
        });
      }
      match = regex.exec(content);
    }
  }
  return results;
}

function resolveRelativeTarget(fromPosixFile: string, specifier: string): string | null {
  if (!specifier.startsWith('.')) {
    return null;
  }
  const dir = path.posix.dirname(fromPosixFile);
  return path.posix.normalize(path.posix.join(dir, specifier));
}

function stripCommentsAndStrings(line: string): string {
  const withoutBlock = line.replace(/\/\*.*?\*\//g, '');
  const withoutLineComment = withoutBlock.replace(/\/\/.*$/, '');
  return withoutLineComment.replace(/(['"`])(?:\\.|(?!\1).)*\1/g, '""');
}

function expectedFacadeName(moduleName: string): string {
  if (moduleName === 'timetrials') {
    return 'TimeTrialsFacade';
  }
  return (
    moduleName
      .split('-')
      .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
      .join('') + 'Facade'
  );
}

export function findArchitectureViolations(
  files: readonly SourceFileEntry[],
): ArchitectureViolation[] {
  const violations: ArchitectureViolation[] = [];

  for (const file of files) {
    const rel = file.relativePath.replace(/\\/g, '/');
    const isSpec = /\.(spec|int-spec|e2e-spec)\.ts$/.test(rel);
    const moduleMatch = /^src\/modules\/([^/]+)\/(.+)$/.exec(rel);
    const currentModule = moduleMatch?.[1] ?? null;
    const pathInsideModule = moduleMatch?.[2] ?? null;
    const isDomainFile =
      currentModule !== null && pathInsideModule !== null && pathInsideModule.startsWith('domain/');
    const isApplicationFile =
      currentModule !== null &&
      pathInsideModule !== null &&
      pathInsideModule.startsWith('application/');

    const lines = file.content.split(/\r?\n/);

    lines.forEach((rawLine, idx) => {
      const lineNumber = idx + 1;
      const codeOnly = stripCommentsAndStrings(rawLine);

      // ARCH-04: Forbidden explicit `any`
      if (
        /:\s*any\b/.test(codeOnly) ||
        /\bas\s+any\b/.test(codeOnly) ||
        /<any>/.test(codeOnly) ||
        /\bany\s*\[\s*\]/.test(codeOnly)
      ) {
        violations.push({
          rule: 'ARCH-04',
          file: rel,
          line: lineNumber,
          message: 'Explicit usage of "any" is forbidden',
        });
      }

      // ARCH-07: Forbidden `synchronize: true`
      if (/\bsynchronize\s*:\s*true\b/.test(rawLine.replace(/\/\/.*$/, ''))) {
        violations.push({
          rule: 'ARCH-07',
          file: rel,
          line: lineNumber,
          message: 'TypeORM "synchronize: true" is strictly forbidden',
        });
      }
    });

    const imports = extractImportsFromContent(file.content);
    for (const { specifier: spec, line: lineNumber } of imports) {
      const resolved = resolveRelativeTarget(rel, spec);

      // ARCH-06: Non-spec files must never import testing helpers
      if (!isSpec && (spec.includes('/testing/') || spec.endsWith('/testing'))) {
        violations.push({
          rule: 'ARCH-06',
          file: rel,
          line: lineNumber,
          message: `Production file cannot import testing utilities ("${spec}")`,
        });
      }

      // ARCH-01: Cross-module deep imports forbidden (only barrel index allowed)
      const targetModuleMatch =
        resolved !== null ? /^src\/modules\/([^/]+)(?:\/(.+))?$/.exec(resolved) : null;
      if (targetModuleMatch) {
        const targetModule = targetModuleMatch[1];
        const subPath = targetModuleMatch[2];
        if (
          targetModule &&
          targetModule !== currentModule &&
          subPath !== undefined &&
          subPath !== 'index' &&
          subPath !== 'index.ts'
        ) {
          violations.push({
            rule: 'ARCH-01',
            file: rel,
            line: lineNumber,
            message: `Cross-module deep import into "${targetModule}/${subPath}" is forbidden; import from module root barrel only`,
          });
        }
      }

      // ARCH-02: Domain layer purity
      if (isDomainFile && !isSpec) {
        const pkgRoot = spec.startsWith('@') ? spec.split('/')[0] : spec.split('/')[0];
        if (pkgRoot && FORBIDDEN_DOMAIN_PACKAGES.has(pkgRoot)) {
          violations.push({
            rule: 'ARCH-02',
            file: rel,
            line: lineNumber,
            message: `Domain layer cannot import framework package "${spec}"`,
          });
        }
        if (
          resolved !== null &&
          currentModule !== null &&
          new RegExp(
            `^src/modules/${currentModule}/(application|infrastructure|presentation)(/|$)`,
          ).test(resolved)
        ) {
          violations.push({
            rule: 'ARCH-02',
            file: rel,
            line: lineNumber,
            message: `Domain layer cannot depend on outer layer "${spec}"`,
          });
        }
      }

      // ARCH-03: Application layer cannot import infrastructure
      if (isApplicationFile && !isSpec && resolved !== null && currentModule !== null) {
        if (
          new RegExp(`^src/modules/${currentModule}/infrastructure(/|$)`).test(resolved)
        ) {
          violations.push({
            rule: 'ARCH-03',
            file: rel,
            line: lineNumber,
            message: `Application layer cannot import infrastructure directly ("${spec}")`,
          });
        }
      }

      // ARCH-09: Module Facades must delegate to Application Services (never import repositories, domain entities or domain services directly)
      const isFacadeFile =
        !isSpec && currentModule !== null && rel.endsWith('.facade.ts');
      if (isFacadeFile && resolved !== null && currentModule !== null) {
        if (
          new RegExp(
            `^src/modules/${currentModule}/domain/(repositories|entities|services)(/|$)`,
          ).test(resolved)
        ) {
          violations.push({
            rule: 'ARCH-09',
            file: rel,
            line: lineNumber,
            message: `Facade must delegate to Application Services and cannot import domain repositories/entities/services directly ("${spec}")`,
          });
        }
      }
    }

    // ARCH-05: Bounded Context *.module.ts exports rule
    if (
      currentModule !== null &&
      pathInsideModule === `${currentModule}.module.ts`
    ) {
      const exportsMatch = /\bexports\s*:\s*\[([^\]]*)\]/s.exec(file.content);
      if (currentModule === 'analytics') {
        const exportedTokens = (exportsMatch?.[1] ?? '')
          .split(',')
          .map((t) => t.trim())
          .filter((t) => t.length > 0);
        if (exportedTokens.length > 0) {
          violations.push({
            rule: 'ARCH-05',
            file: rel,
            line: 1,
            message: `Read-only leaf module "analytics" must not export providers (found: ${exportedTokens.join(', ')})`,
          });
        }
      } else {
        const expectedFacade = expectedFacadeName(currentModule);
        const exportedTokens = (exportsMatch?.[1] ?? '')
          .split(',')
          .map((t) => t.trim())
          .filter((t) => t.length > 0);
        if (exportedTokens.length !== 1 || exportedTokens[0] !== expectedFacade) {
          violations.push({
            rule: 'ARCH-05',
            file: rel,
            line: 1,
            message: `Module "${currentModule}" must export ONLY [${expectedFacade}] (found: [${exportedTokens.join(', ')}])`,
          });
        }
      }
    }
  }

  return violations;
}

function collectSrcTypeScriptFiles(rootDir: string): SourceFileEntry[] {
  const srcRoot = path.join(rootDir, 'src');
  const entries: SourceFileEntry[] = [];

  function walk(currentDir: string): void {
    if (!fs.existsSync(currentDir)) {
      return;
    }
    for (const dirent of fs.readdirSync(currentDir, { withFileTypes: true })) {
      const fullPath = path.join(currentDir, dirent.name);
      if (dirent.isDirectory()) {
        walk(fullPath);
      } else if (dirent.isFile() && dirent.name.endsWith('.ts')) {
        entries.push({
          relativePath: path.relative(rootDir, fullPath).replace(/\\/g, '/'),
          content: fs.readFileSync(fullPath, 'utf8'),
        });
      }
    }
  }

  walk(srcRoot);
  return entries;
}

describe('Modular Monolith Architecture Boundaries', () => {
  it('[ARCH-01] should detect deep cross-module imports bypassing the module index barrel', () => {
    const violations = findArchitectureViolations([
      {
        relativePath: 'src/modules/training/application/services/session.service.ts',
        content: `import { UserOrmEntity } from '../../../iam/infrastructure/persistence/entities/user.orm-entity';`,
      },
      {
        relativePath: 'src/modules/training/application/services/valid.service.ts',
        content: `import { IamFacade } from '../../../iam';`,
      },
    ]);

    expect(violations).toHaveLength(1);
    expect(violations[0]).toEqual(
      expect.objectContaining({
        rule: 'ARCH-01',
        file: 'src/modules/training/application/services/session.service.ts',
        line: 1,
      }),
    );
  });

  it('[ARCH-02] should detect framework or outer-layer imports inside domain/', () => {
    const violations = findArchitectureViolations([
      {
        relativePath: 'src/modules/equipment/domain/services/gearing.service.ts',
        content: [
          `import { Injectable } from '@nestjs/common';`,
          `import { Column } from 'typeorm';`,
          `import { BikeSetupService } from '../../application/services/bike-setup.service';`,
        ].join('\n'),
      },
    ]);

    expect(violations.filter((v) => v.rule === 'ARCH-02')).toHaveLength(3);
  });

  it('[ARCH-03] should detect application/ importing infrastructure/ directly', () => {
    const violations = findArchitectureViolations([
      {
        relativePath: 'src/modules/iam/application/services/auth.service.ts',
        content: `import { TypeOrmUserRepository } from '../../infrastructure/persistence/repositories/typeorm-user.repository';`,
      },
    ]);

    expect(violations).toEqual([
      expect.objectContaining({ rule: 'ARCH-03', line: 1 }),
    ]);
  });

  it('[ARCH-04] should detect explicit usage of any (: any, as any, <any>, any[])', () => {
    const violations = findArchitectureViolations([
      {
        relativePath: 'src/modules/iam/application/bad.ts',
        content: [
          `const a: any = 1;`,
          `const b = x as any;`,
          `const c = <any>y;`,
          `const d: any[] = [];`,
        ].join('\n'),
      },
    ]);

    expect(violations.filter((v) => v.rule === 'ARCH-04')).toHaveLength(4);
  });

  it('[ARCH-05] should detect modules exporting internal services/repositories instead of only their Facade', () => {
    const violations = findArchitectureViolations([
      {
        relativePath: 'src/modules/iam/iam.module.ts',
        content: `@Module({ exports: [IamFacade, UserRepository] }) export class IamModule {}`,
      },
      {
        relativePath: 'src/modules/analytics/analytics.module.ts',
        content: `@Module({ exports: [AnalyticsService] }) export class AnalyticsModule {}`,
      },
      {
        relativePath: 'src/modules/equipment/equipment.module.ts',
        content: `@Module({ exports: [EquipmentFacade] }) export class EquipmentModule {}`,
      },
    ]);

    expect(violations.filter((v) => v.rule === 'ARCH-05')).toHaveLength(2);
  });

  it('[ARCH-06] should detect non-spec production files importing testing/ fixtures', () => {
    const violations = findArchitectureViolations([
      {
        relativePath: 'src/modules/iam/application/services/auth.service.ts',
        content: `import { aUser } from '../../testing/iam.fixtures';`,
      },
    ]);

    expect(violations).toEqual([
      expect.objectContaining({ rule: 'ARCH-06', line: 1 }),
    ]);
  });

  it('[ARCH-07] should detect synchronize: true anywhere in source files', () => {
    const violations = findArchitectureViolations([
      {
        relativePath: 'src/database/bad-options.ts',
        content: `export const opts = { type: 'postgres', synchronize: true };`,
      },
    ]);

    expect(violations).toEqual([
      expect.objectContaining({ rule: 'ARCH-07', line: 1 }),
    ]);
  });

  it('[ARCH-09] should detect Facade files importing domain repositories, entities or domain services directly instead of Application Services', () => {
    const violations = findArchitectureViolations([
      {
        relativePath: 'src/modules/iam/application/iam.facade.ts',
        content: [
          `import { USER_REPOSITORY } from '../domain/repositories/user.repository.interface';`,
          `import { RolePolicyService } from '../domain/services/role-policy.service';`,
          `import { User } from '../domain/entities/user.entity';`,
        ].join('\n'),
      },
      {
        relativePath: 'src/modules/equipment/application/equipment.facade.ts',
        content: `import { BikeSetupService } from './services/bike-setup.service';`,
      },
    ]);

    expect(violations.filter((v) => v.rule === 'ARCH-09')).toHaveLength(3);
  });

  it('[ARCH-08] should report ZERO architecture violations across the entire src/ codebase', () => {
    const projectRoot = path.resolve(__dirname, '../..');
    const files = collectSrcTypeScriptFiles(projectRoot);

    expect(files.length).toBeGreaterThan(0);
    expect(findArchitectureViolations(files)).toEqual([]);
  });
});
