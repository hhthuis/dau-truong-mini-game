import assert from 'node:assert/strict';
import test from 'node:test';
import { applyFlowMove, createFlowBoard, decodeLayout, FLOW_SIZES, flowLevelOptions } from '../../packages/game-rules/src/flowConnect';
import { linesOfAnswer } from '../../packages/game-rules/src/vendor/tsunagi/lines';
import { TSUNAGI_4 } from '../../packages/game-rules/src/vendor/tsunagi/levels/size4.data';
import { TSUNAGI_20 } from '../../packages/game-rules/src/vendor/tsunagi/levels/size20.data';

test('Flow Connect offers playable built-in puzzles for every offered grid and mark', () => {
  for (const size of FLOW_SIZES) {
    for (let mark = 1; mark <= 5; mark++) {
      const options = flowLevelOptions(size, mark);
      assert.ok(options.length > 0, `${size}x${size} mark ${mark}`);
      const board = createFlowBoard(`fc:${size}:${mark}`, 0);
      const layout = decodeLayout(board.layoutCode, size);
      assert.ok(layout);
      assert.equal(layout.strokes, null);
      assert.equal(layout.explosions, null);
      assert.deepEqual(createFlowBoard(`fc:${size}:${mark}`, 0), board);
    }
  }
  assert.notEqual(createFlowBoard('fc:4:1', 0).layoutCode, createFlowBoard('fc:4:1', 1).layoutCode);
});

test('Flow Connect verifies full source solutions from small and large boards', () => {
  for (const [size, mark, rows] of [[4, 1, TSUNAGI_4], [20, 5, TSUNAGI_20]] as const) {
    let board = createFlowBoard(`fc:${size}:${mark}`, 0);
    const layout = decodeLayout(board.layoutCode, size);
    assert.ok(layout);
    const answer = rows[board.levelNumber - 1]![1];
    const lines = linesOfAnswer(layout, answer);
    assert.ok(lines);
    for (const line of lines) {
      const next = applyFlowMove(board, { type: 'flow.path', start: line[0]!, path: line.slice(1) });
      assert.ok(next);
      board = next;
    }
    assert.equal(board.solved, true, `${size}x${size} mark ${mark}`);
    assert.equal(applyFlowMove(board, { type: 'flow.path', start: 0, path: [1] }), null);
  }
});
