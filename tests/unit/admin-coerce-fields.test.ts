import { describe, expect, it } from "vitest";
import { coerceField, toInputValue } from "@/lib/admin/coerce";
import type { FieldDef, FieldType } from "@/lib/admin/resources";

// Field-type coverage complementing admin-coerce.test.ts (SEC-09 cases).
const f = (type: FieldType, over: Partial<FieldDef> = {}): FieldDef => ({ name: "x", label: "X", type, ...over });

describe("coerceField: common rules", () => {
  it("required empty -> error, optional empty -> null", () => {
    expect(coerceField(f("text", { required: true }), "   ")).toEqual({ error: "X is required" });
    expect(coerceField(f("text"), "")).toEqual({ value: null });
    expect(coerceField(f("text"), null)).toEqual({ value: null });
  });
  it("enforces max length after trimming", () => {
    expect(coerceField(f("text", { max: 3 }), " abcd ")).toEqual({ error: "X is too long" });
    expect(coerceField(f("text", { max: 3 }), " abc ")).toEqual({ value: "abc" });
  });
  it("boolean: 'on'/'true' are true, anything else false", () => {
    expect(coerceField(f("boolean"), "on")).toEqual({ value: true });
    expect(coerceField(f("boolean"), "true")).toEqual({ value: true });
    expect(coerceField(f("boolean"), null)).toEqual({ value: false });
    expect(coerceField(f("boolean"), "yes")).toEqual({ value: false });
  });
});

describe("coerceField: money", () => {
  it.each([["25", 2500], ["19.99", 1999], ["1,234.50", 123450], ["0.07", 7], ["0.5", 50], ["0", 0], ["9999999.99", 999999999]])("%s -> %d cents", (input, cents) => {
    expect(coerceField(f("money"), input)).toEqual({ value: cents });
  });
  it.each(["-1", "ten", "NaN", "Infinity", "1.", ".5", "0x10", "10000000", "$5"])("rejects %s", (input) => {
    expect(coerceField(f("money"), input).error).toBeDefined();
  });
  it("round-trips through toInputValue", () => {
    expect(toInputValue(f("money"), 1999)).toBe("19.99");
    expect(coerceField(f("money"), toInputValue(f("money"), 1999))).toEqual({ value: 1999 });
  });
});

describe("coerceField: number", () => {
  it("honours min/maxValue", () => {
    expect(coerceField(f("number", { maxValue: 10 }), "11").error).toBeDefined();
    expect(coerceField(f("number", { maxValue: 10 }), "10")).toEqual({ value: 10 });
    expect(coerceField(f("number"), "abc").error).toBeDefined();
    expect(coerceField(f("number"), "99999999999999999999").error).toBeDefined();
  });
});

describe("coerceField: date / datetime (Curaçao, UTC-04:00, no DST)", () => {
  it("date accepts YYYY-MM-DD only", () => {
    expect(coerceField(f("date"), "2026-12-24")).toEqual({ value: "2026-12-24" });
    expect(coerceField(f("date"), "24/12/2026").error).toBeDefined();
  });
  it("datetime-local is interpreted as -04:00 in winter and summer", () => {
    expect(coerceField(f("datetime"), "2026-12-10T20:00")).toEqual({ value: "2026-12-11T00:00:00.000Z" });
    expect(coerceField(f("datetime"), "2026-07-01T08:30:15")).toEqual({ value: "2026-07-01T12:30:15.000Z" });
  });
  it("rejects garbage", () => {
    expect(coerceField(f("datetime"), "tomorrow").error).toMatch(/date and time/);
  });
  it("round-trips through toInputValue", () => {
    const iso = coerceField(f("datetime"), "2026-12-10T20:00").value;
    expect(toInputValue(f("datetime"), iso)).toBe("2026-12-10T20:00");
    expect(toInputValue(f("datetime"), "nonsense")).toBe("");
  });
});

describe("coerceField: tags / json / uuid / select", () => {
  it("tags split on comma and newline, trim, drop empties, cap at 100", () => {
    expect(coerceField(f("tags"), "a, b\nc,, \n d ")).toEqual({ value: ["a", "b", "c", "d"] });
    const many = Array.from({ length: 150 }, (_, i) => `t${i}`).join(",");
    expect((coerceField(f("tags"), many).value as string[]).length).toBe(100);
    expect(toInputValue(f("tags"), ["a", "b"])).toBe("a\nb");
  });
  it("json parses valid JSON and rejects invalid or oversized JSON", () => {
    expect(coerceField(f("json"), '[{"platform":"spotify"}]')).toEqual({ value: [{ platform: "spotify" }] });
    expect(coerceField(f("json"), "{bad json}")).toEqual({ error: "X must be valid JSON" });
    expect(coerceField(f("json"), "{'a':1}").error).toBeDefined();
    expect(coerceField(f("json"), JSON.stringify("x".repeat(20_001))).error).toMatch(/too large/);
    expect(toInputValue(f("json"), { a: 1 })).toBe('{\n  "a": 1\n}');
  });
  it("uuid rejects near-misses", () => {
    expect(coerceField(f("uuid"), "3F2504E0-4F89-11D3-9A0C-0305E82C3301").value).toBeDefined();
    for (const bad of ["not-a-uuid", "3f2504e0-4f89-11d3-9a0c-0305e82c330", "3f2504e04f8911d39a0c0305e82c33010000", "g f2504e0-4f89-11d3-9a0c-0305e82c3301"]) {
      expect(coerceField(f("uuid"), bad).error).toBeDefined();
    }
  });
  it("select only accepts listed options", () => {
    expect(coerceField(f("select", { options: ["a", "b"] }), "a")).toEqual({ value: "a" });
    expect(coerceField(f("select", { options: ["a", "b"] }), "c").error).toMatch(/invalid option/);
  });
});

describe("coerceField: url", () => {
  it.each(["https://open.spotify.com/x", "http://example.com", "/media/cover.jpg", "/a/b?c=1#d"])("accepts %s", (u) => {
    expect(coerceField(f("url"), u)).toEqual({ value: u });
  });
  it.each(["javascript:alert(1)", "JavaScript:alert(1)", "data:text/html,<script>", "vbscript:x", "ftp://x.com/a", "file:///etc/passwd", "//evil.example/x", "/\\evil.example", "/path with space", "relative/path"])(
    "rejects %s",
    (u) => expect(coerceField(f("url"), u).error).toBeDefined(),
  );
});

describe("coerceField: slug (text field named slug)", () => {
  const slug = f("text", { name: "slug", label: "Slug" });
  it.each(["placeholder-ep", "a", "2026-tour", "abc123"])("accepts %s", (s) => {
    expect(coerceField(slug, s)).toEqual({ value: s });
  });
  it.each(["Upper", "has space", "-lead", "trail-", "double--dash", "under_score", "ünïcode", "../etc"])("rejects %s", (s) => {
    expect(coerceField(slug, s).error).toMatch(/Slug may contain/);
  });
  it("other text fields are not slug-validated", () => {
    expect(coerceField(f("text", { name: "title" }), "Hello World!")).toEqual({ value: "Hello World!" });
  });
});
