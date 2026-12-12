import { useEffect, useMemo, useRef, useState } from 'react';
import type { PointerEvent } from 'react';
import type { FlowConnectBoardView, GameMoveAction } from '@game/protocol';
import { decodeLayout, dragFinger, drawTsunagi, letGo, NO_REACH, pressAt } from '@game/game-rules';
import type { Reach } from '@game/game-rules';

interface Props {
  board: FlowConnectBoardView;
  locked: boolean;
  lockReason?: string | null;
  onMove: (action: GameMoveAction) => void;
}

export function FlowConnectStage({ board, locked, lockReason, onMove }: Props) {
  const [lines, setLines] = useState<number[][]>(board.lines);
  const linesRef = useRef(board.lines);
  const surfaceRef = useRef<HTMLDivElement>(null);
  const gesture = useRef<{ pointerId: number; start: number; pair: number; path: number[]; reach: Reach } | null>(null);
  const serverLinesKey = JSON.stringify(board.lines);
  useEffect(() => {
    linesRef.current = board.lines;
    setLines(board.lines);
    gesture.current = null;
  }, [board.layoutCode, board.size, serverLinesKey]);
  const layout = useMemo(() => decodeLayout(board.layoutCode, board.size), [board.layoutCode, board.size]);
  const svg = useMemo(() => layout ? drawTsunagi(layout, {
    lines, board: 'black', marks: 'colours', fill: 'lines', surface: true, style: true,
  }) : '', [layout, lines]);
  if (!layout) return null;

  const cellAt = (event: PointerEvent<HTMLDivElement>): number => {
    const bounds = surfaceRef.current?.getBoundingClientRect();
    if (!bounds) return -1;
    const x = Math.floor((event.clientX - bounds.left) * board.size / bounds.width);
    const y = Math.floor((event.clientY - bounds.top) * board.size / bounds.height);
    return x >= 0 && y >= 0 && x < board.size && y < board.size ? y * board.size + x : -1;
  };
  const begin = (event: PointerEvent<HTMLDivElement>) => {
    if (locked || board.solved || gesture.current) return;
    const start = cellAt(event);
    if (start < 0) return;
    const pressed = pressAt(layout, linesRef.current, start);
    if (pressed.drawing === null) return;
    surfaceRef.current?.setPointerCapture(event.pointerId);
    linesRef.current = pressed.lines.map((line) => [...line]);
    setLines(linesRef.current);
    gesture.current = { pointerId: event.pointerId, start, pair: pressed.drawing, path: [], reach: NO_REACH };
  };
  const move = (event: PointerEvent<HTMLDivElement>) => {
    const active = gesture.current;
    if (!active || active.pointerId !== event.pointerId) return;
    const cell = cellAt(event);
    if (cell < 0 || active.path.at(-1) === cell) return;
    active.path.push(cell);
    const dragged = dragFinger(layout, linesRef.current, active.pair, cell, active.reach);
    active.reach = dragged.reach;
    linesRef.current = dragged.lines.map((line) => [...line]);
    setLines(linesRef.current);
  };
  const finish = (event: PointerEvent<HTMLDivElement>) => {
    const active = gesture.current;
    if (!active || active.pointerId !== event.pointerId) return;
    move(event);
    gesture.current = null;
    linesRef.current = letGo(linesRef.current, layout).map((line) => [...line]);
    setLines(linesRef.current);
    if (JSON.stringify(linesRef.current) !== JSON.stringify(board.lines)) {
      onMove({ type: 'flow.path', start: active.start, path: active.path });
    }
  };
  const cancel = () => {
    gesture.current = null;
    linesRef.current = board.lines;
    setLines(board.lines);
  };

  return <div style={{ width: '100%', display: 'flex', justifyContent: 'center' }}>
    <div style={{ width: 'min(100%, 720px)', position: 'relative' }}>
      <div ref={surfaceRef} role="application" aria-label={`Flow Connect ${board.size}×${board.size}, mức ${board.mark}`}
        onPointerDown={begin} onPointerMove={move} onPointerUp={finish} onPointerCancel={cancel}
        style={{ width: '100%', aspectRatio: '1', touchAction: 'none', cursor: locked ? 'default' : 'crosshair' }}
        dangerouslySetInnerHTML={{ __html: svg }} />
      {locked && lockReason && <div role="status" style={{ position: 'absolute', inset: 0, background: '#0009', display: 'grid', placeItems: 'center', color: '#fff', textAlign: 'center', padding: 20 }}>{lockReason}</div>}
    </div>
  </div>;
}
