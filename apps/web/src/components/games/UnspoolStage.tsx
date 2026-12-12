import { useEffect, useRef } from 'react';
import type { PointerEvent } from 'react';
import type { GameMoveAction, UnspoolBoardView } from '@game/protocol';
import './unspool.css';

interface Props {
  board: UnspoolBoardView;
  locked: boolean;
  lockReason?: string | null;
  onMove: (action: GameMoveAction) => void;
}

const COLORS = ['#f08d7d', '#f2c36b', '#79c9b5', '#9ca8f4', '#e99ad4'];

function arrowHead(context: CanvasRenderingContext2D, x: number, y: number, dir: number, size: number) {
  const points = dir === 0
    ? [[x, y - size], [x - size * .72, y + size * .5], [x + size * .72, y + size * .5]]
    : dir === 1
      ? [[x + size, y], [x - size * .5, y - size * .72], [x - size * .5, y + size * .72]]
      : dir === 2
        ? [[x, y + size], [x - size * .72, y - size * .5], [x + size * .72, y - size * .5]]
        : [[x - size, y], [x + size * .5, y - size * .72], [x + size * .5, y + size * .72]];
  context.beginPath();
  context.moveTo(points[0][0], points[0][1]);
  context.lineTo(points[1][0], points[1][1]);
  context.lineTo(points[2][0], points[2][1]);
  context.closePath();
  context.fill();
}

