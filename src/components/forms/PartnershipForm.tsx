"use client";

import Link from "next/link";
import { partnershipSchema } from "@/lib/validation/schemas";
import { submitPartnership } from "@/app/actions/forms";
import { Checkbox, Field, FormStatus, Honeypot, Select, SubmitButton, TextArea, useServerForm } from "./fields";

export function PartnershipForm() {
  const { form, result, onSubmit } = useServerForm(partnershipSchema, submitPartnership, { website: "" } as never);
  return (
    <form onSubmit={onSubmit} noValidate className="relative space-y-5" aria-label="Partnership inquiry">
      <Honeypot form={form} />
      <div className="grid gap-5 md:grid-cols-2">
        <Field form={form} name="name" label="Name" required autoComplete="name" />
        <Field form={form} name="email" label="Email" type="email" required autoComplete="email" />
        <Field form={form} name="organization" label="Organisation" required autoComplete="organization" />
        <Select form={form} name="kind" label="Inquiry type" required options={[{ value: "artist", label: "Artist feature" }, { value: "producer", label: "Producer" }, { value: "label", label: "Record label" }, { value: "brand", label: "Brand collaboration" }, { value: "sponsor", label: "Sponsorship" }, { value: "media", label: "Media partnership" }, { value: "other", label: "Other business" }]} />
      </div>
      <TextArea form={form} name="message" label="Proposal" required rows={6} />
      <Checkbox form={form} name="consent">I agree to the processing of my details per the <Link href="/privacy" className="underline">privacy policy</Link>.</Checkbox>
      <FormStatus result={result} />
      <SubmitButton pending={form.formState.isSubmitting}>Send inquiry</SubmitButton>
    </form>
  );
}
