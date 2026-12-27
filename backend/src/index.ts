import "dotenv/config";
import express from "express";
import { pool } from "./db/pool.js";
import { login, requireAuth, type AuthRequest } from "./middlewares/auth.js";
import { verifyHmac, type RawBodyRequest } from "./middlewares/hmac.js";
import { checkLeakGuard } from "./utils/leak_guard.js";
import { isIocType, isValidIoc } from "./validators/ioc_validator.js";

const app = express();
app.use(express.json({ verify: (req, _res, buf) => { (req as RawBodyRequest).rawBody = buf; } }));

app.get("/", (_req, res) => res.send("ok"));
app.get("/api/health", async (_req, res) => {
  try { await pool.query("SELECT 1"); res.json({ status: "ok", db: "up" }); }
  catch (err) { console.error(err); res.status(503).json({ status: "error", db: "down" }); }
});

app.post("/api/auth/login", login);
app.get("/api/auth/me", requireAuth, (req: AuthRequest, res) => res.json({ user: req.user }));
app.use("/api/dashboard", requireAuth);
app.get("/api/dashboard", (req: AuthRequest, res) => res.json({ status: "ok", user: req.user }));

app.post("/api/alerts/ingest", verifyHmac, (req, res) => {
  const { ioc_type, ioc_value } = (req.body ?? {}) as { ioc_type?: unknown; ioc_value?: unknown };
  if (!isIocType(ioc_type) || typeof ioc_value !== "string" || !isValidIoc(ioc_type, ioc_value.trim())) {
    return res.status(400).json({ error: "Invalid ioc_type or ioc_value" });
  }
  const guard = checkLeakGuard(ioc_type, ioc_value.trim());
  res.json({ accepted: true, held: guard.held, reasons: guard.reasons, sanitized_ioc: guard.sanitizedValue });
});

const port = Number(process.env.PORT) || 3000;
app.listen(port, () => console.log(`Server is running on port ${port}`));
