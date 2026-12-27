CREATE EXTENSION IF NOT EXISTS pgcrypto;

INSERT INTO users (username, password_hash, full_name, role)
VALUES ('admin', crypt(:'admin_pass', gen_salt('bf', 10)), 'Administrator', 'admin')
ON CONFLICT (username) DO NOTHING;

INSERT INTO allowlist (entry_type, value, reason, created_by)
SELECT v.entry_type, v.value, v.reason, u.id
FROM (VALUES
  ('cidr', '127.0.0.0/8', 'Loopback'),
  ('ip',   '8.8.8.8',     'DNS Google'),
  ('ip',   '1.1.1.1',     'DNS Cloudflare')
) AS v(entry_type, value, reason)
CROSS JOIN users u
WHERE u.username = 'admin'
ON CONFLICT (value) DO NOTHING;
