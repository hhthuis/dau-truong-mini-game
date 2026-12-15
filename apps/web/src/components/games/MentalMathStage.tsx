import React, { useLayoutEffect, useRef, useState } from 'react';
import type { GameMoveAction, MentalMathBoardView } from '@game/protocol';
import './mentalMath.css';

interface MentalMathStageProps {
  board: MentalMathBoardView;
  locked: boolean;
  lockReason?: string | null;
  isFinished: boolean;
  onMove: (action: GameMoveAction) => void;
}

const MODE_LABELS: Record<MentalMathBoardView['mode'], string> = {
  addSub: 'Add & Subtract',
  mulDiv: 'Multiply & Divide',
  mixed: 'Mixed Challenge',
};

export const MentalMathStage: React.FC<MentalMathStageProps> = ({
  board, locked, lockReason, isFinished, onMove,
}) => {
  const [answer, setAnswer] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);
  const hardDisabled = isFinished || board.status !== 'playing' || Boolean(lockReason);
  const disabled = locked || hardDisabled;

  const focusInput = (selectWrong = false) => {
    const el = inputRef.current;
    if (!el || hardDisabled) return;
    if (document.activeElement !== el) {
      el.focus({ preventScroll: true });
    }
    if (selectWrong) {
      el.select();
    }
  };

  useLayoutEffect(() => {
    setAnswer('');
    focusInput(false);
    const raf = window.requestAnimationFrame(() => focusInput(false));
    return () => window.cancelAnimationFrame(raf);
  }, [board.questionNumber]);

  useLayoutEffect(() => {
    if (disabled) return;
    const selectWrong = board.lastAnswerCorrect === false;
    focusInput(selectWrong);
    const raf = window.requestAnimationFrame(() => focusInput(selectWrong));
    return () => window.cancelAnimationFrame(raf);
  }, [disabled, board.moveCount, board.lastAnswerCorrect, hardDisabled]);

  const submit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    focusInput(false);
    if (disabled || !/^-?\d+$/.test(answer.trim())) return;
    onMove({ type: 'mental-math.answer', answer: Number(answer.trim()) });
  };

  const feedback = lockReason || (board.status === 'complete'
    ? 'Round complete!'
    : board.lastAnswerCorrect === false
      ? 'Not quite. Try again.'
      : board.lastAnswerCorrect
        ? 'Correct!'
        : '');

  return (
    <section className="mental-math-panel" aria-label="Mental Math game">
      <p className="mental-math-mode-label">{MODE_LABELS[board.mode]}</p>
      <div className="mental-math-header">
        <div className="mental-math-progress-track" aria-label={`${board.correctCount} of ${board.totalQuestions} correct`}>
          <div className="mental-math-progress-bar" style={{ width: `${(board.correctCount / board.totalQuestions) * 100}%` }} />
        </div>
        <p className="mental-math-progress-text">Question {board.questionNumber} of {board.totalQuestions}</p>
      </div>
      {board.status === 'complete' ? (
        <div className="mental-math-complete" role="status">All 20 questions complete!</div>
      ) : (
        <>
          <p className="mental-math-problem">{board.questionText} = ?</p>
          <form className="mental-math-answer-form" onSubmit={submit}>
            <input
              ref={inputRef}
              className="mental-math-answer"
              type="text"
              inputMode="numeric"
              pattern="-?[0-9]*"
              aria-label="Your answer"
              placeholder="Your answer"
              autoComplete="off"
              autoFocus
              value={answer}
              disabled={hardDisabled}
              onChange={(event) => {
                if (!disabled) setAnswer(event.target.value);
              }}
            />
            <button
              className="mental-math-check"
              type="submit"
              tabIndex={-1}
              disabled={disabled || !/^-?\d+$/.test(answer.trim())}
              onPointerDown={(event) => event.preventDefault()}
              onMouseDown={(event) => event.preventDefault()}
            >Check</button>
          </form>
        </>
      )}
      <p className={`mental-math-feedback${board.lastAnswerCorrect === false ? ' is-incorrect' : board.lastAnswerCorrect ? ' is-correct' : ''}`} aria-live="polite">
        {feedback}
      </p>
    </section>
  );
};
