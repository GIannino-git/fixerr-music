"use client";

import Link from "next/link";
import { giveawayEntrySchema } from "@/lib/validation/schemas";
import { enterGiveaway } from "@/app/actions/forms";
import { Checkbox, Field, FormStatus, Honeypot, SubmitButton, useServerForm } from "./fields";

export function GiveawayEntryForm({ slug, eligibility }: { slug: string; eligibility: string }) {
  const { form, result, onSubmit } = useServerForm(giveawayEntrySchema, enterGiveaway, { giveawaySlug: slug, website: "" } as never);
  return (
    <form onSubmit={onSubmit} noValidate className="relative space-y-5" aria-label="Giveaway entry">
      <Honeypot form={form} />
      <input type="hidden" {...form.register("giveawaySlug")} />
      <div className="grid gap-5 md:grid-cols-3">
        <Field form={form} name="name" label="Name" required autoComplete="name" />
        <Field form={form} name="email" label="Email" type="email" required autoComplete="email" />
        <Field form={form} name="country" label="Country" required autoComplete="country-name" />
      </div>
      <Checkbox form={form} name="ageConfirmed">I meet the eligibility requirements: {eligibility}</Checkbox>
      <Checkbox form={form} name="rulesAccepted">I accept the official giveaway rules and the <Link href="/privacy" className="underline">privacy policy</Link>.</Checkbox>
      <FormStatus result={result} />
      <SubmitButton pending={form.formState.isSubmitting}>Enter giveaway</SubmitButton>
    </form>
  );
}
