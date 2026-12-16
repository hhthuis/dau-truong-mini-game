import React, { useMemo, useState } from 'react';
import {
  GAME_SELECTION_CATALOG,
  buildFiveRoundTemplate,
  buildSevenRoundTemplate,
  buildTwoRoundTemplate,
  getDefaultLevelForDifficulty,
  getGameInfo,
  validateTournamentConfig,
  FLOW_SIZES,
  flowLevelOptions,
  flowRef,
  parseFlowRef,
  DEFAULT_SCHULTE_OPTIONS,
} from '@game/game-rules';
import type {
  Difficulty,
  GameKey,
  RoomSnapshot,
  RoundConfig,
} from '@game/protocol';
import { ArcadeIcon } from '../../components/illustrations/ArcadeIcon';
import { Button } from '../../components/ui/Button';
import { DifficultySelect } from '../../components/ui/DifficultySelect';
import { Modal } from '../../components/ui/Modal';
import { formatNumberVi } from '../../utils/format';

interface HostConfigScreenProps {
  liveMode?: boolean;
  snapshot: RoomSnapshot;
  onSaveDraft: (input: {
    name: string;
    capacity: number;
    rounds: RoundConfig[];
  }) => Promise<{
    ok: boolean;
    fieldErrors?: Record<string, string>;
    message?: string;
  }>;
  onOpenLobby: (input: {
    name: string;
    capacity: number;
    rounds: RoundConfig[];
  }) => Promise<{
    ok: boolean;
    fieldErrors?: Record<string, string>;
    message?: string;
  }>;
  onStartNewDraft: (template: '2-rounds' | '5-rounds' | '7-rounds') => Promise<boolean>;
  onGoToLiveControl: () => void;
}

