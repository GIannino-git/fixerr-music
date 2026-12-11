import type { Metadata } from "next";
import Link from "next/link";
import { getCurrentUser } from "@/lib/auth";
import { AcceptInvitation } from "./AcceptInvitation";

export const metadata: Metadata = { title: "Staff invitation", robots: { index: false, follow: false } };

export default async function InvitePage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token } = await searchParams;
  const valid = typeof token === "string" && /^[A-Za-z0-9_-]{43}$/.test(token);
  const user = valid ? await getCurrentUser() : null;
  const here = valid ? `/invite?token=${token}` : "/invite";
  return (
    <div className="mx-auto max-w-lg px-6 py-20">
      <h1 className="display text-5xl">Staff invitation</h1>
      {!valid ? (
        <p className="mt-4 text-bone/70">This invitation link is incomplete. Open the full link from the email.</p>
      ) : !user ? (
        <div className="mt-4 space-y-3 text-bone/80">
          <p>Sign in, or create an account, with the email address the invitation was sent to.</p>
          <p className="flex gap-4"><Link className="text-red underline" href={`/login?next=${encodeURIComponent(here)}`}>Sign in</Link><Link className="text-red underline" href="/register">Create account</Link></p>
        </div>
      ) : !user.mfaEnrolled ? (
        <div className="mt-4 space-y-3 text-bone/80">
          <p>Staff accounts need two-factor authentication. Set it up first, then come back to this link.</p>
          <Link className="text-red underline" href="/account/security">Set up two-factor</Link>
        </div>
      ) : user.aal !== "aal2" ? (
        <div className="mt-4 space-y-3 text-bone/80">
          <p>Confirm with your authenticator code to continue.</p>
          <Link className="text-red underline" href={`/login/mfa?next=${encodeURIComponent(here)}`}>Enter code</Link>
        </div>
      ) : (
        <div className="mt-6 space-y-4">
          <p className="text-bone/80">Signed in as <strong>{user.email}</strong>. Accepting adds the invited staff role to this account.</p>
          <AcceptInvitation token={token} />
        </div>
      )}
    </div>
  );
}
