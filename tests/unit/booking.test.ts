import { describe, expect, it } from "vitest";
import { allowedTransitions, bookingStatuses, bookingStatusLabels, canTransition, isDateAvailable, type BookingStatus } from "@/lib/booking";

const allowed: [BookingStatus, BookingStatus][] = [
  ["new", "under_review"], ["new", "rejected"], ["new", "cancelled"],
  ["under_review", "quotation_sent"], ["under_review", "rejected"], ["under_review", "cancelled"],
  ["quotation_sent", "awaiting_deposit"], ["quotation_sent", "under_review"], ["quotation_sent", "rejected"], ["quotation_sent", "cancelled"],
  ["awaiting_deposit", "confirmed"], ["awaiting_deposit", "quotation_sent"], ["awaiting_deposit", "cancelled"],
  ["confirmed", "completed"], ["confirmed", "cancelled"],
];

describe("booking transitions", () => {
  it.each(allowed)("allows %s -> %s", (from, to) => {
    expect(canTransition(from, to)).toBe(true);
  });

  it("forbids every transition not in the allow-list (exhaustive)", () => {
    const allowSet = new Set(allowed.map(([a, b]) => `${a}>${b}`));
    for (const from of bookingStatuses) {
      for (const to of bookingStatuses) {
        expect(canTransition(from, to), `${from} -> ${to}`).toBe(allowSet.has(`${from}>${to}`));
      }
    }
  });

  it("never confirms directly from new / under_review / quotation_sent", () => {
    expect(canTransition("new", "confirmed")).toBe(false);
    expect(canTransition("under_review", "confirmed")).toBe(false);
    expect(canTransition("quotation_sent", "confirmed")).toBe(false);
  });

  it("forbids self-transitions", () => {
    for (const s of bookingStatuses) expect(canTransition(s, s)).toBe(false);
  });

  it.each(["completed", "cancelled", "rejected"] as BookingStatus[])("%s is terminal", (s) => {
    expect(allowedTransitions(s)).toEqual([]);
  });

  it("returns [] for an unknown status instead of throwing", () => {
    expect(allowedTransitions("bogus" as BookingStatus)).toEqual([]);
    expect(canTransition("bogus" as BookingStatus, "confirmed")).toBe(false);
  });

  it("has a label for every status", () => {
    for (const s of bookingStatuses) expect(bookingStatusLabels[s]).toBeTruthy();
  });
});

describe("isDateAvailable", () => {
  const blocked = [{ date: "2026-12-24" }, { date: "2026-12-31T22:00:00Z" }];
  it("is available when no blocked date matches", () => {
    expect(isDateAvailable("2026-12-25", blocked)).toBe(true);
    expect(isDateAvailable("2026-12-25", [])).toBe(true);
  });
  it("is unavailable on a blocked date, comparing the date part only", () => {
    expect(isDateAvailable("2026-12-24", blocked)).toBe(false);
    expect(isDateAvailable("2026-12-24T10:00", blocked)).toBe(false);
    expect(isDateAvailable("2026-12-31", blocked)).toBe(false);
  });
});
