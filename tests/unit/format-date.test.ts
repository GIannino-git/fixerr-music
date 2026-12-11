import { describe, expect, test } from "vitest";
import { formatDate } from "@/lib/utils";

/**
 * Regression tests for formatDate time-zone handling.
 * Date-only values ("YYYY-MM-DD") are calendar dates and are formatted in UTC; before the fix they were
 * formatted in America/Curacao (UTC-4), so "2026-01-01" showed as "Dec 31, 2025".
 * Values with a time are formatted in America/Curacao.
 */
describe("formatDate", () => {
  test.each([
    ["2026-01-01", "Jan 1, 2026"],
    ["2025-06-01", "Jun 1, 2025"],
    ["2026-12-31", "Dec 31, 2026"],
  ])("date-only %s -> %s (no previous-day shift)", (iso, expected) => {
    expect(formatDate(iso)).toBe(expected);
  });

  test("a timestamp is shown in Curaçao time (02:00Z on Dec 11 is still Dec 10 in Curaçao)", () => {
    expect(formatDate("2026-12-11T02:00:00Z")).toBe("Dec 10, 2026");
    expect(formatDate("2026-12-11T04:00:00Z")).toBe("Dec 11, 2026");
  });

  test.each(["not a date", "", "2026-13-45", "2026-02-30T25:00:00Z"])("invalid input %j -> empty string", (iso) => {
    expect(formatDate(iso)).toBe("");
  });

  test("locale 'pap' uses nl formatting", () => {
    expect(formatDate("2026-01-01", "pap")).toBe(formatDate("2026-01-01", "nl"));
    expect(formatDate("2026-01-01", "pap")).toBe(
      new Intl.DateTimeFormat("nl", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(new Date("2026-01-01")),
    );
    expect(formatDate("2026-01-01", "pap")).not.toBe(formatDate("2026-01-01", "en"));
  });

  test("caller-supplied opts keep the time-zone rule", () => {
    const opts: Intl.DateTimeFormatOptions = { year: "numeric", month: "long", day: "numeric" };
    expect(formatDate("2026-01-01", "en", opts)).toBe("January 1, 2026");
    expect(formatDate("2026-12-11T02:00:00Z", "en", opts)).toBe("December 10, 2026");
    // even an explicit timeZone in opts does not override the rule
    expect(formatDate("2026-01-01", "en", { ...opts, timeZone: "America/Curacao" })).toBe("January 1, 2026");
    expect(formatDate("2026-12-11T02:00:00Z", "en", { ...opts, timeZone: "UTC" })).toBe("December 10, 2026");
    expect(formatDate("2026-12-11T02:30:00Z", "en", { hour: "2-digit", minute: "2-digit", hour12: false })).toBe("22:30");
  });

  test("a date-only value is parsed as UTC midnight (precondition for the rule)", () => {
    expect(new Date("2026-01-01").toISOString()).toBe("2026-01-01T00:00:00.000Z");
  });

  // ---- QA-DATE-01 / QA-DATE-02 (fixed): results must not depend on the host time zone ----
  // This file is also run with TZ=UTC, Asia/Tokyo, Pacific/Pago_Pago and Pacific/Kiritimati (see docs/BACKEND_TEST_RESULTS.md).
  test.each([" 2026-01-01 ", "2026-01-01 ", "\t2026-01-01\n"])("FIXED (QA-DATE-01): padded date-only %j -> Jan 1, 2026", (iso) => {
    expect(formatDate(iso)).toBe("Jan 1, 2026");
  });

  test.each([
    ["2026-01-01T00:00:00", "Jan 1, 2026"],
    ["2026-01-01T00:00", "Jan 1, 2026"],
    ["2026-01-01T23:59:59", "Jan 1, 2026"],
    ["2026-01-01T23:59:59.999", "Jan 1, 2026"],
    [" 2026-01-01T00:00:00 ", "Jan 1, 2026"],
  ])("FIXED (QA-DATE-02): timestamp without offset %j is Curaçao local time -> %s", (iso, expected) => {
    expect(formatDate(iso)).toBe(expected);
  });

  test("a timestamp without offset equals the same instant written with -04:00 / as UTC+4h", () => {
    expect(formatDate("2026-01-01T00:00:00", "en", { dateStyle: "medium", timeStyle: "short" })).toBe(
      formatDate("2026-01-01T04:00:00Z", "en", { dateStyle: "medium", timeStyle: "short" }),
    );
    expect(formatDate("2026-06-15T09:30:00", "en", { hour: "2-digit", minute: "2-digit", hour12: false })).toBe("09:30");
    // no DST in Curaçao: a July and a January wall time map the same way
    expect(formatDate("2026-07-01T09:30:00", "en", { hour: "2-digit", minute: "2-digit", hour12: false })).toBe("09:30");
  });

  test("explicit offsets are still honoured", () => {
    expect(formatDate("2026-01-01T00:00:00Z")).toBe("Dec 31, 2025");
    expect(formatDate("2026-01-01T00:00:00-04:00")).toBe("Jan 1, 2026");
    expect(formatDate("2026-01-01T03:59:59Z")).toBe("Dec 31, 2025");
  });

  test.each(["2026-02-30", "2026-13-01", "2026-00-10", "2026-02-29", "2026-04-31", "2026-01-00", "2026-01-32", "1900-02-29", " 2026-02-30 "])(
    "impossible calendar date %j -> empty string",
    (iso) => {
      expect(formatDate(iso)).toBe("");
    },
  );

  test.each([
    ["2028-02-29", "Feb 29, 2028"],
    ["2000-02-29", "Feb 29, 2000"],
    ["2026-12-31", "Dec 31, 2026"],
  ])("valid edge date %j -> %s", (iso, expected) => {
    expect(formatDate(iso)).toBe(expected);
  });

  // ---- Strict ISO-8601 policy (QA-DATE-03/04/05 fixed) ----
  // Accepted: YYYY-MM-DD, optionally THH:MM[:SS[.1-9 digit fraction]], optionally Z or ±HH:MM.
  // The calendar date is validated in every case; years < 1000, hour > 23, minute > 59, second > 59 give "".

  test.each(["2026-02-30T10:00:00", "2026-02-30T10:00:00Z", "2026-04-31T12:00:00-04:00"])(
    "FIXED (QA-DATE-03): impossible date inside timestamp %j -> empty string",
    (iso) => {
      expect(formatDate(iso)).toBe("");
    },
  );

  test("FIXED (QA-DATE-04): year 0099 -> empty string (not 1999)", () => {
    expect(formatDate("0099-01-01")).toBe("");
  });

  test.each(["0000-01-01", "0999-12-31", "0999-12-31T10:00:00Z"])("year below 1000 %j -> empty string", (iso) => {
    expect(formatDate(iso)).toBe("");
  });

  test("year 1000 is the lowest accepted year", () => {
    expect(formatDate("1000-01-01")).toBe("Jan 1, 1000");
  });

  test.each([
    "2026-01-01T24:00:00", "2026-01-01T24:00", "2026-01-01T99:00:00Z",
    "2026-01-01T10:60:00", "2026-01-01T10:60", "2026-01-01T10:00:60", "2026-01-01T23:59:60Z",
  ])("out-of-range time %j -> empty string", (iso) => {
    expect(formatDate(iso)).toBe("");
  });

  test.each([
    ["2026-01-01T23:59:59", "Jan 1, 2026"],
    ["2026-01-01T00:00:00.1", "Jan 1, 2026"],
    ["2026-01-01T00:00:00.123456789", "Jan 1, 2026"],
    ["2026-01-01T04:00Z", "Jan 1, 2026"],
    ["2026-01-01T10:00:00+01:00", "Jan 1, 2026"],
  ])("boundary-valid timestamp %j -> %s", (iso, expected) => {
    expect(formatDate(iso)).toBe(expected);
  });

  test.each([
    "2026-01-01 10:00", "2026-01-01t00:00:00", "2026-1-1", "2026-01-1", "26-01-01", "20260101",
    "2026/01/01", "01/01/2026", "Jan 1, 2026", "2026-01-01T10", "2026-01-01T10:00:00z",
    "2026-01-01T10:00:00.1234567890", "2026-01-01T10:00:00.", "2026-01-01T10:00:00+0100", "2026-01-01T10:00:00+01",
    "2026-01-01T10:00:00 +01:00", "+002026-01-01", "2026-01-01T10:00:00ZZ", "1767225600000",
  ])("FIXED (QA-DATE-05): non-ISO shape %j -> empty string in every host time zone", (iso) => {
    expect(formatDate(iso)).toBe("");
  });

  test.each([
    ["2026-12-11T10:00:00.123456+00:00", "Dec 11, 2026"],
    ["2026-12-11T02:00:00.123456+00:00", "Dec 10, 2026"],
    ["2026-12-11T10:00:00+00:00", "Dec 11, 2026"],
  ])("Supabase-style timestamptz %j -> %s (Curaçao time)", (iso, expected) => {
    expect(formatDate(iso)).toBe(expected);
  });

  test("Supabase-style value keeps its exact instant", () => {
    const hm = { hour: "2-digit", minute: "2-digit", hour12: false } as const;
    expect(formatDate("2026-12-11T10:00:00.123456+00:00", "en", hm)).toBe("06:00");
  });
});
