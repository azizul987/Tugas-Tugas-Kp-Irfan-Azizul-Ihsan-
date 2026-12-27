import { createHmac, timingSafeEqual } from "node:crypto";
import type { NextFunction, Request, Response } from "express";
import { pool } from "../db/pool.js";

export type AuthUser = { id: string; username: string; role: "analyst" | "admin" };
export type AuthRequest = Request & { user?: AuthUser };

const sign = (data: string, secret: string) =>
  createHmac("sha256", secret).update(data).digest("base64url");

// shortcut: stateless HMAC token without revocation; add a blocklist if logout-everywhere is needed
export function signToken(user: AuthUser): string {
  const secret = process.env.AUTH_SECRET;
  if (!secret) throw new Error("AUTH_SECRET is not configured");
  const payload = Buffer.from(JSON.stringify({ sub: user.id, username: user.username, role: user.role, exp: Math.floor(Date.now() / 1000) + 8 * 3600 })).toString("base64url");
  return `${payload}.${sign(payload, secret)}`;
}

export function verifyToken(token: string): AuthUser | null {
  const secret = process.env.AUTH_SECRET;
  const parts = token.split(".");
  if (!secret || parts.length !== 2 || !parts[0] || !parts[1]) return null;
  const [payload, sig] = parts;
  const expBuf = Buffer.from(sign(payload, secret));
  const sigBuf = Buffer.from(sig);
  if (expBuf.length !== sigBuf.length || !timingSafeEqual(expBuf, sigBuf)) return null;
  try {
    const p = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    if (typeof p.sub !== "string" || typeof p.username !== "string" || (p.role !== "analyst" && p.role !== "admin") || typeof p.exp !== "number" || p.exp <= Date.now() / 1000) return null;
    return { id: p.sub, username: p.username, role: p.role };
  } catch {
    return null;
  }
}

export function requireAuth(req: AuthRequest, res: Response, next: NextFunction) {
  if (!process.env.AUTH_SECRET) return res.status(500).json({ error: "AUTH_SECRET is not configured" });
  const h = req.header("authorization");
  const user = h?.startsWith("Bearer ") ? verifyToken(h.slice(7).trim()) : null;
  if (!user) return res.status(401).json({ error: "Unauthorized" });
  req.user = user;
  next();
}

export async function login(req: Request, res: Response) {
  if (!process.env.AUTH_SECRET) return res.status(500).json({ error: "AUTH_SECRET is not configured" });
  const { username, password } = (req.body ?? {}) as { username?: unknown; password?: unknown };
  if (typeof username !== "string" || !username.trim() || typeof password !== "string" || !password) {
    return res.status(400).json({ error: "Username and password are required" });
  }
  try {
    const { rows } = await pool.query<AuthUser & { full_name: string }>(
      "SELECT id, username, full_name, role FROM users WHERE username = $1 AND is_active = true AND password_hash = crypt($2, password_hash)",
      [username.trim(), password],
    );
    const u = rows[0];
    if (!u) return res.status(401).json({ error: "Invalid credentials" });
    res.json({ token: signToken(u), user: { id: u.id, username: u.username, fullName: u.full_name, role: u.role } });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
}
