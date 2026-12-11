import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import { signHmac, verifyHmacSignature } from "@/lib/security/webhook";

const SECRET = "whsec_test_only_not_a_real_secret";
const BODY = JSON.stringify({ id: "evt_1", type: "payment.succeeded", amount: 2500 });
const T = 1_800_000_000; // unix seconds
const NOW_MS = T * 1000;

const sig = (body = BODY, secret = SECRET, t = T) => createHmac("sha256", secret).update(`${t}.${body}`).digest("hex");

describe("verifyHmacSignature", () => {
  it("accepts a valid signature", () => {
    expect(verifyHmacSignature({ rawBody: BODY, header: `t=${T},v1=${sig()}`, secret: SECRET, now: NOW_MS })).toBe(true);
  });
  it("accepts a header produced by signHmac and tolerates spaces/uppercase hex", () => {
    expect(verifyHmacSignature({ rawBody: BODY, header: signHmac(BODY, SECRET, T), secret: SECRET, now: NOW_MS })).toBe(true);
    expect(verifyHmacSignature({ rawBody: BODY, header: `t=${T}, v1=${sig().toUpperCase()}`, secret: SECRET, now: NOW_MS })).toBe(true);
  });
  it("rejects a tampered body", () => {
    expect(verifyHmacSignature({ rawBody: BODY.replace("2500", "1"), header: `t=${T},v1=${sig()}`, secret: SECRET, now: NOW_MS })).toBe(false);
  });
  it("rejects a wrong secret", () => {
    expect(verifyHmacSignature({ rawBody: BODY, header: `t=${T},v1=${sig(BODY, "other")}`, secret: SECRET, now: NOW_MS })).toBe(false);
  });
  it("rejects a tampered timestamp (signature bound to t)", () => {
    expect(verifyHmacSignature({ rawBody: BODY, header: `t=${T + 1},v1=${sig()}`, secret: SECRET, now: NOW_MS })).toBe(false);
  });
  it("rejects an expired timestamp beyond the default 300s tolerance, accepts at the edge", () => {
    const old = T - 301;
    expect(verifyHmacSignature({ rawBody: BODY, header: `t=${old},v1=${sig(BODY, SECRET, old)}`, secret: SECRET, now: NOW_MS })).toBe(false);
    const edge = T - 300;
    expect(verifyHmacSignature({ rawBody: BODY, header: `t=${edge},v1=${sig(BODY, SECRET, edge)}`, secret: SECRET, now: NOW_MS })).toBe(true);
  });
  it("rejects a future timestamp beyond tolerance", () => {
    const future = T + 301;
    expect(verifyHmacSignature({ rawBody: BODY, header: `t=${future},v1=${sig(BODY, SECRET, future)}`, secret: SECRET, now: NOW_MS })).toBe(false);
  });
  it("honours a custom tolerance", () => {
    const t = T - 60;
    const header = `t=${t},v1=${sig(BODY, SECRET, t)}`;
    expect(verifyHmacSignature({ rawBody: BODY, header, secret: SECRET, now: NOW_MS, toleranceSec: 30 })).toBe(false);
    expect(verifyHmacSignature({ rawBody: BODY, header, secret: SECRET, now: NOW_MS, toleranceSec: 120 })).toBe(true);
  });
  it.each([
    ["null header", null],
    ["empty header", ""],
    ["no v1", `t=${T}`],
    ["no t", `v1=${"a".repeat(64)}`],
    ["non-numeric t", `t=abc,v1=${"a".repeat(64)}`],
    ["non-hex sig", `t=${T},v1=zzzz`],
    ["garbage", "not a header"],
    ["empty v1", `t=${T},v1=`],
  ])("rejects malformed header: %s", (_label, header) => {
    expect(verifyHmacSignature({ rawBody: BODY, header: header as string | null, secret: SECRET, now: NOW_MS })).toBe(false);
  });
  it("rejects an empty secret even if the signature matches an empty key", () => {
    expect(verifyHmacSignature({ rawBody: BODY, header: `t=${T},v1=${sig(BODY, "")}`, secret: "", now: NOW_MS })).toBe(false);
  });
  it("rejects signatures of different length without throwing (timing-safe compare guard)", () => {
    const good = sig();
    for (const s of [good.slice(0, 62), good + "00", good.slice(0, 63), "ab"]) {
      expect(() => verifyHmacSignature({ rawBody: BODY, header: `t=${T},v1=${s}`, secret: SECRET, now: NOW_MS })).not.toThrow();
      expect(verifyHmacSignature({ rawBody: BODY, header: `t=${T},v1=${s}`, secret: SECRET, now: NOW_MS })).toBe(false);
    }
  });
  it("uses Date.now() when no clock is injected", () => {
    const t = Math.floor(Date.now() / 1000);
    expect(verifyHmacSignature({ rawBody: BODY, header: signHmac(BODY, SECRET, t), secret: SECRET })).toBe(true);
  });
});
