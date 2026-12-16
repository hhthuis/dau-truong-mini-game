import { useResultsPage } from '../../hooks/useResultsPage';
import React, { useEffect, useState } from 'react';
import { getGameInfo } from '@game/game-rules';
import type {
  AttemptArchiveRecord,
  PaginatedResultsResponse,
} from '@game/protocol';
import { ArcadeIcon } from '../../components/illustrations/ArcadeIcon';
import { Button } from '../../components/ui/Button';
import {
  formatClockTimeVi,
  formatElapsedVi,
  formatNumberVi,
  getDifficultyBadgeClass,
  getDifficultyLabel,
} from '../../utils/format';

interface HostHistoryScreenProps {
  archives: AttemptArchiveRecord[];
  queryArchiveResults: (params: {
    attemptId: string;
    search: string;
    onlyQualified: boolean;
    page: number;
    pageSize: number;
  }) => PaginatedResultsResponse | Promise<PaginatedResultsResponse>;
  onBackToLive: () => void;
}

export const HostHistoryScreen: React.FC<HostHistoryScreenProps> = ({
  archives,
  queryArchiveResults,
  onBackToLive,
}) => {
  const [selectedAttemptId, setSelectedAttemptId] = useState<string>(
    archives[0]?.attempt.attemptId ?? '',
  );
  const [search, setSearch] = useState('');
  const [onlyQualified, setOnlyQualified] = useState(false);
  const [page, setPage] = useState(1);

  useEffect(() => {
    if (!archives.some((a) => a.attempt.attemptId === selectedAttemptId)) {
      setSelectedAttemptId(archives[0]?.attempt.attemptId ?? '');
      setPage(1);
    }
  }, [archives, selectedAttemptId]);

  const currentArchive =
    archives.find((a) => a.attempt.attemptId === selectedAttemptId) ??
    archives[0] ??
    null;

  const { data: resultsPage, error: queryError } = useResultsPage(
    () =>
      currentArchive
        ? queryArchiveResults({
            attemptId: currentArchive.attempt.attemptId,
            search,
            onlyQualified,
            page,
            pageSize: 10,
          })
        : {
            items: [],
            total: 0,
            page: 1,
            pageSize: 10,
            totalPages: 1,
            isFinalized: false,
          },
    JSON.stringify([
      selectedAttemptId,
      search,
      onlyQualified,
      page,
      archives.map((a) => [a.attempt.attemptId, a.isFinalized]),
    ]),
  );

  if (!currentArchive) {
    return (
      <section
        className="arcade-card"
        style={{ textAlign: 'center', display: 'grid', gap: '14px' }}
      >
        <h1 style={{ fontSize: '1.5rem' }}>
          Xem lại kết quả & lịch sử lượt thi
        </h1>
        <p style={{ color: 'var(--text-muted)' }}>
          Chưa có lượt thi nào được khởi tạo. Hãy mở phòng và bắt đầu Vòng 1 từ
          bảng điều hành.
        </p>
        <div>
          <Button variant="secondary" onClick={onBackToLive}>
            Quay lại bảng điều hành
          </Button>
        </div>
      </section>
    );
  }

  const attempt = currentArchive.attempt;
  const game = getGameInfo(attempt.gameKey);

  const isVoidedOrInterrupted =
    attempt.status === 'VOIDED' || attempt.status === 'INTERRUPTED';

  return (
    <div style={{ display: 'grid', gap: '20px' }}>
      {queryError ? <p role="alert">{queryError}</p> : null}
      {/* THANH CHỌN VÒNG & LƯỢT THI + PHÂN BIỆT DỮ LIỆU ĐÃ CHỐT VỚI DỮ LIỆU TẠM */}
      <section className="arcade-card arcade-card--elevated">
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '14px',
            flexWrap: 'wrap',
            marginBottom: '16px',
          }}
        >
          <div>
            <div
              style={{
                display: 'flex',
                gap: '8px',
                flexWrap: 'wrap',
                marginBottom: '6px',
              }}
            >
              {currentArchive.isFinalized ? (
                <span className="badge badge--emerald">
                  <ArcadeIcon name="check" size={14} />
                  <span>Kết quả đã chốt chính thức (CLOSED)</span>
                </span>
              ) : isVoidedOrInterrupted ? (
                <span className="badge badge--coral">
                  <ArcadeIcon name="alert" size={14} />
                  <span>
                    Lượt gián đoạn / Đã hủy để thi lại ({attempt.status})
                  </span>
                </span>
              ) : (
                <span className="badge badge--amber">
                  <ArcadeIcon name="clock" size={14} />
                  <span>Dữ liệu tạm · Lượt chưa chốt ({attempt.status})</span>
                </span>
              )}
            </div>
            <h1 style={{ fontSize: '1.65rem' }}>
              Đối chiếu kết quả & lịch sử điều hành
            </h1>
          </div>

          <Button
            variant="surface"
            size="sm"
            onClick={onBackToLive}
            leftIcon={<ArcadeIcon name="arrow-left" size={16} />}
          >
            Về điều hành trực tiếp
          </Button>
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
            gap: '14px',
            alignItems: 'end',
          }}
        >
          <div className="form-field">
            <label className="form-label" htmlFor="history-attempt-select">
              Chọn vòng và lượt thi
            </label>
            <select
              id="history-attempt-select"
              value={attempt.attemptId}
              onChange={(e) => {
                setSelectedAttemptId(e.target.value);
                setPage(1);
              }}
              className="form-select"
            >
              {archives.map((item) => {
                const g = getGameInfo(item.attempt.gameKey);
                const tag = item.isFinalized
                  ? 'Đã chốt'
                  : item.attempt.status === 'VOIDED' ||
                      item.attempt.status === 'INTERRUPTED'
                    ? 'Hủy/Thi lại'
                    : 'Dữ liệu tạm';
                return (
                  <option
                    key={item.attempt.attemptId}
                    value={item.attempt.attemptId}
                  >
                    Vòng {item.attempt.roundNumber} · Lượt #
                    {item.attempt.attemptNo} · {g.name} ({tag})
                  </option>
                );
              })}
            </select>
          </div>

          <div className="form-field">
            <label className="form-label" htmlFor="history-search">
              Tìm người chơi trong lượt này
            </label>
            <input
              id="history-search"
              type="search"
              placeholder="Tên hoặc mã #P0001"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              className="form-input"
            />
          </div>

          <label
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '8px',
              minHeight: '50px',
              cursor: 'pointer',
              fontWeight: 800,
            }}
          >
            <input
              type="checkbox"
              checked={onlyQualified}
              onChange={(e) => {
                setOnlyQualified(e.target.checked);
                setPage(1);
              }}
              style={{ width: '18px', height: '18px' }}
            />
            <span>Chỉ xem danh sách đi tiếp</span>
          </label>
        </div>

        {/* THÔNG TIN TÓM TẮT CỦA LƯỢT ĐANG XEM */}
        <div
          style={{
            display: 'flex',
            gap: '10px',
            flexWrap: 'wrap',
            marginTop: '14px',
            paddingTop: '12px',
            borderTop: '1px solid var(--border-subtle)',
          }}
        >
          <span className="badge badge--violet">Game: {game.name}</span>
          {attempt.gameKey !== 'mahjong' && attempt.gameKey !== 'tangram' && attempt.gameKey !== 'flappy-bird' && attempt.gameKey !== 'sumo-bumpers' && <span className={getDifficultyBadgeClass(attempt.difficulty)}>
            {getDifficultyLabel(attempt.difficulty, attempt.gameKey, attempt.levelRef)}
          </span>}
          <span className="badge badge--cyan tabular-nums">
            Màn: {attempt.levelRef}
          </span>
          <span className="badge badge--yellow tabular-nums">
            Hoàn thành: {formatNumberVi(attempt.finishedCount)} /{' '}
            {formatNumberVi(attempt.eligibleCount)} người thi
          </span>
          <span className="badge badge--emerald tabular-nums">
            Suất thực tế: {formatNumberVi(attempt.effectiveSlots)}
          </span>
        </div>
      </section>

      <div className="play-layout">
        {/* BẢNG THỨ HẠNG, THỜI GIAN & DANH SÁCH ĐI TIẾP */}
        <section
          className="arcade-card"
          aria-labelledby="archive-results-heading"
        >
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
            <h2 id="archive-results-heading" style={{ fontSize: '1.2rem' }}>
              Bảng kết quả Vòng {attempt.roundNumber} · Lượt #
              {attempt.attemptNo}
            </h2>
            <span
              className="tabular-nums"
              style={{ fontSize: '0.88rem', color: 'var(--text-muted)' }}
            >
              {formatNumberVi(resultsPage.total)} bản ghi
            </span>
          </div>

          {resultsPage.items.length === 0 ? (
            <div
              className="arcade-card--subtle"
              style={{ textAlign: 'center', color: 'var(--text-muted)' }}
            >
              Không có bản ghi kết quả nào khớp điều kiện lọc.
            </div>
          ) : (
            <div className="data-table-wrap">
              <table className="data-table data-table--responsive">
                <thead>
                  <tr>
                    <th>Hạng</th>
                    <th>Người chơi</th>
                    <th>Thời gian</th>
                    <th>Kết quả xét suất</th>
                  </tr>
                </thead>
                <tbody>
                  {resultsPage.items.map((row) => (
                    <tr key={row.participantId}>
                      <td data-label="Hạng" className="tabular-nums">
                        <strong>{row.rank ? `#${row.rank}` : '—'}</strong>
                      </td>
                      <td data-label="Người chơi">
                        <div>
                          <div style={{ fontWeight: 800 }}>
                            {row.displayName}
                          </div>
                          <div
                            className="tabular-nums"
                            style={{
                              fontSize: '0.78rem',
                              color: 'var(--text-muted)',
                            }}
                          >
                            #{row.participantId}
                          </div>
                        </div>
                      </td>
                      <td data-label="Thời gian" className="tabular-nums">
                        {row.elapsedMs !== null ? (
                          <strong>{formatElapsedVi(row.elapsedMs)}</strong>
                        ) : (
                          <span style={{ color: 'var(--text-muted)' }}>
                            Chưa hoàn thành
                          </span>
                        )}
                      </td>
                      <td data-label="Kết quả">
                        {!currentArchive.isFinalized ? (
                          <span className="badge badge--amber">
                            Tạm tính (Chưa chốt)
                          </span>
                        ) : row.qualified ? (
                          <span className="badge badge--emerald">Đi tiếp</span>
                        ) : (
                          <span className="badge badge--coral">Dừng bước</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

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
            <span
              className="tabular-nums"
              style={{ fontSize: '0.88rem', color: 'var(--text-muted)' }}
            >
              Trang {resultsPage.page} / {resultsPage.totalPages}
            </span>
            <div style={{ display: 'flex', gap: '8px' }}>
              <Button
                variant="surface"
                size="sm"
                disabled={resultsPage.page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                Trang trước
              </Button>
              <Button
                variant="surface"
                size="sm"
                disabled={resultsPage.page >= resultsPage.totalPages}
                onClick={() =>
                  setPage((p) => Math.min(resultsPage.totalPages, p + 1))
                }
              >
                Trang sau
              </Button>
            </div>
          </div>
        </section>

        {/* LỊCH SỬ CHỈNH GIỜ, CHỐT VÀ THI LẠI CỦA LƯỢT */}
        <aside className="arcade-card" aria-labelledby="attempt-events-heading">
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              marginBottom: '12px',
            }}
          >
            <ArcadeIcon name="history" size={20} />
            <h2 id="attempt-events-heading" style={{ fontSize: '1.12rem' }}>
              Lịch sử lệnh của lượt này
            </h2>
          </div>

          {currentArchive.events.length === 0 ? (
            <p style={{ color: 'var(--text-muted)', fontSize: '0.92rem' }}>
              Chưa có thao tác chỉnh giờ, chốt hoặc thi lại được ghi nhận riêng
              cho mã lượt {attempt.attemptId}.
            </p>
          ) : (
            <div style={{ display: 'grid', gap: '10px' }}>
              {currentArchive.events.map((ev) => (
                <div
                  key={ev.commandId}
                  className="arcade-card--subtle"
                  style={{ padding: '10px 12px' }}
                >
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      fontSize: '0.78rem',
                      color: 'var(--text-muted)',
                      marginBottom: '3px',
                    }}
                  >
                    <span className="tabular-nums">
                      {formatClockTimeVi(ev.createdAt)}
                    </span>
                    <span>{ev.eventType}</span>
                  </div>
                  <div style={{ fontSize: '0.9rem', fontWeight: 700 }}>
                    {ev.summary}
                  </div>
                  {ev.beforeValue || ev.afterValue ? (
                    <div
                      style={{
                        fontSize: '0.78rem',
                        color: 'var(--accent-cyan)',
                        marginTop: '3px',
                      }}
                    >
                      {ev.beforeValue ?? '—'} → {ev.afterValue ?? '—'}
                    </div>
                  ) : null}
                </div>
              ))}
            </div>
          )}
        </aside>
      </div>
    </div>
  );
};
