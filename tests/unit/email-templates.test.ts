/**
 * src/lib/email/templates: every template renders; user data is escaped; links are http(s)
 * only; acknowledgements never echo visitor text; one-line subjects; no remote resources.
 */
import { describe, expect, test } from "vitest";
import { cleanSubject, emailTemplates, renderTemplate, safeUrl, type EmailTemplateName, type RenderedEmail } from "@/lib/email/templates";

/** Script tag, both quote kinds and an ampersand. */
const XSS = `<script>alert("x")</script> & 'q' <img src=x onerror=alert(1)>`;
const CRLF = "line\r\nBcc: attacker@evil.example";
const URL_OK = "https://fixerr.example/account?x=1&y=2";

/** One fixture per template, with every free-text field set to the XSS payload. */
const fixtures: { [N in EmailTemplateName]: Parameters<(typeof emailTemplates)[N]>[0] } = {
  welcome: { displayName: XSS, accountUrl: URL_OK },
  contactReceived: {},
  bookingReceived: {},
  bookingStatusChanged: { status: "confirmed", eventDate: XSS, accountUrl: URL_OK },
  orderReceived: { orderNumber: XSS, items: [{ quantity: 2, name: XSS, variantName: XSS }], totalLabel: XSS, paymentInstructions: XSS },
  orderStatusChanged: { orderNumber: XSS, status: "cancelled", trackingNumber: XSS, accountUrl: URL_OK },
  membershipRequestReceived: { tierName: XSS, paymentInstructions: XSS },
  membershipActivated: { tierName: XSS, periodEnd: XSS, accountUrl: URL_OK },
  membershipCancelled: { tierName: XSS, accessUntil: XSS },
  passwordChanged: { changedAt: XSS, resetUrl: URL_OK },
  emailChangeRequested: { newEmailMasked: XSS, resetUrl: URL_OK },
  accountDeleted: {},
  newsletterConfirm: { confirmUrl: URL_OK },
  staffInvitation: { roleLabel: XSS, email: XSS, acceptUrl: URL_OK, expiresInHours: 72 },
  adminAlert: { subject: XSS, intro: XSS, fields: [[XSS, XSS]], body: XSS, footer: XSS },
};

/** Templates whose fixture carries the XSS payload (the others take no user data). */
const withUserData = (Object.keys(fixtures) as EmailTemplateName[]).filter((n) => JSON.stringify(fixtures[n]).includes("script"));

const render = (n: EmailTemplateName, d: unknown = fixtures[n]): RenderedEmail => renderTemplate(n, d as never);

test("the fixture list covers every registered template", () => {
  expect(Object.keys(fixtures).sort()).toEqual(Object.keys(emailTemplates).sort());
  expect(withUserData.length).toBeGreaterThanOrEqual(11);
});

