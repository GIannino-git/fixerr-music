"use client";

import Link from "next/link";
import { quoteSchema } from "@/lib/validation/schemas";
import { submitQuote } from "@/app/actions/forms";
import { Checkbox, Field, FormStatus, Honeypot, Select, SubmitButton, TextArea, useServerForm } from "./fields";

export function QuoteForm({ services }: { services: { value: string; label: string }[] }) {
  const { form, result, onSubmit } = useServerForm(quoteSchema, submitQuote, { website: "" } as never);
  return (
    <form onSubmit={onSubmit} noValidate className="relative space-y-5" aria-label="Studio quotation request">
      <Honeypot form={form} />
      <div className="grid gap-5 md:grid-cols-2">
        <Field form={form} name="name" label="Name" required autoComplete="name" />
        <Field form={form} name="email" label="Email" type="email" required autoComplete="email" />
        <Field form={form} name="whatsapp" label="WhatsApp" type="tel" autoComplete="tel" />
        <Select form={form} name="service" label="Service" required options={services} />
        <Field form={form} name="preferredDate" label="Preferred date" type="date" />
        <Field form={form} name="budget" label="Budget (USD or XCG)" />
      </div>
      <TextArea form={form} name="details" label="Project details" required rows={5} placeholder="References, number of tracks, deadline…" />
      <Checkbox form={form} name="consent">I agree to the processing of my details per the <Link href="/privacy" className="underline">privacy policy</Link>.</Checkbox>
      <FormStatus result={result} />
      <SubmitButton pending={form.formState.isSubmitting}>Request a quote</SubmitButton>
    </form>
  );
}
