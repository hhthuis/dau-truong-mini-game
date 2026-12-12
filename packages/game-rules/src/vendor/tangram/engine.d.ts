import type { TangramPieceState, TangramPointCoord } from '@game/protocol';

export function generateSeededTangram(seed: number): {
  outline: TangramPointCoord[][];
  initialPieces: TangramPieceState[];
  solutionPieces: TangramPieceState[];
}

export function generateTangramCandidates(seed: number, count: number): Array<{
  outline: TangramPointCoord[][];
  pieces: TangramPieceState[];
}>;

export function getPiecePolygonPoints(piece: TangramPieceState): Array<{ x: number; y: number }>;

export function getOutlinePolygonPaths(outline: TangramPointCoord[][]): Array<Array<{ x: number; y: number }>>;

export function flipParallelogramPiece(piece: TangramPieceState): TangramPieceState;

export function snapPieceToNeighborsOrOutline(
  pieces: readonly TangramPieceState[],
  outlineCoords: readonly TangramPointCoord[][],
  snappedFlags: readonly boolean[],
  targetIndex: number,
  snapRange?: number,
): { piece: TangramPieceState; snapped: boolean };

export function verifyTangramSolved(
  pieces: readonly TangramPieceState[],
  targetOutlineCoords: readonly TangramPointCoord[][],
): boolean;
