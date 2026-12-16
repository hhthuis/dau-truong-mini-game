import React from 'react';
import { getGameInfo } from '@game/game-rules';
import type {
  AttemptSnapshot,
  LeaderboardUpdate,
  PlayerPrivateSnapshot,
  RoomSnapshot,
} from '@game/protocol';
import { ArcadeIcon } from '../../components/illustrations/ArcadeIcon';
import { Button } from '../../components/ui/Button';
import { Leaderboard } from '../../components/ui/Leaderboard';
import {
  formatElapsedVi,
  formatNumberVi,
  getDifficultyBadgeClass,
  getDifficultyLabel,
} from '../../utils/format';

interface RoundResultScreenProps {
  snapshot: RoomSnapshot;
  attempt: AttemptSnapshot;
  player: PlayerPrivateSnapshot;
  leaderboard: LeaderboardUpdate | null;
  onContinueSpectating: () => void;
}

export const RoundResultScreen: React.FC<RoundResultScreenProps> = ({
  snapshot,
  attempt,
  player,
  leaderboard,
  onContinueSpectating,
}) => {
  const game = getGameInfo(attempt.gameKey);
  const result = player.personalResult;
  const qualified = result?.qualified === true;
  const totalRounds = snapshot.rounds.length;
  const nextRoundNumber = attempt.roundNumber + 1;

  return (
    <div style={{ maxWidth: '880px', margin: '0 auto', display: 'grid', gap: '20px' }}>
      <section
        className="arcade-card arcade-card--elevated"
        style={{
          borderColor: qualified ? 'var(--accent-emerald)' : 'var(--accent-coral)',
          textAlign: 'center',
          display: 'grid',
          gap: '16px',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'center', gap: '8px', flexWrap: 'wrap' }}>
          <span className="badge badge--violet tabular-nums">
            Kết quả Vòng {attempt.roundNumber}/{totalRounds} · {game.name}
          </span>
          {attempt.gameKey !== 'mahjong' && attempt.gameKey !== 'tangram' && attempt.gameKey !== 'flappy-bird' && attempt.gameKey !== 'sumo-bumpers' && <span className={getDifficultyBadgeClass(attempt.difficulty)}>
            {getDifficultyLabel(attempt.difficulty, attempt.gameKey, attempt.levelRef)}
          </span>}
        </div>

        <div
          style={{
            width: '72px',
            height: '72px',
            margin: '0 auto',
            borderRadius: '24px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            background: qualified ? 'var(--accent-emerald-soft)' : 'var(--accent-coral-soft)',
            color: qualified ? 'var(--accent-emerald)' : 'var(--accent-coral)',
            border: `2px solid ${qualified ? 'var(--accent-emerald)' : 'var(--accent-coral)'}`,
          }}
        >
          <ArcadeIcon name={qualified ? 'trophy' : 'info'} size={36} />
        </div>

        <div>
          <h1
            style={{
              fontSize: 'clamp(2.6rem, 8vw, 4.5rem)',
              fontWeight: 1000,
              color: qualified ? 'var(--accent-emerald)' : 'var(--accent-coral)',
            }}
          >
            {qualified ? 'AN TOÀN' : 'BỊ LOẠI'}
          </h1>
          <p style={{ color: 'var(--text-secondary)', marginTop: '6px', maxWidth: '52ch', marginInline: 'auto' }}>
            {qualified
              ? `Chúc mừng ${player.displayName}! Bạn đã giành suất chính thức bước vào Vòng ${nextRoundNumber}.`
              : result?.reason ?? player.eliminationReason ?? 'Bạn chưa lọt vào nhóm hoàn thành nhanh nhất của vòng này.'}
          </p>
        </div>

        {/* 2 Ô CHỈ SỐ THỨ HẠNG · THỜI GIAN */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))',
            gap: '12px',
            textAlign: 'left',
          }}
        >
          <div className="arcade-card--subtle">
            <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', fontWeight: 800, textTransform: 'uppercase' }}>
              Thứ hạng của bạn
            </div>
            <strong className="tabular-nums" style={{ fontSize: '1.5rem', color: 'var(--text-gold)' }}>
              {result?.rank ? `#${result.rank}` : '—'}{' '}
              <span style={{ fontSize: '0.95rem', color: 'var(--text-secondary)' }}>
                / {formatNumberVi(attempt.eligibleCount)} người thi
              </span>
            </strong>
          </div>

          <div className="arcade-card--subtle">
            <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', fontWeight: 800, textTransform: 'uppercase' }}>
              Thời gian hoàn thành
            </div>
            <strong className="tabular-nums" style={{ fontSize: '1.5rem' }}>
              {formatElapsedVi(result?.elapsedMs ?? null)}
            </strong>
          </div>
        </div>

        {/* HÀNH ĐỘNG TIẾP THEO THEO QUYỀN */}
        <div style={{ paddingTop: '6px' }}>
          {qualified ? (
            <div className="status-banner status-banner--emerald" style={{ justifyContent: 'center' }}>
              <ArcadeIcon name="clock" size={20} />
              <span>Đang chờ Host mở Vòng {nextRoundNumber}… Giữ trình duyệt mở để vào trận ngay!</span>
            </div>
          ) : (
            <div style={{ display: 'flex', justifyContent: 'center' }}>
              <Button
                variant="secondary"
                size="lg"
                onClick={onContinueSpectating}
                leftIcon={<ArcadeIcon name="eye" size={20} />}
              >
                Tiếp tục theo dõi giải đấu
              </Button>
            </div>
          )}
        </div>
      </section>

      <Leaderboard
        entries={leaderboard?.liveTop10 ?? leaderboard?.top10 ?? []}
        finishedCount={leaderboard?.finishedCount ?? attempt.finishedCount}
        effectiveSlots={attempt.effectiveSlots}
        currentParticipantId={player.participantId}
        mode="realtime-progress"
        hideMetaHeader
        isFinalized
        title="Top 10"
      />
    </div>
  );
};
