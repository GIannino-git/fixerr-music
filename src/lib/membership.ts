export const tierRank = { none: 0, free: 1, vip: 2, all_access: 3 } as const;
export type TierKey = keyof typeof tierRank;

export function hasTierAccess(userTier: TierKey, required: Exclude<TierKey, "none"> | "public"): boolean {
  if (required === "public") return true;
  return tierRank[userTier] >= tierRank[required];
}
