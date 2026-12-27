import { isIP } from "node:net";
import type { IocType } from "../validators/ioc_validator.js";

const SENSITIVE_RE = /(token|password|session|api_?key|secret|auth)/i;

function isPrivateIp(raw: string): boolean {
  let ip = raw.replace(/^\[|\]$/g, "").toLowerCase();
  if (ip.startsWith("::ffff:")) {
    const rest = ip.slice(7);
    const hex = /^([0-9a-f]{1,4}):([0-9a-f]{1,4})$/.exec(rest);
    ip = hex
      ? `${parseInt(hex[1], 16) >> 8}.${parseInt(hex[1], 16) & 255}.${parseInt(hex[2], 16) >> 8}.${parseInt(hex[2], 16) & 255}`
      : rest;
  }
  if (isIP(ip) === 4) {
    const [a, b] = ip.split(".").map(Number);
    return a === 0 || a === 10 || a === 127 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168);
  }
  return ip === "::" || ip === "::1" || /^f[cd][0-9a-f]{2}:/.test(ip) || /^fe[89ab][0-9a-f]:/.test(ip);
}

function redactParams(params: URLSearchParams): boolean {
  let hit = false;
  for (const k of new Set(params.keys())) {
    if (SENSITIVE_RE.test(k)) { params.set(k, "[REDACTED]"); hit = true; }
  }
  return hit;
}

export function checkLeakGuard(type: IocType, value: string) {
  if (type === "hash") return { held: false, reasons: [] as string[], sanitizedValue: value };
  if (type === "ip") {
    const held = isPrivateIp(value);
    return { held, reasons: held ? ["private_or_loopback_ip"] : [], sanitizedValue: value };
  }

  let url: URL;
  try { url = new URL(value); } catch {
    return { held: true, reasons: ["invalid_url"], sanitizedValue: "[INVALID_URL]" };
  }

  const reasons: string[] = [];
  let redacted = false;
  const host = url.hostname.replace(/^\[|\]$/g, "").toLowerCase().replace(/\.+$/, "");
  if (host === "localhost" || host.endsWith(".local") || host.endsWith(".internal") || isPrivateIp(host)) reasons.push("internal_host");
  if (url.username || url.password) { reasons.push("url_credentials"); url.username = "REDACTED"; url.password = ""; redacted = true; }
  if (redactParams(url.searchParams)) { reasons.push("sensitive_query_param"); redacted = true; }

  if (url.hash.length > 1) {
    const h = url.hash.slice(1);
    const qi = h.indexOf("?");
    const part = qi >= 0 ? h.slice(qi + 1) : h;
    if (part.includes("=")) {
      const hp = new URLSearchParams(part);
      if (redactParams(hp)) { reasons.push("sensitive_fragment_param"); url.hash = `#${qi >= 0 ? h.slice(0, qi + 1) : ""}${hp}`; redacted = true; }
    }
  }
  return { held: reasons.length > 0, reasons, sanitizedValue: redacted ? url.toString().replace(/%5BREDACTED%5D/g, "[REDACTED]") : value };
}
