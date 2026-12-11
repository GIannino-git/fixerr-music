import { expect, test } from "vitest";
import { settingRule } from "@/lib/admin/settings-schema";

const check = (key: string, value: unknown) => {
  const r = settingRule(key, value);
  return r ? { ...r, valid: r.schema.safeParse(value).success } : null;
};

test("unknown keys are refused", () => expect(check("anything", {})).toBeNull());
test("XCG rate cannot be zeroed and needs step-up", () => {
  expect(check("currency", { xcgPerUsd: 0 })?.valid).toBe(false);
  expect(check("currency", { xcgPerUsd: 1.79 })).toMatchObject({ valid: true, stepUp: true, permission: "settings.manage" });
});
test("module toggles need modules.manage; payment flags need settings.manage + step-up", () => {
  expect(check("features", { shop: false })).toMatchObject({ valid: true, stepUp: false, permission: "modules.manage" });
  expect(check("features", { livePayments: true })).toMatchObject({ valid: true, stepUp: true, permission: "settings.manage" });
  expect(check("features", { shop: "yes" })?.valid).toBe(false);
  expect(check("features", { injected: true })?.valid).toBe(false);
});
test("shipping amounts: non-negative, max 2 decimals", () => {
  expect(check("shipping", { localDeliveryUsd: 4.99 })?.valid).toBe(true);
  expect(check("shipping", { localDeliveryUsd: -1 })?.valid).toBe(false);
  expect(check("shipping", { localDeliveryUsd: 4.999 })?.valid).toBe(false);
});
test("socials must be https", () => {
  expect(check("socials", { instagram: "https://www.instagram.com/fixerrmusic/" })?.valid).toBe(true);
  expect(check("socials", { instagram: "javascript:alert(1)" })?.valid).toBe(false);
  expect(check("socials", { myspace: "https://x.example" })?.valid).toBe(false);
});
test("page keys need content.manage", () => {
  expect(check("page:about", { title: "About" })).toMatchObject({ valid: true, permission: "content.manage" });
  expect(check("page:../x", {})).toBeNull();
});
