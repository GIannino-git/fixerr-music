"use client";

import { bookingSchema, eventTypes, bookingServices } from "@/lib/validation/schemas";
import { submitBooking } from "@/app/actions/forms";
import { Checkbox, Field, FormStatus, Honeypot, Select, SubmitButton, TextArea, useServerForm } from "./fields";
import Link from "next/link";

const eventTypeLabels: Record<(typeof eventTypes)[number], string> = { club: "Club night", festival: "Festival", private: "Private event", corporate: "Corporate event", wedding: "Wedding", concert: "Concert", media: "TV / radio / media", other: "Other" };
const serviceLabels: Record<(typeof bookingServices)[number], string> = { live_performance: "Live performance", dj_set: "DJ set", appearance: "Appearance / hosting", feature: "Feature / guest verse", production: "Production / studio", other: "Other" };

export function BookingForm() {
  const { form, result, onSubmit } = useServerForm(bookingSchema, submitBooking, { website: "" } as never);
  const today = new Date().toISOString().slice(0, 10);
  return (
    <form onSubmit={onSubmit} noValidate className="relative space-y-6" aria-label="Booking request">
      <Honeypot form={form} />
      <fieldset className="grid gap-5 md:grid-cols-2">
        <legend className="eyebrow mb-4">Your details</legend>
        <Field form={form} name="name" label="Full name" required autoComplete="name" />
        <Field form={form} name="organization" label="Organisation / company" autoComplete="organization" />
        <Field form={form} name="email" label="Email" type="email" required autoComplete="email" inputMode="email" />
        <Field form={form} name="whatsapp" label="WhatsApp number" type="tel" autoComplete="tel" inputMode="tel" placeholder="+599 9 …" hint="Include the country code." />
      </fieldset>
      <fieldset className="grid gap-5 md:grid-cols-2">
        <legend className="eyebrow mb-4 pt-4">The event</legend>
        <Select form={form} name="eventType" label="Event type" required options={eventTypes.map((v) => ({ value: v, label: eventTypeLabels[v] }))} />
        <Field form={form} name="eventDate" label="Event date" type="date" required min={today} />
        <Field form={form} name="eventLocation" label="Event location (city, country)" required />
        <Field form={form} name="venue" label="Venue" />
        <Field form={form} name="audience" label="Estimated audience" type="number" inputMode="numeric" min="1" />
        <Field form={form} name="budget" label="Available budget" placeholder="e.g. USD 2,500 or XCG 4,500" />
        <Select form={form} name="service" label="Requested service" required options={bookingServices.map((v) => ({ value: v, label: serviceLabels[v] }))} className="md:col-span-2" />
        <TextArea form={form} name="details" label="Additional information" rows={5} className="md:col-span-2" placeholder="Set length, schedule, production, travel, hospitality…" />
      </fieldset>
      <Checkbox form={form} name="consent">I agree that my details are processed to handle this request, as described in the <Link href="/privacy" className="underline">privacy policy</Link>.</Checkbox>
      <p className="text-xs text-smoke">Submitting this form sends a <strong className="text-bone/80">request</strong>. A booking is only confirmed after a written quotation is accepted and the deposit is received.</p>
      <FormStatus result={result} />
      <SubmitButton pending={form.formState.isSubmitting}>Send booking request</SubmitButton>
    </form>
  );
}
