import { useEffect, useMemo, useState } from 'react';
import type { GameMoveAction, SlidingBlockBoardView, WaterSortBoardView } from '@game/protocol';
import './m4.css';

const COLOR = ['#ff657e', '#48c9ff', '#79e79b', '#f9cf5b', '#bd91ff', '#ff9e5b', '#58d5c7', '#f68ad1', '#9cb7ff', '#d2df6f'];
const SYMBOL = ['●', '▲', '◆', '★', '■', '⬢', '♥', '✦', '☀', '✿'];

interface CommonProps { locked: boolean; onMove: (action: GameMoveAction) => void }

export function WaterStage({ board, locked, onMove }: CommonProps & { board: WaterSortBoardView }) {
  const [selected, setSelected] = useState<number | null>(null);
  useEffect(() => setSelected(null), [board.tubes]);
  const correct = board.tubes.filter((tube) => tube.length === board.capacity && tube.every((c) => c === tube[0])).length;
  return <div className="m4-water">
    <p className="m4-stat">{correct}/{board.tubes.length - 2} ống đã phân loại · {board.moveCount} lần rót</p>
    <div className="m4-tubes">
      {board.tubes.map((tube, i) => <button key={i} type="button" disabled={locked}
        className={`m4-tube ${selected === i ? 'm4-tube--selected' : ''}`}
        onClick={() => { if (selected === null || selected === i) setSelected(selected === i ? null : i); else { onMove({ type: 'water.pour', from: selected, to: i }); setSelected(null); } }}
        aria-label={`Ống ${i + 1}, ${tube.length} lớp nước${selected === i ? ', đã chọn' : ''}`}>
        <span className="m4-tube-glass">{tube.map((color, index) => <span key={index} className="m4-liquid" style={{ background: COLOR[color % COLOR.length], bottom: `${index * 30}%` }} aria-label={`Màu ${color + 1}`}><b>{SYMBOL[color % SYMBOL.length]}</b></span>)}</span>
        <span className="m4-tube-number">{i + 1}</span>
      </button>)}
    </div>
    <p className="m4-help">Chạm ống nguồn, rồi chạm ống đích. Chỉ rót vào ống trống hoặc cùng màu ở trên cùng.</p>
  </div>;
}

export function SlidingStage({ board, locked, onMove }: CommonProps & { board: SlidingBlockBoardView }) {
  const [selected, setSelected] = useState<number>(0);
  const [drag, setDrag] = useState<{ id: number; x: number; y: number; width: number } | null>(null);
  const occupied = useMemo(() => board.blocks.flatMap((b, i) => Array.from({ length: b.w * b.h }, (_, n) => ({ x: b.x + n % b.w, y: b.y + Math.floor(n / b.w), i }))), [board.blocks]);
  const active = Math.min(selected, board.blocks.length - 1);
  const legalSteps = (id: number, direction: -1 | 1) => {
    const block = board.blocks[id];
    let count = 0;
    for (let step = 1; step <= 6; step++) {
      const x = block.x + (block.axis === 'x' ? direction * step : 0);
      const y = block.y + (block.axis === 'y' ? direction * step : 0);
      if (x < 0 || y < 0 || x + block.w > 6 || y + block.h > 6) break;
      if (occupied.some(({ x: cellX, y: cellY, i }) => i !== id && cellX >= x && cellX < x + block.w && cellY >= y && cellY < y + block.h)) break;
      count = step;
    }
    return count;
  };
  const slide = (id: number, delta: number) => {
    const b = board.blocks[id];
    const direction = Math.sign(delta) as -1 | 1;
    const safeDelta = direction * Math.min(Math.abs(delta), legalSteps(id, direction));
    if (!safeDelta) return;
    onMove({ type: 'block.slide', blockId: id, x: b.x + (b.axis === 'x' ? safeDelta : 0), y: b.y + (b.axis === 'y' ? safeDelta : 0) });
  };
  const hero = board.blocks[0];
  const exitClear = hero.y === 2 && !occupied.some((cell) => cell.i !== 0 && cell.y === 2 && cell.x >= hero.x + hero.w);
  return <div className="m4-sliding">
    <p className="m4-stat">{board.moveCount} lượt trượt · Đưa khối ★ ra cửa bên phải</p>
    <div className="m4-block-board" aria-label="Bàn trượt khối 6 nhân 6">
      <span className="m4-exit" aria-hidden="true">→</span>
      {board.blocks.map((b, id) => <button key={id} type="button" disabled={locked} className={`m4-block ${id === 0 ? 'm4-block--hero' : ''} ${selected === id ? 'm4-block--selected' : ''}`}
        style={{ left: `${b.x / 6 * 100}%`, top: `${b.y / 6 * 100}%`, width: `${b.w / 6 * 100}%`, height: `${b.h / 6 * 100}%` }}
        onClick={() => setSelected(id)}
        onPointerDown={(event) => { event.currentTarget.setPointerCapture(event.pointerId); setSelected(id); setDrag({ id, x: event.clientX, y: event.clientY, width: event.currentTarget.parentElement!.getBoundingClientRect().width }); }}
        onPointerUp={(event) => { if (!drag || drag.id !== id) return; const delta = Math.round(((b.axis === 'x' ? event.clientX - drag.x : event.clientY - drag.y) / drag.width) * 6); if (delta) slide(id, delta); setDrag(null); }}
        aria-label={`Khối ${id === 0 ? 'mục tiêu' : id}, trượt ${b.axis === 'x' ? 'ngang' : 'dọc'}`}>{id === 0 ? '★' : b.axis === 'x' ? '↔' : '↕'}</button>)}
    </div>
    <div className="m4-block-controls">
      <button disabled={locked || board.blocks[active].axis !== 'x' || legalSteps(active, -1) === 0} onClick={() => slide(active, -1)}>←</button>
      <button disabled={locked || board.blocks[active].axis !== 'y' || legalSteps(active, -1) === 0} onClick={() => slide(active, -1)}>↑</button>
      <button disabled={locked || board.blocks[active].axis !== 'y' || legalSteps(active, 1) === 0} onClick={() => slide(active, 1)}>↓</button>
      <button disabled={locked || board.blocks[active].axis !== 'x' || legalSteps(active, 1) === 0} onClick={() => slide(active, 1)}>→</button>
      <button disabled={locked || !exitClear} onClick={() => onMove({ type: 'block.slide', blockId: 0, x: 6, y: 2 })}>Ra cửa →</button>
    </div>
    <p className="m4-help">Kéo khối theo trục của nó hoặc chọn khối rồi dùng các nút mũi tên.</p>
  </div>;
}

