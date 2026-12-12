import { JIGSAW_IMAGES } from '@game/game-rules';
import type { GameMoveAction, JigsawBoardView } from '@game/protocol';

export function jigsawMergeAction(board: JigsawBoardView, groups: number[][]): GameMoveAction {
  const image = JIGSAW_IMAGES.find((item) => item.key === board.imageKey)!;
  const base = [board.columns, board.rows, 500, String(board.seed), 0, 0, image.width, image.height,
    groups.map((group) => [0, 0, ...group.flatMap((id) => [id % board.columns, Math.floor(id / board.columns)])])];
  return { type: 'jigsaw.merge', groups,
    sourceState: JSON.stringify({ signature: 'pzfilecct', src: `http://localhost/jigsaw/${image.file}`, base }) };
}

export function jigsawSolution(board: JigsawBoardView): GameMoveAction[] {
  const total = board.rows * board.columns;
  return Array.from({ length: total - 1 }, (_, step) => {
    const joined = Array.from({ length: step + 2 }, (_, id) => id);
    const groups = [joined, ...Array.from({ length: total - joined.length }, (_, id) => [id + joined.length])];
    return jigsawMergeAction(board, groups);
  });
}
