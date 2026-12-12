import React, { useRef, useState } from 'react';
import { GAME_SELECTION_CATALOG, type GameCatalogItem } from '@game/game-rules';
import type { RoomSnapshot } from '@game/protocol';
import { HeroTrophyIllustration } from '../../components/illustrations/HeroTrophyIllustration';
import { GameArtwork } from '../../components/illustrations/GameArtwork';
import { ArcadeIcon } from '../../components/illustrations/ArcadeIcon';
import { Button } from '../../components/ui/Button';
import { GameCard } from '../../components/ui/GameCard';
import { Modal } from '../../components/ui/Modal';

interface LandingJoinScreenProps {
  connected?: boolean;
  snapshot: RoomSnapshot;
  storedSessionHint: {
    code: string;
    sessionToken: string;
    participantId: string;
    displayName: string;
  } | null;
  onJoinRoom: (
    code: string,
    name: string,
  ) => Promise<{ ok: boolean; errorMessage?: string; fieldErrors?: Record<string, string> }>;
  onResumeSession: (code: string, sessionToken: string) => void;
}

export const LandingJoinScreen: React.FC<LandingJoinScreenProps> = ({
  connected = true,
  snapshot,
  storedSessionHint,
  onJoinRoom,
  onResumeSession,
}) => {
  const [code, setCode] = useState(snapshot.status === 'LOBBY' || snapshot.status === 'IN_PROGRESS' ? snapshot.code : '');
  const [name, setName] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [generalError, setGeneralError] = useState<string | null>(null);
  const [selectedGame, setSelectedGame] = useState<GameCatalogItem | null>(null);

  const codeInputRef = useRef<HTMLInputElement | null>(null);
  const nameInputRef = useRef<HTMLInputElement | null>(null);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setFieldErrors({});
    setGeneralError(null);

    const result = await onJoinRoom(code, name);
    if (!result.ok) {
      if (result.fieldErrors && Object.keys(result.fieldErrors).length > 0) {
        setFieldErrors(result.fieldErrors);
      } else if (result.errorMessage) {
        setGeneralError(result.errorMessage);
      }
    }
  };


  const handleJumpToJoinFromGuide = () => {
    setSelectedGame(null);
    window.setTimeout(() => {
      if (!code.trim()) codeInputRef.current?.focus();
      else nameInputRef.current?.focus();
      codeInputRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 60);
  };
  return (
    <div>
      {/* HERO 2 CỘT TRÊN DESKTOP · ƯU TIÊN FORM THAM GIA Ở VÙNG NHÌN ĐẦU TRÊN MOBILE */}
      <section className="landing-hero" aria-label="Tham gia giải đấu Đấu Trường Mini Game">
        <div className="landing-hero__brand">
          <div className="landing-hero__artwork">
            <HeroTrophyIllustration />
          </div>
        </div>

        <div className="landing-hero__join">
          <div className="arcade-card arcade-card--elevated">
            {storedSessionHint && storedSessionHint.code === snapshot.code ? (
              <div
                className="status-banner status-banner--cyan"
                style={{
                  marginBottom: '18px',
                  flexDirection: 'column',
                  gap: '10px',
                }}
              >
                <div>
                  <strong>Phát hiện phiên đang tham gia trên trình duyệt này:</strong>
                  <div style={{ fontSize: '0.92rem', color: 'var(--text-secondary)', marginTop: '2px' }}>
                    {storedSessionHint.displayName} · #{storedSessionHint.participantId} (Phòng {storedSessionHint.code})
                  </div>
                </div>
                <Button
                  variant="secondary"
                  size="sm"
                  fullWidth
                  onClick={() => onResumeSession(storedSessionHint.code, storedSessionHint.sessionToken)}
                  leftIcon={<ArcadeIcon name="refresh" size={17} />}
                >
                  Kết nối lại đúng bàn & thành tích cũ
                </Button>
              </div>
            ) : null}

            <form onSubmit={handleSubmit} noValidate style={{ display: 'grid', gap: '16px' }}>
              <div className="form-field">
                <label className="form-label" htmlFor="join-room-code">
                  <span>Mã phòng</span>
                  <span className="tabular-nums" style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                    {code.trim().length}/6
                  </span>
                </label>
                <input
                  ref={codeInputRef}
                  id="join-room-code"
                  name="code"
                  type="text"
                  inputMode="text"
                  pattern="[A-Za-z0-9]{6}"
                  autoComplete="off"
                  maxLength={6}
                  placeholder="AB12CD"
                  value={code}
                  onChange={(e) => {
                    const roomCode = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
                    setCode(roomCode);
                    if (fieldErrors['code']) setFieldErrors((prev) => ({ ...prev, code: '' }));
                  }}
                  aria-invalid={Boolean(fieldErrors['code'])}
                  aria-describedby={fieldErrors['code'] ? 'join-code-error' : undefined}
                  className={`form-input form-input--code ${fieldErrors['code'] ? 'form-input--error' : ''}`.trim()}
                />
                {fieldErrors['code'] ? (
                  <div id="join-code-error" className="form-error" role="alert">
                    <ArcadeIcon name="alert" size={16} />
                    <span>{fieldErrors['code']}</span>
                  </div>
                ) : null}
              </div>

              <div className="form-field">
                <label className="form-label" htmlFor="join-display-name">
                  <span>Tên</span>
                  <span className="tabular-nums" style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                    {name.trim().length}/32
                  </span>
                </label>
                <input
                  ref={nameInputRef}
                  id="join-display-name"
                  name="name"
                  type="text"
                  maxLength={36}
                  placeholder="Nhập tên của bạn"
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    if (fieldErrors['name']) setFieldErrors((prev) => ({ ...prev, name: '' }));
                  }}
                  aria-invalid={Boolean(fieldErrors['name'])}
                  aria-describedby={fieldErrors['name'] ? 'join-name-error' : undefined}
                  className={`form-input ${fieldErrors['name'] ? 'form-input--error' : ''}`.trim()}
                />
                {fieldErrors['name'] ? (
                  <div id="join-name-error" className="form-error" role="alert">
                    <ArcadeIcon name="alert" size={16} />
                    <span>{fieldErrors['name']}</span>
                  </div>
                ) : null}
              </div>

              {generalError ? (
                <div className="status-banner status-banner--coral" role="alert">
                  <ArcadeIcon name="alert" size={18} />
                  <span>{generalError}</span>
                </div>
              ) : null}

              <Button
                type="submit"
                disabled={!connected}
                disabledReason="Đang kết nối tới máy chủ"
                variant="primary"
                size="lg"
                fullWidth
                leftIcon={<ArcadeIcon name="play" size={20} />}
              >
                Tham gia giải
              </Button>
            </form>
          </div>
        </div>
      </section>

      {/* DANH MỤC MINI GAME */}
      <section aria-label={`Danh mục ${GAME_SELECTION_CATALOG.length} mini game`}>
        <div className="games-grid">
          {GAME_SELECTION_CATALOG.map((game) => (
            <GameCard key={game.key} game={game} onSelect={setSelectedGame} />
          ))}
        </div>
      </section>

      {/* HỘP THOẠI HƯỚNG DẪN NGẮN KHI CHẠM THẺ GAME */}

      <Modal
        open={Boolean(selectedGame)}
        title={selectedGame ? `${selectedGame.name} · Cách chơi` : 'Cách chơi'}
        onClose={() => setSelectedGame(null)}
      >
        {selectedGame ? (
          <div style={{ display: 'grid', gap: '16px' }}>
            <div style={{ borderRadius: 'var(--radius-lg)', overflow: 'hidden', height: '160px' }}>
              <GameArtwork gameKey={selectedGame.key} />
            </div>
            <ul style={{ margin: 0, paddingLeft: '20px', display: 'grid', gap: '8px', color: 'var(--text-secondary)' }}>
              {selectedGame.howToPlay.map((step, index) => <li key={index}>{step}</li>)}
            </ul>
            <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
              <Button variant="primary" onClick={handleJumpToJoinFromGuide} leftIcon={<ArcadeIcon name="play" size={17} />}>
                Nhập mã phòng tham gia
              </Button>
            </div>
          </div>
        ) : null}
      </Modal>
    </div>
  );
};
