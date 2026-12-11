import { describe, expect, test } from "vitest";
import { isPlaceholderText, publicText } from "@/lib/content/placeholder";

describe("isPlaceholderText", () => {
  test.each([null, undefined, ""])("treats %j as placeholder (nothing to show)", (v) => {
    expect(isPlaceholderText(v)).toBe(true);
  });
  test.each([
    "[Placeholder biography — replace with the management-approved biography.]",
    "Born in [city].",
    "[]",
    "Text with [TBC] in the middle",
  ])("bracketed copy is placeholder: %j", (v) => {
    expect(isPlaceholderText(v)).toBe(true);
  });
  test.each(["Approved biography.", "Price 10 USD", "A ] stray bracket", "An [ unclosed bracket", "Curaçao"])(
    "real copy is not placeholder: %j",
    (v) => {
      expect(isPlaceholderText(v)).toBe(false);
    },
  );
});

describe("publicText", () => {
  test("returns trimmed approved copy", () => {
    expect(publicText("  Approved copy.  ")).toBe("Approved copy.");
  });
  test.each([null, undefined, "", "[Placeholder] Artist", "Hello [name]"])("hides %j", (v) => {
    expect(publicText(v)).toBe("");
  });
  test("whitespace-only text is not a placeholder and trims to empty", () => {
    expect(publicText("   ")).toBe("");
  });
});
