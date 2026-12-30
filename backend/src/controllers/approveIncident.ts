import { syncBlockedIps } from "../services/blockedIps.js";
import type { Response } from "express";
import type { AuthRequest } from "../middlewares/auth.js";
import { approveIncident } from "../services/approval.js";

export function approveIncidentController(req: AuthRequest, res: Response) {
  return decideIncidentControllerImpl(req, res, "approved");
}

export function decideIncidentController(req: AuthRequest, res: Response) {
  return decideIncidentControllerImpl(req, res, req.body?.decision);
}

async function decideIncidentControllerImpl(req: AuthRequest, res: Response, decision: unknown) {
  if (!req.user) return res.status(401).json({ error: "Unauthorized" });
  const { id } = req.params;
  if (typeof id !== "string" || !/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(id)) {
    return res.status(400).json({ error: "Invalid incident ID" });
  }

  if (decision !== "approved" && decision !== "false_positive") {
    return res.status(400).json({ error: "Invalid decision" });
  }
  try {
    const result = await approveIncident(id, req.user.id, decision);
    if (result === "missing") return res.status(404).json({ error: "Incident not found" });
    if (result === "conflict") return res.status(409).json({ error: "Incident cannot be decided" });
    if (decision === "approved" && result.ioc_type === "ip") await syncBlockedIps();
    return res.json(result);
  } catch {
    return res.status(500).json({ error: "Decision failed" });
  }
}
