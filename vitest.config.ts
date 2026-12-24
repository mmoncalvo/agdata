import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['test/**/*.test.ts'],
    env: { NODE_ENV: 'test', SMARTWAY_USERNAME: 'test-user', SMARTWAY_PASSWORD: 'test-password' },
    setupFiles: ['test/setup-smartway.ts'],
    fileParallelism: false,
  },
});
