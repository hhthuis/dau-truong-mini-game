import React, { useState } from 'react';
import { getGameInfo } from '@game/game-rules';
import type {
  LeaderboardUpdate,
  PlayerPrivateSnapshot,
  RoomSnapshot,
} from '@game/protocol';
import { ArcadeIcon } from '../../components/illustrations/ArcadeIcon';
import { Button } from '../../components/ui/Button';
import { Leaderboard } from '../../components/ui/Leaderboard';
import { Modal } from '../../components/ui/Modal';
import {
  formatCountdownClock,
  formatElapsedVi,
  formatNumberVi,
  getDifficultyBadgeClass,
  getDifficultyLabel,
  getTournamentStatusLabel,
} from '../../utils/format';

interface SpectatorWatchScreenProps {
  snapshot: RoomSnapshot;
  player: PlayerPrivateSnapshot;
  leaderboard: LeaderboardUpdate | null;
  nowMs: number;
  onLeaveToLanding: () => void;
}

export const SpectatorWatchScreen: React.FC<SpectatorWatchScreenProps> = ({
  snapshot,
  player,
  leaderboard,
  nowMs,
  onLeaveToLanding,
}) => {
  const [showGameInfo, setShowGameInfo] = useState(false);
  const attempt = snapshot.currentAttempt;
  const currentGame = attempt ? getGameInfo(attempt.gameKey) : null;
  const statusInfo = getTournamentStatusLabel(snapshot.status, attempt?.status ?? null);

  const remainingMs = !attempt
    ? 0
    : attempt.status === 'COUNTDOWN'
      ? Math.max(0, attempt.startsAt - nowMs)
      : attempt.status === 'RUNNING'
        ? Math.max(0, attempt.endsAt - nowMs)
        : 0;

  return (
    <div style={{ maxWidth: '1040px', margin: '0 auto', display: 'grid', gap: '20px' }}>
      {/* BANNER QUYỀN CHỈ XEM */}
      <section className="arcade-card arcade-card--elevated">
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '14px',
            flexWrap: 'wrap',
          }}
        >
          <div style={{ display: 'grid', gap: '6px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              <span className="badge badge--cyan">
                <ArcadeIcon name="eye" size={15} />
                <span>Chế độ theo dõi · Chỉ xem</span>
              </span>
              <span className={statusInfo.badgeClass}>{statusInfo.label}</span>
            </div>
            <h1 style={{ fontSize: '1.6rem' }}>Theo dõi trực tiếp · {snapshot.tournamentName}</h1>
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.95rem' }}>
              Bạn ({player.displayName} · #{player.participantId}) đã dừng từ Vòng {player.eliminatedAtRound ?? 'trước'}{' '}
              và đang theo dõi diễn biến các vòng tiếp theo.
            </p>
          </div>

          <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
            {currentGame ? (
              <Button
                variant="surface"
                size="sm"
                onClick={() => setShowGameInfo(true)}
                leftIcon={<ArcadeIcon name="info" size={16} />}
              >
                Luật game vòng này
              </Button>
            ) : null}
            <Button
              variant="ghost"
              size="sm"
              onClick={onLeaveToLanding}
              leftIcon={<ArcadeIcon name="arrow-left" size={16} />}
            >
              Về trang đầu
            </Button>
          </div>
        </div>
      </section>

      <div className="play-layout">
        {/* CỘT TRÁI: TRẠNG THÁI VÒNG ĐANG DIỄN RA + KẾT QUẢ CÁ NHÂN CÁC VÒNG ĐÃ THI */}
        <div style={{ display: 'grid', gap: '20px' }}>
          {attempt && currentGame ? (
            <section className="arcade-card" aria-label="Trạng thái vòng hiện tại">
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '10px',
                  flexWrap: 'wrap',
                  marginBottom: '16px',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                  <span className="badge badge--violet tabular-nums">
                    Vòng {attempt.roundNumber}/{snapshot.rounds.length}
                  </span>
                  <h2 style={{ fontSize: '1.3rem' }}>{currentGame.name}</h2>
          {attempt.gameKey !== 'mahjong' && attempt.gameKey !== 'tangram' && attempt.gameKey !== 'flappy-bird' && attempt.gameKey !== 'sumo-bumpers' && <span className={getDifficultyBadgeClass(attempt.difficulty)}>
                    {getDifficultyLabel(attempt.difficulty, attempt.gameKey, attempt.levelRef)}
                  </span>}
                </div>
              </div>

              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
                  gap: '12px',
                }}
              >
                <div className="arcade-card--subtle">
                  <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', fontWeight: 800, textTransform: 'uppercase' }}>
                    {attempt.status === 'COUNTDOWN' ? 'Mở bàn sau' : 'Đồng hồ vòng'}
                  </div>
                  <strong className="tabular-nums" style={{ fontSize: '1.7rem', color: 'var(--accent-yellow)' }}>
                    {formatCountdownClock(remainingMs)}
                  </strong>
                </div>

                <div className="arcade-card--subtle">
                  <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', fontWeight: 800, textTransform: 'uppercase' }}>
                    Đang tranh tài
                  </div>
                  <strong className="tabular-nums" style={{ fontSize: '1.7rem' }}>
                    {formatNumberVi(attempt.eligibleCount)} người
                  </strong>
                </div>

                <div className="arcade-card--subtle">
                  <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', fontWeight: 800, textTransform: 'uppercase' }}>
                    Suất đi tiếp
                  </div>
                  <strong className="tabular-nums" style={{ fontSize: '1.7rem', color: 'var(--accent-cyan)' }}>
                    {attempt.roundNumber === snapshot.rounds.length
                      ? '1 Quán quân'
                      : `${formatNumberVi(attempt.effectiveSlots)} suất`}
                  </strong>
                </div>
              </div>
            </section>
          ) : null}

          {/* THÀNH TÍCH CÁ NHÂN ĐÃ THI */}
          <section className="arcade-card" aria-labelledby="personal-history-heading">
            <h2 id="personal-history-heading" style={{ fontSize: '1.2rem', marginBottom: '12px' }}>
              Kết quả cá nhân các vòng bạn đã thi
            </h2>
            {player.roundHistory.length === 0 ? (
              <p style={{ color: 'var(--text-muted)' }}>Chưa có dữ liệu vòng đã chốt.</p>
            ) : (
              <div style={{ display: 'grid', gap: '10px' }}>
                {player.roundHistory.map((item) => {
                  const g = getGameInfo(item.gameKey);
                  return (
                    <div
                      key={item.attemptId}
                      className="arcade-card--subtle"
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '10px',
                        flexWrap: 'wrap',
                      }}
                    >
                      <div>
                        <div style={{ fontWeight: 800 }}>
                          Vòng {item.roundNumber} · {g.name}{' '}
                          {item.gameKey !== 'mahjong' && item.gameKey !== 'tangram' && item.gameKey !== 'flow-connect' && item.gameKey !== 'flappy-bird' && item.gameKey !== 'sumo-bumpers' && <span className={getDifficultyBadgeClass(item.difficulty)} style={{ marginLeft: '6px' }}>
                            {getDifficultyLabel(item.difficulty)}
                          </span>}
                        </div>
                        <div className="tabular-nums" style={{ fontSize: '0.88rem', color: 'var(--text-secondary)', marginTop: '2px' }}>
                          {item.rank ? `Hạng #${item.rank}/${item.totalParticipants}` : 'Chưa xếp hạng'} ·{' '}
                          {formatElapsedVi(item.elapsedMs)}
                        </div>
                      </div>
                      <span className={item.qualified ? 'badge badge--emerald' : 'badge badge--coral'}>
                        {item.qualified ? 'Đi tiếp' : 'Dừng bước'}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>

        {/* CỘT PHẢI: TOP 10 TRỰC TIẾP */}
        <Leaderboard
          entries={leaderboard?.top10 ?? []}
          finishedCount={leaderboard?.finishedCount ?? attempt?.finishedCount ?? 0}
          effectiveSlots={attempt?.effectiveSlots ?? 1}
          currentParticipantId={player.participantId}
          isFinalized={attempt?.status === 'CLOSED'}
        />
      </div>

      <Modal
        open={showGameInfo && Boolean(currentGame)}
        title={currentGame ? `Luật chơi ${currentGame.name}` : 'Luật chơi'}
        onClose={() => setShowGameInfo(false)}
      >
        {currentGame ? (
          <div style={{ display: 'grid', gap: '12px' }}>
            <p style={{ fontWeight: 800, color: 'var(--accent-cyan)' }}>{currentGame.objective}</p>
            <p style={{ color: 'var(--text-secondary)' }}>{currentGame.controlsSummary}</p>
            <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
              <Button variant="primary" size="sm" onClick={() => setShowGameInfo(false)}>
                Đã hiểu
              </Button>
            </div>
          </div>
        ) : null}
      </Modal>
    </div>
  );
};
