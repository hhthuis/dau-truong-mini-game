import React from 'react';
import { getGameInfo } from '@game/game-rules';
import type { PlayerPrivateSnapshot, RoomSnapshot } from '@game/protocol';
import { ArcadeIcon } from '../../components/illustrations/ArcadeIcon';
import { RoomCode } from '../../components/ui/RoomCode';
import {
  formatCountdownClock,
  formatNumberVi,
  getDifficultyBadgeClass,
  getDifficultyLabel,
} from '../../utils/format';

interface LobbyScreenProps {
  snapshot: RoomSnapshot;
  player: PlayerPrivateSnapshot;
}

export const LobbyScreen: React.FC<LobbyScreenProps> = ({ snapshot, player }) => {
  const fillPercent = Math.min(100, Math.round((snapshot.registeredCount / Math.max(1, snapshot.capacity)) * 100));

  return (
    <div style={{ maxWidth: '880px', margin: '0 auto', display: 'grid', gap: '20px' }}>
      {/* THẺ SẢNH CHỜ CHÍNH */}
      <section className="arcade-card arcade-card--elevated" aria-label="Phòng chờ giải đấu">
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '16px',
            flexWrap: 'wrap',
            marginBottom: '20px',
          }}
        >
          <div style={{ display: 'grid', gap: '6px' }}>
            <h1 style={{ fontSize: 'clamp(1.6rem, 3.5vw, 2.2rem)' }}>{snapshot.tournamentName}</h1>
            <p style={{ color: 'var(--text-secondary)' }}>Xin chào <strong style={{ color: 'var(--text-gold)' }}>{player.displayName}</strong></p>
          </div>

          <RoomCode code={snapshot.code} />
        </div>

        {/* THANH SỨC CHỨA PHÒNG */}
        <div className="arcade-card--subtle">
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '12px',
              marginBottom: '8px',
              flexWrap: 'wrap',
            }}
          >
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', fontWeight: 800 }}>
              <ArcadeIcon name="users" size={18} />
              <span>Người chơi</span>
            </span>
            <strong className="tabular-nums" style={{ fontSize: '1.15rem', color: 'var(--text-cyan)' }}>
              {snapshot.registeredCount}/{snapshot.capacity}
            </strong>
          </div>
          <div
            style={{
              height: '12px',
              borderRadius: '999px',
              background: 'var(--bg-input)',
              overflow: 'hidden',
              border: '1px solid var(--border-subtle)',
            }}
            aria-hidden="true"
          >
            <div
              style={{
                width: `${Math.max(4, fillPercent)}%`,
                height: '100%',
                background: 'linear-gradient(90deg, var(--accent-cyan), var(--accent-emerald))',
                borderRadius: '999px',
                transition: 'width 240ms ease',
              }}
            />
          </div>
        </div>
      </section>

      {/* DANH SÁCH CÁC VÒNG THI ĐẤU */}
      <p className="status-banner status-banner--cyan">Đang chờ host bắt đầu. Khi mất mạng, bạn có thể kết nối lại bằng cùng trình duyệt này.</p>
      <section className="arcade-card" aria-label="Danh sách các vòng thi">
        <div style={{ display: 'grid', gap: '10px' }}>
          {snapshot.rounds.map((round, index) => {
            const game = getGameInfo(round.gameKey);
            const isFinal = index === snapshot.rounds.length - 1;
            return (
              <div
                key={round.roundNumber}
                className="arcade-card--subtle"
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '12px',
                  flexWrap: 'wrap',
                  border: isFinal ? '2px solid var(--accent-yellow)' : '1.5px solid var(--border-subtle)',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px', minWidth: 0 }}>
                  <span
                    className={`tabular-nums ${isFinal ? 'badge badge--yellow' : 'badge badge--violet'}`}
                    style={{ fontWeight: 900 }}
                  >
                    {isFinal ? 'Chung kết' : `Vòng ${round.roundNumber}`}
                  </span>
                  <div>
                    <div style={{ fontWeight: 900, fontSize: '1.05rem' }}>{game.name}</div>
                    <div style={{ fontSize: '0.84rem', color: 'var(--text-muted)' }}>
                      Thời lượng {formatCountdownClock(round.durationMs)}
                    </div>
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                  {round.gameKey !== 'mahjong' && round.gameKey !== 'tangram' && round.gameKey !== 'flappy-bird' && round.gameKey !== 'sumo-bumpers' && <span className={getDifficultyBadgeClass(round.difficulty)}>
                    {getDifficultyLabel(round.difficulty, round.gameKey, round.levelRef)}
                  </span>}
                  <span className="badge badge--cyan tabular-nums">
                    {isFinal ? '🏆 1 Quán quân' : `${formatNumberVi(round.qualifyingSlots)} suất đi tiếp`}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};
