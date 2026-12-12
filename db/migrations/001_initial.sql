CREATE TABLE host_sessions (
  id TEXT PRIMARY KEY,
  token_hash TEXT NOT NULL UNIQUE,
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL CHECK (expires_at > created_at),
  revoked_at INTEGER
) STRICT;

CREATE TABLE tournaments (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL CHECK (length(trim(name)) BETWEEN 1 AND 120),
  room_code TEXT NOT NULL CHECK (length(room_code) = 6),
  status TEXT NOT NULL CHECK (status IN ('DRAFT','LOBBY','IN_PROGRESS','ENDED')),
  capacity INTEGER NOT NULL CHECK (capacity BETWEEN 2 AND 3000),
  room_version INTEGER NOT NULL DEFAULT 1 CHECK (room_version >= 1),
  host_session_id TEXT REFERENCES host_sessions(id),
  created_at INTEGER NOT NULL,
  locked_at INTEGER,
  ended_at INTEGER,
  ended_reason TEXT,
  ended_note TEXT,
  champion_participant_id TEXT,
  CHECK (status != 'ENDED' OR ended_at IS NOT NULL)
) STRICT;
CREATE UNIQUE INDEX one_active_tournament ON tournaments ((1)) WHERE status != 'ENDED';
CREATE UNIQUE INDEX active_room_code ON tournaments (room_code) WHERE status != 'ENDED';

CREATE TABLE participants (
  id TEXT PRIMARY KEY,
  tournament_id TEXT NOT NULL REFERENCES tournaments(id),
  display_name TEXT NOT NULL CHECK (length(trim(display_name)) BETWEEN 1 AND 40),
  session_hash TEXT NOT NULL UNIQUE,
  join_request_id TEXT NOT NULL,
  joined_at INTEGER NOT NULL,
  disconnected_at INTEGER,
  eligibility TEXT NOT NULL CHECK (eligibility IN ('WAITING','ELIGIBLE','FINISHED','ELIMINATED')),
  eliminated_at_round INTEGER,
  UNIQUE (tournament_id, id),
  UNIQUE (tournament_id, join_request_id)
) STRICT;
CREATE INDEX participant_names ON participants (tournament_id, display_name);

CREATE TABLE rounds (
  id TEXT PRIMARY KEY,
  tournament_id TEXT NOT NULL REFERENCES tournaments(id),
  ordinal INTEGER NOT NULL CHECK (ordinal BETWEEN 1 AND 12),
  game_key TEXT NOT NULL CHECK (game_key IN ('lights-out','memory-match','water-sort','jigsaw','sliding-block','mahjong','tangram','sokoban','flow-connect','game-2048','bubble-shooter','sudoku')),
  difficulty TEXT NOT NULL CHECK (difficulty IN ('easy','medium','hard')),
  level_ref TEXT NOT NULL,
  level_version TEXT NOT NULL,
  duration_ms INTEGER NOT NULL CHECK (duration_ms > 0),
  qualifying_slots INTEGER NOT NULL CHECK (qualifying_slots BETWEEN 1 AND 3000),
  restart_allowed INTEGER NOT NULL CHECK (restart_allowed IN (0,1)),
  UNIQUE (tournament_id, ordinal),
  UNIQUE (tournament_id, id)
) STRICT;

CREATE TABLE attempts (
  id TEXT PRIMARY KEY,
  tournament_id TEXT NOT NULL,
  round_id TEXT NOT NULL,
  attempt_no INTEGER NOT NULL CHECK (attempt_no > 0),
  status TEXT NOT NULL CHECK (status IN ('COUNTDOWN','RUNNING','AWAITING_EXTENSION','CLOSING','CLOSED','INTERRUPTED','VOIDED')),
  version INTEGER NOT NULL DEFAULT 1 CHECK (version > 0),
  seed TEXT NOT NULL,
  level_ref TEXT NOT NULL,
  initial_state_json TEXT NOT NULL CHECK (json_valid(initial_state_json)),
  starts_at INTEGER NOT NULL,
  ends_at INTEGER NOT NULL CHECK (ends_at > starts_at),
  paused_at INTEGER,
  total_paused_ms INTEGER NOT NULL DEFAULT 0 CHECK (total_paused_ms >= 0),
  input_epoch INTEGER NOT NULL DEFAULT 1 CHECK (input_epoch > 0),
  effective_slots INTEGER NOT NULL CHECK (effective_slots BETWEEN 1 AND 3000),
  closed_at INTEGER,
  close_reason TEXT,
  FOREIGN KEY (tournament_id, round_id) REFERENCES rounds(tournament_id, id),
  UNIQUE (round_id, attempt_no),
  UNIQUE (tournament_id, id),
  CHECK (status != 'CLOSED' OR closed_at IS NOT NULL)
) STRICT;
CREATE UNIQUE INDEX one_open_attempt ON attempts (tournament_id)
WHERE status IN ('COUNTDOWN','RUNNING','AWAITING_EXTENSION','CLOSING','INTERRUPTED');

CREATE TABLE attempt_players (
  attempt_id TEXT NOT NULL,
  participant_id TEXT NOT NULL,
  tournament_id TEXT NOT NULL,
  eligibility_at_start TEXT NOT NULL CHECK (eligibility_at_start IN ('WAITING','ELIGIBLE','FINISHED','ELIMINATED')),
  initial_state_ref TEXT NOT NULL,
  PRIMARY KEY (attempt_id, participant_id),
  FOREIGN KEY (tournament_id, attempt_id) REFERENCES attempts(tournament_id, id),
  FOREIGN KEY (tournament_id, participant_id) REFERENCES participants(tournament_id, id)
) STRICT;

CREATE TABLE round_results (
  attempt_id TEXT NOT NULL,
  participant_id TEXT NOT NULL,
  result_status TEXT NOT NULL CHECK (result_status IN ('FINISHED','UNFINISHED')),
  elapsed_ms REAL CHECK (elapsed_ms >= 0),
  finish_order INTEGER CHECK (finish_order > 0),
  rank INTEGER CHECK (rank > 0),
  qualified INTEGER CHECK (qualified IN (0,1)),
  progress_summary TEXT NOT NULL,
  finished_at INTEGER,
  PRIMARY KEY (attempt_id, participant_id),
  FOREIGN KEY (attempt_id, participant_id) REFERENCES attempt_players(attempt_id, participant_id),
  CHECK (result_status != 'FINISHED' OR (elapsed_ms IS NOT NULL AND finish_order IS NOT NULL)),
  CHECK (qualified IS NOT 1 OR result_status = 'FINISHED'),
  UNIQUE (attempt_id, finish_order),
  UNIQUE (attempt_id, rank)
) STRICT;

CREATE TABLE host_events (
  command_id TEXT PRIMARY KEY,
  tournament_id TEXT NOT NULL REFERENCES tournaments(id),
  attempt_id TEXT,
  actor_id TEXT REFERENCES host_sessions(id),
  event_type TEXT NOT NULL,
  request_json TEXT NOT NULL CHECK (json_valid(request_json)),
  response_json TEXT NOT NULL CHECK (json_valid(response_json)),
  before_value TEXT,
  after_value TEXT,
  room_version INTEGER NOT NULL CHECK (room_version > 0),
  created_at INTEGER NOT NULL,
  FOREIGN KEY (tournament_id, attempt_id) REFERENCES attempts(tournament_id, id)
) STRICT;
CREATE INDEX host_event_history ON host_events (tournament_id, created_at);
CREATE INDEX host_session_expiry ON host_sessions (expires_at);
