import { describe, expect, test } from "vitest";
import { coerceField } from "@/lib/admin/coerce";
import type { FieldDef } from "@/lib/admin/resources";

const f = (type: FieldDef["type"], extra: Partial<FieldDef> = {}): FieldDef => ({ name: "x", label: "X", type, ...extra });

describe("coerceField (SEC-09)", () => {
  test("money parses to integer cents without float error", () => {
    expect(coerceField(f("money"), "19.99").value).toBe(1999);
    expect(coerceField(f("money"), "0.1").value).toBe(10);
    expect(coerceField(f("money"), "1,250").value).toBe(125000);
    expect(coerceField(f("money"), "-5").error).toBeDefined();
    expect(coerceField(f("money"), "1.999").error).toBeDefined();
    expect(coerceField(f("money"), "1e5").error).toBeDefined();
  });
  test("numbers are non-negative whole numbers by default", () => {
    expect(coerceField(f("number"), "12").value).toBe(12);
    expect(coerceField(f("number"), "-1").error).toBeDefined();
    expect(coerceField(f("number"), "1.5").error).toBeDefined();
    expect(coerceField(f("number", { min: -10 }), "-1").value).toBe(-1);
  });
  test.each(["//evil.example", "/\\evil.example", "javascript:alert(1)", "evil.example"])("url rejects %j", (v) => {
    expect(coerceField(f("url"), v).error).toBeDefined();
  });
  test("url accepts https and site paths", () => {
    expect(coerceField(f("url"), "https://example.com/a").value).toBe("https://example.com/a");
    expect(coerceField(f("url"), "/media/a.jpg").value).toBe("/media/a.jpg");
  });
  test("uuid must be canonical", () => {
    expect(coerceField(f("uuid"), "------------------------------------").error).toBeDefined();
    expect(coerceField(f("uuid"), "3f2504e0-4f89-11d3-9a0c-0305e82c3301").value).toBeDefined();
  });
});
