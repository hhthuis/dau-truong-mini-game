import React from 'react';
import { getGameInfo } from '@game/game-rules';
import type { PlayerPrivateSnapshot, RoomSnapshot } from '@game/protocol';
import { ArcadeIcon } from '../../components/illustrations/ArcadeIcon';
import { Button } from '../../components/ui/Button';
import { Leaderboard } from '../../components/ui/Leaderboard';
import {
  formatElapsedVi,
  getDifficultyBadgeClass,
  getDifficultyLabel,
} from '../../utils/format';

interface TournamentEndScreenProps {
  snapshot: RoomSnapshot;
  player: PlayerPrivateSnapshot | null;
  onBackToHome: () => void;
}

const CONFETTI_SPECS = [
  { left: '7%', top: '14%', bg: '#ffd23f', delay: '0s' },
  { left: '16%', top: '65%', bg: '#25e2f5', delay: '0.4s' },
  { left: '26%', top: '22%', bg: '#2ee59d', delay: '0.8s' },
  { left: '74%', top: '18%', bg: '#ff5e7e', delay: '0.2s' },
  { left: '85%', top: '58%', bg: '#ffd23f', delay: '0.7s' },
  { left: '91%', top: '25%', bg: '#25e2f5', delay: '1.1s' },
];

export const TournamentEndScreen: React.FC<TournamentEndScreenProps> = ({
  snapshot,
  player,
  onBackToHome,
}) => {
  const hasChampion = snapshot.endedReason === 'CHAMPION_CROWNED' && Boolean(snapshot.champion);
  const isEarlyEnd = snapshot.endedReason === 'EARLY_TERMINATED';

  return (
    <div style={{ maxWidth: '940px', margin: '0 auto', display: 'grid', gap: '22px' }}>
      {/* BỤC VINH DANH QUÁN QUÂN HOẶC THÔNG BÁO KẾT THÚC SỚM / KHÔNG CÓ QUÁN QUÂN */}
      <section
        className={`arcade-card arcade-card--elevated ${hasChampion ? 'champion-stage' : ''}`.trim()}
        style={{
          textAlign: 'center',
          borderColor: hasChampion ? 'var(--accent-yellow)' : 'var(--border-strong)',
          padding: '32px 22px',
          display: 'grid',
          gap: '14px',
        }}
      >
        {/* Hiệu ứng ăn mừng nhẹ CHỈ xuất hiện khi có Quán quân */}
        {hasChampion
          ? CONFETTI_SPECS.map((c, idx) => (
              <span
                key={idx}
                className="confetti-dot"
                aria-hidden="true"
                style={{ left: c.left, top: c.top, background: c.bg, animationDelay: c.delay }}
              />
            ))
          : null}

        {!hasChampion ? (
          <div style={{ display: 'flex', justifyContent: 'center' }}>
            <span className={isEarlyEnd ? 'badge badge--coral' : 'badge badge--amber'}>
              {isEarlyEnd ? 'Giải kết thúc sớm' : 'Kết thúc giải · Không có Quán Quân'}
            </span>
          </div>
        ) : null}

        {hasChampion && snapshot.champion ? (
          <>
            <div
              style={{
                width: '84px',
                height: '84px',
                margin: '4px auto',
                borderRadius: '28px',
                background: 'linear-gradient(180deg, #ffe270 0%, #f5a300 100%)',
                color: '#1a1338',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                boxShadow: '0 6px 0 #b37400, 0 0 28px rgba(255, 210, 63, 0.4)',
              }}
            >
              <ArcadeIcon name="trophy" size={44} />
            </div>

            <div>
              <div style={{ fontSize: '0.95rem', fontWeight: 900, color: 'var(--text-secondary)', letterSpacing: '0.08em' }}>
                QUÁN QUÂN
              </div>
              <h1 style={{ fontSize: 'clamp(2rem, 5vw, 3rem)', color: 'var(--text-gold)', marginTop: '4px' }}>
                {snapshot.champion.displayName}
              </h1>
            </div>
          </>
        ) : (
          <>
            <h1 style={{ fontSize: 'clamp(1.7rem, 4vw, 2.3rem)' }}>
              {isEarlyEnd ? 'Giải đấu đã kết thúc sớm' : 'Chung kết khép lại không có Quán Quân'}
            </h1>
            <p style={{ color: 'var(--text-secondary)', maxWidth: '54ch', margin: '0 auto' }}>
              {snapshot.endedNote ?? 'Ban tổ chức đã đóng giải đấu và lưu toàn bộ kết quả các vòng đã chốt.'}
            </p>
          </>
        )}

        <div style={{ display: 'flex', justifyContent: 'center', marginTop: '8px' }}>
          <Button
            variant={hasChampion ? 'primary' : 'secondary'}
            onClick={onBackToHome}
            leftIcon={<ArcadeIcon name="gamepad" size={18} />}
          >
            Về trang đầu GAME
          </Button>
        </div>
      </section>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
          gap: '20px',
          alignItems: 'start',
        }}
      >
        {/* TOP CHUNG KẾT */}
        <Leaderboard
          entries={snapshot.finalStandings}
          finishedCount={snapshot.finalStandings.length}
          effectiveSlots={1}
          currentParticipantId={player?.participantId}
          isFinalized
          title="Bảng xếp hạng Chung kết"
        />

        {/* THÀNH TÍCH CÁ NHÂN TỪNG VÒNG */}
        <section className="arcade-card" aria-labelledby="end-personal-rounds">
          <h2 id="end-personal-rounds" style={{ fontSize: '1.18rem', marginBottom: '14px' }}>
            Hành trình thi đấu của bạn
          </h2>
          {!player || player.roundHistory.length === 0 ? (
            <p style={{ color: 'var(--text-muted)' }}>
              Không có bản ghi vòng thi cá nhân trên trình duyệt này.
            </p>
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
                      <div className="tabular-nums" style={{ fontSize: '0.88rem', color: 'var(--text-secondary)' }}>
                        {item.rank ? `Hạng #${item.rank}/${item.totalParticipants}` : 'Chưa hoàn thành'} ·{' '}
                        {formatElapsedVi(item.elapsedMs)}
                      </div>
                    </div>
                    <span
                      className={
                        item.isChampion
                          ? 'badge badge--yellow'
                          : item.qualified
                            ? 'badge badge--emerald'
                            : 'badge badge--coral'
                      }
                    >
                      {item.isChampion ? '🏆 Quán quân' : item.qualified ? 'Qua vòng' : 'Dừng bước'}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
