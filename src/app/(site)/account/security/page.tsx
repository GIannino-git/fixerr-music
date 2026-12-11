import type { Metadata } from "next";
import Link from "next/link";
import { requireUser, mfaRequiredForStaff } from "@/lib/auth";
import { isStaff } from "@/lib/rbac";
import { MfaEnroll } from "@/components/auth/Mfa";

export const metadata: Metadata = { title: "Security", robots: { index: false } };

export default async function SecurityPage() {
  const user = await requireUser("/account/security");
  return (
    <div className="mx-auto max-w-2xl px-5 pb-24 pt-32 md:pt-40">
      <Link href="/account" className="text-xs uppercase tracking-[0.2em] text-smoke hover:text-bone">← Account</Link>
      <h1 className="display mt-6 text-6xl">Security</h1>
      <section className="mt-10 border border-steel p-6">
        <h2 className="text-lg font-semibold">Two-factor authentication</h2>
        {isStaff(user.roles) && mfaRequiredForStaff() && <p className="mt-2 text-sm text-amber-200">Required for staff accounts before the admin dashboard can be used.</p>}
        <div className="mt-5"><MfaEnroll enrolled={user.mfaEnrolled} /></div>
      </section>
      <section className="mt-6 border border-steel p-6">
        <h2 className="text-lg font-semibold">Password</h2>
        <p className="mt-2 text-sm text-bone/70">To change your password, request a reset link.</p>
        <Link href="/forgot-password" className="mt-4 inline-block text-sm text-red underline">Send password reset link</Link>
      </section>
    </div>
  );
}
