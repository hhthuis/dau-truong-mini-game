import React from 'react';
import type { ConnectionStatus as ConnectionStatusType } from '@game/protocol';
import { BrandLogo } from '../illustrations/BrandLogo';
import { ArcadeIcon } from '../illustrations/ArcadeIcon';
import { ConnectionStatus } from './ConnectionStatus';
import { Button } from './Button';
import { MusicControls } from './MusicControls';

export type ThemeMode = 'dark' | 'light';
export type ActiveArea = 'player' | 'host';

interface AppShellProps {
  theme: ThemeMode;
  onToggleTheme: () => void;
  activeArea: ActiveArea;
  onSwitchArea: (area: ActiveArea) => void;
  onGoHome: () => void;
  connectionStatus: ConnectionStatusType;
  quietMode?: boolean;
  toastMessage?: { text: string; tone: 'info' | 'success' | 'warning' | 'danger' } | null;
  onDismissToast?: () => void;
  children: React.ReactNode;
  footerSlot?: React.ReactNode;
}

export const AppShell: React.FC<AppShellProps> = ({
  theme,
  onToggleTheme,
  activeArea,
  onSwitchArea,
  onGoHome,
  connectionStatus,
  quietMode = false,
  toastMessage,
  onDismissToast,
  children,
  footerSlot,
}) => {
  const toneClass =
    toastMessage?.tone === 'success'
      ? 'status-banner--emerald'
      : toastMessage?.tone === 'warning'
        ? 'status-banner--amber'
        : toastMessage?.tone === 'danger'
          ? 'status-banner--coral'
          : 'status-banner--cyan';

  return (
    <div className={`app-shell ${quietMode ? 'app-shell--quiet' : ''}`.trim()}>
      <div className="app-shell__decor" aria-hidden="true" />

      <header className="topbar">
        <div className="topbar__inner">
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
            <BrandLogo
              onClick={onGoHome}
              subtitle="MINI GAME"
            />
          </div>

          <div className="topbar__actions">
            <ConnectionStatus status={connectionStatus} isSimulated />

            {activeArea === 'host' ? <Button variant="secondary" size="sm" onClick={() => onSwitchArea('player')} leftIcon={<ArcadeIcon name="gamepad" size={17} />}>Màn Người chơi</Button> : null}

            <Button
              variant="surface"
              size="sm"
              onClick={onToggleTheme}
              leftIcon={<ArcadeIcon name={theme === 'dark' ? 'sun' : 'moon'} size={17} />}
              aria-label={theme === 'dark' ? 'Chuyển sang chế độ sáng' : 'Chuyển sang chế độ tối'}
            >
              <span className="hide-on-compact-mobile">{theme === 'dark' ? 'Sáng' : 'Tối'}</span>
            </Button>
          </div>
        </div>
      </header>

      <main className="main-container">
        {toastMessage ? (
          <div
            role="status"
            aria-live="polite"
            className={`status-banner ${toneClass}`}
            style={{
              marginBottom: '20px',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <ArcadeIcon
                name={
                  toastMessage.tone === 'danger' || toastMessage.tone === 'warning'
                    ? 'alert'
                    : toastMessage.tone === 'success'
                      ? 'check'
                      : 'info'
                }
                size={20}
              />
              <span>{toastMessage.text}</span>
            </div>
            {onDismissToast ? (
              <button
                type="button"
                className="arcade-btn arcade-btn--ghost arcade-btn--sm"
                onClick={onDismissToast}
                aria-label="Đóng thông báo"
              >
                Ẩn
              </button>
            ) : null}
          </div>
        ) : null}

        {children}
      </main>

      {footerSlot}
      <MusicControls />
    </div>
  );
};
