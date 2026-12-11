import type { Metadata } from "next";
import Link from "next/link";
import { AuthShell } from "@/components/auth/AuthShell";
import { RegisterForm } from "@/components/auth/AuthForms";

export const metadata: Metadata = { title: "Create account", description: "Create a free FIXERR MUSIC account for the newsletter, announcements, your order history and digital downloads.", robots: { index: false } };

export default function RegisterPage() {
  return (
    <AuthShell title="Join" intro="Free account: newsletter, announcements, order history and downloads." footer={<>Already have an account? <Link href="/login" className="text-red underline">Log in</Link></>}>
      <RegisterForm />
    </AuthShell>
  );
}
