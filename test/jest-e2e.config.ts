import type { Config } from 'jest';

/**
 * E2E tests: the real Nest app, over HTTP (Supertest), against a real
 * PostgreSQL. They run one file at a time (--runInBand) because they share
 * the test database.
 */
const config: Config = {
  moduleFileExtensions: ['js', 'json', 'ts'],
  rootDir: '..',
  testRegex: 'test/.*\\.e2e-spec\\.ts$',
  transform: {
    '^.+\\.ts$': 'ts-jest',
  },
  moduleNameMapper: {
    '^(\\.{1,2}/.*)\\.js$': '$1',
  },
  globalSetup: '<rootDir>/test/support/global-setup.ts',
  setupFiles: ['<rootDir>/test/support/use-test-database.ts'],
  testEnvironment: 'node',
};

export default config;
