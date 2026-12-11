"use client";

import { useActionState } from "react";
import type { AdminState } from "@/app/admin/actions";

export type SettingField =
  | { name: string; label: string; kind: "boolean"; value: boolean; help?: string }
  | { name: string; label: string; kind: "text" | "email" | "url" | "textarea"; value: string; help?: string; max?: number }
  | { name: string; label: string; kind: "number"; value: number; step?: string; min?: number; max?: number; help?: string }
  | { name: string; label: string; kind: "select"; value: string; options: string[]; help?: string };

/**
 * Edits one `website_settings` key. The fields are collected into a JSON object and sent as
 * `value`; the server validates them with the per-key zod schema (settings-schema.ts).
 * With `asRoot`, the single field's value is the setting itself (e.g. heroHeadline).
 */
export function SettingsForm({ action, fields, asRoot = false }: { action: (prev: AdminState, fd: FormData) => Promise<AdminState>; fields: SettingField[]; asRoot?: boolean }) {
  const wrapped = async (prev: AdminState, fd: FormData) => {
    const obj: Record<string, unknown> = {};
    for (const f of fields) {
      if (f.kind === "boolean") obj[f.name] = fd.get(f.name) === "on";
      else if (f.kind === "number") obj[f.name] = Number(fd.get(f.name));
      else obj[f.name] = String(fd.get(f.name) ?? "").trim();
    }
    const out = new FormData();
    out.set("value", JSON.stringify(asRoot ? obj[fields[0].name] : obj));
    return action(prev, out);
  };
  const [state, formAction, pending] = useActionState(wrapped, null);
  const input = "mt-1 block w-full border border-steel bg-coal px-3 py-2";
  return (
    <form action={formAction} className="space-y-4">
      {fields.map((f) => (
        <div key={f.name}>
          {f.kind === "boolean" ? (
            <label className="flex items-center gap-3 text-sm"><input type="checkbox" name={f.name} defaultChecked={f.value} className="h-4 w-4 accent-[#ff1f3d]" />{f.label}</label>
          ) : (
            <label className="block text-sm">{f.label}
              {f.kind === "textarea" ? <textarea name={f.name} defaultValue={f.value} maxLength={f.max} rows={4} className={input} />
                : f.kind === "select" ? <select name={f.name} defaultValue={f.value} className={input}>{f.options.map((o) => <option key={o}>{o}</option>)}</select>
                : f.kind === "number" ? <input type="number" name={f.name} defaultValue={f.value} step={f.step ?? "any"} min={f.min} max={f.max} className={input} />
                : <input type={f.kind} name={f.name} defaultValue={f.value} maxLength={f.max} className={input} />}
            </label>
          )}
          {f.help && <p className="mt-1 text-xs text-smoke">{f.help}</p>}
        </div>
      ))}
      <button type="submit" disabled={pending} className="bg-bone px-4 py-2 text-sm font-semibold text-ink disabled:opacity-50">{pending ? "Saving…" : "Save"}</button>
      {state && <p role={state.ok ? "status" : "alert"} className={`text-sm ${state.ok ? "text-emerald-300" : "text-[#ff8a8a]"}`}>{state.message}</p>}
    </form>
  );
}
