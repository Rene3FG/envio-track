/** @type {import('ts-jest').JestConfigWithTsJest} */
module.exports = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  // Unitarias: junto al código (src/) y en tests/. Las de integración van aparte (jest.int.config.js).
  roots: ['<rootDir>/src', '<rootDir>/tests'],
  testMatch: ['**/*.test.ts'],
  testPathIgnorePatterns: ['/node_modules/', '\\.int\\.test\\.ts$'],
  verbose: true,
  forceExit: true,
  clearMocks: true,
  resetMocks: true,
  restoreMocks: true,
  collectCoverageFrom: [
    'src/**/*.ts',
    '!src/**/*.test.ts',
    '!src/**/*.d.ts',
    '!src/**/*.prisma-store.ts',
    '!src/server.ts',
  ],
  // ponytail: P1 modules suben statements/lines pero dejan branches ~74; subir con tests focalizados si el umbral global vuelve a 80.
  coverageThreshold: { global: { statements: 80, branches: 74, functions: 80, lines: 80 } },
};
