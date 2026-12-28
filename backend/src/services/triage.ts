import { createHash, randomUUID } from "node:crypto";
import type { PoolClient } from "pg";
import { pool } from "../db/pool.js";
import { checkLeakGuard } from "../utils/leak_guard.js";
import type { IocType } from "../validators/ioc_validator.js";
import { allowlist } from "./allowlist_services.js";

const providers = { ip: "abuseipdb", hash: "virustotal", url: "urlscan" };
const scenarios = new Map([
  ["brute_force", { id: "T1110", name: "Brute Force", risk: 80 }],
  ["phishing", { id: "T1566", name: "Phishing", risk: 90 }],
  ["port_scan", { id: "T1046", name: "Network Service Discovery", risk: 40 }],
]);

export function scoreRisk(reputation: number | null, context: number) {
  // Without enrichment, use the scenario alone. Unknown reputation is not a clean verdict.
  const weighted = reputation === null ? context : reputation * 0.7 + context * 0.3;
  const risk_score = Math.min(100, Math.max(0, Math.round(weighted)));
  const severity = risk_score >= 85 ? "critical" : risk_score >= 70 ? "high" : risk_score >= 40 ? "medium" : "low";
  return { risk_score, severity };
}

async function reputation(db: PoolClient, type: IocType, value: string, hash: string) {
  const provider = providers[type];
  const key = [provider, type, hash];
  const cache = await db.query<{ reputation_score: number }>(
    `UPDATE ioc_cache SET hit_count = hit_count + 1
     WHERE provider = $1 AND ioc_type = $2 AND ioc_hash = $3
       AND expires_at > now() AND reputation_score IS NOT NULL
     RETURNING reputation_score`, key,
  );
  const hit = cache.rows[0] !== undefined;

  // Fixed UTC windows. The provider lock protects both counters and cache misses.
  const windows = `provider = $1 AND (window_type, window_start) IN (
    ('minute', date_trunc('minute', now())), ('day', date_trunc('day', now(), 'UTC')))`;
  await db.query(
    `INSERT INTO api_quota_usage (provider, window_type, window_start)
     VALUES ($1, 'minute', date_trunc('minute', now())), ($1, 'day', date_trunc('day', now(), 'UTC'))
     ON CONFLICT DO NOTHING`, [provider],
  );
  const limit = await db.query(
    `SELECT 1 FROM api_quota_usage WHERE ${windows}
     AND requests_used >= CASE WHEN window_type = 'minute' THEN 4 ELSE 500 END`, [provider],
  );
  const limited = !hit && limit.rows.length > 0;
  const counter = hit ? "requests_saved" : limited ? "rate_limit_hits" : "requests_used";
  await db.query(`UPDATE api_quota_usage SET ${counter} = ${counter} + 1 WHERE ${windows}`, [provider]);

  if (hit || limited) {
    return { provider, score: cache.rows[0]?.reputation_score ?? null, cache_hit: hit, quota_limited: limited };
  }

  // Deterministic mock for the demo, independent of the alert scenario.
  const score = parseInt(hash.slice(0, 8), 16) % 101;
  const verdict = score >= 70 ? "malicious" : score >= 40 ? "suspicious" : "clean";
  await db.query(
    `INSERT INTO ioc_cache (provider, ioc_type, ioc_hash, ioc_value, reputation_score, verdict, expires_at, raw_response)
     VALUES ($1, $2, $3, $4, $5, $6, now() + interval '1 hour', '{"mock":true}')
     ON CONFLICT (provider, ioc_type, ioc_hash) DO UPDATE SET
       reputation_score = excluded.reputation_score, verdict = excluded.verdict,
       expires_at = excluded.expires_at, raw_response = excluded.raw_response, created_at = now()`,
    [...key, value, score, verdict],
  );
  return { provider, score, cache_hit: false, quota_limited: false };
}

const digest = (value: string) => createHash("sha256").update(value).digest("hex");

export async function triage(type: IocType, value: string, source: string, category: string) {
  const start = performance.now();
  const guard = checkLeakGuard(type, value);
  const ioc = guard.sanitizedValue;
  const db = await pool.connect();
  try {
    await db.query("BEGIN");
    // One short transaction per provider, including concurrent duplicate alerts.
    await db.query("SELECT pg_advisory_xact_lock(hashtext($1))", [providers[type]]);
    const allowed = !guard.held && await allowlist(db, type, ioc);
    const status = guard.held ? "internal_held" : allowed ? "allowlisted" : "pending_approval";
    const rep = status === "pending_approval" ? await reputation(db, type, ioc, digest(ioc)) : null;
    const scenario = scenarios.get(category);
    const context = scenario?.risk ?? 30;
    const risk = rep ? scoreRisk(rep.score, context) : { risk_score: null, severity: null };
    const details = { provider: rep?.provider, reputation: rep?.score, context, reasons: guard.reasons };
    const key = digest(JSON.stringify([type, ioc, source, category, status]));
    const ms = Math.round(performance.now() - start);
    const previous = await db.query<{ id: string }>(
      `SELECT id FROM incidents WHERE dedup_key = $1 AND status = $2 AND cooldown_until > now()
       ORDER BY cooldown_until DESC LIMIT 1 FOR UPDATE`, [key, status],
    );
    const duplicate = previous.rows[0];
    const fields = [risk.risk_score, risk.severity, details, rep?.cache_hit ?? false, rep?.quota_limited ?? false, ms];
    const returning = `RETURNING id, incident_code, status, risk_score, severity, mitre_id, mitre_name,
      is_allowlisted, cache_hit, quota_limited, occurrence_count, cooldown_until, triage_ms`;
    const result = duplicate
      ? await db.query(
        `UPDATE incidents SET risk_score=$1, severity=$2, score_details=$3, cache_hit=$4, quota_limited=$5,
         triage_ms=$6, occurrence_count=occurrence_count+1, last_seen_at=GREATEST(last_seen_at, now())
         WHERE id=$7 ${returning}`, [...fields, duplicate.id],
      )
      : await db.query(
        `INSERT INTO incidents (risk_score, severity, score_details, cache_hit, quota_limited, triage_ms,
           incident_code, source, category, ioc_type, sanitized_ioc, mitre_id, mitre_name, is_internal_held,
           is_allowlisted, is_simulated, dedup_key, status, cooldown_until)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,now()+interval '5 minutes')
         ${returning}`,
        [...fields, "INC-" + randomUUID().replace(/-/g, "").slice(0, 20), source, category, type, ioc,
          scenario?.id, scenario?.name, guard.held, allowed, source === "simulator", key, status],
      );
    const incident = result.rows[0];
    const should_notify = !duplicate && status === "pending_approval";
    await db.query(
      "INSERT INTO audit_logs (event_type, incident_id, meta) VALUES ('alert_ingested', $1, $2)",
      [incident.id, { ...incident, ...details, should_notify }],
    );
    await db.query("COMMIT");
    return { ...incident, should_notify, held: guard.held, reasons: guard.reasons, sanitized_ioc: ioc };
  } catch (err) {
    await db.query("ROLLBACK");
    throw err;
  } finally {
    db.release();
  }
}
