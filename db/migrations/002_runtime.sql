CREATE TABLE room_checkpoints (
  tournament_id TEXT PRIMARY KEY REFERENCES tournaments(id),
  state_json TEXT NOT NULL CHECK (json_valid(state_json)),
  updated_at INTEGER NOT NULL
) STRICT;
