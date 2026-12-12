import { build } from 'esbuild';
import { fileURLToPath } from 'node:url';

const local = (relative) => fileURLToPath(new URL(relative, import.meta.url));

const result = await build({
  entryPoints: [local('./src/index.ts')],
  outfile: local('./dist/index.js'),
  bundle: true,
  platform: 'node',
  format: 'esm',
  target: 'node24',
  external: ['socket.io'],
  // On drives without workspace links npm may leave an older package copy in
  // node_modules. Bundle the current monorepo sources for production.
  alias: {
    '@game/game-rules': local('../../packages/game-rules/src/index.ts'),
    '@game/protocol': local('../../packages/protocol/src/index.ts'),
  },
  metafile: true,
  logLevel: 'info',
});

const inputs = Object.keys(result.metafile.inputs).map((input) => input.replaceAll('\\', '/'));
if (!inputs.some((input) => input.endsWith('packages/game-rules/src/waterSort.ts'))) {
  throw new Error('Server build did not include the current game-rules source.');
}
