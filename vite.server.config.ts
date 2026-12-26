import { defineConfig } from 'vite';

/** Bundles the game server with its libraries into one file, which Node runs by itself. */
export default defineConfig({
  publicDir: false,
  build: {
    ssr: 'src/server/main.ts',
    outDir: 'dist-server',
    target: 'node22',
  },
  ssr: { noExternal: true },
});
