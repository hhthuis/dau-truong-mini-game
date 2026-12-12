import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  applyFlappyBirdMove,
  createFlappyBirdBoard,
  isFlappyBirdWon,
} from '../../packages/game-rules/src/flappyBird';

test('Clumsy Bird reports one completed run; server checks its target score', () => {
  const initial = createFlappyBirdBoard(20261211, { targetScore: 10 });
  const shortRun = applyFlappyBirdMove(initial, { type: 'flappy-bird.game-over', score: 6 });
  assert.equal(shortRun?.score, 6);
  assert.equal(shortRun?.status, 'playing');
  assert.equal(shortRun?.runCount, 1);
  assert.equal(isFlappyBirdWon(shortRun!), false);

  const winningRun = applyFlappyBirdMove(shortRun!, { type: 'flappy-bird.game-over', score: 10 });
  assert.equal(winningRun?.status, 'won');
  assert.equal(isFlappyBirdWon(winningRun!), true);
  assert.equal(applyFlappyBirdMove(winningRun!, { type: 'flappy-bird.game-over', score: 100 }), null);
});