describe.each(Object.keys(fixtures) as EmailTemplateName[])("%s", (name) => {
  const r = render(name);

  test("renders a subject, text and an html document", () => {
    expect(r.subject.length).toBeGreaterThan(5);
    expect(r.text.length).toBeGreaterThan(5);
    expect(r.html).toMatch(/^<!doctype html><html lang="en">/);
    expect(r.html).toContain("</html>");
    expect(r.html).toContain("#c8102e");
  });

  test("subject is a single line", () => {
    expect(r.subject).not.toMatch(/[\r\n\u0000-\u001f\u007f]/);
  });

  test("html has no script, remote images, stylesheets or event handlers from data", () => {
    expect(r.html).not.toMatch(/<script/i);
    expect(r.html).not.toMatch(/<img|<link|<iframe|<object|<embed|<style/i);
    // Inspect real tags only (escaped visitor text such as "&lt;img src=x&gt;" is inert text).
    const tags = r.html.match(/<[a-z][^>]*>/gi) ?? [];
    expect(tags.length).toBeGreaterThan(10);
    for (const tag of tags) {
      expect(tag).not.toMatch(/\ssrc=|url\(|@import|\sbackground=/i);
      expect(tag).not.toMatch(/\son[a-z]+=/i);
    }
    // Every absolute URL in the html is one the test passed in.
    for (const m of r.html.matchAll(/https?:\/\/[^\s"'<>]+/g)) expect(m[0].replace(/&amp;/g, "&")).toBe(URL_OK);
  });

  test("every link is http(s)", () => {
    for (const m of r.html.matchAll(/href="([^"]*)"/g)) expect(m[1]).toMatch(/^https?:\/\//);
  });

  test("no exclamation marks in the copy", () => {
    if (name === "adminAlert") return; // staff alert text is supplied by the caller
    expect(r.text.replaceAll(XSS, "")).not.toContain("!");
  });
});

describe.each(withUserData)("%s escapes user-provided fields", (name) => {
  const r = render(name);
  test("< > & \" ' are HTML-escaped", () => {
    expect(r.html).not.toContain(XSS);
    expect(r.html).not.toContain(`alert("x")`);
    expect(r.html).not.toContain("'q'");
    expect(r.html).toContain("&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt; &amp; &#39;q&#39; &lt;img src=x onerror=alert(1)&gt;");
  });
  test("the plain-text part carries the raw value (text/plain is not interpreted)", () => {
    expect(r.text).toContain(XSS);
  });
});

describe("subjects with visitor text are flattened", () => {
  test.each<[EmailTemplateName, unknown]>([
    ["adminAlert", { subject: `Contact: ${CRLF}` }],
    ["orderReceived", { orderNumber: CRLF, items: [], totalLabel: "USD 1.00", paymentInstructions: null }],
    ["orderStatusChanged", { orderNumber: CRLF, status: "shipped" }],
  ])("%s", (name, data) => {
    const r = render(name, data);
    expect(r.subject).not.toMatch(/[\r\n]/);
    expect(r.subject).toContain("line Bcc: attacker@evil.example");
    expect(r.html).toContain(`<title>${r.subject.replace(/&/g, "&amp;")}</title>`);
  });

  test("cleanSubject strips control characters, collapses whitespace and caps at 200", () => {
    expect(cleanSubject("a\r\n\tb\u0000c\u007f  d ")).toBe("a b c d");
    expect(cleanSubject("x".repeat(300))).toHaveLength(200);
  });
});

describe("safeUrl and button links", () => {
  test.each([
    ["https://fixerr.example/a?b=1", "https://fixerr.example/a?b=1"],
    ["http://localhost:3000/x", "http://localhost:3000/x"],
    ["javascript:alert(1)", null],
    ["JaVaScRiPt:alert(1)", null],
    ["  javascript:alert(1)", null],
    ["java\tscript:alert(1)", null],
    ["data:text/html,<script>alert(1)</script>", null],
    ["vbscript:msgbox(1)", null],
    ["mailto:a@b.co", null],
    ["ftp://x.example/", null],
    ["/relative/path", null],
    ["", null],
  ])("safeUrl(%j) -> %j", (input, expected) => {
    expect(safeUrl(input)).toBe(expected);
  });

  test("characters that could break out of href are percent-encoded", () => {
    const u = safeUrl(`https://x.example/a"><script>?q="'<>`)!;
    expect(u).not.toMatch(/["<>]/);
  });

  test.each<[EmailTemplateName, unknown]>([
    ["newsletterConfirm", { confirmUrl: "javascript:alert(1)" }],
    ["welcome", { accountUrl: "javascript:alert(document.cookie)" }],
    ["passwordChanged", { changedAt: "today", resetUrl: "data:text/html,<script>alert(1)</script>" }],
    ["staffInvitation", { roleLabel: "Editor", email: "a@b.co", acceptUrl: "JAVASCRIPT:alert(1)", expiresInHours: 72 }],
    ["membershipActivated", { tierName: "VIP", accountUrl: "vbscript:x" }],
  ])("%s: an unsafe URL is not linked in html or text", (name, data) => {
    const r = render(name, data);
    expect(r.html).not.toMatch(/javascript:|data:text|vbscript:/i);
    expect(r.text).not.toMatch(/javascript:|data:text|vbscript:/i);
    expect(r.html).not.toContain("<a ");
  });

  test("a safe URL is linked once in the button and shown as text", () => {
    const r = render("newsletterConfirm", { confirmUrl: "http://localhost:3000/api/newsletter/confirm?token=abc&x=1" });
    expect(r.html).toContain(`<a href="http://localhost:3000/api/newsletter/confirm?token=abc&amp;x=1"`);
    expect(r.text).toContain("http://localhost:3000/api/newsletter/confirm?token=abc&x=1");
  });
});

describe("acknowledgements never echo visitor text (SEC-11)", () => {
  const MARK = "VISITOR-FREE-TEXT-7731 <b>hi</b> call me +5999";
  test.each<EmailTemplateName>(["contactReceived", "bookingReceived", "accountDeleted"])("%s ignores any data passed to it", (name) => {
    const r = render(name, { message: MARK, name: MARK, email: "visitor@example.com", subject: MARK, notes: MARK, details: MARK });
    const all = `${r.subject}\n${r.text}\n${r.html}`;
    expect(all).not.toContain("VISITOR-FREE-TEXT-7731");
    expect(all).not.toContain("visitor@example.com");
    expect(all).not.toContain("+5999");
  });

  test("bookingReceived says it is a request, not a confirmed booking", () => {
    expect(render("bookingReceived").text).toContain("is not a confirmed booking");
  });
});

describe("existing wording kept when templates moved out of the actions", () => {
  test("bookingReceived text", () => {
    expect(renderTemplate("bookingReceived", {}).text).toBe(
      "Hello,\n\nThank you for your booking request. Our team will review it and get back to you. Please note: this is a request only and is not a confirmed booking until you receive a written confirmation and the deposit has been received.\n\n— FIXERR MUSIC management",
    );
  });
  test("newsletterConfirm text", () => {
    expect(renderTemplate("newsletterConfirm", { confirmUrl: "http://localhost:3000/api/newsletter/confirm?token=abc" }).text).toBe(
      "Confirm your subscription to FIXERR MUSIC updates:\nhttp://localhost:3000/api/newsletter/confirm?token=abc\n\nIf you didn't request this, ignore this email.",
    );
  });
  test("orderReceived text", () => {
    expect(
      renderTemplate("orderReceived", {
        orderNumber: "FX-2612-AAAAAAAA",
        items: [{ quantity: 2, name: "Tee", variantName: "M" }, { quantity: 1, name: "Cap" }],
        totalLabel: "USD 10.00",
        paymentInstructions: "Pay\nRef",
      }).text,
    ).toBe("Thank you for your order FX-2612-AAAAAAAA.\n\n2 × Tee (M)\n1 × Cap\n\nTotal: USD 10.00\n\nPay\nRef");
  });
  test("staffInvitation text", () => {
    expect(renderTemplate("staffInvitation", { roleLabel: "Editor", email: "a@b.co", acceptUrl: "http://localhost:3000/invite?token=T", expiresInHours: 72 }).text).toBe(
      "You have been invited to the FIXERR MUSIC admin portal as Editor.\n\n1. Create an account (or sign in) with this email address: a@b.co\n2. Set up two-factor authentication under Account → Security\n3. Open this link within 72 hours to accept:\nhttp://localhost:3000/invite?token=T\n\nIf you did not expect this, ignore this email.",
    );
  });
});
