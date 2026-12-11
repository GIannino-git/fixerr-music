/**
 * Booking workflow. A request never becomes "confirmed" automatically: every
 * transition is an explicit staff action, validated here AND by the database
 * trigger `enforce_booking_transition` (see supabase/migrations).
 */
export const bookingStatuses = [
  "new",
  "under_review",
  "quotation_sent",
  "awaiting_deposit",
  "confirmed",
  "completed",
  "cancelled",
  "rejected",
] as const;
export type BookingStatus = (typeof bookingStatuses)[number];

export const bookingStatusLabels: Record<BookingStatus, string> = {
  new: "New request",
  under_review: "Under review",
  quotation_sent: "Quotation sent",
  awaiting_deposit: "Awaiting deposit",
  confirmed: "Confirmed",
  completed: "Completed",
  cancelled: "Cancelled",
  rejected: "Rejected",
};

const transitions: Record<BookingStatus, BookingStatus[]> = {
  new: ["under_review", "rejected", "cancelled"],
  under_review: ["quotation_sent", "rejected", "cancelled"],
  quotation_sent: ["awaiting_deposit", "under_review", "rejected", "cancelled"],
  awaiting_deposit: ["confirmed", "quotation_sent", "cancelled"],
  confirmed: ["completed", "cancelled"],
  completed: [],
  cancelled: [],
  rejected: [],
};

export function allowedTransitions(from: BookingStatus): BookingStatus[] {
  return transitions[from] ?? [];
}

export function canTransition(from: BookingStatus, to: BookingStatus): boolean {
  return allowedTransitions(from).includes(to);
}

/** Simple availability check: a date is unavailable if a confirmed/awaiting-deposit booking or a scheduled event falls on it. */
export function isDateAvailable(date: string, blocked: { date: string }[]): boolean {
  return !blocked.some((b) => b.date.slice(0, 10) === date.slice(0, 10));
}
