import React, { useState } from 'react';
import type { DevScenarioId } from '../services/tournamentService';
import { ArcadeIcon } from './illustrations/ArcadeIcon';

interface DevPreviewDockProps {
  currentScreenLabel: string;
  canTogglePlayerNetwork: boolean;
  isDisconnected: boolean;
  canSimulateRoundActions: boolean;
  onSelectScenario: (scenario: DevScenarioId) => void;
  onToggleNetwork: () => void;
  onSimulateBotFinish: (count: number) => void;
  onExpireTimer: () => void;
  onSimulateInterrupt: () => void;
}

const SCENARIO_OPTIONS: Array<{ id: DevScenarioId; label: string }> = [
  { id: '1-landing', label: '1. Trang đầu & Tham gia giải' },
  { id: '2-lobby', label: '2. Phòng chờ (Lobby)' },
  { id: '3-countdown', label: '3. Chuẩn bị vòng (Countdown)' },
  { id: '4-running', label: '4. Đang thi (Lights Out)' },
  { id: '6-round-result-qualified', label: '5a. Kết quả vòng · Được đi tiếp' },
  { id: '6b-round-result-eliminated', label: '5b. Kết quả vòng · Dừng bước' },
  { id: '7-spectator-watch', label: '6. Chế độ theo dõi (Chỉ xem)' },
  { id: '8-tournament-champion', label: '7a. Kết quả giải · Có Quán quân' },
  { id: '8b-tournament-no-winner', label: '7b. Kết quả giải · Không Quán quân' },
  { id: '8c-tournament-early-end', label: '7c. Kết quả giải · Kết thúc sớm' },
  { id: '9-host-config', label: '8. Host · Cấu hình giải (Nháp)' },
  { id: '10-host-live', label: '9a. Host · Điều hành trực tiếp' },
  { id: '10b-host-interrupted', label: '9b. Host · Sự cố gián đoạn & Thi lại' },
  { id: '11-host-history', label: '10. Host · Xem lại kết quả & lịch sử' },
];

/**
 * Khu vực điều khiển mô phỏng dành riêng cho phát triển & nghiệm thu UI.
 * Tách biệt rõ với giao diện sản phẩm thật.
 */
export const DevPreviewDock: React.FC<DevPreviewDockProps> = ({
  currentScreenLabel,
  canTogglePlayerNetwork,
  isDisconnected,
  canSimulateRoundActions,
  onSelectScenario,
  onToggleNetwork,
  onSimulateBotFinish,
  onExpireTimer,
  onSimulateInterrupt,
}) => {
  const [expanded, setExpanded] = useState(false);
  const [selected, setSelected] = useState<DevScenarioId>('1-landing');

  return (
    <aside className="dev-preview-dock" aria-label="Khu vực điều khiển mô phỏng dành cho phát triển">
      <div className="dev-preview-dock__bar" style={{ flexWrap: 'nowrap' }}>
        <div
          className="hide-on-compact-mobile"
          style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}
        >
          <span
            style={{
              fontSize: '0.75rem',
              fontWeight: 900,
              textTransform: 'uppercase',
              letterSpacing: '0.06em',
              padding: '4px 10px',
              borderRadius: '999px',
              background: 'rgba(37, 226, 245, 0.18)',
              color: '#5ef0ff',
              border: '1px solid rgba(37, 226, 245, 0.45)',
            }}
          >
            Preview Dev · Mô phỏng M0
          </span>
          <span style={{ fontSize: '0.88rem', color: '#cfc9f2', fontWeight: 700 }}>
            Đang xem: <strong style={{ color: '#ffd23f' }}>{currentScreenLabel}</strong>
          </span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flex: '1 1 auto', justifyContent: 'flex-end', minWidth: 0 }}>
          <label htmlFor="dev-scenario-picker" style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden' }}>
            Chuyển nhanh màn hình kiểm thử
          </label>
          <select
            id="dev-scenario-picker"
            value={selected}
            onChange={(e) => {
              const next = e.target.value as DevScenarioId;
              setSelected(next);
              onSelectScenario(next);
            }}
            style={{
              minHeight: '44px',
              borderRadius: '12px',
              border: '1.5px solid rgba(196, 187, 255, 0.35)',
              background: '#1a153a',
              color: '#fff',
              padding: '6px 10px',
              fontWeight: 700,
              fontSize: '0.88rem',
              flex: '1 1 180px',
              maxWidth: '340px',
              minWidth: 0,
            }}
          >
            {SCENARIO_OPTIONS.map((opt) => (
              <option key={opt.id} value={opt.id}>
                {opt.label}
              </option>
            ))}
          </select>

          <button
            type="button"
            className="arcade-btn arcade-btn--surface arcade-btn--sm"
            aria-expanded={expanded}
            onClick={() => setExpanded((prev) => !prev)}
            style={{ background: '#262052', color: '#fff', flexShrink: 0 }}
          >
            <ArcadeIcon name="sliders" size={16} />
            <span className="hide-on-compact-mobile">{expanded ? 'Thu gọn' : 'Tác vụ mô phỏng'}</span>
            <span className="show-on-compact-mobile">{expanded ? 'Đóng' : 'Dev'}</span>
          </button>
        </div>
      </div>

      {expanded ? (
        <div className="dev-preview-dock__panel">
          <p style={{ fontSize: '0.84rem', color: '#bdb6e8' }}>
            Các nút dưới đây giả lập sự kiện từ máy chủ trên cùng trạng thái phòng đang chạy (giữ nguyên bàn chơi và
            thời gian đã trôi qua):
          </p>
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            <button
              type="button"
              className="arcade-btn arcade-btn--surface arcade-btn--sm"
              disabled={!canTogglePlayerNetwork}
              onClick={onToggleNetwork}
              style={{ background: '#262052', color: '#fff' }}
            >
              {isDisconnected ? 'Khôi phục mạng người chơi' : 'Giả lập rớt mạng người chơi'}
            </button>

            <button
              type="button"
              className="arcade-btn arcade-btn--surface arcade-btn--sm"
              disabled={!canSimulateRoundActions}
              onClick={() => onSimulateBotFinish(1)}
              style={{ background: '#262052', color: '#fff' }}
            >
              +1 Bot hoàn thành bàn
            </button>

            <button
              type="button"
              className="arcade-btn arcade-btn--surface arcade-btn--sm"
              disabled={!canSimulateRoundActions}
              onClick={() => onSimulateBotFinish(3)}
              style={{ background: '#262052', color: '#fff' }}
            >
              +3 Bot hoàn thành bàn
            </button>

            <button
              type="button"
              className="arcade-btn arcade-btn--surface arcade-btn--sm"
              disabled={!canSimulateRoundActions}
              onClick={onExpireTimer}
              style={{ background: '#262052', color: '#fff' }}
            >
              Tua hết đồng hồ hiện tại
            </button>

            <button
              type="button"
              className="arcade-btn arcade-btn--surface arcade-btn--sm"
              disabled={!canSimulateRoundActions}
              onClick={onSimulateInterrupt}
              style={{ background: '#262052', color: '#fff' }}
            >
              Giả lập sự cố gián đoạn
            </button>
          </div>
        </div>
      ) : null}
    </aside>
  );
};
