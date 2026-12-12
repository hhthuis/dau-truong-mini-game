import { createHash, randomBytes } from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import { buildTwoRoundTemplate, validateTournamentConfig } from '@game/game-rules';
import type { ServerConfig } from '../config.js';

const hash = () => createHash('sha256').update(randomBytes(32)).digest('hex');

export function seedDemo(db: DatabaseSync, config: ServerConfig): boolean {
  if (config.environment !== 'demo') throw new Error('seed:demo chỉ được phép chạy với GAME_ENV=demo.');
  const rounds = buildTwoRoundTemplate(3);
  rounds[0].qualifyingSlots = 2;
  const validation = validateTournamentConfig({ name: 'Giải demo hai vòng', capacity: 3, rounds });
  if (!validation.valid) throw new Error('Cấu hình seed demo không hợp lệ.');
  const now = Date.now();
  db.exec('BEGIN IMMEDIATE');
  try {
    if (db.prepare('SELECT id FROM tournaments WHERE id = ?').get('demo-tournament')) {
      db.exec('COMMIT');
      return false;
    }
    db.prepare('INSERT INTO host_sessions (id, token_hash, created_at, expires_at) VALUES (?, ?, ?, ?)')
      .run('demo-host', hash(), now, now + 86_400_000);
    db.prepare(`INSERT INTO tournaments
      (id, name, room_code, status, capacity, host_session_id, created_at)
      VALUES (?, ?, ?, 'LOBBY', 3, ?, ?)`).run('demo-tournament', 'Giải demo hai vòng', 'GA2026', 'demo-host', now);
    const insertRound = db.prepare(`INSERT INTO rounds
      (id, tournament_id, ordinal, game_key, difficulty, level_ref, level_version, duration_ms, qualifying_slots, restart_allowed)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`);
    for (const round of rounds) {
      insertRound.run(`demo-round-${round.roundNumber}`, 'demo-tournament', round.roundNumber,
        round.gameKey, round.difficulty, round.levelRef, '1', round.durationMs, round.qualifyingSlots, Number(round.restartAllowed));
    }
    const insertPlayer = db.prepare(`INSERT INTO participants
      (id, tournament_id, display_name, session_hash, join_request_id, joined_at, eligibility)
      VALUES (?, 'demo-tournament', ?, ?, ?, ?, 'WAITING')`);
    ['Minh', 'Lan', 'An'].forEach((name, index) => insertPlayer.run(`demo-player-${index + 1}`, name, hash(), `demo-join-${index + 1}`, now));
    db.prepare(`INSERT INTO host_events
      (command_id, tournament_id, actor_id, event_type, request_json, response_json, room_version, created_at)
      VALUES ('demo-seed', 'demo-tournament', 'demo-host', 'SEED_DEMO', '{}', '{"ok":true}', 1, ?)`).run(now);
    db.exec('COMMIT');
    return true;
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}
