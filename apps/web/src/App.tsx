import { createRequestId } from './utils/requestId';
import React, { useEffect, useState } from 'react';
import type { GameMoveAction, RoundConfig } from '@game/protocol';
import {
  AppShell,
  type ActiveArea,
  type ThemeMode,
} from './components/ui/AppShell';
import { Button } from './components/ui/Button';
import { DevPreviewDock } from './components/DevPreviewDock';
import { ArcadeIcon } from './components/illustrations/ArcadeIcon';
import { useNowClock, useTournamentState } from './hooks/useTournamentState';
import {
  tournamentService,
  type DevScenarioId,
  isPreview,
  previewService,
  remoteService,
} from './services/tournamentService';
import { LandingJoinScreen } from './screens/player/LandingJoinScreen';
import { LobbyScreen } from './screens/player/LobbyScreen';
import { PrepareRoundScreen } from './screens/player/PrepareRoundScreen';
import { PlayingAndExtensionScreen } from './screens/player/PlayingAndExtensionScreen';
import { RoundResultScreen } from './screens/player/RoundResultScreen';
import { SpectatorWatchScreen } from './screens/player/SpectatorWatchScreen';
import { TournamentEndScreen } from './screens/player/TournamentEndScreen';
import { HostConfigScreen } from './screens/host/HostConfigScreen';
import { HostLiveScreen } from './screens/host/HostLiveScreen';
import { HostHistoryScreen } from './screens/host/HostHistoryScreen';

type HostTab = 'config' | 'live' | 'history';

function detectInitialArea(): ActiveArea {
  if (
    typeof window !== 'undefined' &&
    window.location.pathname.startsWith('/host')
  ) {
    return 'host';
  }
  return 'player';
}

