import { defineConfig } from 'vitest/config';

// Two lanes:
// - `node` (ADR-0002/NFR-2): the framework-free engine — Domain/Application.
// - `jsdom`: browser-API Infrastructure adapters (US-F1.1) that touch
//   navigator/clipboard; the WebRTC mesh itself is verified manually (e2e).
// Angular specs run via `ng test`, which builds its own in-memory config
// and does NOT load this file.
export default defineConfig({
  test: {
    projects: [
      {
        test: {
          name: 'node',
          environment: 'node',
          include: ['src/domain/**/*.spec.ts', 'src/application/**/*.spec.ts'],
        },
      },
      {
        test: {
          name: 'jsdom',
          environment: 'jsdom',
          include: ['src/infrastructure/**/*.spec.ts'],
        },
      },
    ],
  },
});
