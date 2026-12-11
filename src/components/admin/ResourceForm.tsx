"use client";

import { useActionState } from "react";
import type { FieldDef } from "@/lib/admin/resources";
import type { AdminState } from "@/app/admin/actions";

export function ResourceForm({ fields, values, action, submitLabel = "Save" }: { fields: FieldDef[]; values: Record<string, string | boolean>; action: (prev: AdminState, fd: FormData) => Promise<AdminState>; submitLabel?: string }) {
  const [state, formAction, pending] = useActionState(action, null);
  return (
    <form action={formAction} className="grid max-w-4xl gap-5 md:grid-cols-2">
      {fields.map((f) => {
        const id = `fld-${f.name}`;
        const err = state?.errors?.[f.name];
        const wide = ["textarea", "json", "tags"].includes(f.type);
        const common = { id, name: f.name, "aria-invalid": err ? true : undefined, "aria-describedby": err || f.help ? `${id}-d` : undefined } as const;
        return (
          <div key={f.name} className={wide ? "md:col-span-2" : undefined}>
            {f.type === "boolean" ? (
              <label className="flex items-center gap-3 pt-6 text-sm"><input type="checkbox" {...common} defaultChecked={values[f.name] === true} className="h-4 w-4 accent-[#ff1f3d]" />{f.label}</label>
            ) : (
              <>
                <label htmlFor={id} className="mb-1.5 block text-xs font-semibold uppercase tracking-[0.12em] text-bone/80">{f.label}{f.required && <span className="text-red"> *</span>}</label>
                {f.type === "select" ? (
                  <select {...common} className="field" defaultValue={String(values[f.name] ?? "")} required={f.required}>
                    <option value="">—</option>
                    {f.options?.map((o) => <option key={o} value={o}>{o}</option>)}
                  </select>
                ) : f.type === "textarea" || f.type === "json" || f.type === "tags" ? (
                  <textarea {...common} className="field font-[inherit]" rows={f.type === "textarea" ? 6 : 4} defaultValue={String(values[f.name] ?? "")} spellCheck={f.type === "textarea"} style={f.type === "json" ? { fontFamily: "ui-monospace, monospace", fontSize: 13 } : undefined} />
                ) : (
                  <input {...common} className="field" type={f.type === "number" ? "number" : f.type === "money" ? "number" : f.type === "date" ? "date" : f.type === "datetime" ? "datetime-local" : f.type === "url" ? "url" : "text"} step={f.type === "money" ? "0.01" : undefined} defaultValue={String(values[f.name] ?? "")} required={f.required} />
                )}
              </>
            )}
            {(err || f.help) && <p id={`${id}-d`} className={`mt-1 text-xs ${err ? "text-[#ff8a8a]" : "text-smoke"}`}>{err ?? (f.type === "tags" ? `${f.help ?? ""} One per line.` : f.help)}</p>}
          </div>
        );
      })}
      <div className="flex items-center gap-4 md:col-span-2">
        <button type="submit" disabled={pending} className="bg-red px-6 py-3 text-xs font-semibold uppercase tracking-[0.16em] text-white hover:bg-red-deep disabled:opacity-60">{pending ? "Saving…" : submitLabel}</button>
        {state && <p role={state.ok ? "status" : "alert"} className={state.ok ? "text-sm text-emerald-300" : "text-sm text-[#ff8a8a]"}>{state.message}</p>}
      </div>
    </form>
  );
}

export function ActionForm({ action, children, submitLabel, confirm }: { action: (prev: AdminState, fd: FormData) => Promise<AdminState>; children?: React.ReactNode; submitLabel: string; confirm?: string }) {
  const [state, formAction, pending] = useActionState(action, null);
  return (
    <form action={formAction} onSubmit={(e) => { if (confirm && !window.confirm(confirm)) e.preventDefault(); }} className="space-y-4">
      {children}
      <div className="flex flex-wrap items-center gap-4">
        <button type="submit" disabled={pending} className="bg-red px-5 py-2.5 text-xs font-semibold uppercase tracking-[0.16em] text-white hover:bg-red-deep disabled:opacity-60">{pending ? "Working…" : submitLabel}</button>
        {state && <p role={state.ok ? "status" : "alert"} className={state.ok ? "text-sm text-emerald-300" : "text-sm text-[#ff8a8a]"}>{state.message}</p>}
      </div>
    </form>
  );
}

export function DeleteButton({ action, label = "Delete" }: { action: () => Promise<void>; label?: string }) {
  return (
    <form action={action} onSubmit={(e) => { if (!window.confirm("Delete this record permanently? This cannot be undone.")) e.preventDefault(); }}>
      <button type="submit" className="border border-red/60 px-4 py-2 text-xs font-semibold uppercase tracking-[0.14em] text-red hover:bg-red hover:text-white">{label}</button>
    </form>
  );
}
