import { createHmac, timingSafeEqual } from "node:crypto";
import type { NextFunction, Request, Response } from "express";

export type RawBodyRequest = Request & { rawBody?: Buffer };

export function verifyHmac(req: RawBodyRequest, res: Response, next: NextFunction) {
  const secret = process.env.WEBHOOK_SECRET;
  if (!secret) return res.status(500).json({ error: "WEBHOOK_SECRET is not configured" });

  const header = req.header("x-signature");
  const hex = header?.startsWith("sha256=") ? header.slice(7) : header;
  if (!req.rawBody || !hex || !/^[a-f0-9]{64}$/i.test(hex)) {
    return res.status(401).json({ error: "Invalid signature" });
  }

  const expected = createHmac("sha256", secret).update(req.rawBody).digest();
  const received = Buffer.from(hex, "hex");
  if (expected.length !== received.length || !timingSafeEqual(expected, received)) {
    return res.status(401).json({ error: "Invalid signature" });
  }
  next();
}
