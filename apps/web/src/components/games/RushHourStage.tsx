import { useEffect, useRef } from 'react';
import type { GameMoveAction, SlidingBlockBoardView } from '@game/protocol';
import './rushHourSource.css';

interface Props { board: SlidingBlockBoardView; locked: boolean; lockReason?: string | null; onMove: (action: GameMoveAction) => void }
type Drag = {
  id: number;
  anchor: number;
  offset: number;
  min: number;
  max: number;
  pointerId: number;
  pending: boolean;
  targetX?: number;
  targetY?: number;
  submittedAt?: number;
};

/** Canvas port of fogleman/rush's original p5 board and drag interaction. */
export function RushHourStage({ board, locked, lockReason, onMove }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const dragRef = useRef<Drag | null>(null);
  const latest = useRef({ board, locked, onMove });
  latest.current = { board, locked, onMove };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const context = canvas.getContext('2d');
    if (!context) return;
    const paint = () => {
      const { board: current } = latest.current;
      const pending = dragRef.current;
      if (pending?.pending) {
        const block = current.blocks[pending.id];
        const reached = block.x === pending.targetX && block.y === pending.targetY;
        const timedOut = performance.now() - (pending.submittedAt ?? 0) > 1200;
        if (reached || timedOut) dragRef.current = null;
      }
      const rect = canvas.getBoundingClientRect();
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      const width = Math.max(1, rect.width), height = Math.max(1, rect.height);
      if (canvas.width !== Math.round(width * ratio) || canvas.height !== Math.round(height * ratio)) {
        canvas.width = Math.round(width * ratio); canvas.height = Math.round(height * ratio);
      }
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      context.fillStyle = '#fff'; context.fillRect(0, 0, width, height);
      const scale = Math.min(width / 6 * .9, height / 6 * .99);
      const left = (width - scale * 6) / 2, top = (height - scale * 6) / 2;
      context.save(); context.translate(left, top); context.scale(scale, scale);
      context.fillStyle = '#222'; context.beginPath(); context.moveTo(6, 2.5); context.lineTo(6.15, 2.4); context.lineTo(6.15, 2.6); context.closePath(); context.fill();
      context.fillStyle = '#f2eacd'; context.strokeStyle = '#222'; context.lineWidth = .03;
      context.beginPath(); context.roundRect(0, 0, 6, 6, .03); context.fill(); context.stroke();
      for (const cell of current.walls ?? []) {
        const x = cell % 6, y = Math.floor(cell / 6);
        context.fillStyle = '#222'; context.fillRect(x, y, 1, 1);
        context.fillStyle = '#aaa';
        for (const dx of [.15, .85]) for (const dy of [.15, .85]) {
          context.beginPath(); context.arc(x + dx, y + dy, .04, 0, Math.PI * 2); context.fill();
        }
      }
      context.strokeStyle = '#222'; context.lineWidth = .015;
      for (let i = 1; i < 6; i++) { context.beginPath(); context.moveTo(i, 0); context.lineTo(i, 6); context.moveTo(0, i); context.lineTo(6, i); context.stroke(); }
      current.blocks.forEach((block, id) => {
        const drag = dragRef.current;
        if (drag?.id === id) return;
        context.fillStyle = id === 0 ? '#cc3333' : '#338899';
        context.strokeStyle = '#222'; context.lineWidth = .03;
        context.beginPath(); context.roundRect(block.x + .1, block.y + .1, block.w - .2, block.h - .2, .1); context.fill(); context.stroke();
      });
      const active = dragRef.current;
      if (active) {
        const block = current.blocks[active.id];
        const shift = Math.max(active.min, Math.min(active.max, active.offset));
        context.fillStyle = active.id === 0 ? '#cc3333' : '#338899';
        context.strokeStyle = '#222'; context.lineWidth = .03;
        context.beginPath(); context.roundRect(block.x + (block.axis === 'x' ? shift : 0) + .1, block.y + (block.axis === 'y' ? shift : 0) + .1, block.w - .2, block.h - .2, .1); context.fill(); context.stroke();
      }
      context.restore();
    };
    let frame = 0;
    const loop = () => { paint(); frame = requestAnimationFrame(loop); };
    loop();
    const coordinate = (event: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      const scale = Math.min(rect.width / 6 * .9, rect.height / 6 * .99);
      return { x: (event.clientX - rect.left - (rect.width - scale * 6) / 2) / scale, y: (event.clientY - rect.top - (rect.height - scale * 6) / 2) / scale };
    };
    const down = (event: PointerEvent) => {
      const { board: current, locked: isLocked } = latest.current;
      if (isLocked || event.button !== 0 || dragRef.current) return;
      const point = coordinate(event);
      const col = Math.floor(point.x), row = Math.floor(point.y);
      const id = current.blocks.findIndex((block) => col >= block.x && col < block.x + block.w && row >= block.y && row < block.y + block.h);
      if (id < 0) return;
      const block = current.blocks[id];
      let min = block.axis === 'x' ? -block.x : -block.y;
      let max = block.axis === 'x' ? 6 - block.x - block.w : 6 - block.y - block.h;
      const obstacles = [...current.blocks, ...(current.walls ?? []).map((cell) => ({ x: cell % 6, y: Math.floor(cell / 6), w: 1, h: 1 }))];
      for (const other of obstacles) { /* bound the drag by the nearest occupied cells */
        if (other === block) continue;
        if (block.axis === 'x' && other.y < block.y + block.h && other.y + other.h > block.y) {
          if (other.x + other.w <= block.x) min = Math.max(min, other.x + other.w - block.x);
          if (other.x >= block.x + block.w) max = Math.min(max, other.x - block.x - block.w);
        }
        if (block.axis === 'y' && other.x < block.x + block.w && other.x + other.w > block.x) {
          if (other.y + other.h <= block.y) min = Math.max(min, other.y + other.h - block.y);
          if (other.y >= block.y + block.h) max = Math.min(max, other.y - block.y - block.h);
        }
      }
      dragRef.current = { id, anchor: block.axis === 'x' ? point.x : point.y, offset: 0, min, max, pointerId: event.pointerId, pending: false };
      canvas.setPointerCapture(event.pointerId); event.preventDefault();
    };
    const move = (event: PointerEvent) => {
      const drag = dragRef.current; if (!drag) return;
      const point = coordinate(event), block = latest.current.board.blocks[drag.id];
      const raw = (block.axis === 'x' ? point.x : point.y) - drag.anchor;
      drag.offset = Math.max(drag.min, Math.min(drag.max, raw));
    };
    const up = () => {
      const drag = dragRef.current; if (!drag) return;
      const { board: current, onMove: submit } = latest.current;
      const block = current.blocks[drag.id];
      const delta = Math.round(drag.offset);
      if (delta === 0) {
        dragRef.current = null;
        return;
      }
      const targetX = block.x + (block.axis === 'x' ? delta : 0);
      const targetY = block.y + (block.axis === 'y' ? delta : 0);
      dragRef.current = { ...drag, pending: true, targetX, targetY, submittedAt: performance.now() };
      submit({ type: 'block.slide', blockId: drag.id, x: targetX, y: targetY });
    };
    const cancel = () => { dragRef.current = null; };
    canvas.addEventListener('pointerdown', down); canvas.addEventListener('pointermove', move);
    canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', cancel);
    const observer = new ResizeObserver(paint); observer.observe(canvas);
    return () => { cancelAnimationFrame(frame); observer.disconnect(); canvas.removeEventListener('pointerdown', down); canvas.removeEventListener('pointermove', move); canvas.removeEventListener('pointerup', up); canvas.removeEventListener('pointercancel', cancel); };
  }, []);

  return <div className="rush-hour-stage" aria-label="Bàn Rush Hour">
    <div className="rush-hour-board"><canvas ref={canvasRef} aria-label="Kéo xe đỏ đến lối ra bên phải" />
      {lockReason ? <div className="rush-hour-lock" role="status">{lockReason}</div> : null}
    </div>
  </div>;
}
