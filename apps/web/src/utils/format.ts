import type { AttemptStatus, Difficulty, TournamentStatus } from '@game/protocol';

/**
 * Định dạng số nguyên theo chuẩn tiếng Việt (VD: 3000 -> "3.000").
 */
export function formatNumberVi(value: number): string {
  return new Intl.NumberFormat('vi-VN').format(value);
}

/**
 * Định dạng đồng hồ đếm ngược MM:SS từ mili-giây còn lại.
 */
export function formatCountdownClock(remainingMs: number): string {
  const clampedSec = Math.max(0, Math.ceil(remainingMs / 1000));
  const minutes = Math.floor(clampedSec / 60);
  const seconds = clampedSec % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

/**
 * Định dạng thời gian hoàn thành chính xác tới 0,01 giây theo chuẩn tiếng Việt (VD: 00:42,18).
 */
export function formatElapsedVi(elapsedMs: number | null): string {
  if (elapsedMs === null || elapsedMs < 0) return 'Chưa hoàn thành';
  const totalCentiseconds = Math.round(elapsedMs / 10);
  const cs = totalCentiseconds % 100;
  const totalSeconds = Math.floor(totalCentiseconds / 100);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')},${String(cs).padStart(2, '0')}`;
}

export function formatClockTimeVi(timestampMs: number): string {
  return new Date(timestampMs).toLocaleTimeString('vi-VN', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

export function getDifficultyBadgeClass(difficulty: Difficulty): string {
  switch (difficulty) {
    case 'easy':
      return 'badge badge--emerald';
    case 'medium':
      return 'badge badge--cyan';
    case 'hard':
      return 'badge badge--coral';
  }
}

export function getDifficultyLabel(difficulty: Difficulty, gameKey?: string, levelRef?: string): string {
  if (gameKey === 'flow-connect' && levelRef) {
    const match = /^fc:(\d+):([1-5])$/.exec(levelRef);
    if (match) return `Lưới ${match[1]}×${match[1]} · Mức ${match[2]}`;
  }
  switch (difficulty) {
    case 'easy':
      return '★ Dễ';
    case 'medium':
      return '★★ Vừa';
    case 'hard':
      return '★★★ Khó';
  }
}

export function getTournamentStatusLabel(
  status: TournamentStatus,
  attemptStatus: AttemptStatus | null,
): { label: string; badgeClass: string } {
  if (status === 'DRAFT') {
    return { label: 'Bản nháp', badgeClass: 'badge badge--violet' };
  }
  if (status === 'LOBBY') {
    return { label: 'Phòng chờ đang mở', badgeClass: 'badge badge--emerald' };
  }
  if (status === 'ENDED') {
    return { label: 'Giải đã kết thúc', badgeClass: 'badge badge--yellow' };
  }
  switch (attemptStatus) {
    case 'COUNTDOWN':
      return { label: 'Đếm ngược mở bàn', badgeClass: 'badge badge--cyan' };
    case 'RUNNING':
      return { label: 'Đang thi đấu', badgeClass: 'badge badge--emerald' };
    case 'AWAITING_EXTENSION':
      return { label: 'Chờ host gia hạn', badgeClass: 'badge badge--amber' };
    case 'CLOSING':
      return { label: 'Đang chốt kết quả', badgeClass: 'badge badge--cyan' };
    case 'CLOSED':
      return { label: 'Đã chốt vòng', badgeClass: 'badge badge--violet' };
    case 'INTERRUPTED':
      return { label: 'Lượt bị gián đoạn', badgeClass: 'badge badge--coral' };
    default:
      return { label: 'Đang diễn ra', badgeClass: 'badge badge--cyan' };
  }
}
