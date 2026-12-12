import React, { useEffect, useRef } from 'react';
import type { GameMoveAction, TangramBoardView } from '@game/protocol';
import './tangramSource.css';

interface Props {
  board: TangramBoardView;
  locked: boolean;
  lockReason?: string | null;
  onMove: (action: GameMoveAction) => void;
}

export const TangramStage: React.FC<Props> = ({ board, locked, lockReason, onMove }) => {
  const frameRef = useRef<HTMLIFrameElement | null>(null);
  const latestRef = useRef({ board, locked, onMove });
  latestRef.current = { board, locked, onMove };

  useEffect(() => {
    frameRef.current?.contentWindow?.postMessage({
      channel: 'tangram-tournament', board, locked: locked || board.solved,
    }, window.location.origin);
  }, [board, locked]);

  useEffect(() => {
    const receive = (event: MessageEvent) => {
      if (event.origin !== window.location.origin || event.source !== frameRef.current?.contentWindow ||
          event.data?.channel !== 'tangram-source') return;
      const { board: currentBoard, locked: currentLock, onMove: currentMove } = latestRef.current;
      if (event.data.type === 'ready') {
        frameRef.current?.contentWindow?.postMessage({
          channel: 'tangram-tournament', board: currentBoard,
          locked: currentLock || currentBoard.solved,
        }, window.location.origin);
      } else if (event.data.type === 'move' && !currentLock && !currentBoard.solved &&
                 event.data.action?.type === 'tangram.setPiece') {
        currentMove(event.data.action as GameMoveAction);
      }
    };
    window.addEventListener('message', receive);
    return () => window.removeEventListener('message', receive);
  }, []);

  return (
    <div className="tangram-stage">
      <iframe ref={frameRef} className="tangram-source-frame"
        src="/game.html" title="Bàn chơi Tangram từ Wiebke/TangramGenerator"
        sandbox="allow-scripts allow-same-origin" />
      {lockReason ? <div className="board-lock-overlay" role="status">{lockReason}</div> : null}
    </div>
  );
};
