BEGIN;

CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  username VARCHAR(64) NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  full_name VARCHAR(100) NOT NULL,
  role VARCHAR(20) NOT NULL CHECK (role IN ('analyst','admin')),
  telegram_user_id BIGINT UNIQUE,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS incidents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  incident_code VARCHAR(24) NOT NULL UNIQUE,
  source VARCHAR(32) NOT NULL CHECK (source IN ('network','file','url','simulator')),
  category VARCHAR(32) NOT NULL,
  ioc_type VARCHAR(16) NOT NULL CHECK (ioc_type IN ('ip','hash','url','domain')),
  sanitized_ioc TEXT NOT NULL,
  risk_score SMALLINT CHECK (risk_score BETWEEN 0 AND 100),
  severity VARCHAR(16) CHECK (severity IN ('low','medium','high','critical')),
  mitre_id VARCHAR(16),
  mitre_name VARCHAR(128),
  score_details JSONB NOT NULL DEFAULT '{}',
  is_internal_held BOOLEAN NOT NULL DEFAULT false,
  is_allowlisted BOOLEAN NOT NULL DEFAULT false,
  cache_hit BOOLEAN NOT NULL DEFAULT false,
  quota_limited BOOLEAN NOT NULL DEFAULT false,
  is_simulated BOOLEAN NOT NULL DEFAULT false,
  dedup_key VARCHAR(128) NOT NULL,
  occurrence_count INTEGER NOT NULL DEFAULT 1,
  cooldown_until TIMESTAMPTZ,
  last_seen_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  status VARCHAR(24) NOT NULL CHECK (status IN ('rejected','internal_held','allowlisted','pending_approval','approved_blocked','false_positive','expired')),
  decided_by UUID REFERENCES users(id),
  decision_channel VARCHAR(16) CHECK (decision_channel IN ('dashboard','telegram')),
  decided_at TIMESTAMPTZ,
  telegram_message_id BIGINT,
  triage_ms INTEGER,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_incidents_dedup ON incidents (dedup_key, cooldown_until);
CREATE INDEX IF NOT EXISTS idx_incidents_status ON incidents (status, created_at DESC);

CREATE TABLE IF NOT EXISTS ioc_cache (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  provider VARCHAR(32) NOT NULL CHECK (provider IN ('virustotal','abuseipdb','urlscan')),
  ioc_type VARCHAR(16) NOT NULL,
  ioc_hash CHAR(64) NOT NULL,
  ioc_value TEXT NOT NULL,
  verdict VARCHAR(24) NOT NULL DEFAULT 'unknown' CHECK (verdict IN ('clean','suspicious','malicious','unknown')),
  reputation_score SMALLINT,
  raw_response JSONB,
  hit_count INTEGER NOT NULL DEFAULT 0,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (provider, ioc_type, ioc_hash)
);

CREATE TABLE IF NOT EXISTS api_quota_usage (
  provider VARCHAR(32) NOT NULL,
  window_type VARCHAR(8) NOT NULL CHECK (window_type IN ('minute','day')),
  window_start TIMESTAMPTZ NOT NULL,
  requests_used INTEGER NOT NULL DEFAULT 0,
  requests_saved INTEGER NOT NULL DEFAULT 0,
  rate_limit_hits INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (provider, window_type, window_start)
);

CREATE TABLE IF NOT EXISTS allowlist (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  entry_type VARCHAR(16) NOT NULL CHECK (entry_type IN ('ip','cidr','domain','hash','url')),
  value TEXT NOT NULL UNIQUE,
  reason TEXT,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_by UUID REFERENCES users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS simulated_blocks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  incident_id UUID NOT NULL UNIQUE REFERENCES incidents(id) ON DELETE CASCADE,
  target_type VARCHAR(16) NOT NULL,
  target_value TEXT NOT NULL,
  firewall_cmd_draft TEXT NOT NULL,
  status VARCHAR(16) NOT NULL DEFAULT 'active' CHECK (status IN ('active','expired')),
  blocked_by UUID REFERENCES users(id),
  blocked_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at TIMESTAMPTZ NOT NULL
);

CREATE TABLE IF NOT EXISTS audit_logs (
  id BIGSERIAL PRIMARY KEY,
  event_type VARCHAR(48) NOT NULL,
  incident_id UUID,
  actor_id UUID,
  message TEXT,
  meta JSONB NOT NULL DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

COMMIT;
