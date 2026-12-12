import React, { useEffect, useState } from 'react';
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
  const disabled = locked || isFinished || board.status !== 'playing';

  useEffect(() => setAnswer(''), [board.questionNumber]);

  const submit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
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
              className="mental-math-answer"
              type="text"
              inputMode="numeric"
              pattern="-?[0-9]*"
              aria-label="Your answer"
              placeholder="Your answer"
              autoComplete="off"
              value={answer}
              disabled={disabled}
              onChange={(event) => setAnswer(event.target.value)}
            />
            <button className="mental-math-check" type="submit" disabled={disabled || !/^-?\d+$/.test(answer.trim())}>Check</button>
          </form>
        </>
      )}
      <p className={`mental-math-feedback${board.lastAnswerCorrect === false ? ' is-incorrect' : board.lastAnswerCorrect ? ' is-correct' : ''}`} aria-live="polite">
        {feedback}
      </p>
    </section>
  );
};
