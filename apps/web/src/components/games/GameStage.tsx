import React from 'react';
import type { GameBoardView, GameMoveAction } from '@game/protocol';
import { getGameInfo } from '@game/game-rules';
import { GameArtwork } from '../illustrations/GameArtwork';
import { ArcadeIcon } from '../illustrations/ArcadeIcon';
import { Button } from '../ui/Button';
import { MemoriaStage } from './MemoriaStage';
import { SchulteStage } from './SchulteStage';
import { UnspoolStage } from './UnspoolStage';
import { FlappyBirdStage } from './FlappyBirdStage';
import { TwentyFourStage } from './TwentyFourStage';
import { MentalMathStage } from './MentalMathStage';
import { TournamentSumoStage } from './TournamentSumoStage';

const DecantaStage = React.lazy(() => import('./DecantaStage'));
const RushHourStage = React.lazy(() => import('./RushHourStage').then((module) => ({ default: module.RushHourStage })));
const MahjongStage = React.lazy(() => import('./MahjongStage').then((module) => ({ default: module.MahjongStage })));
const JigsawStage = React.lazy(() => import('./JigsawStage').then((module) => ({ default: module.JigsawStage })));
const TangramStage = React.lazy(() => import('./TangramStage').then((module) => ({ default: module.TangramStage })));
const FlowConnectStage = React.lazy(() => import('./FlowConnectStage').then((module) => ({ default: module.FlowConnectStage })));

interface GameStageProps {
  attemptId: string;
  board: GameBoardView;
  locked: boolean;
  lockReason?: string | null;
  restartAllowed: boolean;
  isFinished: boolean;
  onMove: (action: GameMoveAction) => void;
  onRestart: () => void;
  nowMs?: number;
}

const PREVIEW_SYMBOLS = ['★', '▲', '●', '◆', '■', '✦', '⬢', '♥'];

