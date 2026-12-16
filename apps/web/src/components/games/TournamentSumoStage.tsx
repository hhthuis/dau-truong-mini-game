import React, { useEffect, useRef } from 'react';
import type { SumoBoardView } from '@game/protocol';
import type { SumoSnapshot } from '../../../../../packages/protocol/src/sumo';
import { remoteService } from '../../services/tournamentService';
import './sumo.css';

export const TournamentSumoStage: React.FC<{ board: SumoBoardView; attemptId: string; locked: boolean }> = ({ board, attemptId, locked }) => {
  const frame = useRef<HTMLIFrameElement>(null);
  const snapshot = useRef<SumoSnapshot | null>(null);
  const lock = useRef(locked); lock.current = locked;
  const send = () => frame.current?.contentWindow?.postMessage({
    type: 'sumo.state', snapshot: snapshot.current,
    playerId: board.participantId, connected: Boolean(remoteService?.getViewModel().connected),
  }, location.origin);

  useEffect(() => {
    const unsubscribe = remoteService?.subscribeSumo((state, event) => {
      if (state?.matchId !== attemptId) return;
      snapshot.current = state;
      frame.current?.contentWindow?.postMessage({ type: 'sumo.state', snapshot: state,
        playerId: board.participantId, connected: Boolean(remoteService?.getViewModel().connected) }, location.origin);
      if (event) frame.current?.contentWindow?.postMessage({ type: 'sumo.event', event }, location.origin);
    });
    const receive = (event: MessageEvent) => {
      if (event.origin !== location.origin || event.source !== frame.current?.contentWindow) return;
      if (event.data?.type === 'sumo.ready') {
        frame.current?.contentWindow?.postMessage({ type: 'sumo.state', snapshot: snapshot.current,
          playerId: board.participantId, connected: Boolean(remoteService?.getViewModel().connected) }, location.origin);
      }
      if (event.data?.type === 'sumo.input' && !lock.current && event.data.input?.matchId === attemptId) remoteService?.sendSumoInput(event.data.input);
    };
    window.addEventListener('message', receive);
    return () => { unsubscribe?.(); window.removeEventListener('message', receive); };
  }, [attemptId, board.participantId]);

  return <div className="sumo-stage__arena"><iframe key={attemptId} ref={frame} className="sumo-stage__frame"
    src="/sumo/online.html" title="Sumo Bumpers — vòng thi" allow="autoplay; fullscreen" allowFullScreen onLoad={send} /></div>;
};
