import React from 'react';
import { getGameInfo } from '@game/game-rules';
import type { AttemptSnapshot, RoomSnapshot } from '@game/protocol';
import { GameArtwork } from '../../components/illustrations/GameArtwork';
import {
  formatCountdownClock,
  formatNumberVi,
  getDifficultyBadgeClass,
  getDifficultyLabel,
} from '../../utils/format';

interface PrepareRoundScreenProps {
  snapshot: RoomSnapshot;
  attempt: AttemptSnapshot;
  nowMs: number;
}

export const PrepareRoundScreen: React.FC<PrepareRoundScreenProps> = ({ snapshot, attempt, nowMs }) => {
  const game = getGameInfo(attempt.gameKey);
  const totalRounds = snapshot.rounds.length;
  const isFinal = attempt.roundNumber === totalRounds;
  const durationMs = Math.max(0, attempt.endsAt - attempt.startsAt);
  const countdownSec = Math.max(0, Math.ceil((attempt.startsAt - nowMs) / 1000));

  return (
    <div style={{ maxWidth: '720px', margin: '0 auto' }}>
      <section className="arcade-card arcade-card--elevated" style={{ display: 'grid', gap: '20px' }}>
        {/* HEADER VÒNG + GAME + ĐỘ KHÓ */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '10px',
            flexWrap: 'wrap',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            <span className="badge badge--yellow tabular-nums">
              {isFinal ? `Chung kết · Vòng ${attempt.roundNumber}/${totalRounds}` : `Vòng ${attempt.roundNumber}/${totalRounds}`}
            </span>
            {attempt.gameKey !== 'mahjong' && attempt.gameKey !== 'tangram' && attempt.gameKey !== 'flappy-bird' && attempt.gameKey !== 'sumo-bumpers' && <span className={getDifficultyBadgeClass(attempt.difficulty)}>
              {getDifficultyLabel(attempt.difficulty, attempt.gameKey, attempt.levelRef)}
            </span>}
            {attempt.attemptNo > 1 ? (
              <span className="badge badge--coral">Lượt thi lại #{attempt.attemptNo}</span>
            ) : null}
          </div>
        </div>

        {/* ĐỒNG HỒ COUNTDOWN LỚN */}
        <div
          style={{
            textAlign: 'center',
            padding: '20px 16px',
            borderRadius: 'var(--radius-xl)',
            background: 'var(--bg-surface-subtle)',
            border: '2px solid var(--accent-cyan)',
          }}
          role="timer"
          aria-live="assertive"
        >
          <div style={{ fontSize: '0.9rem', fontWeight: 800, color: 'var(--text-secondary)', textTransform: 'uppercase' }}>
            Mở bàn thi sau
          </div>
          <div
            className="tabular-nums"
            style={{
              fontSize: 'clamp(3.2rem, 10vw, 5rem)',
              fontWeight: 900,
              lineHeight: 1.05,
              color: 'var(--accent-yellow)',
              margin: '6px 0',
            }}
          >
            {String(countdownSec).padStart(2, '0')}s
          </div>
          <div style={{ fontSize: '0.92rem', color: 'var(--text-muted)' }}>
            Thao tác thi chỉ mở khi đồng hồ đếm ngược chạm mốc 00s.
          </div>
        </div>

        {/* MỤC TIÊU & MINH HỌA THAO TÁC */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
            gap: '16px',
            alignItems: 'center',
          }}
        >
          <div
            style={{
              height: '170px',
              borderRadius: 'var(--radius-lg)',
              overflow: 'hidden',
              border: '2px solid var(--border-subtle)',
            }}
          >
            <GameArtwork gameKey={attempt.gameKey} />
          </div>

          <div style={{ display: 'grid', gap: '10px' }}>
            <h1 style={{ fontSize: '1.65rem' }}>{game.name}</h1>
            <p style={{ fontSize: '1.05rem', fontWeight: 800, color: 'var(--accent-cyan)' }}>{game.objective}</p>
            <p style={{ fontSize: '0.95rem', color: 'var(--text-secondary)' }}>{game.controlsSummary}</p>
          </div>
        </div>

        {/* THÔNG SỐ THỜI LƯỢNG & SỐ SUẤT ĐI TIẾP */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
            gap: '12px',
          }}
        >
          <div className="arcade-card--subtle">
            <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', fontWeight: 800, textTransform: 'uppercase' }}>
              Thời lượng vòng thi
            </div>
            <strong className="tabular-nums" style={{ fontSize: '1.45rem', color: 'var(--text-primary)' }}>
              {formatCountdownClock(durationMs)}
            </strong>
          </div>

          <div className="arcade-card--subtle">
            <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', fontWeight: 800, textTransform: 'uppercase' }}>
              {isFinal ? 'Suất vô địch' : 'Số suất đi tiếp'}
            </div>
            <strong className="tabular-nums" style={{ fontSize: '1.45rem', color: 'var(--accent-emerald)' }}>
              {isFinal ? '1 Quán quân' : `${formatNumberVi(attempt.effectiveSlots)} suất`}
            </strong>
          </div>
        </div>
      </section>
    </div>
  );
};
