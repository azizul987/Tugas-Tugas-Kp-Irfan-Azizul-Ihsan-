import { isIocType, isValidIoc } from "../validators/ioc_validator.js";
import { triage } from "../services/triage.js";
import type { Request, Response } from "express";

export const ingestAlert = async (req: Request, res: Response) => {
  const { ioc_type, ioc_value } = (req.body ?? {}) as { ioc_type?: unknown; ioc_value?: unknown };
  if (!isIocType(ioc_type) || typeof ioc_value !== "string" || !isValidIoc(ioc_type, ioc_value.trim())) {
    return res.status(400).json({ error: "Invalid ioc_type or ioc_value" });
  }
  const { source = ioc_type === "ip" ? "network" : ioc_type === "hash" ? "file" : "url",
    category = "generic" } = req.body;
  if (typeof source !== "string" || !["network", "file", "url", "simulator"].includes(source)
    || typeof category !== "string" || !/^[a-z0-9_-]{1,32}$/.test(category)) {
    return res.status(400).json({ error: "Invalid source or category" });
  }

  let value = ioc_value.trim();
  if (ioc_type === "ip" && value.includes("%")) return res.status(400).json({ error: "Invalid IP zone" });
  if (ioc_type === "ip" && value.includes(":")) value = new URL(`http://[${value}]`).hostname.slice(1, -1);
  if (ioc_type === "hash") value = value.toLowerCase();
  if (ioc_type === "url") value = new URL(value).href;
  try {
    res.json({ accepted: true, ...await triage(ioc_type, value, source, category) });
  } catch {
    res.status(500).json({ error: "Triage failed" });
  }
};
