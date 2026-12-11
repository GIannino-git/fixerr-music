"use server";

import { revalidatePath } from "next/cache";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { requireUser } from "@/lib/auth";
import { audit } from "@/lib/audit";
import type { ActionResult } from "@/lib/action-result";
import { z } from "zod";

/** Cancel at period end. Access continues until current_period_end (see terms). */
export async function cancelSubscription(subscriptionId: string): Promise<ActionResult> {
  const id = z.string().uuid().safeParse(subscriptionId);
  if (!id.success) return { ok: false, message: "Invalid subscription." };
  const user = await requireUser();
  const supabase = await createSupabaseServerClient();
  if (!supabase) return { ok: false, message: "Not available." };
  // RLS restricts the update to the owner's own row and only the cancel_at_period_end column (see migration).
  const { error } = await supabase.from("subscriptions").update({ cancel_at_period_end: true }).eq("id", id.data).eq("user_id", user.id);
  if (error) return { ok: false, message: "Could not cancel. Please contact support." };
  await audit({ actorId: user.id, action: "subscription.cancel_requested", entity: "subscriptions", entityId: id.data });
  revalidatePath("/account");
  return { ok: true, message: "Your membership will not renew. Access continues until the end of the current period." };
}

export async function updateProfile(displayName: string): Promise<ActionResult> {
  const parsed = z.string().trim().min(2).max(60).safeParse(displayName);
  if (!parsed.success) return { ok: false, message: "Display name must be 2–60 characters." };
  const user = await requireUser();
  const supabase = await createSupabaseServerClient();
  if (!supabase) return { ok: false, message: "Not available." };
  const { error } = await supabase.from("profiles").update({ display_name: parsed.data }).eq("id", user.id);
  if (error) return { ok: false, message: "Could not save." };
  revalidatePath("/account");
  return { ok: true, message: "Saved." };
}
