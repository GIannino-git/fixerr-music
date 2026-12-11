import { safeNext } from "@/lib/security/redirect";
import { test, expect } from "vitest";
test.each(["/\t/evil.example","/\\evil.example","//evil.example","https://evil.example","/\n/evil.example", "javascript:alert(1)", ""])("rejects %j", (v) => expect(safeNext(v)).toBe("/account"));
test("keeps local", () => { expect(safeNext("/shop?x=1#a")).toBe("/shop?x=1#a"); expect(safeNext("/admin")).toBe("/admin"); });
