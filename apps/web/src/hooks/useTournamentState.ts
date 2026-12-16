import { useEffect, useState, useSyncExternalStore } from 'react';
import { tournamentService, type ServiceViewModel } from '../services/tournamentService';

let cachedSnapshot: ServiceViewModel = tournamentService.getViewModel();

function subscribeStore(onStoreChange: () => void): () => void {
  // The connection can finish while the app's lazy bundle/styles are loading.
  // Catch up before React checks the snapshot after subscribing.
  cachedSnapshot = tournamentService.getViewModel();
  return tournamentService.subscribe(() => {
    cachedSnapshot = tournamentService.getViewModel();
    onStoreChange();
  });
}

function getStoreSnapshot(): ServiceViewModel {
  return cachedSnapshot;
}

export function useTournamentState(): ServiceViewModel {
  return useSyncExternalStore(subscribeStore, getStoreSnapshot, getStoreSnapshot);
}

/**
 * Đồng hồ hiển thị mượt trên giao diện (tách biệt với quyết định hạn giờ của service).
 */
export function useNowClock(active = true, intervalMs = 200): number {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!active) return;
    setNow(Date.now());
    const id = window.setInterval(() => {
      setNow(Date.now());
    }, intervalMs);
    return () => window.clearInterval(id);
  }, [active, intervalMs]);

  return now;
}
