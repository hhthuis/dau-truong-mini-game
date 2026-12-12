import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import {
  generateTangramCandidates,
  getOutlinePolygonPaths,
  verifyTangramSolved,
} from '../packages/game-rules/src/vendor/tangram/engine.js';

const TARGET = 100;
const selected = [];
const seen = new Set();

for (const candidate of generateTangramCandidates(20261210, 1200)) {
  const rings = getOutlinePolygonPaths(candidate.outline);
  if (rings.length !== 1) continue;
  const ring = rings[0];
  const xs = ring.map((point) => point.x);
  const ys = ring.map((point) => point.y);
  const minX = Math.min(...xs), minY = Math.min(...ys);
  const width = Math.max(...xs) - minX;
  const height = Math.max(...ys) - minY;
  if (width > 46 || height > 46 || width / height < 0.55 || width / height > 1.8) continue;

  let twiceArea = 0;
  let readable = true;
  for (let i = 0; i < ring.length; i++) {
    const point = ring[i];
    const next = ring[(i + 1) % ring.length];
    const previous = ring[(i + ring.length - 1) % ring.length];
    twiceArea += point.x * next.y - next.x * point.y;
    const edge = [next.x - point.x, next.y - point.y];
    const before = [previous.x - point.x, previous.y - point.y];
    const edgeLength = Math.hypot(...edge);
    const cosine = (edge[0] * before[0] + edge[1] * before[1]) /
      (edgeLength * Math.hypot(...before));
    const angle = Math.acos(Math.max(-1, Math.min(1, cosine))) * 180 / Math.PI;
    if (edgeLength < 4.9 || angle < 40) { readable = false; break; }
  }
  if (!readable || Math.abs(Math.abs(twiceArea) / 2 - 576) > 1e-5 ||
      576 / (width * height) < 0.32 ||
      !verifyTangramSolved(candidate.pieces, candidate.outline)) continue;

  // Normalize translation before comparing silhouettes. Rotated puzzles are
  // kept because their solution requires different placements and rotations.
  const key = ring.map((point) =>
    `${Math.round((point.x - minX) * 1e4)},${Math.round((point.y - minY) * 1e4)}`
  ).sort().join(';');
  if (seen.has(key)) continue;
  seen.add(key);
  selected.push(candidate.pieces);
  if (selected.length === TARGET) break;
}

if (selected.length !== TARGET) throw new Error(`Only ${selected.length}/${TARGET} Tangram puzzles passed review`);
const output = fileURLToPath(new URL('../packages/game-rules/src/vendor/tangram/puzzles.js', import.meta.url));
writeFileSync(output, `// Generated from Wiebke/TangramGenerator (MIT). Run node tools/generate-tangram-bank.mjs.\nexport const TANGRAM_PUZZLES = ${JSON.stringify(selected)};\n`);
console.log(`Saved ${selected.length} distinct Tangram puzzles`);
