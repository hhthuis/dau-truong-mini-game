import React from 'react';
import type { Difficulty } from '@game/protocol';

interface DifficultySelectProps {
  value: Difficulty;
  onChange: (next: Difficulty) => void;
  disabled?: boolean;
  ariaLabel?: string;
}

const OPTIONS: Array<{ value: Difficulty; label: string; symbol: string }> = [
  { value: 'easy', label: 'Dễ', symbol: '★' },
  { value: 'medium', label: 'Vừa', symbol: '★★' },
  { value: 'hard', label: 'Khó', symbol: '★★★' },
];

export const DifficultySelect: React.FC<DifficultySelectProps> = ({
  value,
  onChange,
  disabled = false,
  ariaLabel = 'Chọn mức độ khó',
}) => {
  return (
    <div className="difficulty-select" role="radiogroup" aria-label={ariaLabel}>
      {OPTIONS.map((opt) => {
        const active = value === opt.value;
        const activeClass = active ? `difficulty-select__option--active-${opt.value}` : '';
        return (
          <button
            key={opt.value}
            type="button"
            role="radio"
            aria-checked={active}
            disabled={disabled}
            onClick={() => onChange(opt.value)}
            className={`difficulty-select__option ${activeClass}`.trim()}
          >
            <span aria-hidden="true" style={{ fontSize: '0.78rem' }}>
              {opt.symbol}
            </span>
            <span>{opt.label}</span>
          </button>
        );
      })}
    </div>
  );
};
