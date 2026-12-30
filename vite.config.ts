import { defineConfig } from 'vitest/config';
import { viteSingleFile } from 'vite-plugin-singlefile';

// The build is one self-contained index.html, so it can be play-tested by
// opening the file directly, with no hosting and no server.
export default defineConfig({
  base: './',
  plugins: [viteSingleFile()],
  build: { chunkSizeWarningLimit: 3000 },
  test: { include: ['tests/unit/**/*.test.ts'] },
});