export function UnspoolStage({ board, locked, lockReason, onMove }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const previousBoard = useRef<UnspoolBoardView | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const context = canvas.getContext('2d');
    if (!context) return;
    const rect = canvas.getBoundingClientRect();
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    const width = Math.max(1, rect.width);
    const height = Math.max(1, rect.height);
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    context.clearRect(0, 0, width, height);
    context.fillStyle = '#1b1715';
    context.fillRect(0, 0, width, height);

    const cell = Math.min(width / board.width, height / board.height);
    const left = (width - cell * board.width) / 2;
    const top = (height - cell * board.height) / 2;
    const center = (index: number) => ({
      x: left + (index % board.width + .5) * cell,
      y: top + (Math.floor(index / board.width) + .5) * cell,
    });

    context.strokeStyle = '#332b27';
    context.lineWidth = Math.max(1, cell * .025);
    for (let y = 0; y <= board.height; y += 1) {
      context.beginPath(); context.moveTo(left, top + y * cell); context.lineTo(left + board.width * cell, top + y * cell); context.stroke();
    }
    for (let x = 0; x <= board.width; x += 1) {
      context.beginPath(); context.moveTo(left + x * cell, top); context.lineTo(left + x * cell, top + board.height * cell); context.stroke();
    }
    board.mask.forEach((playable, index) => {
      if (!playable) {
        const x = left + (index % board.width) * cell;
        const y = top + Math.floor(index / board.width) * cell;
        context.fillStyle = '#100e0d';
        context.fillRect(x, y, cell, cell);
      }
    });
    board.special.forEach((special, index) => {
      if (special === 0) return;
      const point = center(index);
      context.fillStyle = special === 1 ? '#52443d' : '#3f5f70';
      context.beginPath(); context.arc(point.x, point.y, cell * .22, 0, Math.PI * 2); context.fill();
      if (special === 2) { context.strokeStyle = '#8bd2ef'; context.lineWidth = Math.max(1, cell * .04); context.stroke(); }
    });
    board.gems.forEach((index) => {
      if (!board.gemState[index]) return;
      const point = center(index);
      context.fillStyle = '#f3d36a';
      context.beginPath(); context.arc(point.x, point.y, cell * .12, 0, Math.PI * 2); context.fill();
    });
    const drawArrow = (arrow: UnspoolBoardView['arrows'][number], offset = 0, opacity = 1) => {
      context.save();
      context.globalAlpha = opacity;
      context.translate(
        (arrow.dir === 1 ? offset : arrow.dir === 3 ? -offset : 0) * cell,
        (arrow.dir === 2 ? offset : arrow.dir === 0 ? -offset : 0) * cell,
      );
      const color = COLORS[arrow.band % COLORS.length];
      context.strokeStyle = color;
      context.fillStyle = color;
      context.lineWidth = Math.max(3, cell * .13);
      context.lineCap = 'round';
      context.lineJoin = 'round';
      context.beginPath();
      if (arrow.cells.length === 1) {
        const point = center(arrow.cells[0]);
        const stub = cell * .6;
        context.moveTo(
          point.x + (arrow.dir === 1 ? -stub : arrow.dir === 3 ? stub : 0),
          point.y + (arrow.dir === 2 ? -stub : arrow.dir === 0 ? stub : 0),
        );
      }
      arrow.cells.forEach((index, pathIndex) => {
        const point = center(index);
        if (pathIndex === 0 && arrow.cells.length > 1) context.moveTo(point.x, point.y);
        else context.lineTo(point.x, point.y);
      });
      context.stroke();
      const head = center(arrow.cells.at(-1) ?? 0);
      arrowHead(context, head.x, head.y, arrow.dir, cell * .27);
      // Follow the source renderer's glyph placement: lock near the head,
      // key and bomb at the tail, twin rings, and armour pips.
      const u = cell * .26;
      const tail = center(arrow.cells[0]);
      const pairId = arrow.lock >= 0 ? arrow.lock : arrow.key ? arrow.id : -1;
      const pairColor = COLORS[Math.abs(pairId) % COLORS.length];
      if (arrow.lock >= 0 && board.alive[arrow.lock]) {
        const point = center(arrow.cells[Math.max(0, arrow.cells.length - 2)]);
        context.fillStyle = pairColor;
        context.strokeStyle = pairColor;
        context.lineWidth = Math.max(1, u * .32);
        context.beginPath();
        context.roundRect(point.x - u * .9, point.y - u * .35, u * 1.8, u * 1.45, u * .3);
        context.fill();
        context.beginPath();
        context.arc(point.x, point.y - u * .35, u * .6, Math.PI, 0);
        context.stroke();
        context.fillStyle = '#1b1715';
        context.beginPath();
        context.arc(point.x, point.y + u * .35, u * .22, 0, Math.PI * 2);
        context.fill();
      }
      if (arrow.key) {
        context.strokeStyle = pairColor;
        context.lineWidth = Math.max(1, u * .34);
        context.beginPath();
        context.arc(tail.x - u * .45, tail.y, u * .62, 0, Math.PI * 2);
        context.moveTo(tail.x + u * .17, tail.y);
        context.lineTo(tail.x + u * 1.3, tail.y);
        context.moveTo(tail.x + u * .9, tail.y);
        context.lineTo(tail.x + u * .9, tail.y + u * .55);
        context.stroke();
      }
      if (arrow.twin >= 0 && board.alive[arrow.twin]) {
        context.strokeStyle = '#b893e5';
        context.lineWidth = Math.max(1, u * .28);
        for (const point of [tail, head]) {
          context.beginPath();
          context.arc(point.x, point.y, u * 1.2, 0, Math.PI * 2);
          context.stroke();
        }
        context.beginPath();
        context.arc(head.x, head.y, u * .7, 0, Math.PI * 2);
        context.stroke();
      }
      if (arrow.bomb) {
        context.fillStyle = '#d8d0c8';
        context.beginPath();
        context.arc(tail.x, tail.y, u * .95, 0, Math.PI * 2);
        context.fill();
        context.strokeStyle = '#b7aaa0';
        context.lineWidth = Math.max(1, u * .22);
        context.beginPath();
        context.moveTo(tail.x + u * .5, tail.y - u * .7);
        context.quadraticCurveTo(tail.x + u * 1.1, tail.y - u * 1.2, tail.x + u * 1.4, tail.y - u);
        context.stroke();
        context.fillStyle = '#f2c36b';
        context.beginPath();
        context.arc(tail.x + u * 1.5, tail.y - u, u * .3, 0, Math.PI * 2);
        context.fill();
      }
      const armorLeft = board.armor[arrow.id] ?? arrow.armor;
      if (armorLeft > 0) {
        context.fillStyle = '#a6b2be';
        for (let i = 0; i < armorLeft; i++) {
          context.beginPath();
          context.arc(head.x + (i - (armorLeft - 1) / 2) * u * .9, head.y - u * 1.3, u * .32, 0, Math.PI * 2);
          context.fill();
        }
      }
      if (board.bands > 1 && cell >= 13) {
        context.fillStyle = color;
        context.font = '800 ' + Math.max(9, Math.round(cell * .34)) + 'px system-ui, sans-serif';
        context.textAlign = 'center';
        context.textBaseline = 'middle';
        const dx = [0, 1, 0, -1][arrow.dir];
        const dy = [-1, 0, 1, 0][arrow.dir];
        context.fillText(String(arrow.band + 1), head.x + dy * u * 1.5 - dx * u * .6, head.y - dx * u * 1.5 - dy * u * .6);
      }
      context.restore();
    };
    board.arrows.forEach((arrow) => {
      if (board.alive[arrow.id]) drawArrow(arrow);
    });
    if (board.fog) {
      context.fillStyle = '#1b1715aa';
      context.fillRect(left, top, cell * board.width, cell * board.height);
    }
    const previous = previousBoard.current;
    previousBoard.current = board;
    const launched = previous?.levelRef === board.levelRef && previous.seed === board.seed
      ? previous.arrows.filter((arrow) => previous.alive[arrow.id] && !board.alive[arrow.id])
      : [];
    if (launched.length === 0 || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const frame = context.getImageData(0, 0, canvas.width, canvas.height);
    const start = performance.now();
    let raf = 0;
    const animate = (time: number) => {
      const progress = Math.min(1, (time - start) / 520);
      context.putImageData(frame, 0, 0);
      for (const arrow of launched) {
        const head = arrow.cells[arrow.cells.length - 1];
        const x = head % board.width;
        const y = Math.floor(head / board.width);
        const exit = arrow.dir === 0 ? y + 2
          : arrow.dir === 1 ? board.width - x + 1
            : arrow.dir === 2 ? board.height - y + 1 : x + 2;
        drawArrow(arrow, progress * exit, progress < .75 ? 1 : (1 - progress) * 4);
      }
      if (progress < 1) raf = requestAnimationFrame(animate);
    };
    raf = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(raf);
  }, [board]);

  const handlePointerDown = (event: PointerEvent<HTMLCanvasElement>) => {
    if (locked || board.solved) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const cell = Math.min(rect.width / board.width, rect.height / board.height);
    const left = (rect.width - cell * board.width) / 2;
    const top = (rect.height - cell * board.height) / 2;
    const x = Math.floor((event.clientX - rect.left - left) / cell);
    const y = Math.floor((event.clientY - rect.top - top) / cell);
    if (x < 0 || y < 0 || x >= board.width || y >= board.height) return;
    const index = y * board.width + x;
    const arrow = board.arrows.find((candidate) => board.alive[candidate.id] && candidate.cells.includes(index))
      ?? board.arrows.find((candidate) => {
        if (!board.alive[candidate.id] || candidate.cells.length !== 1) return false;
        const head = candidate.cells[0];
        const dx = (head % board.width + .5) - (event.clientX - rect.left - left) / cell;
        const dy = (Math.floor(head / board.width) + .5) - (event.clientY - rect.top - top) / cell;
        return dx * dx + dy * dy < .75 * .75;
      });
    if (arrow) onMove({ type: 'unspool.tap', id: arrow.id });
  };

  return (
    <div className="unspool-stage">
      <div className="unspool-status" aria-live="polite">
        <strong>UnSpool · Màn {board.level}</strong>
        <span>Còn {board.left} mũi tên</span>
      </div>
      {board.lastAction && board.lastAction.result !== 'launch' ? <div className="unspool-feedback" role="status">
        {board.lastAction.result === 'blocked' ? 'Đường ra đang bị chặn.' :
          board.lastAction.result === 'locked' ? 'Cần dọn mũi tên có chìa khóa trước.' :
          board.lastAction.result === 'band' ? 'Cần dọn nhóm màu trước.' :
          board.lastAction.result === 'crack' ? 'Đã phá một lớp giáp, hãy chạm tiếp.' : ''}
      </div> : null}
      <div className="unspool-board" style={{ aspectRatio: `${board.width} / ${board.height}` }}>
        <canvas ref={canvasRef} onPointerDown={handlePointerDown} aria-label={`UnSpool ${board.width} x ${board.height}`} />
        {lockReason ? <div className="board-lock-overlay" role="status">{lockReason}</div> : null}
      </div>
      {board.solved ? <div className="unspool-result" role="status">Đã hoàn thành</div> : null}
    </div>
  );
}