export const HostConfigScreen: React.FC<HostConfigScreenProps> = ({
  liveMode = false,
  snapshot,
  onSaveDraft,
  onOpenLobby,
  onStartNewDraft,
  onGoToLiveControl,
}) => {
  const isLocked = snapshot.status !== 'DRAFT';

  const [name, setName] = useState(snapshot.tournamentName);
  const [capacity, setCapacity] = useState<number>(snapshot.capacity);
  const [rounds, setRounds] = useState<RoundConfig[]>(() =>
    snapshot.rounds.map((r) => ({ ...r })),
  );
  const [submittedOnce, setSubmittedOnce] = useState(false);
  const [confirmOpenModal, setConfirmOpenModal] = useState(false);
  const [newDraftBusy, setNewDraftBusy] = useState(false);

  const liveValidation = useMemo(
    () => validateTournamentConfig({ name, capacity, rounds }),
    [name, capacity, rounds],
  );
  const errors = submittedOnce ? liveValidation.fieldErrors : {};

  const applyTemplate = (kind: '2-rounds' | '5-rounds' | '7-rounds') => {
    if (isLocked) return;
    const safeCap =
      kind === '2-rounds' ? Math.min(capacity || 12, 3000) : capacity || 3000;
    const nextRounds =
      kind === '2-rounds'
        ? buildTwoRoundTemplate(safeCap)
        : kind === '5-rounds'
          ? buildFiveRoundTemplate(safeCap)
          : buildSevenRoundTemplate(safeCap);
    setRounds(nextRounds);
  };

  const updateRound = (index: number, patch: Partial<RoundConfig>) => {
    if (isLocked) return;
    setRounds((prev) =>
      prev.map((r, idx) => {
        if (idx !== index) return r;
        const merged = { ...r, ...patch };
        return merged;
      }),
    );
  };

  const handleGameChange = (index: number, gameKey: GameKey) => {
    const cur = rounds[index];
    const difficulty = (gameKey === 'mahjong' || gameKey === 'tangram' || gameKey === 'flappy-bird' || gameKey === 'sumo-bumpers') ? 'medium' : cur.difficulty;
    const lvl = getDefaultLevelForDifficulty(gameKey, difficulty);
    const info = getGameInfo(gameKey);
    updateRound(index, {
      gameKey,
      difficulty,
      levelRef: lvl.levelRef,
      durationMs: lvl.recommendedDurationSec * 1000,
      restartAllowed: info.defaultRestartAllowed,
      schulteOptions: gameKey === 'schulte' ? { ...DEFAULT_SCHULTE_OPTIONS } : undefined,
      flappyBirdOptions: gameKey === 'flappy-bird' ? { targetScore: cur.flappyBirdOptions?.targetScore ?? 10 } : undefined,
    });
  };

  const handleDifficultyChange = (index: number, difficulty: Difficulty) => {
    const cur = rounds[index];
    const lvl = getDefaultLevelForDifficulty(cur.gameKey, difficulty);
    updateRound(index, {
      difficulty,
      levelRef: cur.gameKey === 'mental-math'
        ? `mental-math-${cur.levelRef.replace('mental-math-', '')}`
        : lvl.levelRef,
      durationMs: lvl.recommendedDurationSec * 1000,
    });
  };

  const handleRoundCountChange = (targetCount: number) => {
    if (isLocked || targetCount < 1 || targetCount > 12) return;
    setRounds((prev) => {
      const copy = prev.map((r) => ({ ...r }));
      while (copy.length < targetCount) {
        const idx = copy.length;
        const game = liveMode
          ? GAME_SELECTION_CATALOG[idx % Math.min(5, GAME_SELECTION_CATALOG.length)]
          : GAME_SELECTION_CATALOG[idx % GAME_SELECTION_CATALOG.length];
        const lvl = getDefaultLevelForDifficulty(game.key, 'medium');
        copy.push({
          roundNumber: idx + 1,
          gameKey: game.key,
          difficulty: 'medium',
          levelRef: lvl.levelRef,
          durationMs: lvl.recommendedDurationSec * 1000,
          qualifyingSlots: 1,
          restartAllowed: game.defaultRestartAllowed,
          schulteOptions: game.key === 'schulte' ? { ...DEFAULT_SCHULTE_OPTIONS } : undefined,
          flappyBirdOptions: game.key === 'flappy-bird' ? { targetScore: 10 } : undefined,
        });
      }
      const sliced = copy.slice(0, targetCount);
      return sliced.map((r, idx) => {
        const isFinal = idx === sliced.length - 1;
        if (isFinal) {
          return { ...r, roundNumber: idx + 1, qualifyingSlots: 1 };
        }
        const prevMax = idx === 0 ? capacity : sliced[idx - 1].qualifyingSlots;
        const suggested =
          r.qualifyingSlots === 1
            ? Math.max(2, Math.floor(prevMax / 2))
            : r.qualifyingSlots;
        return {
          ...r,
          roundNumber: idx + 1,
          qualifyingSlots: Math.max(2, Math.min(prevMax, suggested)),
        };
      });
    });
  };

  const handleCapacityChange = (nextCapacity: number) => {
    setCapacity(nextCapacity);
    if (!Number.isInteger(nextCapacity) || nextCapacity < 2) return;
    setRounds((current) => {
      let maximum = nextCapacity;
      return current.map((round, index) => {
        if (index === current.length - 1) return round;
        const slots = Math.max(2, Math.min(maximum, round.qualifyingSlots));
        maximum = slots;
        return { ...round, qualifyingSlots: slots };
      });
    });
  };

  const moveRound = (index: number, direction: -1 | 1) => {
    if (isLocked) return;
    const target = index + direction;
    if (target < 0 || target >= rounds.length) return;
    setRounds((prev) => {
      const slotsBackup = prev.map((r) => r.qualifyingSlots);
      const copy = [...prev];
      const temp = copy[index];
      copy[index] = copy[target];
      copy[target] = temp;
      // Giữ phễu số suất hợp lệ khi đổi thứ tự game/màn giữa các vòng
      return copy.map((r, idx) => ({
        ...r,
        roundNumber: idx + 1,
        qualifyingSlots: slotsBackup[idx],
      }));
    });
  };

  // Tính phễu số người tối đa đi tiếp qua từng vòng để Host xem trước
  const funnelSteps = useMemo(() => {
    const list: Array<{ label: string; count: number; isFinal: boolean }> = [
      { label: 'Bắt đầu', count: Math.max(0, capacity || 0), isFinal: false },
    ];
    let currentMax = Math.max(0, capacity || 0);
    rounds.forEach((r, idx) => {
      const isFinal = idx === rounds.length - 1;
      currentMax = Math.min(currentMax, Math.max(0, r.qualifyingSlots || 0));
      list.push({
        label: isFinal ? `Vòng ${idx + 1} (Chung kết)` : `Sau Vòng ${idx + 1}`,
        count: currentMax,
        isFinal,
      });
    });
    return list;
  }, [capacity, rounds]);

  const handleRequestOpenLobby = () => {
    setSubmittedOnce(true);
    if (!liveValidation.valid) return;
    setConfirmOpenModal(true);
  };

  const handleConfirmOpenLobby = async () => {
    setConfirmOpenModal(false);
    const res = await onOpenLobby({ name, capacity, rounds });
    if (res.ok) {
      onGoToLiveControl();
    }
  };

  return (
    <div style={{ display: 'grid', gap: '20px' }}>
      {/* HEADER CẤU HÌNH GIẢI */}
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
          <div>
            {isLocked ? (
              <div
                style={{
                  display: 'flex',
                  gap: '8px',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  marginBottom: '6px',
                }}
              >
                <span className="badge badge--amber">
                  <ArcadeIcon name="lock" size={14} />
                  <span>Cấu hình đã khóa (Phòng đã mở)</span>
                </span>
              </div>
            ) : null}
            <h1 style={{ fontSize: 'clamp(1.5rem, 3vw, 2rem)' }}>
              Cấu hình giải đấu
            </h1>
          </div>

          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            {isLocked ? (
              <>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={onGoToLiveControl}
                  leftIcon={<ArcadeIcon name="play" size={16} />}
                >
                  Sang bảng điều hành
                </Button>
                <Button
                  variant="surface"
                  size="sm"
                  disabled={snapshot.status !== 'ENDED' || newDraftBusy}
                  disabledReason="Kết thúc giải đang mở trước khi tạo giải mới"
                  onClick={async () => {
                    setNewDraftBusy(true);
                    try { await onStartNewDraft('5-rounds'); }
                    finally { setNewDraftBusy(false); }
                  }}
                  leftIcon={<ArcadeIcon name="plus" size={16} />}
                >
                  Tạo bản nháp giải mới
                </Button>
              </>
            ) : (
              <>
                <Button
                  variant="surface"
                  size="sm"
                  onClick={() => applyTemplate('5-rounds')}
                >
                  5 vòng
                </Button>
                <Button
                  variant="surface"
                  size="sm"
                  onClick={() => applyTemplate('7-rounds')}
                >
                  7 vòng
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => applyTemplate('2-rounds')}
                >
                  Mẫu 2 vòng thử nhanh
                </Button>
              </>
            )}
          </div>
        </div>

        {/* THÔNG TIN CHUNG CỦA GIẢI */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))',
            gap: '16px',
          }}
        >
          <div className="form-field">
            <label className="form-label" htmlFor="cfg-tournament-name">
              Tên giải đấu
            </label>
            <input
              id="cfg-tournament-name"
              type="text"
              disabled={isLocked}
              maxLength={80}
              value={name}
              onChange={(e) => setName(e.target.value)}
              className={`form-input ${errors['name'] ? 'form-input--error' : ''}`.trim()}
            />
            {errors['name'] ? (
              <div className="form-error">{errors['name']}</div>
            ) : null}
          </div>

          <div className="form-field">
            <label className="form-label" htmlFor="cfg-capacity">
              Sức chứa tối đa (2 – 3.000)
            </label>
            <input
              id="cfg-capacity"
              type="number"
              min={2}
              max={3000}
              disabled={isLocked}
              value={capacity}
              onChange={(e) => handleCapacityChange(Number(e.target.value))}
              className={`form-input tabular-nums ${errors['capacity'] ? 'form-input--error' : ''}`.trim()}
            />
            {errors['capacity'] ? (
              <div className="form-error">{errors['capacity']}</div>
            ) : null}
          </div>

          <div className="form-field">
            <label className="form-label" htmlFor="cfg-round-count">
              Tổng số vòng (1 – 12 vòng)
            </label>
            <select
              id="cfg-round-count"
              disabled={isLocked}
              value={rounds.length}
              onChange={(e) => handleRoundCountChange(Number(e.target.value))}
              className="form-select tabular-nums"
            >
              {Array.from({ length: 12 }, (_, i) => i + 1).map((num) => (
                <option key={num} value={num}>
                  {num} vòng (
                  {num === 1
                    ? 'Chung kết trực tiếp'
                    : `${num - 1} vòng loại + 1 chung kết`}
                  )
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* XEM TRƯỚC PHỄU SỐ NGƯỜI TỐI ĐA ĐI TIẾP */}
        <div className="arcade-card--subtle" style={{ marginTop: '18px' }}>
          <div
            style={{
              fontSize: '0.84rem',
              fontWeight: 800,
              color: 'var(--text-muted)',
              marginBottom: '8px',
            }}
          >
            XEM TRƯỚC SỐ NGƯỜI TỐI ĐA QUA TỪNG VÒNG
          </div>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              flexWrap: 'wrap',
            }}
          >
            {funnelSteps.map((step, i) => (
              <React.Fragment key={step.label}>
                {i > 0 ? (
                  <span style={{ color: 'var(--text-muted)', fontWeight: 900 }}>
                    →
                  </span>
                ) : null}
                <span
                  className={`tabular-nums ${step.isFinal ? 'badge badge--yellow' : 'badge badge--cyan'}`}
                >
                  {step.label}:{' '}
                  {step.isFinal
                    ? `${formatNumberVi(step.count)} Quán quân`
                    : formatNumberVi(step.count)}
                </span>
              </React.Fragment>
            ))}
          </div>
        </div>
      </section>

      {/* DANH SÁCH CẤU HÌNH TỪNG VÒNG */}
      <section
        style={{ display: 'grid', gap: '14px' }}
        aria-label="Danh sách cấu hình các vòng"
      >
        {rounds.map((round, index) => {
          const isFinal = index === rounds.length - 1;
          const gameInfo = getGameInfo(round.gameKey);
          const slotErr = errors[`round.${index}.qualifyingSlots`];
          const durErr = errors[`round.${index}.durationMs`];

          return (
            <article
              key={index}
              className="arcade-card"
              style={{
                borderColor: isFinal ? 'var(--accent-yellow)' : undefined,
              }}
            >
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '12px',
                  flexWrap: 'wrap',
                  marginBottom: '14px',
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '10px',
                    flexWrap: 'wrap',
                  }}
                >
                  <span
                    className={`tabular-nums ${isFinal ? 'badge badge--yellow' : 'badge badge--violet'}`}
                  >
                    {isFinal
                      ? `Vòng ${index + 1} · Chung kết`
                      : `Vòng ${index + 1}`}
                  </span>
                  <strong style={{ fontSize: '1.15rem' }}>
                    {gameInfo.name}
                  </strong>
                </div>

                {!isLocked ? (
                  <div style={{ display: 'flex', gap: '6px' }}>
                    <Button
                      variant="surface"
                      size="sm"
                      disabled={index === 0}
                      onClick={() => moveRound(index, -1)}
                      aria-label={`Đưa vòng ${index + 1} lên trên`}
                      leftIcon={<ArcadeIcon name="arrow-up" size={15} />}
                    >
                      Lên
                    </Button>
                    <Button
                      variant="surface"
                      size="sm"
                      disabled={index === rounds.length - 1}
                      onClick={() => moveRound(index, 1)}
                      aria-label={`Đưa vòng ${index + 1} xuống dưới`}
                      leftIcon={<ArcadeIcon name="arrow-down" size={15} />}
                    >
                      Xuống
                    </Button>
                  </div>
                ) : null}
              </div>

              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(215px, 1fr))',
                  gap: '14px',
                  alignItems: 'start',
                }}
              >
                {/* CHỌN GAME */}
                <div className="form-field">
                  <label className="form-label" htmlFor={`round-${index}-game`}>
                    Game thi đấu
                  </label>
                  <select
                    id={`round-${index}-game`}
                    disabled={isLocked}
                    value={round.gameKey}
                    onChange={(e) =>
                      handleGameChange(index, e.target.value as GameKey)
                    }
                    className={`form-select ${errors[`round.${index}.gameKey`] ? 'form-input--error' : ''}`.trim()}
                  >
                    {GAME_SELECTION_CATALOG.map((g) => (
                      <option
                        key={g.key}
                        value={g.key}
                        disabled={liveMode && g.milestone === 'M5' && g.key !== 'mahjong' && g.key !== 'tangram' && g.key !== 'flow-connect' && g.key !== 'schulte' && g.key !== 'unspool' && g.key !== 'flappy-bird' && g.key !== 'twenty-four' && g.key !== 'mental-math'}
                      >
                        {g.name} (
                        {liveMode && g.milestone === 'M5' && g.key !== 'mahjong' && g.key !== 'tangram' && g.key !== 'flow-connect' && g.key !== 'schulte' && g.key !== 'unspool' && g.key !== 'flappy-bird' && g.key !== 'twenty-four' && g.key !== 'mental-math'
                          ? 'Đang tích hợp'
                          : g.categoryBadge}
                        )
                      </option>
                    ))}
                  </select>
                  {errors[`round.${index}.gameKey`] ? <div className="form-error">{errors[`round.${index}.gameKey`]}</div> : null}
                </div>

                {/* CHỌN ĐỘ KHÓ DỄ / VỪA / KHÓ */}
                {round.gameKey === 'flow-connect' && <div className="form-field">
                  <label className="form-label" htmlFor={`flow-size-${index}`}>Kích thước lưới</label>
                  <select id={`flow-size-${index}`} className="form-select" disabled={isLocked}
                    value={parseFlowRef(round.levelRef)?.size ?? 7}
                    onChange={(event) => {
                      const size = Number(event.target.value);
                      const currentMark = parseFlowRef(round.levelRef)?.mark ?? 3;
                      const mark = flowLevelOptions(size, currentMark).length ? currentMark : [1, 2, 3, 4, 5].find((candidate) => flowLevelOptions(size, candidate).length) ?? 1;
                      updateRound(index, { levelRef: flowRef(size, mark) });
                    }}>
                    {FLOW_SIZES.map((size) => <option key={size} value={size}>{size}×{size}</option>)}
                  </select>
                  <label className="form-label" htmlFor={`flow-mark-${index}`}>Mức độ 1–5</label>
                  <select id={`flow-mark-${index}`} className="form-select" disabled={isLocked}
                    value={parseFlowRef(round.levelRef)?.mark ?? 3}
                    onChange={(event) => updateRound(index, { levelRef: flowRef(parseFlowRef(round.levelRef)?.size ?? 7, Number(event.target.value)) })}>
                    {[1, 2, 3, 4, 5].map((mark) => {
                      const count = flowLevelOptions(parseFlowRef(round.levelRef)?.size ?? 7, mark).length;
                      return <option key={mark} value={mark} disabled={!count}>Mức {mark} · {count} đề</option>;
                    })}
                  </select>
                </div>}
                {round.gameKey === 'schulte' && <div className="form-field" style={{ gridColumn: '1 / -1' }}>
                  <span className="form-label">Schulte features (host only)</span>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: '8px' }}>
                    {([
                      ['shuffleNumbers', 'Shuffle Numbers'],
                      ['turnNumbers', 'Turn Numbers'],
                      ['spinNumbers', 'Spin Numbers'],
                      ['show69Dot', 'Show 69 Dot'],
                    ] as const).map(([key, label]) => (
                      <label key={key} className="schulte-feature">
                        <input
                          type="checkbox"
                          checked={(round.schulteOptions ?? DEFAULT_SCHULTE_OPTIONS)[key]}
                          disabled={isLocked}
                          onChange={(event) => updateRound(index, {
                            schulteOptions: {
                              ...(round.schulteOptions ?? DEFAULT_SCHULTE_OPTIONS),
                              [key]: event.target.checked,
                            },
                          })}
                        />
                        <span>{label}</span>
                      </label>
                    ))}
                  </div>
                </div>}
                {round.gameKey === 'mental-math' && <div className="form-field">
                  <label className="form-label" htmlFor={`mental-math-mode-${index}`}>Mode</label>
                  <select
                    id={`mental-math-mode-${index}`}
                    className="form-select"
                    disabled={isLocked}
                    value={round.levelRef.replace('mental-math-', '')}
                    onChange={(event) => updateRound(index, { levelRef: `mental-math-${event.target.value}` })}
                  >
                    <option value="addSub">Add &amp; Subtract</option>
                    <option value="mulDiv">Multiply &amp; Divide</option>
                    <option value="mixed">Mixed Challenge</option>
                  </select>
                </div>}
                {round.gameKey === 'flappy-bird' && <div className="form-field">
                  <label className="form-label" htmlFor={`flappy-target-${index}`}>Điểm mục tiêu</label>
                  <input
                    id={`flappy-target-${index}`}
                    type="number"
                    min={1}
                    max={999}
                    step={1}
                    disabled={isLocked}
                    value={round.flappyBirdOptions?.targetScore ?? 10}
                    onChange={(event) => updateRound(index, { flappyBirdOptions: { targetScore: Number(event.target.value) } })}
                    className={`form-input tabular-nums ${errors[`round.${index}.targetScore`] ? 'form-input--error' : ''}`.trim()}
                  />
                  {errors[`round.${index}.targetScore`] ? <div className="form-error">{errors[`round.${index}.targetScore`]}</div> : null}
                  <div className="form-help">Host nhập số ống cần vượt qua để thắng.</div>
                </div>}
                {round.gameKey === 'sumo-bumpers' && <div className="form-field"><span className="form-label">Luật Sumo</span><div className="form-help">Không có bot. Đạt 3 điểm được AN TOÀN và rời sân; những người còn lại tiếp tục đến khi đủ số suất host chọn. Tối đa 30 người.</div></div>}
                {round.gameKey !== 'mahjong' && round.gameKey !== 'tangram' && round.gameKey !== 'flow-connect' && round.gameKey !== 'flappy-bird' && round.gameKey !== 'sumo-bumpers' && <div className="form-field">
                  <span className="form-label">Mức độ khó</span>
                  <DifficultySelect
                    value={round.difficulty}
                    disabled={isLocked}
                    ariaLabel={`Độ khó vòng ${index + 1}`}
                    onChange={(d) => handleDifficultyChange(index, d)}
                  />
                </div>}

                {/* THỜI LƯỢNG GIÂY */}
                <div className="form-field">
                  <label
                    className="form-label"
                    htmlFor={`round-${index}-duration`}
                  >
                    Thời lượng (giây)
                  </label>
                  <input
                    id={`round-${index}-duration`}
                    type="number"
                    min={10}
                    max={3600}
                    step={5}
                    disabled={isLocked}
                    value={Math.round(round.durationMs / 1000)}
                    onChange={(e) =>
                      updateRound(index, {
                        durationMs: Number(e.target.value) * 1000,
                      })
                    }
                    className={`form-input tabular-nums ${durErr ? 'form-input--error' : ''}`.trim()}
                  />
                  {durErr ? <div className="form-error">{durErr}</div> : null}
                </div>

                {/* SỐ SUẤT ĐI TIẾP */}
                <div className="form-field">
                  <label
                    className="form-label"
                    htmlFor={`round-${index}-slots`}
                  >
                    {isFinal
                      ? 'Suất vô địch (Cố định 1)'
                      : 'Số suất đi tiếp (≥ 2)'}
                  </label>
                  <input
                    id={`round-${index}-slots`}
                    type="number"
                    min={isFinal ? 1 : 2}
                    max={
                      index === 0 ? capacity : rounds[index - 1].qualifyingSlots
                    }
                    readOnly={isFinal}
                    disabled={isLocked || isFinal}
                    value={isFinal ? 1 : round.qualifyingSlots}
                    onChange={(e) =>
                      updateRound(index, {
                        qualifyingSlots: Number(e.target.value),
                      })
                    }
                    className={`form-input tabular-nums ${slotErr ? 'form-input--error' : ''}`.trim()}
                  />
                  {slotErr ? <div className="form-error">{slotErr}</div> : null}
                </div>
              </div>

              {round.gameKey !== 'mahjong' && round.gameKey !== 'tangram' && round.gameKey !== 'flow-connect' && <div
                style={{
                  marginTop: '12px',
                  paddingTop: '10px',
                  borderTop: '1px dashed var(--border-subtle)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '12px',
                  flexWrap: 'wrap',
                }}
              >
                <label
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '10px',
                    cursor: isLocked ? 'default' : 'pointer',
                    minHeight: '44px',
                    fontSize: '0.92rem',
                  }}
                >
                  <input
                    type="checkbox"
                    disabled={isLocked || round.gameKey === 'sumo-bumpers'}
                    checked={round.restartAllowed}
                    onChange={(e) =>
                      updateRound(index, { restartAllowed: e.target.checked })
                    }
                    style={{ width: '18px', height: '18px' }}
                  />
                  <span>
                    Cho phép người chơi đặt lại bàn ban đầu trong khi đồng hồ
                    vẫn chạy
                  </span>
                </label>

              </div>}
            </article>
          );
        })}
      </section>

      {/* THANH HÀNH ĐỘNG LƯU NHÁP & MỞ PHÒNG */}
      {!isLocked ? (
        <section className="arcade-card arcade-card--elevated">
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '16px',
              flexWrap: 'wrap',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <ArcadeIcon name="lock" size={22} />
              <div>
                <strong>Lưu ý trước khi Mở phòng</strong>
                <p
                  style={{
                    fontSize: '0.92rem',
                    color: 'var(--text-secondary)',
                  }}
                >
                  Sau khi bấm <strong>Mở phòng</strong>, toàn bộ số vòng, game,
                  độ khó, thời lượng và số suất sẽ khóa cố định để công bố cho
                  người tham gia.
                </p>
              </div>
            </div>

            <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
              <Button
                variant="surface"
                onClick={() => {
                  setSubmittedOnce(true);
                  onSaveDraft({ name, capacity, rounds });
                }}
              >
                Lưu bản nháp
              </Button>
              <Button
                variant="primary"
                size="lg"
                onClick={handleRequestOpenLobby}
                leftIcon={<ArcadeIcon name="play" size={20} />}
              >
                Mở phòng & Khóa cấu hình
              </Button>
            </div>
          </div>

          {submittedOnce && !liveValidation.valid ? (
            <div
              className="status-banner status-banner--coral"
              role="alert"
              style={{ marginTop: '14px' }}
            >
              <ArcadeIcon name="alert" size={20} />
              <span>
                Còn {Object.keys(liveValidation.fieldErrors).length} mục cấu
                hình chưa hợp lệ theo quy tắc M0. Hãy kiểm tra các thông báo đỏ
                bên trên.
              </span>
            </div>
          ) : null}
        </section>
      ) : null}

      {/* HỘP XÁC NHẬN MỞ PHÒNG */}
      <Modal
        open={confirmOpenModal}
        title="Xác nhận mở phòng và khóa cấu hình"
        onClose={() => setConfirmOpenModal(false)}
      >
        <div style={{ display: 'grid', gap: '16px' }}>
          <p style={{ color: 'var(--text-secondary)' }}>
            Bạn sắp mở phòng{' '}
            <strong className="tabular-nums">{snapshot.code}</strong> cho giải{' '}
            <strong>{name}</strong> với sức chứa{' '}
            <strong>{formatNumberVi(capacity)}</strong> người chơi qua{' '}
            <strong>{rounds.length}</strong> vòng.
          </p>
          <div className="status-banner status-banner--amber">
            <ArcadeIcon name="lock" size={20} />
            <span>
              Cấu hình game, độ khó, thời lượng và số suất đi tiếp sẽ bị khóa ngay sau
              thao tác này. Trong giải bạn vẫn có thể điều chỉnh thời hạn của
              lượt đang thi.
            </span>
          </div>
          <div
            style={{
              display: 'flex',
              justifyContent: 'flex-end',
              gap: '10px',
              flexWrap: 'wrap',
            }}
          >
            <Button
              variant="surface"
              onClick={() => setConfirmOpenModal(false)}
            >
              Kiểm tra lại
            </Button>
            <Button
              variant="primary"
              onClick={handleConfirmOpenLobby}
              leftIcon={<ArcadeIcon name="check" size={18} />}
            >
              Xác nhận Mở phòng
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};
