"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { loginSchema, newPasswordSchema, registerSchema, resetRequestSchema } from "@/lib/validation/schemas";
import { loginAction, registerAction, requestPasswordReset, updatePassword } from "@/app/actions/auth";
import { Checkbox, Field, FormStatus, SubmitButton, useServerForm } from "@/components/forms/fields";
import type { ActionResult } from "@/lib/action-result";

export function LoginForm({ next }: { next?: string }) {
  const router = useRouter();
  const action = async (v: unknown): Promise<ActionResult> => {
    const res = await loginAction({ ...(v as object), next });
    if (res.ok && res.data) {
      const d = res.data as { next: string; mfa: boolean };
      router.push(d.mfa ? `/login/mfa?next=${encodeURIComponent(d.next)}` : d.next);
      router.refresh();
    }
    return res;
  };
  const { form, result, onSubmit } = useServerForm(loginSchema, action);
  return (
    <form onSubmit={onSubmit} noValidate className="space-y-5" aria-label="Log in">
      <Field form={form} name="email" label="Email" type="email" required autoComplete="email" />
      <Field form={form} name="password" label="Password" type="password" required autoComplete="current-password" />
      <div className="-my-2 text-right text-sm"><Link href="/forgot-password" className="tap text-smoke underline hover:text-bone">Forgot password?</Link></div>
      <FormStatus result={result} />
      <SubmitButton pending={form.formState.isSubmitting} className="w-full">Log in</SubmitButton>
    </form>
  );
}

export function RegisterForm() {
  const { form, result, onSubmit } = useServerForm(registerSchema, registerAction);
  if (result?.ok) return <FormStatus result={result} />;
  return (
    <form onSubmit={onSubmit} noValidate className="space-y-5" aria-label="Create account">
      <Field form={form} name="displayName" label="Display name" required autoComplete="nickname" />
      <Field form={form} name="email" label="Email" type="email" required autoComplete="email" />
      <Field form={form} name="password" label="Password" type="password" required autoComplete="new-password" hint="At least 12 characters with upper- and lowercase letters and a number." />
      <Field form={form} name="confirm" label="Confirm password" type="password" required autoComplete="new-password" />
      <Checkbox form={form} name="acceptTerms">I accept the <Link className="underline" href="/terms">terms</Link> and <Link className="underline" href="/privacy">privacy policy</Link>.</Checkbox>
      <FormStatus result={result} />
      <SubmitButton pending={form.formState.isSubmitting} className="w-full">Create account</SubmitButton>
    </form>
  );
}

export function ForgotForm() {
  const { form, result, onSubmit } = useServerForm(resetRequestSchema, requestPasswordReset);
  return (
    <form onSubmit={onSubmit} noValidate className="space-y-5" aria-label="Reset password">
      <Field form={form} name="email" label="Email" type="email" required autoComplete="email" />
      <FormStatus result={result} />
      <SubmitButton pending={form.formState.isSubmitting} className="w-full">Send reset link</SubmitButton>
    </form>
  );
}

export function NewPasswordForm() {
  const { form, result, onSubmit } = useServerForm(newPasswordSchema, updatePassword);
  return (
    <form onSubmit={onSubmit} noValidate className="space-y-5" aria-label="Set new password">
      <Field form={form} name="password" label="New password" type="password" required autoComplete="new-password" />
      <Field form={form} name="confirm" label="Confirm password" type="password" required autoComplete="new-password" />
      <FormStatus result={result} />
      <SubmitButton pending={form.formState.isSubmitting} className="w-full">Update password</SubmitButton>
    </form>
  );
}
