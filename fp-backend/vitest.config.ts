import { defineConfig } from 'vitest/config';

const root = `${process.cwd()}/`;

export default defineConfig({
  resolve: {
    alias: {
      '@common': `${root}libs/common/src`,
      '@database': `${root}libs/database/src`,
      '@events': `${root}libs/events/src`,
      '@identity': `${root}modules/identity/src`,
      '@users': `${root}modules/users/src`,
      '@trainers': `${root}modules/trainers/src`,
      '@admin': `${root}modules/admin/src`,
      '@verification': `${root}modules/verification/src`,
      '@marketplace': `${root}modules/marketplace/src`,
      '@communication': `${root}modules/communication/src`,
      '@training': `${root}modules/training/src`,
      '@media': `${root}modules/media/src`,
      '@notifications': `${root}modules/notifications/src`,
      '@storage': `${root}libs/storage/src`,
    },
  },
  test: {
    globals: true,
    environment: 'node',
    include: ['**/*.spec.ts', '**/*.test.ts', '**/*.e2e-spec.ts'],
    setupFiles: ['test/setup.ts'],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json-summary', 'lcov'],
      reportsDirectory: 'coverage',
    },
  },
});
