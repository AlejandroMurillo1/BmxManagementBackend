const swcConfig = {
  jsc: {
    parser: {
      syntax: 'typescript',
      decorators: true,
    },
    transform: {
      legacyDecorator: true,
      decoratorMetadata: true,
    },
    target: 'es2023',
    keepClassNames: true,
  },
  module: {
    type: 'commonjs',
  },
};

/** @type {import('jest').Config} */
const config = {
  moduleFileExtensions: ['js', 'mjs', 'cjs', 'json', 'ts'],
  rootDir: '.',
  roots: ['<rootDir>/src', '<rootDir>/test/architecture'],
  testRegex: '.*\\.spec\\.ts$',
  testPathIgnorePatterns: ['/node_modules/', '\\.int-spec\\.ts$', '\\.e2e-spec\\.ts$'],
  transform: {
    '^.+\\.m?(t|j)s$': ['@swc/jest', swcConfig],
  },
  moduleNameMapper: {
    '^(\\.{1,2}/.*)\\.js$': '$1',
  },
  transformIgnorePatterns: [],
  collectCoverageFrom: [
    'src/**/*.ts',
    '!src/**/*.spec.ts',
    '!src/**/*.d.ts',
    '!src/main.ts',
    '!src/**/*.module.ts',
    '!src/**/index.ts',
    '!src/database/migrations/**',
    '!src/database/data-source.ts',
    '!src/**/testing/**',
    '!src/**/*.orm-entity.ts',
    '!src/**/*.enum.ts',
    '!src/**/*.repository.interface.ts',
    '!src/**/*.port.ts',
    '!src/**/*.facade.types.ts',
    '!src/**/*.view.ts',
    '!src/**/value-objects/*.ts',
    '!src/**/events/*.event.ts',
    '!src/**/presentation/types/**',
    '!src/**/paginated.ts',
    '!src/**/infrastructure/persistence/repositories/**',
    '!src/**/infrastructure/queries/**',
  ],
  coverageThreshold: {
    global: {
      statements: 90,
      branches: 90,
      functions: 90,
      lines: 90,
    },
    './src/modules/iam/': {
      statements: 90,
      branches: 90,
      functions: 90,
      lines: 90,
    },
    './src/modules/equipment/': {
      statements: 90,
      branches: 90,
      functions: 90,
      lines: 90,
    },
    './src/modules/training/': {
      statements: 90,
      branches: 90,
      functions: 90,
      lines: 90,
    },
    './src/modules/timetrials/': {
      statements: 90,
      branches: 90,
      functions: 90,
      lines: 90,
    },
    './src/modules/physical/': {
      statements: 90,
      branches: 90,
      functions: 90,
      lines: 90,
    },
    './src/modules/analytics/': {
      statements: 90,
      branches: 90,
      functions: 90,
      lines: 90,
    },
  },
  coverageDirectory: './coverage',
  testEnvironment: 'node',
};

module.exports = config;
