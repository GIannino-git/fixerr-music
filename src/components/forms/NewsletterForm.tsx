"use client";

import { newsletterSchema } from "@/lib/validation/schemas";
import { subscribeNewsletter } from "@/app/actions/forms";
import { FormStatus, Honeypot, useServerForm } from "./fields";
import { ArrowRight, LoaderCircle } from "lucide-react";

export function NewsletterForm({ labels, idPrefix = "nl", locale = "en" }: { labels: { email: string; subscribe: string; success: string }; idPrefix?: string; locale?: string }) {
  const { form, result, onSubmit } = useServerForm(newsletterSchema, subscribeNewsletter, { email: "", locale: locale as "en", website: "" });
  const err = form.formState.errors.email?.message as string | undefined;
  const id = `${idPrefix}-email`;
  return (
    <form onSubmit={onSubmit} noValidate className="relative space-y-3" aria-label="Newsletter signup">
      <Honeypot form={form} />
      <div className="flex border border-steel focus-within:border-red focus-within:ring-1 focus-within:ring-red">
        <label htmlFor={id} className="sr-only">{labels.email}</label>
        <input id={id} type="email" autoComplete="email" placeholder={labels.email} className="min-h-11 min-w-0 flex-1 bg-transparent px-4 py-3.5 text-sm placeholder:text-smoke focus:outline-none" aria-invalid={err ? "true" : undefined} {...form.register("email")} />
        <button type="submit" disabled={form.formState.isSubmitting} className="flex items-center gap-2 bg-bone px-4 text-xs font-semibold uppercase tracking-wider text-ink transition hover:bg-red hover:text-white disabled:opacity-60" aria-label={labels.subscribe}>
          {form.formState.isSubmitting ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <ArrowRight className="h-4 w-4" />}
          <span className="hidden sm:inline">{labels.subscribe}</span>
        </button>
      </div>
      {err && <p role="alert" className="text-xs text-[#ff8a8a]">{err}</p>}
      <FormStatus result={result} />
    </form>
  );
}
