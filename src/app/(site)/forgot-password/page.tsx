import type { Metadata } from "next";
import Link from "next/link";
import { AuthShell } from "@/components/auth/AuthShell";
import { ForgotForm } from "@/components/auth/AuthForms";

export const metadata: Metadata = { title: "Reset password", description: "Request a secure, single-use link by email to reset the password of your FIXERR MUSIC account.", robots: { index: false } };

export default function ForgotPage() {
  return (
    <AuthShell title="Reset" intro="We'll email you a secure, single-use link." footer={<Link href="/login" className="underline">Back to log in</Link>}>
      <ForgotForm />
    </AuthShell>
  );
}
