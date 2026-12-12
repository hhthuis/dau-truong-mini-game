import React, { useState } from 'react';
import type { LeaderboardEntry } from '@game/protocol';
import { formatElapsedVi, formatNumberVi } from '../../utils/format';
import { ArcadeIcon } from '../illustrations/ArcadeIcon';

interface LeaderboardProps {
  entries: LeaderboardEntry[];
  finishedCount: number;
  effectiveSlots: number;
  currentParticipantId?: string | null;
  isFinalized?: boolean;
  mode?: 'realtime-progress' | 'finalized';
  hideMetaHeader?: boolean;
  collapsibleOnMobile?: boolean;
  title?: string;
}

export const Leaderboard: React.FC<LeaderboardProps> = ({
  entries,
  finishedCount,
  effectiveSlots,
  currentParticipantId,
  isFinalized = false,
  mode = 'finalized',
  hideMetaHeader = false,
  collapsibleOnMobile = false,
  title = 'Bảng hạng top 10',
}) => {
  const [mobileExpanded, setMobileExpanded] = useState(!collapsibleOnMobile);
  const leader = entries[0];
  const isRealtimeProgress = mode === 'realtime-progress';

  const renderRowRight = (entry: LeaderboardEntry) => {
    if (isRealtimeProgress) {
      const pct = entry.progressPercent ?? (entry.elapsedMs !== null ? 100 : 0);
      if (entry.elapsedMs !== null) {
        return (
          <div style={{ textAlign: 'right', flexShrink: 0 }}>
            <strong
              className="tabular-nums"
              style={{ display: 'block', fontSize: '0.88rem', color: 'var(--text-emerald)' }}
            >
              Đã hoàn thành
            </strong>
            <span className="tabular-nums" style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
              {formatElapsedVi(entry.elapsedMs)}
            </span>
          </div>
        );
      }
      return (
        <div style={{ textAlign: 'right', flexShrink: 0 }}>
          <strong
            className="tabular-nums"
            style={{ display: 'block', fontSize: '0.95rem', color: 'var(--text-cyan)' }}
          >
            {pct}%
          </strong>
          {entry.progressText ? (
            <span className="tabular-nums" style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontWeight: 700 }}>
              {entry.progressText}
            </span>
          ) : null}
        </div>
      );
    }

    return (
      <strong className="tabular-nums" style={{ fontSize: '0.98rem', flexShrink: 0 }}>
        {formatElapsedVi(entry.elapsedMs)}
      </strong>
    );
  };

  const renderContent = () => (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
      {!hideMetaHeader ? (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '8px',
            flexWrap: 'wrap',
          }}
        >
          <span className={isFinalized ? 'badge badge--emerald' : 'badge badge--cyan'}>
            {isFinalized ? 'Đã chốt chính thức' : 'Trực tiếp'}
          </span>
          <span className="tabular-nums" style={{ fontSize: '0.9rem', fontWeight: 800, color: 'var(--text-secondary)' }}>
            Đã xong: {formatNumberVi(finishedCount)} / {formatNumberVi(effectiveSlots)} suất
          </span>
        </div>
      ) : null}

      {entries.length === 0 ? (
        <div
          style={{
            padding: '20px 14px',
            borderRadius: 'var(--radius-md)',
            background: 'var(--bg-surface-subtle)',
            textAlign: 'center',
            color: 'var(--text-muted)',
          }}
        >
          Chưa có dữ liệu tiến độ ở lượt này.
        </div>
      ) : (
        <div className="leaderboard-list">
          {entries.slice(0, 10).map((entry) => {
            const isMe = Boolean(currentParticipantId && entry.participantId === currentParticipantId);
            const pct = entry.progressPercent ?? (entry.elapsedMs !== null ? 100 : 0);
            const isDone = entry.elapsedMs !== null;
            const rankClass =
              entry.rank === 1
                ? 'leaderboard-rank leaderboard-rank--1'
                : entry.rank === 2
                  ? 'leaderboard-rank leaderboard-rank--2'
                  : entry.rank === 3
                    ? 'leaderboard-rank leaderboard-rank--3'
                    : 'leaderboard-rank';
            return (
              <div
                key={entry.participantId}
                className={`leaderboard-row ${isMe ? 'leaderboard-row--me' : ''}`.trim()}
                style={isRealtimeProgress ? { flexDirection: 'column', alignItems: 'stretch', gap: '6px' } : undefined}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
                    <span className={`${rankClass} tabular-nums`}>{entry.rank}</span>
                    <div style={{ minWidth: 0 }}>
                      <div
                        style={{
                          fontWeight: 800,
                          whiteSpace: 'nowrap',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                        }}
                      >
                        {entry.displayName} {isMe ? '(Bạn)' : ''}
                      </div>
                      {!isRealtimeProgress ? (
                        <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)', fontWeight: 700 }}>
                          #{entry.participantId}
                          {entry.qualified === true ? ' · Đi tiếp' : ''}
                        </div>
                      ) : null}
                    </div>
                  </div>
                  {renderRowRight(entry)}
                </div>

                {isRealtimeProgress ? (
                  <div
                    aria-hidden="true"
                    style={{
                      height: '6px',
                      borderRadius: '999px',
                      background: 'var(--bg-input)',
                      overflow: 'hidden',
                    }}
                  >
                    <div
                      style={{
                        width: `${Math.max(4, Math.min(100, pct))}%`,
                        height: '100%',
                        borderRadius: '999px',
                        background: isDone
                          ? 'var(--accent-emerald)'
                          : 'linear-gradient(90deg, var(--accent-cyan), var(--accent-violet))',
                        transition: 'width 220ms ease',
                      }}
                    />
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );

  const mobileSubtitle = leader
    ? `#1 ${leader.displayName} (${
        leader.elapsedMs !== null ? formatElapsedVi(leader.elapsedMs) : `${leader.progressPercent ?? 0}%`
      })`
    : null;

  return (
    <aside className="arcade-card" aria-label={title}>
      {collapsibleOnMobile ? (
        <>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '10px',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
              <ArcadeIcon name="trophy" size={20} />
              <div style={{ minWidth: 0 }}>
                <h2 style={{ fontSize: '1.1rem' }}>{title}</h2>
                {mobileSubtitle ? (
                  <p
                    className="tabular-nums"
                    style={{
                      fontSize: '0.84rem',
                      color: 'var(--text-muted)',
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                    }}
                  >
                    {mobileSubtitle}
                  </p>
                ) : null}
              </div>
            </div>
            <button
              type="button"
              className="arcade-btn arcade-btn--surface arcade-btn--sm"
              aria-expanded={mobileExpanded}
              onClick={() => setMobileExpanded((prev) => !prev)}
            >
              {mobileExpanded ? 'Thu gọn' : 'Mở bảng'}
            </button>
          </div>
          {mobileExpanded ? <div style={{ marginTop: '14px' }}>{renderContent()}</div> : null}
        </>
      ) : (
        <>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '12px' }}>
            <ArcadeIcon name="trophy" size={20} />
            <h2 style={{ fontSize: '1.15rem' }}>{title}</h2>
          </div>
          {renderContent()}
        </>
      )}
    </aside>
  );
};
