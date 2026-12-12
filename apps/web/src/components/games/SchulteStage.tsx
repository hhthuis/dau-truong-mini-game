import type { CSSProperties } from 'react';
import type { GameMoveAction, SchulteBoardView } from '@game/protocol';
import './schulte.css';

interface Props {
  board: SchulteBoardView;
  locked: boolean;
  lockReason?: string | null;
  onMove: (action: GameMoveAction) => void;
}

export function SchulteStage({ board, locked, lockReason, onMove }: Props) {
  const total = board.cells.length;
  const target = board.nextNumber <= total ? board.nextNumber : null;
  const enabledFeatures = [
    board.options.shuffleNumbers ? 'Shuffle Numbers' : null,
    board.options.turnNumbers ? 'Turn Numbers' : null,
    board.options.spinNumbers ? 'Spin Numbers' : null,
    board.options.show69Dot ? 'Show 69 Dot' : null,
  ].filter((feature): feature is string => feature !== null);

  return (
    <div className="schulte-stage">
      <div className="schulte-toolbar" aria-label="Schulte round features">
        <div className="schulte-toolbar__title">Round features</div>
        <div className="schulte-mode" aria-label="Features selected by the host">
          {enabledFeatures.length > 0 ? enabledFeatures.join(' · ') : 'Default'}
        </div>
      </div>

      <div className="schulte-status" aria-live="polite">
        <strong>{target === null ? `Completed 1→${total}` : `Find ${target}`}</strong>
        <span>{board.correctClicks}/{total} correct · {board.wrongClicks} wrong</span>
      </div>

      <div className="schulte-board" role="grid" aria-label={`Schulte board ${board.size} x ${board.size}`} style={{ '--schulte-size': board.size } as CSSProperties}>
        {board.cells.map((cell, index) => {
          const symbol = board.options.show69Dot && (cell.number === 6 || cell.number === 9)
            ? `${cell.number}.`
            : String(cell.number);
          const spinClass = board.options.spinNumbers
            ? cell.spin < 0 ? ' schulte-cell--spin-left' : ' schulte-cell--spin-right'
            : '';
          return (
            <button
              key={`${cell.number}-${index}`}
              type="button"
              role="gridcell"
              className={`schulte-cell${cell.traced ? ' schulte-cell--traced' : ''}${spinClass}`}
              style={{ transform: board.options.turnNumbers ? `rotate(${cell.turn}deg)` : undefined }}
              disabled={locked || cell.traced || target === null}
              onClick={() => onMove({ type: 'schulte.select', index })}
              aria-label={`Number ${cell.number}${cell.traced ? ', selected' : ''}`}
            >
              {symbol}
            </button>
          );
        })}
      </div>

      {lockReason ? <div className="board-lock-overlay" role="status">{lockReason}</div> : null}
    </div>
  );
}
