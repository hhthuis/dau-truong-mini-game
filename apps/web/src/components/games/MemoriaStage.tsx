import { useEffect, useRef, useState } from 'react';
import type { GameMoveAction, MemoryBoardView } from '@game/protocol';
import './memoriaSource.css';

interface Props {
  board: MemoryBoardView;
  locked: boolean;
  lockReason?: string | null;
  nowMs: number;
  onMove: (action: GameMoveAction) => void;
}

// Memoria's card markup, colors, flip, mismatch flash and sound are adapted
// from its pinned MIT source. The tournament server owns the deck and rules.
export function MemoriaStage({ board, locked, lockReason, nowMs, onMove }: Props) {
  const [muted, setMuted] = useState(false);
  const audio = useRef<AudioContext | null>(null);
  const previous = useRef({ pairs: board.matchedPairs, hideAt: board.hideAt });

  useEffect(() => () => { void audio.current?.close(); }, []);

  const playTone = (frequency: number, type: OscillatorType, offset: number, duration: number, volume: number) => {
    if (muted) return;
    try {
      const context = audio.current ?? new AudioContext();
      audio.current = context;
      if (context.state === 'suspended') void context.resume();
      const start = context.currentTime + offset;
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      oscillator.type = type;
      oscillator.frequency.setValueAtTime(frequency, start);
      gain.gain.setValueAtTime(0, start);
      gain.gain.linearRampToValueAtTime(volume, start + .005);
      gain.gain.exponentialRampToValueAtTime(.001, start + duration);
      oscillator.connect(gain);
      gain.connect(context.destination);
      oscillator.start(start);
      oscillator.stop(start + duration + .01);
    } catch { /* Sound is optional when audio is unavailable. */ }
  };

  useEffect(() => {
    if (board.matchedPairs > previous.current.pairs) {
      playTone(523.25, 'sine', 0, .18, .16);
      playTone(659.25, 'triangle', .12, .25, .12);
    } else if (board.hideAt !== null && board.hideAt !== previous.current.hideAt) {
      playTone(260, 'sawtooth', 0, .12, .09);
      playTone(220, 'sawtooth', .1, .18, .07);
    }
    previous.current = { pairs: board.matchedPairs, hideAt: board.hideAt };
  }, [board.matchedPairs, board.hideAt]);

  const isWaitingMismatch = board.hideAt !== null && nowMs < board.hideAt;
  const isCardOpen = (id: number, matched: boolean) =>
    matched || (board.revealed.includes(id) && (board.hideAt === null || nowMs < board.hideAt));

  const flip = (index: number) => {
    if (locked || isCardOpen(index, board.cards[index].matched) || isWaitingMismatch) return;
    playTone(900, 'sine', 0, .07, .08);
    playTone(1200, 'triangle', 0, .05, .04);
    onMove({ type: 'memory.flip', index });
  };

  return <section className="memoria-stage" aria-label="Bàn chơi lật thẻ Memoria">
    <div className="memoria-controls-bar">
      <div className="memoria-stat"><span className="memoria-stat-label">CẶP ĐÃ TÌM</span><span className="memoria-stat-value">{board.matchedPairs}/{board.cards.length / 2}</span></div>
      <div className="memoria-stat"><span className="memoria-stat-label">LƯỢT LẬT</span><span className="memoria-stat-value">{board.moveCount}</span></div>
      <button type="button" className="memoria-mute" aria-pressed={muted}
        aria-label={muted ? 'Bật âm thanh Memoria' : 'Tắt âm thanh Memoria'}
        onClick={() => setMuted((value) => !value)}>{muted ? '🔇 Tắt tiếng' : '🔊 Âm thanh'}</button>
    </div>

    <div className="memoria-board-container">
      <div className="memoria-board" aria-label={`Bàn ${board.cards.length} thẻ`}
        style={{ gridTemplateColumns: `repeat(${board.columns}, minmax(0, 1fr))`, maxWidth: `${board.columns * 96 + (board.columns - 1) * 12}px` }}>
        {board.cards.map((card) => {
          const open = isCardOpen(card.id, card.matched);
          const disabled = locked || open || isWaitingMismatch;
          return <button key={card.id} type="button" disabled={disabled}
            className={`memoria-card${open && !card.matched ? ' flipped' : ''}${card.matched ? ' matched' : ''}${open && board.hideAt !== null ? ' wrong' : ''}`}
            onClick={() => flip(card.id)}
            aria-label={`Thẻ ${card.id + 1}${open ? `: ${card.symbol}` : ': đang úp'}`}>
            <span className="memoria-card-appear">
              <span className="memoria-card-inner">
                <span className="memoria-card-face memoria-card-back" aria-hidden="true" />
                <span className="memoria-card-face memoria-card-front" aria-hidden="true">{open ? card.symbol : ''}</span>
              </span>
            </span>
          </button>;
        })}
      </div>
    </div>
    {lockReason ? <div className="memoria-lock" role="status">{lockReason}</div> : null}
  </section>;
}
