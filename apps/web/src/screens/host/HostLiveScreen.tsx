import React, { useEffect, useState } from 'react';
import { getGameInfo } from '@game/game-rules';
import type {
  HostEventLog,
  HostOverviewMetrics,
  LeaderboardUpdate,
  PaginatedResultsResponse,
  RoomSnapshot,
} from '@game/protocol';
import { ArcadeIcon } from '../../components/illustrations/ArcadeIcon';
import { Button } from '../../components/ui/Button';
import { Leaderboard } from '../../components/ui/Leaderboard';
import { Modal } from '../../components/ui/Modal';
import { RoomCode } from '../../components/ui/RoomCode';
import {
  formatClockTimeVi,
  formatCountdownClock,
  formatElapsedVi,
  formatNumberVi,
  getDifficultyBadgeClass,
  getDifficultyLabel,
  getTournamentStatusLabel,
} from '../../utils/format';

interface HostLiveScreenProps {
  snapshot: RoomSnapshot;
  overview: HostOverviewMetrics;
  leaderboard: LeaderboardUpdate | null;
  hostEvents: HostEventLog[];
  nowMs: number;
  queryParticipants: (params: {
    search: string;
    filter: 'ALL' | 'PLAYING' | 'FINISHED' | 'DISCONNECTED' | 'QUALIFIED';
    page: number;
    pageSize: number;
  }) => PaginatedResultsResponse | Promise<PaginatedResultsResponse>;
  onStartTournament: () => void;
  onAdjustTime: (deltaMs: number) => void;
  onCloseRound: () => void;
  onNextRound: () => void;
  onRetryRound: () => void;
  onEndTournament: (reason: string) => void;
  onCreateNewDraft: () => void;
  onOpenHistoryTab: () => void;
}

