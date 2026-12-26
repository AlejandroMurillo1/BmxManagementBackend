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
  rootDir: '..',
  roots: ['<rootDir>/test/integration'],
  testRegex: '\\.int-spec\\.ts$',
  transform: {
    '^.+\\.m?(t|j)s$': ['@swc/jest', swcConfig],
  },
  moduleNameMapper: {
    '^(\\.{1,2}/.*)\\.js$': '$1',
  },
  transformIgnorePatterns: [],
  setupFiles: ['<rootDir>/test/setup/load-env.ts'],
  globalSetup: '<rootDir>/test/setup/global-setup.ts',
  testTimeout: 30000,
  collectCoverageFrom: [
    'src/**/infrastructure/persistence/repositories/**/*.ts',
    'src/**/infrastructure/queries/**/*.ts',
    'src/shared/infrastructure/typeorm/**/*.ts',
    '!src/**/*.spec.ts',
  ],
  coverageThreshold: {
    global: {
      statements: 90,
      branches: 90,
      functions: 90,
      lines: 90,
    },
  },
  coverageDirectory: './coverage-int',
  testEnvironment: 'node',
};

module.exports = config;
