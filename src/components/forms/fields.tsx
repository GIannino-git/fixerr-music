"use client";

import { useState, type ReactNode } from "react";
import { useForm, type FieldValues, type Path, type UseFormReturn, type DefaultValues } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { z } from "zod";
import { CheckCircle2, AlertCircle, LoaderCircle } from "lucide-react";
import type { ActionResult } from "@/lib/action-result";
import { cn } from "@/lib/utils";

export function useServerForm<S extends z.ZodType<FieldValues, FieldValues>>(schema: S, action: (input: unknown) => Promise<ActionResult>, defaultValues?: DefaultValues<z.input<S>>) {
  const form = useForm<z.input<S>, unknown, z.output<S>>({
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    resolver: zodResolver(schema as any) as any,
    defaultValues,
    mode: "onTouched",
  });
  const [result, setResult] = useState<ActionResult | null>(null);
  const onSubmit = form.handleSubmit(async (values) => {
    setResult(null);
    try {
      const res = await action(values);
      setResult(res);
      if (!res.ok && res.fieldErrors) {
        for (const [k, msg] of Object.entries(res.fieldErrors)) form.setError(k as Path<z.input<S>>, { message: msg });
      }
      if (res.ok) form.reset(defaultValues);
    } catch {
      setResult({ ok: false, message: "Network error — please check your connection and try again." });
    }
  });
  return { form, result, onSubmit };
}

type AnyForm = UseFormReturn<FieldValues, unknown, FieldValues>;

function errorOf(form: AnyForm, name: string): string | undefined {
  const parts = name.split(".");
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let e: any = form.formState.errors;
  for (const p of parts) e = e?.[p];
  return e?.message as string | undefined;
}

export function Field({ form, name, label, type = "text", required, placeholder, autoComplete, hint, className, inputMode, min, max }: { form: unknown; name: string; label: string; type?: string; required?: boolean; placeholder?: string; autoComplete?: string; hint?: string; className?: string; inputMode?: "text" | "email" | "tel" | "numeric"; min?: string; max?: string }) {
  const f = form as AnyForm;
  const err = errorOf(f, name);
  const id = `f-${name}`;
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 block text-xs font-semibold uppercase tracking-[0.14em] text-bone/80">
        {label}{required && <span className="text-red" aria-hidden> *</span>}
      </label>
      <input id={id} type={type} className="field" placeholder={placeholder} autoComplete={autoComplete} inputMode={inputMode} min={min} max={max} aria-invalid={err ? "true" : undefined} aria-describedby={err ? `${id}-err` : hint ? `${id}-hint` : undefined} aria-required={required} {...f.register(name)} />
      {hint && !err && <p id={`${id}-hint`} className="mt-1 text-xs text-smoke">{hint}</p>}
      {err && <p id={`${id}-err`} role="alert" className="mt-1 text-xs text-[#ff8a8a]">{err}</p>}
    </div>
  );
}

export function TextArea({ form, name, label, required, rows = 5, placeholder, className }: { form: unknown; name: string; label: string; required?: boolean; rows?: number; placeholder?: string; className?: string }) {
  const f = form as AnyForm;
  const err = errorOf(f, name);
  const id = `f-${name}`;
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 block text-xs font-semibold uppercase tracking-[0.14em] text-bone/80">{label}{required && <span className="text-red" aria-hidden> *</span>}</label>
      <textarea id={id} rows={rows} className="field resize-y" placeholder={placeholder} aria-invalid={err ? "true" : undefined} aria-describedby={err ? `${id}-err` : undefined} aria-required={required} {...f.register(name)} />
      {err && <p id={`${id}-err`} role="alert" className="mt-1 text-xs text-[#ff8a8a]">{err}</p>}
    </div>
  );
}

export function Select({ form, name, label, required, options, className, placeholder = "Select…" }: { form: unknown; name: string; label: string; required?: boolean; options: { value: string; label: string }[]; className?: string; placeholder?: string }) {
  const f = form as AnyForm;
  const err = errorOf(f, name);
  const id = `f-${name}`;
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 block text-xs font-semibold uppercase tracking-[0.14em] text-bone/80">{label}{required && <span className="text-red" aria-hidden> *</span>}</label>
      <select id={id} className="field" defaultValue="" aria-invalid={err ? "true" : undefined} aria-describedby={err ? `${id}-err` : undefined} aria-required={required} {...f.register(name)}>
        <option value="" disabled>{placeholder}</option>
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
      {err && <p id={`${id}-err`} role="alert" className="mt-1 text-xs text-[#ff8a8a]">{err}</p>}
    </div>
  );
}

export function Checkbox({ form, name, children, className }: { form: unknown; name: string; children: ReactNode; className?: string }) {
  const f = form as AnyForm;
  const err = errorOf(f, name);
  const id = `f-${name}`;
  return (
    <div className={className}>
      {/* 24px box plus a label that fills the rest of the row: the whole row is the hit area. */}
      <div className="flex items-start gap-3">
        <input id={id} type="checkbox" className="h-6 w-6 shrink-0 cursor-pointer accent-[#c8102e]" aria-invalid={err ? "true" : undefined} aria-describedby={err ? `${id}-err` : undefined} {...f.register(name)} />
        <label htmlFor={id} className="min-h-6 flex-1 cursor-pointer py-0.5 text-sm text-bone/75">{children}</label>
      </div>
      {err && <p id={`${id}-err`} role="alert" className="mt-1 text-xs text-[#ff8a8a]">{err}</p>}
    </div>
  );
}

/** Hidden honeypot. Real users never see or fill it. */
export function Honeypot({ form }: { form: unknown }) {
  const f = form as AnyForm;
  return (
    <div aria-hidden="true" className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
      <label>Website<input type="text" tabIndex={-1} autoComplete="off" {...f.register("website")} /></label>
    </div>
  );
}

export function FormStatus({ result }: { result: ActionResult | null }) {
  if (!result) return null;
  return (
    <div role={result.ok ? "status" : "alert"} className={cn("flex items-start gap-3 border px-4 py-3 text-sm", result.ok ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-100" : "border-red/50 bg-red/10 text-red-100")}>
      {result.ok ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" /> : <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />}
      <span>{result.message}</span>
    </div>
  );
}

export function SubmitButton({ pending, children, className }: { pending: boolean; children: ReactNode; className?: string }) {
  return (
    <button type="submit" disabled={pending} className={cn("inline-flex min-h-11 items-center justify-center gap-2 bg-red px-7 py-4 text-[0.78rem] font-semibold uppercase tracking-[0.18em] text-white transition hover:bg-red-deep disabled:opacity-60", className)}>
      {pending && <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden />}
      {children}
    </button>
  );
}
