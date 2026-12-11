import { randomInt } from "node:crypto";
import type { Giveaway } from "@/lib/content/types";

export function giveawayState(g: Giveaway, now = new Date()): "not_approved" | "upcoming" | "open" | "closed" | "winner_announced" {
  if (!g.rulesApprovedAt || g.status === "draft") return "not_approved";
  if (g.status === "winner_announced") return "winner_announced";
  if (g.status === "closed") return "closed";
  if (now < new Date(g.startsAt)) return "upcoming";
  if (now > new Date(g.endsAt)) return "closed";
  return "open";
}

/** Normalise emails for duplicate-entry prevention (case, whitespace, gmail dots/plus tags). */
export function normalizeEntryEmail(email: string): string {
  const [local, domain] = email.trim().toLowerCase().split("@");
  if (!domain) return email.trim().toLowerCase();
  if (domain === "gmail.com" || domain === "googlemail.com") {
    return `${local.split("+")[0].replace(/\./g, "")}@gmail.com`;
  }
  return `${local.split("+")[0]}@${domain}`;
}

/** Cryptographically secure, unbiased winner selection. */
export function pickWinners<T>(entries: T[], count: number): T[] {
  const pool = [...entries];
  const winners: T[] = [];
  while (winners.length < count && pool.length > 0) {
    const i = randomInt(pool.length);
    winners.push(pool.splice(i, 1)[0]);
  }
  return winners;
}
