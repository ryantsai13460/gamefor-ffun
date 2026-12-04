CREATE TABLE arcade_accounts (
  subject TEXT PRIMARY KEY NOT NULL,
  email TEXT NOT NULL,
  status TEXT NOT NULL CHECK(status IN ('pending', 'approved', 'suspended', 'revoked', 'denied')),
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE INDEX arcade_accounts_by_status ON arcade_accounts (status, updated_at DESC);

CREATE TABLE arcade_invites (
  id TEXT PRIMARY KEY NOT NULL,
  digest TEXT UNIQUE NOT NULL,
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL CHECK(expires_at > created_at),
  consumed_at INTEGER,
  revoked_at INTEGER,
  redemption_nonce TEXT UNIQUE
);

CREATE TABLE arcade_settings (
  id INTEGER PRIMARY KEY CHECK(id = 1),
  closed_until INTEGER,
  updated_at INTEGER NOT NULL
);

INSERT INTO arcade_settings (id, closed_until, updated_at) VALUES (1, NULL, 0);

CREATE TABLE arcade_presence (
  subject TEXT PRIMARY KEY REFERENCES arcade_accounts (subject) ON DELETE CASCADE,
  seen_at INTEGER NOT NULL,
  visit_at INTEGER NOT NULL,
  online INTEGER NOT NULL DEFAULT 1 CHECK(online IN (0, 1)),
  game_at INTEGER,
  game_counter_id TEXT
);

CREATE INDEX arcade_recent_presence ON arcade_presence (seen_at);

CREATE TABLE arcade_daily_visits (
  day INTEGER PRIMARY KEY,
  visits INTEGER NOT NULL
);

CREATE TABLE arcade_daily_games (
  day INTEGER NOT NULL,
  game_id TEXT NOT NULL,
  plays INTEGER NOT NULL,
  PRIMARY KEY (day, game_id)
);

-- Presence tracks only the last activity needed for deduplication. Aggregate
-- counters contain no account identifiers.
CREATE TRIGGER arcade_first_visit
AFTER INSERT ON arcade_presence
BEGIN
  INSERT INTO arcade_daily_visits (day, visits) VALUES (NEW.visit_at / 86400000, 1)
    ON CONFLICT (day) DO UPDATE SET visits = visits + 1;
END;

CREATE TRIGGER arcade_later_visit
AFTER UPDATE OF visit_at ON arcade_presence
WHEN NEW.visit_at > OLD.visit_at
BEGIN
  INSERT INTO arcade_daily_visits (day, visits) VALUES (NEW.visit_at / 86400000, 1)
    ON CONFLICT (day) DO UPDATE SET visits = visits + 1;
END;

-- The game ID is only passed through during this statement. No account retains
-- a record of which game they played.
CREATE TRIGGER arcade_count_game
AFTER UPDATE OF game_at ON arcade_presence
WHEN NEW.game_counter_id IS NOT NULL
BEGIN
  INSERT INTO arcade_daily_games (day, game_id, plays) VALUES (NEW.game_at / 86400000, NEW.game_counter_id, 1)
    ON CONFLICT (day, game_id) DO UPDATE SET plays = plays + 1;
  UPDATE arcade_presence SET game_counter_id = NULL WHERE subject = NEW.subject;
END;

CREATE TRIGGER arcade_remove_inactive_account_presence
AFTER UPDATE OF status ON arcade_accounts
WHEN NEW.status <> 'approved' AND OLD.status = 'approved'
BEGIN
  DELETE FROM arcade_presence WHERE subject = NEW.subject;
END;

CREATE TRIGGER arcade_trim_stats
AFTER INSERT ON arcade_daily_visits
BEGIN
  DELETE FROM arcade_presence WHERE seen_at < ((NEW.day - 1) * 86400000);
  DELETE FROM arcade_daily_visits WHERE day < NEW.day - 30;
  DELETE FROM arcade_daily_games WHERE day < NEW.day - 30;
END;
