import assert from 'node:assert/strict';
import test from 'node:test';
import {
  applyTangramMove,
  createTangramBoard,
  flipTangramParallelogram,
} from '../../packages/game-rules/src/tangram';
import {
  generateSeededTangram,
  getOutlinePolygonPaths,
  verifyTangramSolved,
} from '../../packages/game-rules/src/vendor/tangram/engine.js';

test('Tangram: 100 distinct generated targets have correct area and a solution', () => {
  const outlines = new Set<string>();
  for (let seed = 0; seed < 100; seed++) {
    const generated = generateSeededTangram(seed);
    outlines.add(JSON.stringify(generated.outline));
    const paths = getOutlinePolygonPaths(generated.outline);
    const area = paths.reduce((sum, ring, index) => {
      const twiceArea = ring.reduce((value, point, i) => {
        const next = ring[(i + 1) % ring.length];
        return value + point.x * next.y - next.x * point.y;
      }, 0);
      return sum + (index === 0 ? 1 : -1) * Math.abs(twiceArea) / 2;
    }, 0);
    assert.ok(Math.abs(area - 576) < 1e-6, `Sample ${seed}: boundary area ${area}`);
    assert.equal(verifyTangramSolved(generated.solutionPieces, generated.outline), true);
  }
  assert.equal(outlines.size, 100);
});

test('Tangram: sinh đề ngẫu nhiên theo seed, chống chồng lấn và xác thực thắng trên server', () => {
  const seed = 987654321;
  const generated = generateSeededTangram(seed);
  let board = createTangramBoard(seed);

  assert.equal(board.kind, 'tangram');
  assert.equal(board.pieces.length, 7);
  assert.equal(board.solved, false);

  // Thử đặt các mảnh chồng lên cùng một tọa độ -> không thể thắng
  const overlapping = applyTangramMove(board, {
    type: 'tangram.setPiece',
    index: 1,
    tanType: 0,
    anchor: board.pieces[0].anchor,
    orientation: board.pieces[0].orientation,
    snapped: false,
  });
  assert.ok(overlapping);
  assert.equal(overlapping.solved, false);

  // Kiểm tra lật hình bình hành (index 6)
  const flipped = flipTangramParallelogram(board.pieces[6]);
  assert.notEqual(flipped.tanType, board.pieces[6].tanType);

  // Đặt đúng toàn bộ 7 mảnh lời giải -> server xác nhận thắng
  for (let i = 0; i < 7; i += 1) {
    const sol = generated.solutionPieces[i];
    const next = applyTangramMove(board, {
      type: 'tangram.setPiece',
      index: i,
      tanType: sol.tanType,
      anchor: sol.anchor,
      orientation: sol.orientation,
      snapped: true,
    });
    assert.ok(next);
    board = next;
  }

  assert.equal(board.solved, true);
});
