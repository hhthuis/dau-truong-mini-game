import { fileURLToPath } from 'node:url';
import { startNode, stopProcess } from './processes.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const children = [
  startNode(['--import', 'tsx', 'apps/server/src/index.ts'], { cwd: root, stdio: 'inherit' }),
  startNode(['tools/web-dev.mjs'], { cwd: root, stdio: 'inherit' }),
];
let stopping = false;
async function shutdown(code) {
  if (stopping) return;
  stopping = true;
  await Promise.all(children.map(stopProcess));
  process.exitCode = code;
  if (process.connected) process.disconnect();
}
for (const child of children) {
  child.once('error', error => { console.error(error.message); void shutdown(1); });
  child.once('exit', code => { if (!stopping) void shutdown(code ?? 1); });
}
process.once('SIGINT', () => { void shutdown(0); });
process.once('SIGTERM', () => { void shutdown(0); });
process.on('message', message => {
  if (message?.type === 'game.shutdown') void shutdown(0);
});
