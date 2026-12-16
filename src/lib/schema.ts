// Kuaf Hisobchi AI — database schema (run at server start, idempotent)
export const SCHEMA_SQL = `
-- Kuaf Hisobchi AI — database schema
-- All money is stored as BIGINT so'm (no floating point errors).

CREATE TABLE IF NOT EXISTS sources (
  id          SERIAL PRIMARY KEY,
  name        TEXT NOT NULL,
  color       TEXT NOT NULL DEFAULT '#0f766e',
  description TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS funds (
  id              SERIAL PRIMARY KEY,
  name            TEXT NOT NULL,
  color           TEXT NOT NULL DEFAULT '#0f766e',
  monthly_plan    BIGINT NOT NULL DEFAULT 0,      -- planned monthly spending limit
  min_reserve_pct INT NOT NULL DEFAULT 0          -- warn when balance falls below this % of plan
);

-- How each income source is split into funds (percent per source must sum to 100)
CREATE TABLE IF NOT EXISTS allocation_rules (
  id        SERIAL PRIMARY KEY,
  source_id INT NOT NULL REFERENCES sources(id) ON DELETE CASCADE,
  fund_id   INT NOT NULL REFERENCES funds(id) ON DELETE CASCADE,
  percent   NUMERIC(5,2) NOT NULL CHECK (percent > 0 AND percent <= 100),
  UNIQUE (source_id, fund_id)
);

CREATE TABLE IF NOT EXISTS users (
  id              SERIAL PRIMARY KEY,
  email           TEXT NOT NULL UNIQUE,
  full_name_enc   TEXT NOT NULL,                  -- AES-256-GCM encrypted
  password_hash   TEXT NOT NULL,                  -- Argon2id
  role            TEXT NOT NULL CHECK (role IN ('director','accountant','head')),
  fund_id         INT REFERENCES funds(id),       -- for department heads: the only fund they can see
  totp_secret_enc TEXT,                           -- AES-256-GCM encrypted
  totp_enabled    BOOLEAN NOT NULL DEFAULT FALSE,
  telegram_id     BIGINT UNIQUE,
  lang            TEXT NOT NULL DEFAULT 'uz',
  session_version INT NOT NULL DEFAULT 1,         -- bump to log out everywhere
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Append-only ledger. Every row is chained to the previous one with HMAC-SHA256.
-- kind: income (money in from a source), allocation (source -> fund split),
--       expense (money out of a fund), transfer (fund -> fund)
CREATE TABLE IF NOT EXISTS ledger (
  id               BIGSERIAL PRIMARY KEY,
  ts               TIMESTAMPTZ NOT NULL,
  kind             TEXT NOT NULL CHECK (kind IN ('income','allocation','expense','transfer')),
  amount           BIGINT NOT NULL CHECK (amount > 0),
  source_id        INT REFERENCES sources(id),
  fund_id          INT REFERENCES funds(id),
  to_fund_id       INT REFERENCES funds(id),
  parent_id        BIGINT REFERENCES ledger(id),  -- allocation rows point to their income row
  counterparty_enc TEXT,                          -- AES-256-GCM encrypted
  description      TEXT NOT NULL DEFAULT '',
  category         TEXT NOT NULL DEFAULT '',
  created_by       INT REFERENCES users(id),
  prev_hash        TEXT NOT NULL,
  hash             TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS ledger_fund_idx ON ledger(fund_id, kind);
CREATE INDEX IF NOT EXISTS ledger_ts_idx ON ledger(ts);

-- Expense requests wait for approval before they reach the ledger
CREATE TABLE IF NOT EXISTS expense_requests (
  id               SERIAL PRIMARY KEY,
  fund_id          INT NOT NULL REFERENCES funds(id),
  amount           BIGINT NOT NULL CHECK (amount > 0),
  counterparty_enc TEXT,
  description      TEXT NOT NULL DEFAULT '',
  category         TEXT NOT NULL DEFAULT '',
  status           TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected')),
  flags            JSONB NOT NULL DEFAULT '[]',   -- anomaly warnings
  via              TEXT NOT NULL DEFAULT 'web',   -- web | telegram | ai-receipt
  requested_by     INT REFERENCES users(id),
  decided_by       INT REFERENCES users(id),
  decided_at       TIMESTAMPTZ,
  ledger_id        BIGINT REFERENCES ledger(id),
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Tamper-evident audit log (also HMAC chained)
CREATE TABLE IF NOT EXISTS audit_log (
  id         BIGSERIAL PRIMARY KEY,
  ts         TIMESTAMPTZ NOT NULL DEFAULT now(),
  user_id    INT REFERENCES users(id),
  action     TEXT NOT NULL,
  details    JSONB NOT NULL DEFAULT '{}',
  ip         TEXT,
  prev_hash  TEXT NOT NULL,
  hash       TEXT NOT NULL
);

-- Actions prepared by the AI. Nothing is executed until the same user presses "Confirm".
-- One-time: status moves pending -> done | cancelled; proposals expire after 30 minutes.
CREATE TABLE IF NOT EXISTS ai_actions (
  id         TEXT PRIMARY KEY,                    -- random, unguessable
  user_id    INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind       TEXT NOT NULL,                       -- create_request | add_income | decide_request | set_plan
  payload    JSONB NOT NULL,
  status     TEXT NOT NULL DEFAULT 'pending',
  result     JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at TIMESTAMPTZ NOT NULL
);

-- One-time codes for linking a Telegram account to a web account
CREATE TABLE IF NOT EXISTS link_tokens (
  token_hash TEXT PRIMARY KEY,                    -- SHA-256 of the token, never the token itself
  user_id    INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at TIMESTAMPTZ NOT NULL
);
`;
