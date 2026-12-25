/* The app's own modules, for the tests and the tools. Each process keeps its cache in a folder of its own, so several can run at once, and removes that folder when it ends. */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createServer } from 'vite';
const cacheDir = path.join(os.tmpdir(), 'colloquy-run-' + process.pid);
export const server = await createServer({
  cacheDir,
  server: { middlewareMode: true, hmr: false, ws: false },
  appType: 'custom',
  logLevel: 'error',
  optimizeDeps: { noDiscovery: true },
});
process.on('exit', () => {
  try {
    fs.rmSync(cacheDir, { recursive: true, force: true });
  } catch {
    /* another program has it open */
  }
});
