import React, { useState } from 'react';
import type { GameMoveAction, TwentyFourBoardView, TwentyFourOperator } from '@game/protocol';
import './twentyFour.css';

interface TwentyFourStageProps {
  board: TwentyFourBoardView;
  locked: boolean;
  lockReason?: string | null;
  restartAllowed: boolean;
  isFinished: boolean;
  onMove: (action: GameMoveAction) => void;
  onRestart: () => void;
}

const FRUITS = ['🍐', '🍋', '🍉', '🍇'];
const OPERATOR_LABELS: Record<TwentyFourOperator, string> = {
  '+': 'Cộng',
  '-': 'Trừ',
  '×': 'Nhân',
  '÷': 'Chia',
};

function formatValue(numerator: number, denominator: number): string {
  return denominator === 1 ? String(numerator) : `${numerator}/${denominator}`;
}

export const TwentyFourStage: React.FC<TwentyFourStageProps> = ({
  board, locked, lockReason, restartAllowed, isFinished, onMove, onRestart,
}) => {
  const [selectedCardId, setSelectedCardId] = useState<number | null>(null);
  const [selectedOperator, setSelectedOperator] = useState<TwentyFourOperator | null>(null);
  const [feedback, setFeedback] = useState('');
  const disabled = locked || isFinished;

  const selectCard = (id: number) => {
    if (disabled) return;
    if (selectedCardId === null || selectedOperator === null || selectedCardId === id) {
      setSelectedCardId(id);
      if (selectedCardId === id) setSelectedOperator(null);
      setFeedback('Chọn phép tính rồi chọn thẻ số tiếp theo.');
      return;
    }

    onMove({ type: 'twenty-four.combine', firstId: selectedCardId, secondId: id, operator: selectedOperator });
    setSelectedCardId(null);
    setSelectedOperator(null);
    setFeedback('');
  };

  const selectOperator = (operator: TwentyFourOperator) => {
    if (disabled || (operator === '÷' && board.difficulty === 'easy')) return;
    setSelectedOperator(operator);
    setFeedback(selectedCardId === null ? 'Chọn thẻ số đầu tiên.' : 'Chọn thẻ số tiếp theo để ghép.');
  };

  const undo = () => {
    if (disabled || board.history.length === 0) return;
    onMove({ type: 'twenty-four.undo' });
    setSelectedCardId(null);
    setSelectedOperator(null);
    setFeedback('Bước trước đã được hoàn tác.');
  };

  const reset = () => {
    if (disabled || !restartAllowed || board.moveCount === 0) return;
    onRestart();
    setSelectedCardId(null);
    setSelectedOperator(null);
    setFeedback('Bàn chơi đã được làm lại.');
  };

  const oneWrongResult = board.cards.length === 1 &&
    board.cards[0].numerator !== 24 * board.cards[0].denominator;
  const statusText = oneWrongResult
    ? 'Kết quả chưa bằng 24. Hãy hoàn tác hoặc làm lại bàn chơi.'
    : feedback || (selectedOperator
      ? 'Chọn thẻ số tiếp theo để ghép.'
      : selectedCardId !== null
        ? 'Chọn phép tính, rồi chọn thẻ số tiếp theo.'
        : 'Chọn một thẻ số, một phép tính và thẻ số tiếp theo.');

  return <section className="twenty-four-panel" aria-label="Trò chơi 24 Điểm">
    <div className="twenty-four-board" role="group" aria-label="Các thẻ số">
      {board.cards.map((card) => <button
        key={card.id}
        type="button"
        className={`twenty-four-card${selectedCardId === card.id ? ' is-selected' : ''}`}
        disabled={disabled}
        onClick={() => selectCard(card.id)}
        aria-label={`Thẻ số ${formatValue(card.numerator, card.denominator)}${card.expression === formatValue(card.numerator, card.denominator) ? '' : `, ${card.expression}`}`}
        aria-pressed={selectedCardId === card.id}
      >
        <span className="twenty-four-fruit" aria-hidden="true">{FRUITS[card.id % FRUITS.length]}</span>
        <span className="twenty-four-value">{formatValue(card.numerator, card.denominator)}</span>
        {!card.simple ? <span className="twenty-four-expression">{card.expression}</span> : null}
      </button>)}
    </div>

    <div className="twenty-four-controls">
      <div className="twenty-four-operators" role="group" aria-label="Phép tính">
        {(['+', '-', '×', '÷'] as TwentyFourOperator[]).map((operator) => <button
          key={operator}
          type="button"
          className={`twenty-four-operator twenty-four-operator--${operator === '+' ? 'add' : operator === '-' ? 'subtract' : operator === '×' ? 'multiply' : 'divide'}${selectedOperator === operator ? ' is-active' : ''}`}
          disabled={disabled || (operator === '÷' && board.difficulty === 'easy')}
          onClick={() => selectOperator(operator)}
          aria-label={OPERATOR_LABELS[operator]}
          aria-pressed={selectedOperator === operator}
        >{operator === '-' ? '−' : operator}</button>)}
      </div>

      <div className="twenty-four-actions">
        <button type="button" className="twenty-four-action" disabled={disabled || board.history.length === 0} onClick={undo}>
          ↶ Thu hồi
        </button>
        <button type="button" className="twenty-four-action" disabled={disabled || !restartAllowed || board.moveCount === 0} onClick={reset}>
          🗃 Làm lại lần nữa nhé
        </button>
      </div>

      <p className={`twenty-four-feedback${oneWrongResult ? ' is-warning' : ''}`} aria-live="polite">{lockReason || statusText}</p>
    </div>
  </section>;
};
