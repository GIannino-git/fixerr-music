import type { Metadata } from "next";
import { safeNext } from "@/lib/security/redirect";
import { AuthShell } from "@/components/auth/AuthShell";
import { MfaChallenge } from "@/components/auth/Mfa";

export const metadata: Metadata = { title: "Two-factor verification", robots: { index: false } };

export default async function MfaPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  const safe = safeNext(next);
  return (
    <AuthShell title="Verify" intro="Enter the 6-digit code from your authenticator app.">
      <MfaChallenge next={safe} />
    </AuthShell>
  );
}
