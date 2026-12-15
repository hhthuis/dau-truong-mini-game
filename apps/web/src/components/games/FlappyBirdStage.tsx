import React, { useEffect, useRef } from 'react';
import type { FlappyBirdBoardView } from '@game/protocol';
import './flappyBird.css';

interface FlappyBirdStageProps {
  board: FlappyBirdBoardView;
  locked: boolean;
  lockReason?: string | null;
  onMove: (action: { type: 'flappy-bird.game-over'; score: number }) => void;
}

export const FlappyBirdStage: React.FC<FlappyBirdStageProps> = ({ board, locked, lockReason, onMove }) => {
  const frameRef = useRef<HTMLIFrameElement>(null);
  const onMoveRef = useRef(onMove);
  onMoveRef.current = onMove;

  useEffect(() => {
    const receiveGameOver = (event: MessageEvent) => {
      if (event.origin !== window.location.origin || event.source !== frameRef.current?.contentWindow) return;
      const message = event.data as { source?: unknown; type?: unknown; score?: unknown } | null;
      if (message?.source !== 'clumsy-bird' || message.type !== 'game-over' ||
          !Number.isSafeInteger(message.score) || Number(message.score) < 0) return;
      onMoveRef.current({ type: 'flappy-bird.game-over', score: Number(message.score) });
    };
    window.addEventListener('message', receiveGameOver);
    return () => window.removeEventListener('message', receiveGameOver);
  }, []);

  return <div className="flappy-stage">
    <div className="flappy-status" aria-live="polite">
      <strong>Điểm {board.score}/{board.targetScore}</strong>
      <span>Space / chạm để bay · Enter ở màn kết thúc để chơi lại</span>
    </div>
    <div className="flappy-board">
      <iframe
        ref={frameRef}
        title="Clumsy Bird"
        src="/clumsy-bird/game.html?v=2"
        className="flappy-frame"
        allow="autoplay"
        onLoad={() => { if (!locked) frameRef.current?.focus(); }}
      />
      {locked && lockReason ? <div className="flappy-lock" role="status">{lockReason}</div> : null}
    </div>
    {board.runCount > 0 && board.status !== 'won' ? <div className="flappy-result" role="status">
      Última lượt: {board.score}/{board.targetScore} điểm. Nhấn Enter trong game rồi bắt đầu lượt mới.
    </div> : null}
  </div>;
};
