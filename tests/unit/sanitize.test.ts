import { describe, expect, it } from "vitest";
import { cleanText, csvCell, escapeHtml, jsonLd } from "@/lib/security/sanitize";

describe("escapeHtml", () => {
  it("escapes the five HTML-significant characters", () => {
    expect(escapeHtml(`<a href="x" onclick='y'>&</a>`)).toBe("&lt;a href=&quot;x&quot; onclick=&#39;y&#39;&gt;&amp;&lt;/a&gt;");
  });
  it("does not double-unescape and leaves plain text alone", () => {
    expect(escapeHtml("&amp;")).toBe("&amp;amp;");
    expect(escapeHtml("Hello Curaçao")).toBe("Hello Curaçao");
  });
});

describe("cleanText", () => {
  it("strips control characters, keeps tab/newline/CR, trims and truncates", () => {
    expect(cleanText("  a\u0000b\u0007c\u007F\td\ne\r ")).toBe("abc\td\ne");
    expect(cleanText("x".repeat(20), 5)).toBe("xxxxx");
  });
});

describe("csvCell", () => {
  it("quotes and escapes double quotes", () => {
    expect(csvCell('say "hi"')).toBe('"say ""hi"""');
    expect(csvCell("a,b")).toBe('"a,b"');
  });
  it("renders null/undefined as empty and stringifies numbers", () => {
    expect(csvCell(null)).toBe('""');
    expect(csvCell(undefined)).toBe('""');
    expect(csvCell(42)).toBe('"42"');
  });
  it.each([
    ["=", '=HYPERLINK("http://x")'],
    ["+", "+1+1"],
    ["-", "-2+3"],
    ["@", "@SUM(A1)"],
    ["tab", "\t=1"],
    ["CR", "\r=1"],
  ])("neutralises formula injection starting with %s", (_l, v) => {
    const out = csvCell(v);
    expect(out.startsWith(`"'`)).toBe(true);
    expect(out).toBe(`"'${v.replace(/"/g, '""')}"`);
  });
  it("does not prefix safe values", () => {
    expect(csvCell("Fan Name")).toBe('"Fan Name"');
    expect(csvCell("a=b")).toBe('"a=b"');
  });
});

describe("jsonLd", () => {
  it("escapes </script> so it cannot close the script element", () => {
    const out = jsonLd({ name: "</script><script>alert(1)</script>" });
    expect(out).not.toContain("</script>");
    expect(out).not.toContain("<");
    expect(out).not.toContain(">");
    expect(JSON.parse(out)).toEqual({ name: "</script><script>alert(1)</script>" });
  });
  it("escapes ampersands and HTML comments and stays valid JSON", () => {
    const data = { a: "Tom & Jerry <!-- x -->" };
    const out = jsonLd(data);
    expect(out).not.toContain("&");
    expect(out).not.toContain("<!--");
    expect(JSON.parse(out)).toEqual(data);
  });
});
