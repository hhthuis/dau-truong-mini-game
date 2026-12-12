import React from 'react';
import { formatCountdownClock } from '../../utils/format';

interface RoundHUDProps {
  remainingMs: number;
  progressText: string;
  isPaused?: boolean;
}

export const RoundHUD: React.FC<RoundHUDProps> = ({
  remainingMs,
  progressText,
  isPaused = false,
}) => {
  const isUrgent = !isPaused && remainingMs > 0 && remainingMs <= 15_000;

  return (
    <div className="round-hud" role="region" aria-label="Thông số trực tiếp vòng thi">
      <div className={`round-hud__tile ${isUrgent ? 'round-hud__tile--urgent' : ''}`.trim()}>
        <div className="round-hud__label">{isPaused ? 'Tạm dừng chờ' : 'Thời gian còn'}</div>
        <div
          className="round-hud__value tabular-nums"
          style={{ color: isUrgent ? 'var(--accent-coral)' : isPaused ? 'var(--accent-amber)' : 'var(--text-gold)' }}
        >
          {isPaused ? '00:00' : formatCountdownClock(remainingMs)}
        </div>
      </div>

      <div className="round-hud__tile">
        <div className="round-hud__label">Tiến độ của bạn</div>
        <div
          className="round-hud__value tabular-nums"
          style={{ fontSize: '1.1rem', marginTop: '5px', color: 'var(--text-primary)' }}
        >
          {progressText}
        </div>
      </div>
    </div>
  );
};
