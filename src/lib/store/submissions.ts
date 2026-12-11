import "server-only";
import { randomUUID } from "node:crypto";
import { createSupabaseServiceClient } from "@/lib/supabase/admin";
import { memoryStoreAllowed } from "@/lib/env";
import { log } from "@/lib/log";

/**
 * Persistence for public form submissions. Inserts go through the service
 * client AFTER server-side validation + rate limiting, because anonymous
 * visitors have no insert rights under RLS. The in-memory fallback exists only
 * for local development / automated tests and is refused in production.
 */
const memory = new Map<string, Record<string, unknown>[]>();

export class StorageUnavailableError extends Error {
  constructor() {
    super("Submission storage is not configured");
  }
}

export async function insertRow(table: string, row: Record<string, unknown>): Promise<{ id: string }> {
  const svc = createSupabaseServiceClient();
  if (svc) {
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { __unique, ...dbRow } = row;
    const { data, error } = await svc.from(table).insert(dbRow).select("id").single();
    if (error) {
      // 23505 = unique violation (e.g. duplicate giveaway entry / newsletter)
      if (error.code === "23505") throw Object.assign(new Error("duplicate"), { code: "duplicate" });
      log.error("store", "insert_failed", { table, code: error.code, message: error.message });
      throw new Error("insert_failed");
    }
    return { id: data.id as string };
  }
  if (!memoryStoreAllowed()) throw new StorageUnavailableError();
  const rows = memory.get(table) ?? [];
  const uniqueKey = row.__unique as string | undefined;
  if (uniqueKey && rows.some((r) => r.__unique === uniqueKey)) throw Object.assign(new Error("duplicate"), { code: "duplicate" });
  const id = randomUUID();
  rows.push({ id, ...row, created_at: new Date().toISOString() });
  memory.set(table, rows);
  return { id };
}

export function memoryRows(table: string) {
  return memory.get(table) ?? [];
}
