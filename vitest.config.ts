import { defineConfig } from 'vitest/config';

// Plain-Node lane for the engine (ADR-0002): only Domain/Application.
// Angular specs run via `ng test`, which builds its own in-memory config
// and does NOT load this file.
export default defineConfig({
  test: {
    environment: 'node',
    include: ['src/domain/**/*.spec.ts', 'src/application/**/*.spec.ts'],
  },
});
