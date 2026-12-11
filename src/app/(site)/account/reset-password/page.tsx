import type { Metadata } from "next";
import { AuthShell } from "@/components/auth/AuthShell";
import { NewPasswordForm } from "@/components/auth/AuthForms";
import { requireUser } from "@/lib/auth";

export const metadata: Metadata = { title: "Set new password", robots: { index: false } };

export default async function ResetPasswordPage() {
  await requireUser("/account/reset-password");
  return <AuthShell title="New password"><NewPasswordForm /></AuthShell>;
}
