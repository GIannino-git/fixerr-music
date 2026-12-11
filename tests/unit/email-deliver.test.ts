/**
 * deliver() in src/lib/email/index.ts with fetch mocked. Env values are fake test strings.
 */
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { deliver, isEmailConfigured, sendEmail } from "@/lib/email";

const FAKE_KEY = "re_FAKE_TEST_KEY_zz9";
const TO = "jane.doe@example.com";
const fetchMock = vi.fn<typeof fetch>();
let logSpy: ReturnType<typeof vi.spyOn>;
let errSpy: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  vi.stubEnv("RESEND_API_KEY", FAKE_KEY);
  vi.stubEnv("EMAIL_FROM", "FIXERR MUSIC <noreply@fixerr.example>");
  vi.stubGlobal("fetch", fetchMock);
  fetchMock.mockReset();
  logSpy = vi.spyOn(console, "log").mockImplementation(() => {});
  errSpy = vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

const output = () => [...logSpy.mock.calls, ...errSpy.mock.calls].map((c) => String(c[0])).join("\n");
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
const send = (opts: Parameters<typeof deliver>[3] = {}) =>
  deliver("newsletterConfirm", TO, { confirmUrl: "https://fixerr.example/api/newsletter/confirm?token=t" }, opts);

describe("deliver()", () => {
  test("success: posts the rendered template to the provider and returns sent:true with the id", async () => {
    fetchMock.mockResolvedValue(json({ id: "msg_123" }));
    expect(await send()).toEqual({ sent: true, id: "msg_123" });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("https://api.resend.com/emails");
    expect(init?.method).toBe("POST");
    const headers = init?.headers as Record<string, string>;
    expect(headers["Content-Type"]).toBe("application/json");
    expect(headers.Authorization?.startsWith("Bearer ")).toBe(true);
    expect(headers).not.toHaveProperty("Idempotency-Key");
    const body = JSON.parse(String(init?.body));
    expect(body.to).toEqual([TO]);
    expect(body.subject).toBe("Confirm your subscription — FIXERR MUSIC");
    expect(body.html).toContain("<!doctype html>");
    expect(body.text).toContain("https://fixerr.example/api/newsletter/confirm?token=t");
  });

  test("sends the Idempotency-Key header when given", async () => {
    fetchMock.mockResolvedValue(json({ id: "msg_1" }));
    await send({ idempotencyKey: "order:FX-2612-AAAA:received" });
    expect((fetchMock.mock.calls[0][1]?.headers as Record<string, string>)["Idempotency-Key"]).toBe("order:FX-2612-AAAA:received");
  });

  test("an invalid idempotency key is refused without calling the provider", async () => {
    expect(await send({ idempotencyKey: "bad key\r\nX-Injected: 1" })).toEqual({ sent: false, error: "invalid_idempotency_key" });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  test.each([400, 401, 403, 422, 429, 500, 503])("non-2xx %i -> sent:false with a fixed code, never the provider message", async (status) => {
    fetchMock.mockResolvedValue(json({ name: "validation_error", message: "PROVIDER-DETAIL invalid `to` jane.doe@example.com" }, status));
    const r = await send();
    expect(r).toEqual({ sent: false, error: `provider_${status}` });
    expect(JSON.stringify(r)).not.toContain("PROVIDER-DETAIL");
  });

  test("a network error -> sent:false send_failed, never the raw message", async () => {
    fetchMock.mockRejectedValue(new Error(`getaddrinfo ENOTFOUND api.resend.com RAW-DETAIL ${FAKE_KEY}`));
    const r = await send();
    expect(r).toEqual({ sent: false, error: "send_failed" });
    expect(JSON.stringify(r)).not.toMatch(/RAW-DETAIL|ENOTFOUND/);
  });

  test("a timeout -> sent:false provider_timeout", async () => {
    fetchMock.mockRejectedValue(Object.assign(new Error("The operation was aborted due to timeout"), { name: "TimeoutError" }));
    expect(await send()).toEqual({ sent: false, error: "provider_timeout" });
  });

  test.each([
    ["RESEND_API_KEY", ""],
    ["EMAIL_FROM", ""],
  ])("not configured (%s empty) -> sent:false email_not_configured, no request", async (key, value) => {
    vi.stubEnv(key, value);
    expect(isEmailConfigured()).toBe(false);
    expect(await send()).toEqual({ sent: false, error: "email_not_configured" });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  test("an unknown template -> sent:false render_failed, no request", async () => {
    expect(await deliver("noSuchTemplate" as never, TO, {} as never)).toEqual({ sent: false, error: "render_failed" });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  test("the delivery log masks the recipient and never contains the API key or idempotency key", async () => {
    fetchMock.mockResolvedValue(json({ id: "msg_9" }));
    await send({ idempotencyKey: "IDEMP-KEY-VALUE-1" });
    fetchMock.mockRejectedValue(new Error(`boom ${FAKE_KEY}`));
    await send();
    const out = output();
    expect(out).toContain("delivery_sent");
    expect(out).toContain("delivery_failed");
    expect(out).toContain("j***@example.com");
    expect(out).not.toContain(TO);
    expect(out).not.toContain("IDEMP-KEY-VALUE-1");
  });

  // Finding QA-MAIL-1: the provider accepted the message (2xx) but the JSON parse sits in the same
  // try block, so a non-JSON 2xx body is reported as sent:false / send_failed. A caller that retries
  // without an idempotency key would send a duplicate.
  test.fails("BUG: a 2xx response with a non-JSON body is reported as not sent", async () => {
    fetchMock.mockResolvedValue(new Response("OK", { status: 200 }));
    expect((await send()).sent).toBe(true);
  });
});

describe("sendEmail() wrapper", () => {
  test("wraps plain text in escaped <pre> html", async () => {
    fetchMock.mockResolvedValue(json({ id: "m" }));
    await sendEmail({ to: TO, subject: "S", text: "<b>x</b> & y" });
    const body = JSON.parse(String(fetchMock.mock.calls[0][1]?.body));
    expect(body.html).toContain("&lt;b&gt;x&lt;/b&gt; &amp; y");
    expect(body.html).not.toContain("<b>");
  });
});
