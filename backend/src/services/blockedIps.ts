import { randomUUID } from "node:crypto";
import { rename, unlink, writeFile } from "node:fs/promises";
import { isIP } from "node:net";
import { pool } from "../db/pool.js";

async function exportActiveIps() {
  const path = process.env.BLOCKED_IPS_PATH || "blocked_ips.txt";
  const temp = path + "." + randomUUID() + ".tmp";
  await pool.query(
    "UPDATE simulated_blocks SET status = 'expired' WHERE status = 'active' AND expires_at <= now()",
  );
  const { rows } = await pool.query<{ target_value: string }>(
    `SELECT DISTINCT target_value FROM simulated_blocks
     WHERE target_type = 'ip' AND status = 'active' AND expires_at > now()
     ORDER BY target_value`,
  );
  const ips = rows.map(row => row.target_value).filter(ip => isIP(ip) && !ip.includes("%"));
  try {
    await writeFile(temp, ips.map(ip => ip + "\n").join(""), { mode: 0o600 });
    await rename(temp, path);
  } finally {
    await unlink(temp).catch(() => {});
  }
}

// Serialize snapshots so an older query cannot overwrite a newer export.
let pending = Promise.resolve();
export function syncBlockedIps() {
  pending = pending.then(exportActiveIps).catch(() => {
    console.error("Blocked IP export failed. Will retry on the next sync.");
  });
  return pending;
}
