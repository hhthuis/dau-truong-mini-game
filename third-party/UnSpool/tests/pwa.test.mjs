// The service worker precaches an explicit file list; these tests make sure it can never drift from the real files,
// that the manifest is installable, and that every source module loads cleanly under plain Node (no DOM needed
// for the pure modules).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, readdirSync, statSync } from 'node:fs';
import { join, relative, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (f) => readFileSync(join(root, f), 'utf8');

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p, out); else out.push(p);
  }
  return out;
}
const swAssets = () => {
  const src = read('sw.js');
  const body = /const ASSETS = \[([\s\S]*?)\];/.exec(src)[1];
  return [...body.matchAll(/'([^']+)'/g)].map((m) => m[1]);
};

test('every file listed in sw.js exists', () => {
  for (const a of swAssets()) {
    if (a === './') continue;
    assert.ok(existsSync(join(root, a)), `sw.js lists ${a} but it does not exist`);
  }
});

test('every JS/CSS source file is precached by sw.js', () => {
  const listed = new Set(swAssets());
  for (const f of walk(join(root, 'src'))) {
    const rel = relative(root, f).split('\\').join('/');
    assert.ok(listed.has(rel), `${rel} is missing from the ASSETS list in sw.js — the game would break offline`);
  }
});

test('index.html only references files that exist', () => {
  const html = read('index.html');
  const refs = [...html.matchAll(/(?:src|href)="([^"#?:]+\.[a-z0-9]+)"/gi)].map((m) => m[1]).filter((r) => !r.startsWith('http') && !r.startsWith('//'));
  assert.ok(refs.length > 0);
  for (const r of refs) assert.ok(existsSync(join(root, r)), `index.html references missing ${r}`);
  assert.match(html, /<meta name="viewport"/);
  assert.match(html, /rel="manifest"/);
});

test('manifest is installable', () => {
  const m = JSON.parse(read('manifest.webmanifest'));
  assert.ok(m.name && m.short_name && m.start_url && m.display === 'standalone');
  const sizes = m.icons.map((i) => i.sizes);
  assert.ok(sizes.includes('192x192') && sizes.includes('512x512'), 'needs 192 and 512 icons');
  assert.ok(m.icons.some((i) => i.purpose === 'maskable'), 'needs a maskable icon');
  for (const i of m.icons) assert.ok(existsSync(join(root, i.src)), `manifest icon ${i.src} missing`);
});

test('every relative import resolves to a real file', () => {
  for (const f of walk(join(root, 'src/js'))) {
    const src = readFileSync(f, 'utf8');
    for (const m of src.matchAll(/(?:import|export)[^'"]*?from\s+['"](\.[^'"]+)['"]|import\(\s*['"](\.[^'"]+)['"]\s*\)/g)) {
      const spec = m[1] || m[2];
      assert.ok(existsSync(join(dirname(f), spec)), `${relative(root, f)} imports ${spec} which does not exist`);
    }
  }
});

test('pure game modules import under plain Node (no DOM)', async () => {
  for (const f of ['core/constants', 'core/engine', 'core/solver', 'core/generator', 'core/levels', 'game/catalog', 'game/session', 'game/storage', 'game/progression', 'util/rng', 'ui/tutorials']) {
    const m = await import(pathToFileURL(join(root, `src/js/${f}.js`)).href);
    assert.ok(Object.keys(m).length > 0, `${f} exports nothing`);
  }
});

test('package.json scripts point at files that exist', () => {
  const pkg = JSON.parse(read('package.json'));
  assert.equal(pkg.dependencies, undefined, 'the game must ship with zero runtime dependencies');
  assert.ok(existsSync(join(root, 'tools/serve.mjs')));
  assert.ok(existsSync(join(root, 'tests/e2e/run.mjs')));
});
