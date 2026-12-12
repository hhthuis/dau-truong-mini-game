import type {
  GameMoveAction,
  TangramBoardView,
  TangramPieceState,
  TangramPointCoord,
} from '@game/protocol';
import {
  flipParallelogramPiece,
  generateSeededTangram,
  getOutlinePolygonPaths,
  getPiecePolygonPoints,
  snapPieceToNeighborsOrOutline,
  verifyTangramSolved,
} from './vendor/tangram/engine.js';

function isFiniteCoordPair(pair: unknown): pair is [number, number] {
  return (
    Array.isArray(pair) &&
    pair.length === 2 &&
    typeof pair[0] === 'number' &&
    typeof pair[1] === 'number' &&
    Number.isFinite(pair[0]) &&
    Number.isFinite(pair[1])
  );
}

function isValidTanTypeForSlot(index: number, tanType: number): boolean {
  if (index === 0 || index === 1) return tanType === 0;
  if (index === 2) return tanType === 1;
  if (index === 3 || index === 4) return tanType === 2;
  if (index === 5) return tanType === 3;
  if (index === 6) return tanType === 4 || tanType === 5;
  return false;
}

export function createTangramBoard(seed: number): TangramBoardView {
  const generated = generateSeededTangram(seed);
  return {
    kind: 'tangram',
    outline: generated.outline,
    pieces: generated.initialPieces,
    snapped: [false, false, false, false, false, false, false],
    moveCount: 0,
    solved: false,
  };
}

export function applyTangramMove(board: TangramBoardView, action: GameMoveAction): TangramBoardView | null {
  if (action.type !== 'tangram.setPiece' || board.solved) return null;
  const { index, tanType, anchor, orientation, snapped } = action;
  if (
    !Number.isInteger(index) ||
    index < 0 ||
    index >= 7 ||
    !isValidTanTypeForSlot(index, tanType) ||
    !Number.isInteger(orientation) ||
    orientation < 0 ||
    orientation > 7 ||
    !anchor ||
    !isFiniteCoordPair(anchor.x) ||
    !isFiniteCoordPair(anchor.y)
  ) {
    return null;
  }

  const nextPieces = board.pieces.map((p, idx) =>
    idx === index
      ? {
          tanType,
          anchor: {
            x: [anchor.x[0], anchor.x[1]] as [number, number],
            y: [anchor.y[0], anchor.y[1]] as [number, number],
          },
          orientation,
        }
      : {
          ...p,
          anchor: {
            x: [p.anchor.x[0], p.anchor.x[1]] as [number, number],
            y: [p.anchor.y[0], p.anchor.y[1]] as [number, number],
          },
        },
  );
  const nextSnapped = board.snapped.map((flag, idx) => (idx === index ? Boolean(snapped) : flag));
  const solved = verifyTangramSolved(nextPieces, board.outline);

  return {
    ...board,
    pieces: nextPieces,
    snapped: nextSnapped,
    moveCount: board.moveCount + 1,
    solved,
  };
}

export function getTangramPiecePolygon(piece: TangramPieceState): Array<{ x: number; y: number }> {
  return getPiecePolygonPoints(piece);
}

export function getTangramOutlinePaths(outline: TangramPointCoord[][]): Array<Array<{ x: number; y: number }>> {
  return getOutlinePolygonPaths(outline);
}

export function flipTangramParallelogram(piece: TangramPieceState): TangramPieceState {
  return flipParallelogramPiece(piece);
}

export function snapTangramPiece(
  pieces: readonly TangramPieceState[],
  outline: readonly TangramPointCoord[][],
  snappedFlags: readonly boolean[],
  index: number,
): { piece: TangramPieceState; snapped: boolean } {
  return snapPieceToNeighborsOrOutline(pieces, outline, snappedFlags, index);
}

export function toTangramFloatCoord(pair: readonly [number, number]): number {
  return pair[0] + pair[1] * Math.SQRT2;
}
