import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const root = new URL('../', import.meta.url);
const output = new URL('apps/web/public/tangram-source/sumo/', root);
let html = await readFile(new URL('index.html', output), 'utf8');
function section(start, end, replacement) {
  const a = html.indexOf(start), b = html.indexOf(end, a);
  if (a < 0 || b < 0) throw new Error(`Sumo M1 source changed: ${start}`);
  html = html.slice(0, a) + replacement + html.slice(b);
}
html = html.replace('import * as THREE from "./libs/three.module.min.js";',
  'import * as THREE from "./libs/three.module.min.js";\nimport { SUMO, createFloor, stepBody as stepSumoBody } from "./physics.js";');
section('const isHost = () =>', '\nconst isBot', 'const isHost = () => false;');
section('function arenaTime(g) {', '\nconst rosterName', '');
section('function remoteOf(id) {', '\nlet botsSeen', '');
html = html.replace('  if (m.a === net.sessionId && !isHost()) kick(me, m.nx, m.nz, m.ua);', '')
  .replace('  if (m.b === net.sessionId && !isHost()) kick(me, m.nx, m.nz, m.ub);', '');
// Smooth server corrections using the renderer's original easing.
html = html.replace('me.dashT > 0, dt, false, t)', 'me.dashT > 0, dt, true, t)');
html = html.replace('const t = arenaTime(g), now = Date.now(), left = aliveIn(g)',
  'const t = arenaTime(g), now = networkLatest.timeMs + Math.min(200, performance.now() - networkReceived), left = aliveIn(g)');
const runtime = await readFile(new URL('apps/web/src/vendor/sumo/online-runtime.js', root), 'utf8');
section('(async function start() {', '\n</script>', runtime);
await writeFile(new URL('online.html', output), html);
await build({ entryPoints: [fileURLToPath(new URL('packages/game-rules/src/sumo/physics.ts', root))],
  outfile: fileURLToPath(new URL('physics.js', output)), bundle: true, format: 'esm', target: 'es2022' });
console.log('Prepared Sumo online renderer and shared client prediction physics.');
