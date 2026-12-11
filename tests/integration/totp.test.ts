import { describe, expect, it } from "vitest";
import { base32Decode, totpFromKey } from "./helpers/totp";

// RFC 6238 Appendix B test vectors (SHA-1 seed "12345678901234567890", 8 digits).
describe("harness: RFC 6238 TOTP implementation", () => {
  const key = Buffer.from("12345678901234567890", "ascii");
  it.each([
    [59, "94287082"],
    [1111111109, "07081804"],
    [1111111111, "14050471"],
    [1234567890, "89005924"],
    [2000000000, "69279037"],
    [20000000000, "65353130"],
  ])("T=%i gives %s", (t, expected) => {
    expect(totpFromKey(key, t * 1000, 8)).toBe(expected);
  });

  it("base32 decodes the RFC 4648 example", () => {
    expect(base32Decode("MZXW6YTBOI======").toString("ascii")).toBe("foobar");
  });
});
