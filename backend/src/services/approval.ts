import { pool } from "../db/pool.js";

export async function approveIncident(id: string, actorId: string, decision: "approved" | "false_positive" = "approved") {
  const db = await pool.connect();
  try {
    await db.query("BEGIN");
    const { rows } = await db.query(
      `UPDATE incidents
       SET status = $3, decided_by = $2, decision_channel = 'dashboard', decided_at = now()
       WHERE id = $1 AND status = 'pending_approval' AND NOT is_internal_held AND NOT is_allowlisted
       RETURNING id, incident_code, status, decided_by, decision_channel, decided_at, ioc_type, sanitized_ioc`,
      [id, actorId, decision === "approved" ? "approved_blocked" : "false_positive"],
    );
    const incident = rows[0];
    if (!incident) {
      const existing = await db.query("SELECT 1 FROM incidents WHERE id = $1", [id]);
      await db.query("ROLLBACK");
      return existing.rowCount ? "conflict" : "missing";
    }

    let expires_at = null;
    if (decision === "approved") {
      const block = await db.query(
        `INSERT INTO simulated_blocks
           (incident_id, target_type, target_value, firewall_cmd_draft, blocked_by, expires_at)
         VALUES ($1, $2, $3, $4, $5, now() + interval '24 hours')
         RETURNING expires_at`,
        [id, incident.ioc_type, incident.sanitized_ioc,
          `SIMULATE BLOCK ${incident.ioc_type} ${incident.sanitized_ioc}`, actorId],
      );
      expires_at = block.rows[0].expires_at;
    }
    const result = { ...incident, expires_at };
    await db.query(
      `INSERT INTO audit_logs (event_type, incident_id, actor_id, meta)
       VALUES ($4, $1, $2, $3)`,
      [id, actorId, result, decision === "approved" ? "incident_approved" : "incident_false_positive"],
    );
    await db.query("COMMIT");
    return result;
  } catch (error) {
    await db.query("ROLLBACK");
    throw error;
  } finally {
    db.release();
  }
}
