import { useEffect, useRef, useState } from 'react';
import type { GameMoveAction, JigsawBoardView } from '@game/protocol';
import { JIGSAW_IMAGES } from '@game/game-rules';
// @ts-ignore The upstream JavaScript class does not provide TypeScript declarations.
import { JigsawPuzzle } from '../../vendor/raketten-jigsaw/jigsaw-puzzle-game.js';
import './jigsawSource.css';

const imageUrls = import.meta.glob('../../assets/jigsaw/*', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;

interface SourcePiece { kx: number; ky: number }
interface SourcePuzzle {
  nx: number;
  ny: number;
  polyPieces: Array<{ pieces: SourcePiece[] }>;
  getStateData(): unknown;
}
interface JigsawInstance {
  puzzle: SourcePuzzle;
  start(): void;
  load(data: string): void;
  reset(): void;
  destroy(): void;
}

interface Props {
  board: JigsawBoardView;
  attemptId: string;
  locked: boolean;
  lockReason?: string | null;
  onMove: (action: GameMoveAction) => void;
}

export function JigsawStage({ board, attemptId, locked, lockReason, onMove }: Props) {
  const container = useRef<HTMLDivElement>(null);
  const instance = useRef<JigsawInstance | null>(null);
  const latest = useRef({ board, locked, onMove });
  latest.current = { board, locked, onMove };
  const [error, setError] = useState('');
  const image = JIGSAW_IMAGES.find((item) => item.key === board.imageKey);
  const imageUrl = image ? Object.entries(imageUrls).find(([path]) => path.endsWith(`/${image.file}`))?.[1] ?? '' : '';
  const cacheKey = `game-jigsaw-${attemptId}-${board.seed}-${board.imageKey}`;

  useEffect(() => {
    if (!container.current || !imageUrl) { setError('Không tìm thấy ảnh ghép hình.'); return; }
    setError('');
    let active = true;
    let saved = latest.current.board.sourceState;
    if (!saved) {
      try { saved = localStorage.getItem(cacheKey); } catch { /* storage may be disabled */ }
    }
    const game = new JigsawPuzzle(container.current, {
      image: imageUrl,
      numPieces: board.rows * board.columns,
      shapeType: 0,
      allowRotation: false,
      seed: board.seed,
      onReady: () => {
        if (!active) return;
        if (saved) {
          try {
            const state = JSON.parse(saved);
            state.src = new URL(imageUrl, window.location.href).href;
            game.load(JSON.stringify(state));
          } catch { game.start(); }
        } else game.start();
        saved = null;
      },
      onMerge: (source: SourcePuzzle) => {
        if (!active || latest.current.locked) return;
        const sourceState = JSON.stringify(source.getStateData());
        try { localStorage.setItem(cacheKey, sourceState); } catch { /* server still stores the state */ }
        const groups = source.polyPieces.map((poly) => poly.pieces.map((piece) => piece.ky * source.nx + piece.kx));
        latest.current.onMove({ type: 'jigsaw.merge', groups, sourceState });
      },
    }) as JigsawInstance;
    instance.current = game;
    return () => { active = false; if (instance.current === game) instance.current = null; game.destroy(); };
  }, [attemptId, imageUrl, board.seed, board.rows, board.columns, cacheKey]);

  // A host-authorized board restart clears the saved native scene as well.
  const previousRevision = useRef({ attemptId, moveCount: board.moveCount, sourceState: board.sourceState });
  useEffect(() => {
    const previous = previousRevision.current;
    if (previous.attemptId === attemptId && previous.sourceState && !board.sourceState && board.moveCount === 0) {
      try { localStorage.removeItem(cacheKey); } catch { /* storage may be disabled */ }
      instance.current?.reset();
    }
    previousRevision.current = { attemptId, moveCount: board.moveCount, sourceState: board.sourceState };
  }, [attemptId, board.moveCount, board.sourceState, cacheKey]);

  if (error) return <div role="alert">{error}</div>;
  return <div className="jigsaw-stage">
    <div className="jigsaw-stage__status" aria-live="polite">
      <span>{Math.max(...board.groups.map((group) => group.length))} / {board.rows * board.columns} mảnh đã nối</span>
      <span>Chạm kéo các mảnh lại gần để ghép</span>
    </div>
    <div className="jigsaw-stage__viewport" ref={container} aria-label="Bàn ghép hình Jigsaw" style={{ pointerEvents: locked ? 'none' : undefined }} />
    {lockReason ? <div className="board-lock-overlay" role="status">{lockReason}</div> : null}
  </div>;
}
