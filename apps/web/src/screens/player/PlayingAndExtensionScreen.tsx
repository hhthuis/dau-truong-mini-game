import React from 'react';
import { getGameInfo } from '@game/game-rules';
import type {
  AttemptSnapshot,
  GameMoveAction,
  LeaderboardUpdate,
  PlayerPrivateSnapshot,
  RoomSnapshot,
} from '@game/protocol';
import { ArcadeIcon } from '../../components/illustrations/ArcadeIcon';
import { GameStage } from '../../components/games/GameStage';
import { Button } from '../../components/ui/Button';
import { Leaderboard } from '../../components/ui/Leaderboard';
import { RoundHUD } from '../../components/ui/RoundHUD';
import {
  formatElapsedVi,
  getDifficultyBadgeClass,
  getDifficultyLabel,
} from '../../utils/format';

interface PlayingAndExtensionScreenProps {
  snapshot: RoomSnapshot;
  attempt: AttemptSnapshot;
  player: PlayerPrivateSnapshot;
  leaderboard: LeaderboardUpdate | null;
  nowMs: number;
  isMobileViewport: boolean;
  inputPending?: boolean;
  onMove: (action: GameMoveAction) => void;
  onRestartBoard: () => void;
  onReconnectNow: () => void;
}

export const PlayingAndExtensionScreen: React.FC<PlayingAndExtensionScreenProps> = ({
  snapshot,
  attempt,
  player,
  leaderboard,
  nowMs,
  isMobileViewport,
  inputPending,
  onMove,
  onRestartBoard,
  onReconnectNow,
}) => {
  const game = getGameInfo(attempt.gameKey);
  const totalRounds = snapshot.rounds.length;

  const isInterrupted = attempt.status === 'INTERRUPTED';
  const isDisconnected = player.connectionStatus === 'DISCONNECTED';
  const isFinished = player.personalResult?.resultStatus === 'FINISHED';
  const sumoEliminated = player.board?.kind === 'sumo-bumpers' && player.board.matchComplete && player.board.qualified === false;

  const remainingMs = Math.max(0, attempt.endsAt - nowMs);
  const progressText = player.personalResult?.progressSummary ?? 'Đang sẵn sàng';

  const isPaused = attempt.status === 'AWAITING_EXTENSION';
  const boardLocked = Boolean(inputPending) || isInterrupted || isDisconnected || isFinished || attempt.status !== 'RUNNING' || remainingMs === 0;
  let lockReason: string | null = null;
  if (isDisconnected) {
    lockReason = 'Mất kết nối tạm thời · Bàn chơi được giữ nguyên, đang đồng bộ lại…';
  } else if (isPaused) {
    lockReason = 'Hết giờ. Đang chờ host gia hạn. Bàn chơi được giữ nguyên.';
  } else if (attempt.status === 'CLOSING') {
    lockReason = 'Đang lưu kết quả vòng. Vui lòng chờ host xác nhận.';
  } else if (isInterrupted) {
    lockReason = 'Lượt thi bị gián đoạn hệ thống · Đang chờ host mở lượt thi lại.';
  }

  return (
    <div className="play-layout">
      {/* VÙNG CHÍNH: BÀN CHƠI NỔI BẬT TRÊN NỀN YÊN TĨNH */}
      <section className="arcade-card" aria-label="Khu vực bàn chơi chính">
        {/* HEADER GỌN: VÒNG, GAME, ĐỘ KHÓ */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            flexWrap: 'wrap',
            marginBottom: '14px',
          }}
        >
          <span className="badge badge--violet tabular-nums">
            Vòng {attempt.roundNumber}/{totalRounds}
          </span>
          <h1 style={{ fontSize: '1.35rem' }}>{game.name}</h1>
          {attempt.gameKey !== 'mahjong' && attempt.gameKey !== 'tangram' && attempt.gameKey !== 'flappy-bird' && attempt.gameKey !== 'sumo-bumpers' && <span className={getDifficultyBadgeClass(attempt.difficulty)}>
            {getDifficultyLabel(attempt.difficulty, attempt.gameKey, attempt.levelRef)}
          </span>}
          <span className="badge badge--cyan">{attempt.effectiveSlots} suất đi tiếp</span>
        </div>

        {/* HUD: THỜI GIAN CÒN LẠI VÀ TIẾN ĐỘ CÁ NHÂN */}
        <RoundHUD
          remainingMs={remainingMs}
          progressText={progressText}
        />

        {/* TRẠNG THÁI MẤT MẠNG & KHÔI PHỤC BÀN */}
        {isPaused && !isFinished ? <div className="status-banner status-banner--amber" role="status">Đang chờ host gia hạn. Bàn chơi và thành tích được giữ nguyên.</div> : null}
        {isDisconnected ? (
          <div
            className="status-banner status-banner--coral"
            role="alert"
            style={{
              marginBottom: '16px',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <ArcadeIcon name="wifi-off" size={20} />
              <div>
                <div>Đang kết nối lại… Đồng hồ của vòng vẫn chạy.</div>
                <div style={{ fontSize: '0.86rem', color: 'var(--text-secondary)', fontWeight: 600 }}>
                  Bàn chơi của bạn (#{player.participantId}) vẫn được bảo toàn trên trình duyệt này.
                </div>
              </div>
            </div>
            <Button variant="secondary" size="sm" onClick={onReconnectNow}>
              Kết nối lại ngay
            </Button>
          </div>
        ) : null}

        {/* TRẠNG THÁI SỰ CỐ GIÁN ĐOẠN HỆ THỐNG */}
        {isInterrupted ? (
          <div className="status-banner status-banner--coral" role="alert" style={{ marginBottom: '16px' }}>
            <ArcadeIcon name="alert" size={22} />
            <div>
              <strong>Lượt thi tạm gián đoạn do sự cố hệ thống</strong>
              <p style={{ fontSize: '0.92rem', color: 'var(--text-secondary)', fontWeight: 600 }}>
                Kết quả các vòng đã chốt trước đó được giữ nguyên. Host sẽ mở lượt thi lại với một màn chơi mới cùng độ
                khó cho danh sách người chơi hợp lệ.
              </p>
            </div>
          </div>
        ) : null}

        {/* TRẠNG THÁI ĐÃ HOÀN THÀNH & ĐANG CHỜ CHỐT VÒNG */}
        {isFinished ? (
          <div className="status-banner status-banner--emerald" role="status" style={{ marginBottom: '16px' }}>
            <ArcadeIcon name="check" size={22} />
            <div style={{ display: 'grid', gap: '2px' }}>
              <strong style={{ fontSize: 'clamp(2.4rem, 7vw, 4rem)', fontWeight: 1000, letterSpacing: '0.04em', color: 'var(--accent-emerald)' }}>AN TOÀN</strong>
              <span className="tabular-nums" style={{ fontSize: '0.94rem', color: 'var(--text-secondary)' }}>
                Thời gian ghi nhận: <strong>{formatElapsedVi(player.personalResult?.elapsedMs ?? null)}</strong>
                {player.personalResult?.rank ? ` · Hạng: #${player.personalResult.rank}` : ''}
              </span>
            </div>
          </div>
        ) : null}
        {sumoEliminated ? <div className="status-banner status-banner--coral" role="status" style={{ marginBottom: 16 }}><strong style={{ fontSize: 'clamp(2.4rem, 7vw, 4rem)', fontWeight: 1000, color: 'var(--accent-coral)' }}>BỊ LOẠI</strong></div> : null}

        <p style={{ fontSize: '0.94rem', color: 'var(--text-secondary)', marginBottom: '14px', textAlign: 'center' }}>
          <strong>Mục tiêu:</strong> {game.objective}
        </p>

        {/* BÀN CHƠI CHÍNH */}
        {player.board ? (
          <GameStage
            attemptId={attempt.attemptId}
            nowMs={nowMs}
            board={player.board}
            locked={boardLocked}
            lockReason={isFinished ? null : lockReason}
            restartAllowed={attempt.restartAllowed}
            isFinished={isFinished}
            onMove={onMove}
            onRestart={onRestartBoard}
          />
        ) : null}
      </section>

      {/* BẢNG HẠNG TOP 10 REALTIME TIẾN ĐỘ: BÊN CẠNH TRÊN DESKTOP · THU GỌN TRÊN MOBILE */}
      <Leaderboard
        entries={leaderboard?.liveTop10 ?? leaderboard?.top10 ?? []}
        finishedCount={leaderboard?.finishedCount ?? attempt.finishedCount}
        effectiveSlots={attempt.effectiveSlots}
        currentParticipantId={player.participantId}
        mode="realtime-progress"
        isFinalized={false}
        collapsibleOnMobile={isMobileViewport}
        title="Bảng hạng top 10"
      />
    </div>
  );
};
