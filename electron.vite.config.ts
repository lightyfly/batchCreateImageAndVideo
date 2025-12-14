import { defineConfig } from 'electron-vite';
import { resolve, dirname } from 'path';
import { fileURLToPath } from 'url';
import react from '@vitejs/plugin-react';

const __dirname = dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  main: {
    entry: 'src/main/index.ts',
    build: {
      sourcemap: true,
      outDir: 'dist/main',
      rollupOptions: {
        external: ['better-sqlite3'],
        output: {
          format: 'cjs'
        }
      }
    }
  },
  preload: {
    input: {
      index: resolve(__dirname, 'src/main/preload.ts')
    },
    build: {
      sourcemap: true,
      outDir: 'dist/preload',
      rollupOptions: {
        input: resolve(__dirname, 'src/main/preload.ts')
      }
    }
  },
  renderer: {
    resolve: {
      alias: {
        '@renderer': resolve(__dirname, 'src/renderer/src')
      }
    },
    plugins: [react()],
    build: {
      sourcemap: true,
      outDir: 'dist/renderer'
    }
  }
});
