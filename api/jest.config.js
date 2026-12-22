/** One command runs unit and API tests with coverage. */
const transform = { '^.+\\.ts$': ['@swc/jest'] };
/** Each API suite starts an in-memory PostgreSQL and hashes passwords; slower laptops need more than 5 s. */
const testTimeout = 60000;

module.exports = {
  projects: [
    { displayName: 'unit', testEnvironment: 'node', roots: ['<rootDir>/tests/unit'], transform },
    { displayName: 'api', testEnvironment: 'node', roots: ['<rootDir>/tests/api'], transform },
  ],
  collectCoverageFrom: [
    'src/**/*.ts',
    '!src/main.ts',
    '!src/demo-server.ts',
    '!src/database/migrate.ts',
    '!src/database/seed-cli.ts',
    '!src/openapi/export-cli.ts',
  ],
  testTimeout,
  maxWorkers: '50%',
  coverageDirectory: 'coverage',
  coverageReporters: ['text-summary', 'lcov', 'json-summary'],
  coverageThreshold: { global: { lines: 80, branches: 80, functions: 80, statements: 80 } },
};
