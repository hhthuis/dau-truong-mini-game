import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

let server;
let closing;
function shutdown() {
  closing ??= (async () => {
    await server?.close();
    if (process.connected) process.disconnect();
  })();
  return closing;
}
try {
  server = await createServer({ configFile: fileURLToPath(new URL('../vite.config.ts', import.meta.url)) });
  await server.listen();
  server.printUrls();
  process.once('SIGINT', () => { void shutdown(); });
  process.once('SIGTERM', () => { void shutdown(); });
  process.on('message', message => { if (message?.type === 'game.shutdown') void shutdown(); });
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  await shutdown();
  process.exitCode = 1;
}
