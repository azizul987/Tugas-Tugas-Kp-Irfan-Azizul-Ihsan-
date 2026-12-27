import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { test } from "node:test";
import type { Request, Response } from "express";
import { requireAuth, signToken, verifyToken, type AuthRequest } from "./middlewares/auth.js";
import { verifyHmac, type RawBodyRequest } from "./middlewares/hmac.js";
import { checkLeakGuard } from "./utils/leak_guard.js";

const mockRes = () => {
  const r = { statusCode: 200, status(c: number) { r.statusCode = c; return r; }, json() { return r; } };
  return r as unknown as Response & { statusCode: number };
};
const mockReq = (h: Record<string, string>, rawBody?: Buffer) => ({ rawBody, header: (k: string) => h[k.toLowerCase()] }) as unknown as RawBodyRequest;

test("verifyHmac", () => {
  const raw = Buffer.from('{"a": 1}');
  process.env.WEBHOOK_SECRET = "s";
  const sig = createHmac("sha256", "s").update(raw).digest("hex");

  let next = 0;
  verifyHmac(mockReq({ "x-signature": sig }, raw), mockRes(), () => { next++; });
  verifyHmac(mockReq({ "x-signature": `sha256=${sig}` }, raw), mockRes(), () => { next++; });
  assert.equal(next, 2);

  for (const [hdr, body] of [[undefined, raw], ["bad", raw], [sig, Buffer.from('{"a":1}')]] as const) {
    const r = mockRes();
    verifyHmac(mockReq(hdr ? { "x-signature": hdr } : {}, body), r, () => assert.fail());
    assert.equal(r.statusCode, 401);
  }
  delete process.env.WEBHOOK_SECRET;
  const r500 = mockRes();
  verifyHmac(mockReq({ "x-signature": sig }, raw), r500, () => assert.fail());
  assert.equal(r500.statusCode, 500);
});

test("checkLeakGuard", () => {
  for (const ip of ["10.0.0.1", "172.16.0.1", "172.31.255.1", "192.168.1.1", "127.0.0.1", "169.254.1.1", "0.0.0.0", "::1", "::ffff:127.0.0.1", "fd00::1", "fe80::1"]) {
    assert.equal(checkLeakGuard("ip", ip).held, true, ip);
  }
  for (const ip of ["8.8.8.8", "172.15.0.1", "172.32.0.1"]) assert.equal(checkLeakGuard("ip", ip).held, false, ip);
  for (const u of ["http://localhost/", "http://a.local./", "https://a.internal/", "http://2130706433/", "http://[::ffff:127.0.0.1]/"]) {
    assert.equal(checkLeakGuard("url", u).held, true, u);
  }
  assert.equal(checkLeakGuard("url", "https://u:p@ex.com/?token=1&api_key=2&password=3&session=4&secret=5&auth=6#access_token=7").sanitizedValue,
    "https://REDACTED@ex.com/?token=[REDACTED]&api_key=[REDACTED]&password=[REDACTED]&session=[REDACTED]&secret=[REDACTED]&auth=[REDACTED]#access_token=[REDACTED]");
  assert.equal(checkLeakGuard("url", "https://ex.com/#/cb?secret=x").sanitizedValue, "https://ex.com/#/cb?secret=[REDACTED]");
  assert.equal(checkLeakGuard("url", "https://ex.com/ok?q=1").held, false);
  assert.equal(checkLeakGuard("hash", "d41d8cd98f00b204e9800998ecf8427e").held, false);
  assert.equal(checkLeakGuard("url", "bad").held, true);
});

test("auth", () => {
  process.env.AUTH_SECRET = "a";
  const u = { id: "1", username: "admin", role: "admin" as const };
  const tok = signToken(u);
  assert.deepEqual(verifyToken(tok), u);
  assert.equal(verifyToken(`${Buffer.from('{"sub":"1","username":"x","role":"admin","exp":9999999999}').toString("base64url")}.${tok.split(".")[1]}`), null);

  const ok = mockReq({ authorization: `Bearer ${tok}` }) as unknown as AuthRequest;
  let called = false;
  requireAuth(ok, mockRes(), () => { called = true; });
  assert.equal(called, true);
  assert.deepEqual(ok.user, u);

  const r401 = mockRes();
  requireAuth(mockReq({}) as unknown as Request, r401, () => assert.fail());
  assert.equal(r401.statusCode, 401);

  delete process.env.AUTH_SECRET;
  const r500 = mockRes();
  requireAuth(mockReq({ authorization: `Bearer ${tok}` }) as unknown as Request, r500, () => assert.fail());
  assert.equal(r500.statusCode, 500);
});