export const App: React.FC = () => {
  const vm = useTournamentState();
  const {
    snapshot,
    player,
    leaderboard,
    hostOverview,
    hostEvents,
    archives,
    storedSessionHint,
  } = vm;

  const [hostSecret, setHostSecret] = useState('');
  const [loginBusy, setLoginBusy] = useState(false);
  const [theme, setTheme] = useState<ThemeMode>('dark');
  const [activeArea, setActiveArea] = useState<ActiveArea>(detectInitialArea);
  const [hostTab, setHostTab] = useState<HostTab>(() =>
    snapshot.status === 'DRAFT' ? 'config' : 'live',
  );
  const [spectatorAcknowledgedRound, setSpectatorAcknowledgedRound] = useState<
    number | null
  >(null);
  const [forcePlayerLanding, setForcePlayerLanding] = useState(false);
  const [toast, setToast] = useState<{
    text: string;
    tone: 'info' | 'success' | 'warning' | 'danger';
  } | null>(null);
  const [isMobileViewport, setIsMobileViewport] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth < 1024 : false,
  );

  const hasLiveTimer =
    snapshot.status === 'IN_PROGRESS' &&
    (snapshot.currentAttempt?.status === 'COUNTDOWN' ||
      snapshot.currentAttempt?.status === 'RUNNING');
  const nowMs = useNowClock(hasLiveTimer, 200) + (vm.clockOffsetMs || 0);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
  }, [theme]);

  useEffect(() => {
    const onResize = () => setIsMobileViewport(window.innerWidth < 1024);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const showToast = (
    text: string,
    tone: 'info' | 'success' | 'warning' | 'danger' = 'info',
  ) => {
    setToast({ text, tone });
  };

  // Xác định màn hình Người chơi đang hiển thị theo đúng máy trạng thái M0
  const resolvePlayerScreen = () => {
    if (forcePlayerLanding) {
      return { key: 'landing', label: '1. Trang đầu & Tham gia giải' } as const;
    }

    if (!player) {
      if (snapshot.status === 'ENDED') {
        return { key: 'end', label: '7. Kết quả giải' } as const;
      }
      return { key: 'landing', label: '1. Trang đầu & Tham gia giải' } as const;
    }

    if (snapshot.status === 'ENDED') {
      return { key: 'end', label: '7. Kết quả giải' } as const;
    }

    if (snapshot.status === 'LOBBY' || !snapshot.currentAttempt) {
      return { key: 'lobby', label: '2. Phòng chờ' } as const;
    }

    const attempt = snapshot.currentAttempt;

    // Nếu người chơi đã bị loại ở vòng trước (hoặc đã bấm "Tiếp tục theo dõi giải" sau khi dừng bước)
    const eliminatedEarlier =
      player.eligibility === 'ELIMINATED' &&
      player.eliminatedAtRound !== null &&
      player.eliminatedAtRound < attempt.roundNumber;
    const optedIntoWatchThisRound =
      player.eligibility === 'ELIMINATED' &&
      spectatorAcknowledgedRound === attempt.roundNumber;

    if (eliminatedEarlier || optedIntoWatchThisRound) {
      return { key: 'watch', label: '6. Chế độ theo dõi (Chỉ xem)' } as const;
    }

    if (attempt.status === 'COUNTDOWN') {
      return { key: 'prepare', label: '3. Chuẩn bị vòng' } as const;
    }

    if (attempt.status === 'CLOSED') {
      return { key: 'result', label: '5. Kết quả vòng' } as const;
    }

    return { key: 'play', label: '4. Đang thi' } as const;
  };

  const playerScreen = resolvePlayerScreen();
  const isQuietCompetitionScreen =
    activeArea === 'player' && playerScreen.key === 'play';

  const currentScreenLabel =
    activeArea === 'player'
      ? playerScreen.label
      : hostTab === 'config'
        ? '8. Host · Cấu hình giải'
        : hostTab === 'live'
          ? '9. Host · Điều hành trực tiếp'
          : '10. Host · Xem lại lịch sử';

  // ==================== HANDLERS ====================

  const handleSwitchArea = (nextArea: ActiveArea) => {
    setActiveArea(nextArea);
    void remoteService?.setArea(nextArea);
    if (nextArea === 'host') {
      setHostTab(snapshot.status === 'DRAFT' ? 'config' : 'live');
    }
    if (typeof window !== 'undefined') {
      const targetPath = nextArea === 'host' ? '/host' : '/';
      if (window.location.pathname !== targetPath) {
        window.history.pushState({}, '', targetPath);
      }
    }
  };

  const handleGoHome = () => {
    if (activeArea === 'host') handleSwitchArea('player');
    tournamentService.leaveLocalView();
    setSpectatorAcknowledgedRound(null);
    setForcePlayerLanding(true);
    if (typeof window !== 'undefined') window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const handleJoinRoom = async (code: string, name: string) => {
    const res = await tournamentService.joinRoom({
      code,
      name,
      requestId: `join-${createRequestId()}`,
    });
    if (!res.ok) {
      return {
        ok: false,
        errorMessage: res.error.message,
        fieldErrors: res.error.fieldErrors,
      };
    }
    setSpectatorAcknowledgedRound(null);
    setForcePlayerLanding(false);
    showToast(
      `Chào mừng ${res.data.player.displayName}! Bạn đã nhận mã #${res.data.participantId}.`,
      'success',
    );
    return { ok: true };
  };

  const handleResumeSession = async (code: string, sessionToken: string) => {
    const res = await tournamentService.resumeRoom({ code, sessionToken });
    if (!res.ok) {
      showToast(res.error.message, 'danger');
      return;
    }
    setForcePlayerLanding(false);
    showToast('Đã kết nối lại và đồng bộ bàn chơi.', 'success');
  };

  const handleGameMove = async (action: GameMoveAction) => {
    const attempt = snapshot.currentAttempt;
    if (!attempt || !player) return;
    const res = await tournamentService.submitMove({
      attemptId: attempt.attemptId,
      inputEpoch: attempt.inputEpoch,
      seq: player.lastAcceptedSeq + 1,
      action,
    });
    if (!res.ok) {
      showToast(res.error.message, 'warning');
      return;
    }
    if (res.data.justFinished) {
      showToast(
        'Chúc mừng! Bạn đã hoàn thành bàn chơi và được ghi nhận thời gian.',
        'success',
      );
    }
  };

  const handleRestartBoard = async () => {
    const attempt = snapshot.currentAttempt;
    if (!attempt || !player) return;
    const res = await tournamentService.restartBoard(
      attempt.attemptId,
      attempt.inputEpoch,
      player.lastAcceptedSeq + 1,
    );
    if (!res.ok) {
      showToast(res.error.message, 'warning');
      return;
    }
    showToast(
      'Đã đặt lại bàn ban đầu. Đồng hồ chung vẫn tiếp tục chạy.',
      'info',
    );
  };

  const handleSelectDevScenario = (scenario: DevScenarioId) => {
    setSpectatorAcknowledgedRound(null);
    setToast(null);
    const targetArea = previewService?.applyDevScenario(scenario) || 'player';
    setActiveArea(targetArea);
    if (scenario === '9-host-config') setHostTab('config');
    else if (scenario === '11-host-history') setHostTab('history');
    else if (targetArea === 'host') setHostTab('live');
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
  };

  return (
    <AppShell
      theme={theme}
      onToggleTheme={() =>
        setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))
      }
      activeArea={activeArea}
      onSwitchArea={handleSwitchArea}
      onGoHome={handleGoHome}
      connectionStatus={
        vm.connected === false
          ? 'DISCONNECTED'
          : (player?.connectionStatus ?? 'CONNECTED')
      }
      quietMode={isQuietCompetitionScreen}
      toastMessage={toast}
      onDismissToast={() => setToast(null)}
      footerSlot={
        isPreview ? (
          <DevPreviewDock
            currentScreenLabel={currentScreenLabel}
            canTogglePlayerNetwork={Boolean(player)}
            isDisconnected={player?.connectionStatus === 'DISCONNECTED'}
            canSimulateRoundActions={Boolean(
              snapshot.status === 'IN_PROGRESS' &&
                snapshot.currentAttempt &&
                snapshot.currentAttempt.status !== 'CLOSED',
            )}
            onSelectScenario={handleSelectDevScenario}
            onToggleNetwork={() => {
              previewService?.simulateTogglePlayerConnection();
              const updated = tournamentService.getViewModel().player;
              if (updated?.connectionStatus === 'CONNECTED') {
                showToast('Đã kết nối lại và đồng bộ bàn chơi.', 'success');
              } else {
                showToast(
                  'Đang kết nối lại… Đồng hồ của vòng vẫn chạy.',
                  'warning',
                );
              }
            }}
            onSimulateBotFinish={(count) =>
              previewService?.simulateBotFinishes(count)
            }
            onExpireTimer={() => previewService?.simulateExpireTimerNow()}
            onSimulateInterrupt={() => {
              previewService?.simulateSystemInterruption();
              showToast('Đã giả lập sự cố gián đoạn lượt thi.', 'danger');
            }}
          />
        ) : undefined
      }
    >
      {vm.connectionError ? (
        <p role="alert" className="arcade-card">
          {vm.connectionError}
        </p>
      ) : null}
      {activeArea === 'host' && !isPreview && !vm.hostAuthenticated ? (
        <form
          className="arcade-card"
          style={{
            maxWidth: 480,
            margin: '40px auto',
            display: 'grid',
            gap: 16,
          }}
          onSubmit={async (event) => {
            event.preventDefault();
            if (loginBusy) return;
            setLoginBusy(true);
            const result = await remoteService!.loginHost(hostSecret);
            setHostSecret('');
            setLoginBusy(false);
            if (!result.ok) showToast(result.error.message, 'danger');
          }}
        >
          <h1>Đăng nhập quản trò</h1>
          <label htmlFor="host-secret">Bí mật quản trò</label>
          <input
            id="host-secret"
            className="form-input"
            type="password"
            autoComplete="current-password"
            value={hostSecret}
            onChange={(event) => setHostSecret(event.target.value)}
            required
          />
          <Button type="submit" disabled={loginBusy}>
            {loginBusy ? 'Đang xác thực…' : 'Đăng nhập'}
          </Button>
        </form>
      ) : activeArea === 'host' ? (
        <div style={{ display: 'grid', gap: '18px' }}>
          {/* THANH CHUYỂN 3 MÀN HÌNH QUẢN TRÒ */}
          <nav
            aria-label="Điều hướng phân hệ Host"
            style={{
              display: 'flex',
              gap: '10px',
              flexWrap: 'wrap',
              padding: '6px',
              background: 'var(--bg-surface)',
              borderRadius: 'var(--radius-lg)',
              border: '2px solid var(--border-subtle)',
            }}
          >
            <Button
              variant={hostTab === 'config' ? 'primary' : 'ghost'}
              size="sm"
              onClick={() => setHostTab('config')}
              leftIcon={<ArcadeIcon name="sliders" size={16} />}
            >
              1. Cấu hình giải
            </Button>
            <Button
              variant={hostTab === 'live' ? 'primary' : 'ghost'}
              size="sm"
              disabled={snapshot.status === 'DRAFT'}
              disabledReason={
                snapshot.status === 'DRAFT'
                  ? 'Mở phòng trước khi điều hành'
                  : undefined
              }
              onClick={() => setHostTab('live')}
              leftIcon={<ArcadeIcon name="play" size={16} />}
            >
              2. Điều hành trực tiếp
            </Button>
            <Button
              variant={hostTab === 'history' ? 'primary' : 'ghost'}
              size="sm"
              onClick={() => setHostTab('history')}
              leftIcon={<ArcadeIcon name="history" size={16} />}
            >
              3. Xem lại kết quả & lịch sử
            </Button>
          </nav>

          {hostTab === 'config' ? (
            <HostConfigScreen
              liveMode={!isPreview}
              key={`${snapshot.tournamentId}-${snapshot.status}`}
              snapshot={snapshot}
              onSaveDraft={async ({
                name,
                capacity,
                rounds,
              }: {
                name: string;
                capacity: number;
                rounds: RoundConfig[];
              }) => {
                const res = await tournamentService.saveDraftConfig({
                  commandId: `cmd-save-${createRequestId()}`,
                  expectedVersion: snapshot.roomVersion,
                  name,
                  capacity,
                  rounds,
                });
                if (!res.ok) {
                  showToast(res.error.message, 'danger');
                  return {
                    ok: false,
                    fieldErrors: res.error.fieldErrors,
                    message: res.error.message,
                  };
                }
                showToast('Đã lưu bản nháp cấu hình giải đấu.', 'success');
                return { ok: true };
              }}
              onOpenLobby={async ({
                name,
                capacity,
                rounds,
              }: {
                name: string;
                capacity: number;
                rounds: RoundConfig[];
              }) => {
                const res = await tournamentService.openLobby({
                  commandId: `cmd-open-${createRequestId()}`,
                  expectedVersion: snapshot.roomVersion,
                  name,
                  capacity,
                  rounds,
                });
                if (!res.ok) {
                  showToast(res.error.message, 'danger');
                  return {
                    ok: false,
                    fieldErrors: res.error.fieldErrors,
                    message: res.error.message,
                  };
                }
                showToast(
                  `Đã mở phòng ${res.data.code} và khóa cấu hình giải!`,
                  'success',
                );
                return { ok: true };
              }}
              onStartNewDraft={async (tpl) => {
                if (isPreview) {
                  previewService!.createNewDraft(tpl);
                  return true;
                }
                const result = await remoteService!.createNewDraft(tpl);
                if (!result.ok) {
                  showToast(result.error.message, 'danger');
                  return false;
                }
                showToast('Đã tạo bản nháp giải mới.', 'success');
                return true;
              }}
              onGoToLiveControl={() => setHostTab('live')}
            />
          ) : null}

          {hostTab === 'live' ? (
            <HostLiveScreen
              snapshot={snapshot}
              overview={hostOverview}
              leaderboard={leaderboard}
              hostEvents={hostEvents}
              nowMs={nowMs}
              queryParticipants={({ search, filter, page, pageSize }) =>
                tournamentService.queryHostParticipants({
                  search,
                  filter,
                  page,
                  pageSize,
                })
              }
              onStartTournament={async () => {
                const res = await tournamentService.startFirstRound(
                  `cmd-start-${createRequestId()}`,
                  5_000,
                );
                if (!res.ok) showToast(res.error.message, 'danger');
                else
                  showToast(
                    'Đã khóa đăng ký mới và bắt đầu đếm ngược Vòng 1!',
                    'success',
                  );
              }}
              onAdjustTime={async (deltaMs) => {
                if (!snapshot.currentAttempt) return;
                const res = await tournamentService.adjustRoundTime({
                  commandId: `cmd-time-${createRequestId()}`,
                  attemptId: snapshot.currentAttempt.attemptId,
                  deltaMs,
                });
                if (!res.ok) showToast(res.error.message, 'warning');
                else
                  showToast(
                    'Đã cập nhật thời hạn mới cho lượt đang thi.',
                    'success',
                  );
              }}
              onCloseRound={async () => {
                if (!snapshot.currentAttempt) return;
                const res = await tournamentService.closeCurrentRound(
                  `cmd-close-${createRequestId()}`,
                  snapshot.currentAttempt.attemptId,
                );
                if (!res.ok) showToast(res.error.message, 'warning');
                else showToast('Đã chốt kết quả vòng thi!', 'success');
              }}
              onNextRound={async () => {
                const res = await tournamentService.openNextRound(
                  `cmd-next-${createRequestId()}`,
                  5_000,
                );
                if (!res.ok) showToast(res.error.message, 'danger');
                else
                  showToast(
                    `Đang đếm ngược mở Vòng ${res.data.roundNumber}!`,
                    'success',
                  );
              }}
              onRetryRound={async () => {
                const res =
                  await tournamentService.retryCurrentRoundWithNewLevel(
                    `cmd-retry-${createRequestId()}`,
                    5_000,
                  );
                if (!res.ok) showToast(res.error.message, 'danger');
                else
                  showToast(
                    `Đã tạo lượt thi lại #${res.data.attemptNo} với màn mới!`,
                    'success',
                  );
              }}
              onEndTournament={async (reason) => {
                const res = await tournamentService.endTournament({
                  commandId: `cmd-end-${createRequestId()}`,
                  confirm: true,
                  reason,
                });
                if (!res.ok) showToast(res.error.message, 'danger');
                else showToast('Đã đóng giải đấu và lưu kết quả.', 'warning');
              }}
              onCreateNewDraft={() => {
                void tournamentService.createNewDraft('2-rounds');
                setHostTab('config');
              }}
              onOpenHistoryTab={() => setHostTab('history')}
            />
          ) : null}

          {hostTab === 'history' ? (
            <HostHistoryScreen
              archives={archives}
              queryArchiveResults={({
                attemptId,
                search,
                onlyQualified,
                page,
                pageSize,
              }) =>
                tournamentService.queryHostParticipants({
                  attemptId,
                  search,
                  filter: onlyQualified ? 'QUALIFIED' : 'ALL',
                  page,
                  pageSize,
                })
              }
              onBackToLive={() =>
                setHostTab(snapshot.status === 'DRAFT' ? 'config' : 'live')
              }
            />
          ) : null}
        </div>
      ) : (
        /* PHÂN HỆ NGƯỜI CHƠI (8 MÀN HÌNH) */
        <>
          {playerScreen.key === 'landing' ? (
            <LandingJoinScreen
              connected={vm.connected ?? true}
              snapshot={snapshot}
              storedSessionHint={storedSessionHint}
              onJoinRoom={handleJoinRoom}
              onResumeSession={handleResumeSession}
            />
          ) : null}

          {playerScreen.key === 'lobby' && player ? (
            <LobbyScreen snapshot={snapshot} player={player} />
          ) : null}

          {playerScreen.key === 'prepare' && snapshot.currentAttempt ? (
            <PrepareRoundScreen
              snapshot={snapshot}
              attempt={snapshot.currentAttempt}
              nowMs={nowMs}
            />
          ) : null}

          {playerScreen.key === 'play' && snapshot.currentAttempt && player ? (
            <PlayingAndExtensionScreen
              snapshot={snapshot}
              attempt={snapshot.currentAttempt}
              player={player}
              leaderboard={leaderboard}
              nowMs={nowMs}
              isMobileViewport={isMobileViewport}
              inputPending={vm.inputPending}
              onMove={handleGameMove}
              onRestartBoard={handleRestartBoard}
              onReconnectNow={() => {
                if (storedSessionHint) {
                  handleResumeSession(
                    storedSessionHint.code,
                    storedSessionHint.sessionToken,
                  );
                } else {
                  previewService?.simulateTogglePlayerConnection();
                  showToast('Đã kết nối lại và đồng bộ bàn chơi.', 'success');
                }
              }}
            />
          ) : null}

          {playerScreen.key === 'result' &&
          snapshot.currentAttempt &&
          player ? (
            <RoundResultScreen
              snapshot={snapshot}
              attempt={snapshot.currentAttempt}
              player={player}
              leaderboard={leaderboard}
              onContinueSpectating={() =>
                setSpectatorAcknowledgedRound(
                  snapshot.currentAttempt?.roundNumber ?? null,
                )
              }
            />
          ) : null}

          {playerScreen.key === 'watch' && player ? (
            <SpectatorWatchScreen
              snapshot={snapshot}
              player={player}
              leaderboard={leaderboard}
              nowMs={nowMs}
              onLeaveToLanding={() => tournamentService.leaveLocalView()}
            />
          ) : null}

          {playerScreen.key === 'end' ? (
            <TournamentEndScreen
              snapshot={snapshot}
              player={player}
              onBackToHome={handleGoHome}
            />
          ) : null}
        </>
      )}
    </AppShell>
  );
};