export const HostLiveScreen: React.FC<HostLiveScreenProps> = ({
  snapshot,
  overview,
  leaderboard,
  hostEvents,
  nowMs,
  queryParticipants,
  onStartTournament,
  onAdjustTime,
  onCloseRound,
  onNextRound,
  onRetryRound,
  onEndTournament,
  onCreateNewDraft,
  onOpenHistoryTab,
}) => {
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<'ALL' | 'PLAYING' | 'FINISHED' | 'DISCONNECTED' | 'QUALIFIED'>('ALL');
  const [page, setPage] = useState(1);
  const [endConfirmOpen, setEndConfirmOpen] = useState(false);
  const [earlyEndReason, setEarlyEndReason] = useState('Ban tổ chức kết thúc giải sớm theo điều hành thực tế.');

  const attempt = snapshot.currentAttempt;
  const statusInfo = getTournamentStatusLabel(snapshot.status, attempt?.status ?? null);
  const currentGame = attempt ? getGameInfo(attempt.gameKey) : null;
  const isFinalRound = attempt ? attempt.roundNumber === snapshot.rounds.length : false;

  const remainingMs = !attempt
    ? 0
    : attempt.status === 'COUNTDOWN'
      ? Math.max(0, attempt.startsAt - nowMs)
      : attempt.status === 'RUNNING'
        ? Math.max(0, attempt.endsAt - nowMs)
        : 0;

  const [participantPage, setParticipantPage] = useState<PaginatedResultsResponse>({
    items: [],
    total: 0,
    page: 1,
    pageSize: 8,
    totalPages: 1,
    isFinalized: false,
  });

  useEffect(() => {
    let active = true;
    const res = queryParticipants({ search, filter, page, pageSize: 8 });
    if (res instanceof Promise) {
      void res.then((resolved) => {
        if (active) setParticipantPage(resolved);
      });
    } else {
      setParticipantPage(res);
    }
    return () => {
      active = false;
    };
  }, [queryParticipants, search, filter, page, snapshot.roomVersion, snapshot.currentAttempt?.finishedCount]);

  const isRunning = snapshot.status === 'IN_PROGRESS' && attempt?.status === 'RUNNING';
  const isRoundClosed = snapshot.status === 'IN_PROGRESS' && attempt?.status === 'CLOSED';
  const isInterrupted = snapshot.status === 'IN_PROGRESS' && attempt?.status === 'INTERRUPTED';
  const isFinalZeroWinner = Boolean(isRoundClosed && isFinalRound && (attempt?.finishedCount ?? 0) === 0);

  const sumoWaitingForSlots = attempt?.gameKey === 'sumo-bumpers' && attempt.finishedCount < attempt.effectiveSlots;
  const canCloseRound = isRunning && !sumoWaitingForSlots;
  const closeDisabledReason = !isRunning ? 'Chỉ chốt khi vòng đang mở' : sumoWaitingForSlots ? 'Sumo đang chờ đủ số suất đi tiếp.' : undefined;

  return (
    <div style={{ display: 'grid', gap: '20px' }}>
      {/* HEADER ĐIỀU HÀNH CHÍNH */}
      <section className="arcade-card arcade-card--elevated">
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '16px',
            flexWrap: 'wrap',
            marginBottom: '18px',
          }}
        >
          <div style={{ display: 'grid', gap: '8px' }}>
            {snapshot.status !== 'LOBBY' ? (
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                <span className={statusInfo.badgeClass}>{statusInfo.label}</span>
                {attempt && currentGame ? (
                  <>
                    <span className="badge badge--cyan tabular-nums">
                      Vòng {attempt.roundNumber}/{snapshot.rounds.length} · {currentGame.name}
                    </span>
                    {attempt.gameKey !== 'mahjong' && attempt.gameKey !== 'tangram' && attempt.gameKey !== 'flappy-bird' && attempt.gameKey !== 'sumo-bumpers' && (
                      <span className={getDifficultyBadgeClass(attempt.difficulty)}>
                        {getDifficultyLabel(attempt.difficulty, attempt.gameKey, attempt.levelRef)}
                      </span>
                    )}
                  </>
                ) : null}
              </div>
            ) : null}
            <h1 style={{ fontSize: 'clamp(1.5rem, 3vw, 2.1rem)' }}>{snapshot.tournamentName}</h1>
          </div>

          <RoomCode code={snapshot.code} compact />
        </div>

        {/* 3 THẺ CHỈ SỐ ĐIỀU HÀNH TRỰC TIẾP */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(185px, 1fr))',
            gap: '12px',
          }}
        >
          <div className="arcade-card--subtle">
            <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', fontWeight: 800, textTransform: 'uppercase' }}>
              {attempt?.status === 'COUNTDOWN' ? 'Đếm ngược mở bàn' : 'Đồng hồ lượt hiện tại'}
            </div>
            <strong
              className="tabular-nums"
              style={{
                fontSize: '2rem',
                color: 'var(--text-gold)',
                lineHeight: 1.15,
              }}
            >
              {formatCountdownClock(remainingMs)}
            </strong>
          </div>

          <div className="arcade-card--subtle">
            <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', fontWeight: 800, textTransform: 'uppercase' }}>
              {snapshot.status === 'LOBBY' ? 'SỐ NGƯỜI' : 'Đang thi đấu'}
            </div>
            <strong className="tabular-nums" style={{ fontSize: '1.85rem', color: 'var(--text-cyan)' }}>
              {snapshot.status === 'LOBBY'
                ? `${formatNumberVi(overview.registeredCount)} / ${formatNumberVi(snapshot.capacity)}`
                : formatNumberVi(overview.competingCount)}
            </strong>
          </div>

          <div className="arcade-card--subtle">
            <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', fontWeight: 800, textTransform: 'uppercase' }}>
              Đã hoàn thành / Suất
            </div>
            <strong className="tabular-nums" style={{ fontSize: '1.85rem', color: 'var(--text-emerald)' }}>
              {formatNumberVi(overview.finishedCount)} /{' '}
              {attempt ? formatNumberVi(attempt.effectiveSlots) : '—'}
            </strong>
          </div>
        </div>
      </section>

      <div className="play-layout">
        {/* CỘT TRÁI: BẢNG NÚT ĐIỀU HÀNH + TÌM KIẾM PHÂN TRANG */}
        <div style={{ display: 'grid', gap: '20px' }}>
          {/* BẢNG LỆNH ĐIỀU HÀNH THEO TRẠNG THÁI M0 */}
          <section className="arcade-card" aria-labelledby="host-controls-heading">
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '12px',
                marginBottom: '16px',
                flexWrap: 'wrap',
              }}
            >
              <h2 id="host-controls-heading" style={{ fontSize: '1.25rem' }}>
                Bảng lệnh điều hành trực tiếp
              </h2>
              <Button
                variant="ghost"
                size="sm"
                onClick={onOpenHistoryTab}
                leftIcon={<ArcadeIcon name="history" size={16} />}
              >
                Xem lại các lượt
              </Button>
            </div>

            {/* 1. KHI Ở PHÒNG CHỜ (LOBBY) */}
            {snapshot.status === 'LOBBY' ? (
              <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
                <Button
                  variant="primary"
                  size="lg"
                  disabled={overview.registeredCount < 2}
                  disabledReason="Cần tối thiểu 2 người tham gia trong phòng chờ để bắt đầu"
                  onClick={onStartTournament}
                  leftIcon={<ArcadeIcon name="play" size={20} />}
                >
                  Bắt đầu Vòng 1 & Khóa đăng ký
                </Button>
              </div>
            ) : null}

            {/* 2. KHI LƯỢT ĐANG CHẠY HOẶC ĐẾM NGƯỢC */}
            {snapshot.status === 'IN_PROGRESS' && !isRoundClosed && !isInterrupted ? (
              <div style={{ display: 'grid', gap: '16px' }}>
                <div>
                  <div style={{ fontSize: '0.84rem', fontWeight: 800, color: 'var(--text-muted)', marginBottom: '8px' }}>
                    ĐIỀU CHỈNH THỜI HẠN TRỰC TIẾP
                  </div>
                  <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                    <Button
                      variant="secondary"
                      size="sm"
                      disabled={!isRunning}
                      disabledReason="Chờ hết đếm ngược mở bàn"
                      onClick={() => onAdjustTime(15_000)}
                    >
                      +15 giây
                    </Button>
                    <Button
                      variant="secondary"
                      size="sm"
                      disabled={!isRunning}
                      onClick={() => onAdjustTime(30_000)}
                    >
                      +30 giây
                    </Button>
                    <Button
                      variant="secondary"
                      size="sm"
                      disabled={!isRunning}
                      onClick={() => onAdjustTime(60_000)}
                    >
                      +60 giây
                    </Button>
                    <Button
                      variant="surface"
                      size="sm"
                      disabled={!isRunning || remainingMs <= 12_000}
                      disabledReason={isRunning && remainingMs <= 12_000 ? 'Không giảm về mốc quá sát/quá khứ' : undefined}
                      onClick={() => onAdjustTime(-10_000)}
                    >
                      −10 giây
                    </Button>
                    <Button
                      variant="surface"
                      size="sm"
                      disabled={!isRunning || remainingMs <= 32_000}
                      disabledReason={isRunning && remainingMs <= 32_000 ? 'Cần còn > 32 giây để giảm 30s' : undefined}
                      onClick={() => onAdjustTime(-30_000)}
                    >
                      −30 giây
                    </Button>
                  </div>
                </div>

                <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', alignItems: 'flex-start' }}>
                  <Button
                    variant="primary"
                    disabled={!canCloseRound}
                    disabledReason={closeDisabledReason}
                    onClick={onCloseRound}
                    leftIcon={<ArcadeIcon name="check" size={18} />}
                  >
                    Chốt vòng ngay
                  </Button>
                </div>
              </div>
            ) : null}

            {/* 4. KHI VÒNG ĐÃ CHỐT (CLOSED) */}
            {isRoundClosed ? (
              <div style={{ display: 'grid', gap: '14px' }}>
                {isFinalZeroWinner ? (
                  <>
                    <div className="status-banner status-banner--amber">
                      <ArcadeIcon name="alert" size={20} />
                      <span>
                        Chung kết đã hết giờ nhưng chưa có người hoàn thành. Bạn có thể mở lượt thi lại với màn khác
                        cùng mức độ khó hoặc kết thúc giải không có Quán quân.
                      </span>
                    </div>
                    <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
                      <Button
                        variant="primary"
                        onClick={onRetryRound}
                        leftIcon={<ArcadeIcon name="refresh" size={18} />}
                      >
                        Thi lại Chung kết với đề mới
                      </Button>
                      <Button
                        variant="danger"
                        onClick={() =>
                          onEndTournament('Chung kết kết thúc không có người chơi hoàn thành hợp lệ.')
                        }
                      >
                        Kết thúc không có Quán quân
                      </Button>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="status-banner status-banner--emerald">
                      <ArcadeIcon name="check" size={20} />
                      <span>
                        Đã chốt Vòng {attempt?.roundNumber}: {attempt?.finishedCount} người hoàn thành hợp lệ. Sẵn sàng
                        chuyển sang vòng kế tiếp!
                      </span>
                    </div>
                    <div>
                      <Button
                        variant="primary"
                        size="lg"
                        disabled={!isFinalRound && (attempt?.finishedCount ?? 0) < 2 && (attempt?.roundNumber ?? 1) + 1 < snapshot.rounds.length}
                        disabledReason="Vòng loại kế tiếp cần ít nhất 2 người đủ điều kiện"
                        onClick={onNextRound}
                        leftIcon={<ArcadeIcon name="arrow-right" size={20} />}
                      >
                        Mở Vòng {(attempt?.roundNumber ?? 0) + 1} / {snapshot.rounds.length}
                      </Button>
                    </div>
                  </>
                )}
              </div>
            ) : null}

            {/* 5. KHI GIÁN ĐOẠN HỆ THỐNG (INTERRUPTED) */}
            {isInterrupted ? (
              <div style={{ display: 'grid', gap: '14px' }}>
                <div className="status-banner status-banner--coral">
                  <ArcadeIcon name="alert" size={22} />
                  <span>
                    Lượt hiện tại được đánh dấu gián đoạn hệ thống. Kết quả các vòng đã chốt được bảo toàn. Bấm bên
                    dưới để mở lượt thi lại trên màn khác cùng độ khó cho đúng danh sách đầu lượt.
                  </span>
                </div>
                <div>
                  <Button
                    variant="primary"
                    onClick={onRetryRound}
                    leftIcon={<ArcadeIcon name="refresh" size={18} />}
                  >
                    Mở lượt thi lại (Màn khác cùng mức)
                  </Button>
                </div>
              </div>
            ) : null}

            {/* 6. KHI GIẢI ĐÃ KẾT THÚC (ENDED) */}
            {snapshot.status === 'ENDED' ? (
              <div style={{ display: 'grid', gap: '14px' }}>
                <div className="status-banner status-banner--emerald">
                  <ArcadeIcon name="trophy" size={20} />
                  <span>
                    Giải đấu đã kết thúc.{' '}
                    {snapshot.champion
                      ? `Quán quân: ${snapshot.champion.displayName} (#${snapshot.champion.participantId}).`
                      : snapshot.endedNote}
                  </span>
                </div>
                <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                  <Button
                    variant="primary"
                    onClick={onCreateNewDraft}
                    leftIcon={<ArcadeIcon name="plus" size={18} />}
                  >
                    Tạo giải mới
                  </Button>
                  <Button
                    variant="secondary"
                    onClick={onOpenHistoryTab}
                    leftIcon={<ArcadeIcon name="history" size={18} />}
                  >
                    Đối chiếu kết quả & lịch sử
                  </Button>
                </div>
              </div>
            ) : (
              /* NÚT KẾT THÚC GIẢI SỚM CÓ HỘP XÁC NHẬN */
              <div
                style={{
                  marginTop: '18px',
                  paddingTop: '14px',
                  borderTop: '1px solid var(--border-subtle)',
                  display: 'flex',
                  justifyContent: 'flex-end',
                  alignItems: 'center',
                }}
              >
                <Button
                  variant="danger"
                  size="sm"
                  onClick={() => setEndConfirmOpen(true)}
                  leftIcon={<ArcadeIcon name="alert" size={16} />}
                >
                  Kết thúc giải sớm…
                </Button>
              </div>
            )}
          </section>

          {/* TRA CỨU NGƯỜI CHƠI TOÀN PHÒNG (TÌM THEO TÊN HOẶC ID + PHÂN TRANG) */}
          <section className="arcade-card" aria-labelledby="host-participants-heading">
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '12px',
                marginBottom: '14px',
                flexWrap: 'wrap',
              }}
            >
              <h2 id="host-participants-heading" style={{ fontSize: '1.2rem' }}>
                Tra cứu người chơi ({formatNumberVi(participantPage.total)})
              </h2>
              <span className={participantPage.isFinalized ? 'badge badge--emerald' : 'badge badge--cyan'}>
                {participantPage.isFinalized ? 'Kết quả đã chốt' : 'Dữ liệu trực tiếp'}
              </span>
            </div>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
                gap: '12px',
                marginBottom: '16px',
              }}
            >
              <div className="form-field">
                <label className="form-label" htmlFor="host-player-search">
                  Tìm theo tên hoặc mã ID
                </label>
                <input
                  id="host-player-search"
                  type="search"
                  placeholder="VD: Minh hoặc P0001"
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setPage(1);
                  }}
                  className="form-input"
                />
              </div>

              <div className="form-field">
                <label className="form-label" htmlFor="host-player-filter">
                  Lọc trạng thái
                </label>
                <select
                  id="host-player-filter"
                  value={filter}
                  onChange={(e) => {
                    setFilter(e.target.value as typeof filter);
                    setPage(1);
                  }}
                  className="form-select"
                >
                  <option value="ALL">Tất cả người tham gia</option>
                  <option value="FINISHED">Đã hoàn thành lượt này</option>
                  <option value="PLAYING">Đang thi chưa xong</option>
                  <option value="QUALIFIED">Đạt suất đi tiếp</option>
                  <option value="DISCONNECTED">Đang mất kết nối</option>
                </select>
              </div>
            </div>

            {participantPage.items.length === 0 ? (
              <div className="arcade-card--subtle" style={{ textAlign: 'center', color: 'var(--text-muted)' }}>
                Không tìm thấy người chơi phù hợp với từ khóa hoặc bộ lọc.
              </div>
            ) : (
              <div className="data-table-wrap">
                <table className="data-table data-table--responsive">
                  <thead>
                    <tr>
                      <th>Hạng</th>
                      <th>Người chơi</th>
                      <th>Kết nối</th>
                      <th>Tiến độ / Thời gian</th>
                      <th>Trạng thái</th>
                    </tr>
                  </thead>
                  <tbody>
                    {participantPage.items.map((row) => (
                      <tr key={row.participantId}>
                        <td data-label="Hạng" className="tabular-nums">
                          <strong>{row.rank ? `#${row.rank}` : '—'}</strong>
                        </td>
                        <td data-label="Người chơi">
                          <div>
                            <div style={{ fontWeight: 800 }}>{row.displayName}</div>
                            <div className="tabular-nums" style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                              #{row.participantId}
                            </div>
                          </div>
                        </td>
                        <td data-label="Kết nối">
                          <span
                            className={
                              row.connectionStatus === 'CONNECTED' ? 'badge badge--emerald' : 'badge badge--coral'
                            }
                          >
                            {row.connectionStatus === 'CONNECTED' ? 'Trực tuyến' : 'Mất mạng'}
                          </span>
                        </td>
                        <td data-label="Tiến độ / Giờ" className="tabular-nums">
                          {row.elapsedMs !== null ? (
                            <strong>{formatElapsedVi(row.elapsedMs)}</strong>
                          ) : (
                            <span style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
                              {row.progressSummary}
                            </span>
                          )}
                        </td>
                        <td data-label="Trạng thái">
                          {row.qualified === true ? (
                            <span className="badge badge--emerald">Đi tiếp</span>
                          ) : row.qualified === false ? (
                            <span className="badge badge--coral">Dừng bước</span>
                          ) : row.resultStatus === 'FINISHED' ? (
                            <span className="badge badge--yellow">Đã xong (Tạm)</span>
                          ) : row.resultStatus === 'WAITING' ? (
                            <span className="badge badge--cyan">Phòng chờ</span>
                          ) : (
                            <span className="badge badge--violet">Đang thi</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {/* ĐIỀU HƯỚNG PHÂN TRANG */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '10px',
                marginTop: '14px',
                flexWrap: 'wrap',
              }}
            >
              <span className="tabular-nums" style={{ fontSize: '0.88rem', color: 'var(--text-muted)' }}>
                Trang {participantPage.page} / {participantPage.totalPages}
              </span>
              <div style={{ display: 'flex', gap: '8px' }}>
                <Button
                  variant="surface"
                  size="sm"
                  disabled={participantPage.page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  Trang trước
                </Button>
                <Button
                  variant="surface"
                  size="sm"
                  disabled={participantPage.page >= participantPage.totalPages}
                  onClick={() => setPage((p) => Math.min(participantPage.totalPages, p + 1))}
                >
                  Trang sau
                </Button>
              </div>
            </div>
          </section>
        </div>

        {/* CỘT PHẢI: TOP 10 + NHẬT KÝ THAO TÁC HOST */}
        <div style={{ display: 'grid', gap: '20px' }}>
          <Leaderboard
            entries={leaderboard?.top10 ?? []}
            finishedCount={leaderboard?.finishedCount ?? overview.finishedCount}
            effectiveSlots={attempt?.effectiveSlots ?? 1}
            isFinalized={attempt?.status === 'CLOSED'}
          />

          <section className="arcade-card" aria-labelledby="host-log-heading">
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '12px' }}>
              <ArcadeIcon name="history" size={20} />
              <h2 id="host-log-heading" style={{ fontSize: '1.12rem' }}>
                Nhật ký thao tác Host
              </h2>
            </div>

            <div style={{ display: 'grid', gap: '10px', maxHeight: '340px', overflowY: 'auto' }}>
              {hostEvents.slice(0, 12).map((ev) => (
                <div key={ev.commandId} className="arcade-card--subtle" style={{ padding: '10px 12px' }}>
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      gap: '8px',
                      fontSize: '0.78rem',
                      color: 'var(--text-muted)',
                      marginBottom: '4px',
                    }}
                  >
                    <span className="tabular-nums">{formatClockTimeVi(ev.createdAt)}</span>
                    <span className="tabular-nums">v{ev.roomVersion}</span>
                  </div>
                  <div style={{ fontSize: '0.9rem', fontWeight: 700 }}>{ev.summary}</div>
                  {ev.beforeValue || ev.afterValue ? (
                    <div style={{ fontSize: '0.78rem', color: 'var(--accent-cyan)', marginTop: '3px' }}>
                      {ev.beforeValue ?? '—'} → {ev.afterValue ?? '—'}
                    </div>
                  ) : null}
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>

      {/* HỘP XÁC NHẬN KẾT THÚC GIẢI SỚM */}
      <Modal
        open={endConfirmOpen}
        title="Xác nhận kết thúc giải sớm"
        onClose={() => setEndConfirmOpen(false)}
      >
        <div style={{ display: 'grid', gap: '16px' }}>
          <div className="status-banner status-banner--coral">
            <ArcadeIcon name="alert" size={22} />
            <span>
              Giải đấu sẽ chuyển ngay sang trạng thái <strong>Đã kết thúc (Kết thúc sớm)</strong> và{' '}
              <strong>không tự phong Quán quân</strong>. Kết quả các vòng đã chốt trước đó vẫn được lưu giữ.
            </span>
          </div>

          <div className="form-field">
            <label className="form-label" htmlFor="early-end-reason">
              Ghi chú lý do kết thúc sớm
            </label>
            <input
              id="early-end-reason"
              type="text"
              value={earlyEndReason}
              onChange={(e) => setEarlyEndReason(e.target.value)}
              className="form-input"
            />
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', flexWrap: 'wrap' }}>
            <Button variant="surface" onClick={() => setEndConfirmOpen(false)}>
              Hủy bỏ
            </Button>
            <Button
              variant="danger"
              onClick={() => {
                setEndConfirmOpen(false);
                onEndTournament(earlyEndReason);
              }}
            >
              Xác nhận Kết thúc sớm
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};
