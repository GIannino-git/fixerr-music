import { escapeHtml } from "@/lib/security/sanitize";

/**
 * One shared email layout. Templates describe their content as blocks; this module
 * renders the plain-text and HTML versions from the same blocks, so every piece of
 * user data is HTML-escaped by construction (no template writes raw HTML).
 *
 * Brand: dark background, brand red (#c8102e) buttons, the plain text wordmark
 * "FIXERR MUSIC". No remote images, fonts, trackers or scripts.
 */

export type EmailLocale = "en";

export type EmailBlock =
  /** Paragraph. "\n" inside becomes a line break. */
  | { type: "p"; text: string }
  /** Call to action. Text version: `${textLead}\n${url}`. Only http(s) URLs are rendered. */
  | { type: "button"; label: string; url: string; textLead?: string }
  /** One line per item. */
  | { type: "lines"; items: string[] }
  /** "Label: value" rows. */
  | { type: "fields"; rows: Array<[label: string, value: string]> }
  /** Pre-formatted text (e.g. a visitor's message, shown to staff only). */
  | { type: "pre"; text: string };

export type EmailContent = { subject: string; preheader?: string; blocks: EmailBlock[] };
export type RenderedEmail = { subject: string; text: string; html: string };

const COLORS = {
  ink: "#0a0a0b",
  coal: "#121214",
  steel: "#26262b",
  bone: "#f3f1ec",
  smoke: "#8b8b93",
  red: "#c8102e",
};

const FONT = "Helvetica, Arial, sans-serif";

/** Subjects are a single line: strip control characters and line breaks (header safety). */
export function cleanSubject(subject: string): string {
  return subject.replace(/[\u0000-\u001F\u007F]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 200);
}

/** Only absolute http(s) URLs may appear as links. Anything else is not linked. */
export function safeUrl(url: string): string | null {
  try {
    const u = new URL(url);
    return u.protocol === "https:" || u.protocol === "http:" ? u.toString() : null;
  } catch {
    return null;
  }
}

const nl2br = (s: string) => escapeHtml(s).replace(/\r?\n/g, "<br>");

function blockText(b: EmailBlock): string {
  switch (b.type) {
    case "p":
      return b.text;
    case "button":
      return `${b.textLead ?? `${b.label}:`}\n${safeUrl(b.url) ?? ""}`.trimEnd();
    case "lines":
      return b.items.join("\n");
    case "fields":
      return b.rows.map(([k, v]) => `${k}: ${v}`).join("\n");
    case "pre":
      return b.text;
  }
}

function blockHtml(b: EmailBlock): string {
  const p = `margin:0 0 16px 0;font-family:${FONT};font-size:16px;line-height:1.55;color:${COLORS.bone};`;
  switch (b.type) {
    case "p":
      return `<p style="${p}">${nl2br(b.text)}</p>`;
    case "button": {
      const url = safeUrl(b.url);
      if (!url) return `<p style="${p}">${nl2br(b.textLead ?? b.label)}</p>`;
      const href = escapeHtml(url);
      const lead = b.textLead ? `<p style="${p}">${nl2br(b.textLead)}</p>` : "";
      return `${lead}<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:8px 0 16px 0;"><tr><td style="background:${COLORS.red};border-radius:2px;">`
        + `<a href="${href}" style="display:inline-block;padding:12px 22px;font-family:${FONT};font-size:15px;font-weight:bold;letter-spacing:0.04em;color:#ffffff;text-decoration:none;">${escapeHtml(b.label)}</a>`
        + `</td></tr></table><p style="margin:0 0 16px 0;font-family:${FONT};font-size:12px;line-height:1.5;color:${COLORS.smoke};word-break:break-all;">${escapeHtml(url)}</p>`;
    }
    case "lines":
      return `<p style="${p}">${b.items.map((i) => escapeHtml(i)).join("<br>")}</p>`;
    case "fields":
      return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 16px 0;font-family:${FONT};font-size:15px;color:${COLORS.bone};">`
        + b.rows.map(([k, v]) => `<tr><td style="padding:2px 16px 2px 0;color:${COLORS.smoke};vertical-align:top;">${escapeHtml(k)}</td><td style="padding:2px 0;vertical-align:top;">${nl2br(v)}</td></tr>`).join("")
        + `</table>`;
    case "pre":
      return `<div style="margin:0 0 16px 0;padding:12px 14px;background:${COLORS.coal};border-left:3px solid ${COLORS.steel};font-family:${FONT};font-size:15px;line-height:1.5;color:${COLORS.bone};white-space:pre-wrap;">${escapeHtml(b.text)}</div>`;
  }
}

/** Render blocks to { subject, text, html } with the shared layout. */
export function renderEmail(content: EmailContent, locale: EmailLocale = "en"): RenderedEmail {
  const subject = cleanSubject(content.subject);
  const text = content.blocks.map(blockText).filter((t) => t !== "").join("\n\n");
  const body = content.blocks.map(blockHtml).join("");
  const preheader = content.preheader
    ? `<div style="display:none;max-height:0;overflow:hidden;opacity:0;">${escapeHtml(content.preheader)}</div>`
    : "";
  const html = `<!doctype html><html lang="${locale}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="color-scheme" content="dark"><title>${escapeHtml(subject)}</title></head>`
    + `<body style="margin:0;padding:0;background:${COLORS.ink};">${preheader}`
    + `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:${COLORS.ink};"><tr><td align="center" style="padding:32px 16px;">`
    + `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:560px;">`
    + `<tr><td style="padding:0 0 24px 0;font-family:${FONT};font-size:20px;font-weight:bold;letter-spacing:0.18em;color:${COLORS.bone};">FIXERR <span style="color:${COLORS.red};">MUSIC</span></td></tr>`
    + `<tr><td style="padding:28px 24px 12px 24px;background:${COLORS.coal};border-top:3px solid ${COLORS.red};">${body}</td></tr>`
    + `<tr><td style="padding:20px 0 0 0;font-family:${FONT};font-size:12px;line-height:1.5;color:${COLORS.smoke};">This email was sent by FIXERR MUSIC.</td></tr>`
    + `</table></td></tr></table></body></html>`;
  return { subject, text, html };
}
