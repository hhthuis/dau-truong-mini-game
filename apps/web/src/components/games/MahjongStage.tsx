import { useMemo, useState } from 'react';
import type { GameMoveAction, MahjongBoardView } from '@game/protocol';
import { isMahjongFree } from '@game/game-rules';
import riichiSvg from '../../../public/mahjong/riichi.svg?raw';
import './mahjongSource.css';

// External <use> references cannot resolve the artwork's nested SVG symbols
// reliably. Keep the unchanged source definitions in the board's own SVG.
const riichiDefs = riichiSvg.slice(riichiSvg.indexOf('<defs>') + '<defs>'.length, riichiSvg.indexOf('</defs>'));

interface Props {
  board: MahjongBoardView;
  locked: boolean;
  lockReason?: string | null;
  onMove: (action: GameMoveAction) => void;
}

// Tile geometry, three dimensional bevel and Riichi artwork follow ffalt/mah.
// The tournament server owns matching, the shared deal and the undo allowance.
export function MahjongStage({ board, locked, lockReason, onMove }: Props) {
  const [selected, setSelected] = useState<number | null>(null);
  const draw = useMemo(() => board.tiles.map((tile, index) => ({
    ...tile, index,
    px: (77 * tile.x - 16 * tile.z) / 2,
    py: (102 * tile.y - 16 * tile.z) / 2,
  })).sort((a, b) => a.z - b.z || a.x + a.y - b.x - b.y || a.x - b.x), [board.tiles]);
  const active = draw.filter((tile) => !tile.removed);
  const minX = Math.min(...draw.map((tile) => tile.px)) - 10;
  const minY = Math.min(...draw.map((tile) => tile.py)) - 10;
  const width = Math.max(...draw.map((tile) => tile.px + 82)) - minX + 10;
  const height = Math.max(...draw.map((tile) => tile.py + 107)) - minY + 10;
  const chosen = selected !== null && !board.tiles[selected]?.removed ? selected : null;

  const choose = (index: number) => {
    if (locked || !isMahjongFree(board, index)) return;
    if (chosen === index) { setSelected(null); return; }
    if (chosen !== null && board.tiles[chosen].group === board.tiles[index].group && isMahjongFree(board, chosen)) {
      onMove({ type: 'mahjong.match', first: chosen, second: index });
      setSelected(null);
      return;
    }
    setSelected(index);
  };

  return <div className="mah-stage">
    <div className="mah-toolbar">
      <span className="mah-pairs">{board.history.length} / {board.tiles.length / 2} cặp</span>
      <div className="mah-toolbar-actions">
        <button type="button" className="mah-shuffle" disabled={locked || (board.shuffleUsed ?? 0) >= 2 || board.tiles.every((tile) => tile.removed)} onClick={() => { setSelected(null); onMove({ type: 'mahjong.shuffle' }); }}>
          Xáo quân ({2 - (board.shuffleUsed ?? 0)})
        </button>
        <button type="button" className="mah-undo" disabled={locked || board.undoUsed >= 2 || board.history.length === 0} onClick={() => { setSelected(null); onMove({ type: 'mahjong.undo' }); }}>
          Hoàn tác ({2 - board.undoUsed})
        </button>
      </div>
    </div>
    <div className="mah-viewport" aria-label="Bàn Mahjong">
      <svg className="mah-board" xmlnsXlink="http://www.w3.org/1999/xlink" viewBox={`${minX} ${minY} ${width} ${height}`} role="group" aria-label="Bàn Mahjong Solitaire">
        <defs dangerouslySetInnerHTML={{ __html: riichiDefs }} />
        {active.map((tile) => {
          const free = isMahjongFree(board, tile.index);
          return <g key={tile.index} transform={`translate(${tile.px},${tile.py})`} className={`mah-draw${free ? ' mah-free' : ' mah-blocked'}${chosen === tile.index ? ' mah-selected' : ''}`}
            role={free ? 'button' : 'img'} tabIndex={free && !locked ? 0 : -1}
            aria-label={`Quân ${tile.face.replace('t_', '')}, tầng ${tile.z + 1}${free ? ', có thể chọn' : ', đang bị chặn'}`}
            onClick={() => choose(tile.index)} onKeyDown={(event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); choose(tile.index); } }}>
            <rect className="mah-shadow" x="-3" y="-2" width="87" height="115" rx="13" />
            <g className="mah-tile">
              <rect className="mah-side" x="5" y="5" width="75" height="100" rx="10" />
              <rect className="mah-stone" x="0" y="0" width="75" height="100" rx="10" />
              <rect className="mah-bevel" x="1.5" y="1.5" width="72" height="97" rx="8.5" />
              <use href={`#${tile.face}`} x="5" y="5" width="65" height="90" />
            </g>
          </g>;
        })}
      </svg>
    </div>
    {lockReason && <div className="board-lock-overlay" role="status">{lockReason}</div>}
  </div>;
}
