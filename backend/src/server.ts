import "dotenv/config";
import express from "express";
import { pool } from "./db/pool.js";
import { login, requireAuth, type AuthRequest } from "./middlewares/auth.js";
import { verifyHmac, type RawBodyRequest } from "./middlewares/hmac.js";
import { ingestAlert } from "./controllers/ingest_controllers.js";
import { exportIncidents, metrics } from "./controllers/reports.js";
import { approveIncidentController, decideIncidentController } from "./controllers/approveIncident.js";

export const app = express();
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

app.post("/api/alerts/ingest", verifyHmac, ingestAlert);

app.post("/api/incidents/:id/approve", requireAuth, approveIncidentController);
app.post("/api/incidents/:id/decision", requireAuth, decideIncidentController);
app.get("/api/metrics", requireAuth, metrics);
app.get("/api/incidents/export", requireAuth, exportIncidents);
