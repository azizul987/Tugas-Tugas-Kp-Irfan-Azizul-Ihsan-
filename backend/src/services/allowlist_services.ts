import type { PoolClient } from "pg";
import type { IocType } from "../validators/ioc_validator.js";

export async function allowlist(db: PoolClient, type: IocType, value: string) {
  const host = type === "url" ? new URL(value).hostname.replace(/\.$/, "") : null;
  const result = await db.query(
    `SELECT 1 FROM allowlist
     WHERE is_active AND CASE
       WHEN entry_type = 'ip' THEN $1::inet = value::inet
       WHEN entry_type = 'cidr' THEN $1::inet <<= value::cidr
       WHEN entry_type = 'domain' THEN lower(value) = $2
       WHEN entry_type = 'hash' THEN lower(value) = $3
       WHEN entry_type = 'url' THEN value = $4
       ELSE false END
     LIMIT 1`,
    [type === "ip" ? value : null, host, type === "hash" ? value : null, type === "url" ? value : null],
  );
  return result.rows.length > 0;
}
