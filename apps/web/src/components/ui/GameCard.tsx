import React from 'react';
import type { GameCatalogItem } from '@game/game-rules';
import { GameArtwork } from '../illustrations/GameArtwork';
import { ArcadeIcon } from '../illustrations/ArcadeIcon';

interface GameCardProps {
  game: GameCatalogItem;
  onSelect: (game: GameCatalogItem) => void;
}

export const GameCard: React.FC<GameCardProps> = ({ game, onSelect }) => (
  <button
    type="button"
    className="game-card"
    onClick={() => onSelect(game)}
    aria-label={`Cách chơi ${game.name}`}
  >
    <div className="game-card__art">
      <GameArtwork gameKey={game.key} />
    </div>
    <div className="game-card__body">
      <h3 style={{ fontSize: '1.2rem', margin: 0 }}>{game.name}</h3>
      <div
        style={{
          display: 'flex',
          justifyContent: 'flex-end',
          alignItems: 'center',
          gap: '4px',
          paddingTop: '10px',
          borderTop: '1px solid var(--border-subtle)',
          color: 'var(--accent-cyan)',
          fontSize: '0.9rem',
          fontWeight: 800,
        }}
      >
        <span>Cách chơi</span>
        <ArcadeIcon name="arrow-right" size={16} />
      </div>
    </div>
  </button>
);
