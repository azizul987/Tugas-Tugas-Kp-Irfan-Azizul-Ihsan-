import type { Request, Response } from "express";
import { pool } from "../db/pool.js";

export async function metrics(_req: Request, res: Response) {
  try {
    // Each lookup updates both windows. A quota-limited miss still checked the cache.
    const { rows } = await pool.query(`
      WITH quota AS (
        SELECT sum(requests_saved) AS hits,
               sum(requests_used + requests_saved + rate_limit_hits) AS checks
        FROM api_quota_usage WHERE window_type = 'day'
      )
      SELECT count(*)::int AS total_incidents,
        (count(*) FILTER (WHERE status = 'approved_blocked'))::int AS approved,
        (count(*) FILTER (WHERE status = 'false_positive'))::int AS false_positive,
        (count(*) FILTER (WHERE status = 'pending_approval'))::int AS pending_approval,
        (SELECT coalesce(round(100.0 * hits / nullif(checks, 0), 2), 0)::float FROM quota) AS cache_hit_rate,
        (SELECT coalesce(hits, 0)::float FROM quota) AS api_requests_saved,
        coalesce((SELECT round(avg((meta->>'triage_ms')::int), 2)
                  FROM audit_logs WHERE event_type = 'alert_ingested'),
                 round(avg(triage_ms), 2), 0)::float AS avg_triage_time_ms
      FROM incidents`);
    res.json(rows[0]);
  } catch {
    res.status(500).json({ error: "Metrics unavailable" });
  }
}

export function csvCell(value: unknown) {
  let text = String(value ?? "");
  if (/^[\s\p{Cf}]*[=+@\-＝＋＠－]|^[\t\r\n]/u.test(text)) text = "'" + text;
  return /[",\r\n]/.test(text) ? '"' + text.replace(/"/g, '""') + '"' : text;
}

function exportIoc(type: string, value: string) {
  if (type !== "url") return value;
  // Paths, credentials, queries and fragments can contain secrets.
  try { return new URL(value).origin; } catch { return "[INVALID_URL]"; }
}

export async function exportIncidents(_req: Request, res: Response) {
  try {
    const { rows } = await pool.query(
      `SELECT id, ioc_type, sanitized_ioc, risk_score, severity, status
       FROM incidents ORDER BY created_at, id`,
    );
    const lines = rows.map(row => [
      row.id, row.ioc_type, exportIoc(row.ioc_type, row.sanitized_ioc),
      row.risk_score, row.severity, row.status,
    ].map(csvCell).join(","));
    lines.unshift("id,ioc_type,ioc_value,risk_score,severity,status");
    res.set("Cache-Control", "no-store").set("Content-Disposition", 'attachment; filename="incidents.csv"').type("text/csv")
      .send(lines.join("\r\n") + "\r\n");
  } catch {
    res.status(500).json({ error: "Export failed" });
  }
}