export const GameStage: React.FC<GameStageProps> = ({
  attemptId,
  board,
  locked,
  lockReason,
  restartAllowed,
  isFinished,
  onMove,
  onRestart,
  nowMs = Date.now(),
}) => {
  if (board.kind === 'sumo-bumpers') return <TournamentSumoStage board={board} attemptId={attemptId} locked={locked} />;
  if (board.kind === 'water-sort') {
    return <div className="decanta-wrap">
      <React.Suspense fallback={<div className="lights-board-wrap" role="status">Đang tải bàn Water Sort…</div>}>
        <DecantaStage board={board} locked={locked} lockReason={lockReason} onMove={onMove} />
      </React.Suspense>
      {restartAllowed ? <div className="decanta-round-actions">
        <Button variant="surface" size="sm" onClick={onRestart} disabled={locked || isFinished || board.moveCount === 0} leftIcon={<ArcadeIcon name="refresh" size={16} />}>Đặt lại bàn</Button>
      </div> : null}
    </div>;
  }

  if (board.kind === 'memory-match') {
    return <div className="memoria-wrap">
      <MemoriaStage board={board} locked={locked} lockReason={lockReason} nowMs={nowMs} onMove={onMove} />
      {restartAllowed ? <div className="memoria-round-actions">
        <Button variant="surface" size="sm" onClick={onRestart} disabled={locked || isFinished || board.moveCount === 0} leftIcon={<ArcadeIcon name="refresh" size={16} />}>Đặt lại bàn</Button>
      </div> : null}
    </div>;
  }

  if (board.kind === 'schulte') {
    return <div className="schulte-wrap">
      <SchulteStage board={board} locked={locked} lockReason={lockReason} onMove={onMove} />
      {restartAllowed ? <div className="decanta-round-actions">
        <Button variant="surface" size="sm" onClick={onRestart} disabled={locked || isFinished || board.moveCount === 0} leftIcon={<ArcadeIcon name="refresh" size={16} />}>Đặt lại bàn</Button>
      </div> : null}
    </div>;
  }

  if (board.kind === 'unspool') {
    return <div className="unspool-wrap">
      <UnspoolStage board={board} locked={locked} lockReason={lockReason} onMove={onMove} />
      {restartAllowed ? <div className="decanta-round-actions">
        <Button variant="surface" size="sm" onClick={onRestart} disabled={locked || isFinished || board.moveCount === 0} leftIcon={<ArcadeIcon name="refresh" size={16} />}>Đặt lại bàn</Button>
      </div> : null}
    </div>;
  }

  if (board.kind === 'flappy-bird') {
    return <FlappyBirdStage board={board} locked={locked} lockReason={lockReason} onMove={onMove} />;
  }

  if (board.kind === 'twenty-four') {
    return <TwentyFourStage board={board} locked={locked} lockReason={lockReason} restartAllowed={restartAllowed}
      isFinished={isFinished} onMove={onMove} onRestart={onRestart} />;
  }

  if (board.kind === 'mental-math') {
    return <MentalMathStage board={board} locked={locked} lockReason={lockReason}
      isFinished={isFinished} onMove={onMove} />;
  }

  if (board.kind === 'sliding-block') {
    return <React.Suspense fallback={<div className="lights-board-wrap" role="status">Đang tải bàn Rush Hour…</div>}>
      <RushHourStage board={board} locked={locked} lockReason={lockReason} onMove={onMove} />
    </React.Suspense>;
  }

  if (board.kind === 'mahjong') {
    return <React.Suspense fallback={<div role="status">Đang tải bàn Mahjong…</div>}>
      <MahjongStage board={board} locked={locked} lockReason={lockReason} onMove={onMove} />
    </React.Suspense>;
  }

  if (board.kind === 'tangram') {
    return <React.Suspense fallback={<div role="status">Đang tải bàn Tangram…</div>}>
      <TangramStage board={board} locked={locked} lockReason={lockReason} onMove={onMove} />
    </React.Suspense>;
  }

  if (board.kind === 'flow-connect') {
    return <React.Suspense fallback={<div role="status">Đang tải Flow Connect…</div>}>
      <FlowConnectStage board={board} locked={locked} lockReason={lockReason} onMove={onMove} />
    </React.Suspense>;
  }

  if (board.kind === 'jigsaw') {
    return <div>
      <React.Suspense fallback={<div role="status">Đang tải bàn Jigsaw…</div>}>
        <JigsawStage board={board} attemptId={attemptId} locked={locked} lockReason={lockReason} onMove={onMove} />
      </React.Suspense>
      {restartAllowed ? <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 14 }}><Button variant="surface" size="sm" onClick={onRestart} disabled={locked || isFinished || board.moveCount === 0} leftIcon={<ArcadeIcon name="refresh" size={16} />}>Đặt lại bàn</Button></div> : null}
    </div>;
  }

  // Khung bàn chơi của các game M5 chưa tích hợp.
  const game = getGameInfo(board.gameKey);
  return (
    <div className="lights-board-wrap" style={{ maxWidth: '520px' }}>
      <div
        style={{
          borderRadius: 'var(--radius-md)',
          overflow: 'hidden',
          height: '140px',
          marginBottom: '14px',
          border: '2px solid var(--border-subtle)',
        }}
      >
        <GameArtwork gameKey={board.gameKey} />
      </div>

      <p
        style={{
          fontSize: '0.92rem',
          color: 'var(--text-secondary)',
          marginBottom: '12px',
        }}
      >
        <strong>Khung bàn thi {game.name}</strong> ({board.levelRef}) · Chạm
        hoàn tất lần lượt các mốc mục tiêu bên dưới để kiểm thử luồng qua vòng:
      </p>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(56px, 1fr))',
          gap: '10px',
        }}
      >
        {board.tokens.map((done, idx) => {
          const sym = PREVIEW_SYMBOLS[idx % PREVIEW_SYMBOLS.length];
          return (
            <button
              key={idx}
              type="button"
              disabled={locked || done === 1}
              onClick={() => onMove({ type: 'preview.step', index: idx })}
              className={`lights-tile ${done === 1 ? 'lights-tile--off' : 'lights-tile--on'}`}
              aria-label={`Mục tiêu ${idx + 1} ${done === 1 ? 'đã xong' : 'chưa xong'}`}
            >
              <span style={{ fontSize: '1.15rem' }}>
                {done === 1 ? '✓' : sym}
              </span>
              <span style={{ fontSize: '0.72rem' }}>#{idx + 1}</span>
            </button>
          );
        })}
      </div>

      {lockReason ? (
        <div className="board-lock-overlay" role="status">
          {lockReason}
        </div>
      ) : null}

      <div
        style={{
          display: 'flex',
          justifyContent: 'flex-end',
          marginTop: '14px',
        }}
      >
        <Button
          variant="surface"
          size="sm"
          onClick={onRestart}
          disabled={
            locked || !restartAllowed || isFinished || board.moveCount === 0
          }
          disabledReason={
            !restartAllowed ? 'Vòng này khóa chơi lại' : undefined
          }
          leftIcon={<ArcadeIcon name="refresh" size={16} />}
        >
          Đặt lại bàn
        </Button>
      </div>
    </div>
  );
};
