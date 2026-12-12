import type { Difficulty, JigsawBoardView } from '@game/protocol';

// Image dimensions are read from the original files. Keep this list in sync
// with apps/web/src/assets/jigsaw/; the image itself is shared by a whole attempt.
export const JIGSAW_IMAGES: ReadonlyArray<{ key: string; file: string; width: number; height: number }> = [
  { key: 'photo-01', file: 'photo-01.jpg', width: 2448, height: 2448 },
  { key: 'photo-02', file: 'photo-02.jpg', width: 1170, height: 1170 },
  { key: 'photo-03', file: 'photo-03.jpg', width: 1536, height: 1536 },
  { key: 'photo-04', file: 'photo-04.jpg', width: 1536, height: 1536 },
  { key: 'photo-05', file: 'photo-05.jpg', width: 2564, height: 2564 },
  { key: 'photo-06', file: 'photo-06.jpg', width: 2564, height: 2564 },
  { key: 'photo-07', file: 'photo-07.png', width: 2564, height: 2564 },
];

export const JIGSAW_PIECES: Record<Difficulty, number> = {
  easy: 20,
  medium: 30,
  hard: 60,
};

// Choose a grid near the image aspect ratio, preferring an exact target count
// whenever a matching row/column pair is nearby.
export function jigsawGrid(target: number, width: number, height: number): { rows: number; columns: number } {
  const horizontal = Math.round(Math.sqrt(target * width / height));
  const vertical = Math.round(target / horizontal);
  let rows = vertical;
  let columns = horizontal;
  let minExactError = Infinity;
  let minApproxError = Infinity;
  let hasExactGrid = false;
  for (let y = vertical - 2; y <= vertical + 2; y++) {
    for (let x = horizontal - 2; x <= horizontal + 2; x++) {
      if (x < 1 || y < 1) continue;
      const ratio = x * height / y / width;
      const aspectError = ratio + 1 / ratio - 2;
      if (x * y === target) {
        if (aspectError < minExactError) {
          minExactError = aspectError;
          rows = y;
          columns = x;
          hasExactGrid = true;
        }
      } else if (!hasExactGrid) {
        const error = aspectError + Math.abs(1 - x * y / target);
        if (error < minApproxError) {
          minApproxError = error;
          rows = y;
          columns = x;
        }
      }
    }
  }
  return { rows, columns };
}

export function createJigsawBoard(difficulty: Difficulty, seed: number): JigsawBoardView {
  const image = JIGSAW_IMAGES[seed % JIGSAW_IMAGES.length];
  const { rows, columns } = jigsawGrid(JIGSAW_PIECES[difficulty], image.width, image.height);
  return {
    kind: 'jigsaw', imageKey: image.key, seed, rows, columns,
    groups: Array.from({ length: rows * columns }, (_, id) => [id]), sourceState: null, moveCount: 0,
  };
}

export function mergeJigsawGroups(board: JigsawBoardView, proposed: number[][], sourceState: string): JigsawBoardView | null {
  const total = board.rows * board.columns;
  // One server move represents exactly one native snap between two groups.
  // A client cannot replace the whole partition with a solved image at once.
  if (!Array.isArray(proposed) || proposed.length !== board.groups.length - 1 ||
      proposed.some((group) => !Array.isArray(group) || group.length === 0)) return null;
  if (typeof sourceState !== 'string' || sourceState.length > 20000) return null;
  const image = JIGSAW_IMAGES.find((item) => item.key === board.imageKey);
  if (!image) return null;
  let saved: { signature?: string; src?: string; base?: unknown[] };
  try { saved = JSON.parse(sourceState); } catch { return null; }
  if (!saved || typeof saved !== 'object' ||
    saved.signature !== 'pzfilecct' || !Array.isArray(saved.base) ||
    saved.base[0] !== board.columns || saved.base[1] !== board.rows ||
    String(saved.base[3]) !== String(board.seed) || saved.base[4] !== 0 || saved.base[5] !== 0 ||
    saved.base[6] !== image.width || saved.base[7] !== image.height ||
    typeof saved.src !== 'string' || !saved.src.includes(image.key)) return null;
  const polyPieces = saved.base[8];
  if (!Array.isArray(polyPieces) || polyPieces.length !== proposed.length) return null;
  const fromSource = polyPieces.map((poly) => {
    if (!Array.isArray(poly) || poly.length < 4 || poly.length % 2 !== 0 ||
        !Number.isFinite(poly[0]) || !Number.isFinite(poly[1])) return null;
    const ids: number[] = [];
    for (let index = 2; index < poly.length; index += 2) {
      const x = poly[index], y = poly[index + 1];
      if (!Number.isInteger(x) || !Number.isInteger(y) || x < 0 || x >= board.columns || y < 0 || y >= board.rows) return null;
      ids.push(y * board.columns + x);
    }
    return ids.sort((a, b) => a - b).join(',');
  });
  if (fromSource.some((group) => group === null) ||
    fromSource.sort().join('|') !== proposed.map((group) => [...group].sort((a, b) => a - b).join(',')).sort().join('|')) return null;
  const owner = Array<number>(total).fill(-1);
  for (let groupIndex = 0; groupIndex < proposed.length; groupIndex++) {
    const group = proposed[groupIndex];
    if (!Array.isArray(group) || group.length < 1) return null;
    for (const id of group) {
      if (!Number.isInteger(id) || id < 0 || id >= total || owner[id] !== -1) return null;
      owner[id] = groupIndex;
    }
    // A native source group is one connected patch of neighboring pieces.
    const connected = new Set([group[0]]);
    let expanded = true;
    while (expanded) {
      expanded = false;
      for (const id of group) {
        if (connected.has(id)) continue;
        const row = Math.floor(id / board.columns);
        const col = id % board.columns;
        const neighbors = [
          row > 0 ? id - board.columns : -1,
          row + 1 < board.rows ? id + board.columns : -1,
          col > 0 ? id - 1 : -1,
          col + 1 < board.columns ? id + 1 : -1,
        ];
        if (neighbors.some((neighbor) => connected.has(neighbor))) { connected.add(id); expanded = true; }
      }
    }
    if (connected.size !== group.length) return null;
  }
  if (owner.some((index) => index < 0)) return null;
  // Existing groups cannot split, and exactly two existing groups must become
  // one. The connectivity check above also proves that they share a border.
  if (board.groups.some((group) => group.some((id) => owner[id] !== owner[group[0]]))) return null;
  const mergedGroups = Array<number>(proposed.length).fill(0);
  for (const group of board.groups) mergedGroups[owner[group[0]]]++;
  if (mergedGroups.filter((count) => count === 2).length !== 1 ||
      mergedGroups.some((count) => count < 1 || count > 2)) return null;
  return { ...board, groups: proposed.map((group) => [...group]), sourceState, moveCount: board.moveCount + 1 };
}
