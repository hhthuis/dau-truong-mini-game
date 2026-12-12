import { useEffect, useRef, useState } from 'react';
import type { GameMoveAction, WaterSortBoardView } from '@game/protocol';
import { Scene } from '../../vendor/decanta/render/scene';
import { WaterStage as SimpleWaterStage } from './M4Stages';
import './decantaSource.css';

interface Props {
  board: WaterSortBoardView;
  locked: boolean;
  lockReason?: string | null;
  onMove: (action: GameMoveAction) => void;
}

/** Decanta's Pixi bottle renderer and pour animation, fed by the tournament board. */
export default function DecantaStage({ board, locked, lockReason, onMove }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<Scene | null>(null);
  const boardRef = useRef(board);
  const lockedRef = useRef(locked);
  const onMoveRef = useRef(onMove);
  const ready = useRef(false);
  const puzzleKey = useRef('');
  const [failed, setFailed] = useState(false);

  boardRef.current = board;
  lockedRef.current = locked;
  onMoveRef.current = onMove;

  const syncBoard = () => {
    const scene = sceneRef.current;
    if (!ready.current || !scene || scene.isAnimating) return;
    const next = boardRef.current;
    const nextKey = JSON.stringify(next.initialTubes);
    if (puzzleKey.current !== nextKey || scene.state.capacity !== next.capacity ||
      JSON.stringify(scene.state.tubes) !== JSON.stringify(next.tubes)) {
      puzzleKey.current = nextKey;
      scene.setLevel({ tubes: next.tubes.map((tube) => [...tube]), capacity: next.capacity });
    }
    scene.moves = next.moveCount;
    scene.interactionEnabled = !lockedRef.current;
  };

  useEffect(() => {
    let cancelled = false;
    let observer: ResizeObserver | null = null;
    const scene = new Scene();
    sceneRef.current = scene;
    scene.interactionEnabled = false;
    scene.onMoveRequest = (from, to) => {
      if (lockedRef.current) return;
      scene.interactionEnabled = false;
      onMoveRef.current({ type: 'water.pour', from, to });
    };
    scene.onChange = () => syncBoard();
    const onVisibility = () => { if (document.hidden) scene.pause(); else scene.resume(); };

    // React StrictMode replays effects in development. Defer WebGL creation so
    // its first cleanup happens before Pixi can initialize the same canvas twice.
    const initTimer = window.setTimeout(() => void scene.init(canvas.current!).then(() => {
      if (cancelled) { scene.app.destroy(false, { children: true }); return; }
      ready.current = true;
      syncBoard();
      observer = new ResizeObserver(() => {
        if (!stage.current || !ready.current) return;
        scene.app.renderer.resize(stage.current.clientWidth, stage.current.clientHeight);
        scene.relayout();
      });
      observer.observe(stage.current!);
      document.addEventListener('visibilitychange', onVisibility);
    }).catch((error) => { console.error('Decanta renderer failed', error); if (!cancelled) setFailed(true); }), 0);

    return () => {
      cancelled = true;
      window.clearTimeout(initTimer);
      ready.current = false;
      observer?.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
      scene.onMoveRequest = undefined;
      scene.onChange = undefined;
      if (sceneRef.current === scene) sceneRef.current = null;
      if (scene.app.renderer) scene.app.destroy(false, { children: true });
    };
  }, []);

  useEffect(() => { syncBoard(); }, [board, locked]);

  if (failed) return <SimpleWaterStage board={board} locked={locked} onMove={onMove} />;
  return <div className="decanta-stage" ref={stage}>
    <canvas ref={canvas} className="decanta-canvas" aria-label={`Bàn Water Sort gồm ${board.tubes.length} chai`} />
    {lockReason ? <div className="decanta-lock" role="status">{lockReason}</div> : null}
  </div>;
}
