import type { ZodError } from "zod";

export type ActionResult<T = unknown> =
  | { ok: true; message: string; data?: T }
  | { ok: false; message: string; fieldErrors?: Record<string, string> };

export function zodFieldErrors(error: ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.join(".") || "_form";
    if (!out[key]) out[key] = issue.message;
  }
  return out;
}

/**
 * State for `useActionState` forms in the admin portal: `null` before the first submit.
 * The admin pages still use their own `AdminState` in src/app/admin/actions.ts; the
 * admin-dashboard engineer switches them over to this type.
 */
export type AdminState = ActionResult | null;
