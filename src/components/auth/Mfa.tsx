"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { SubmitButton } from "@/components/forms/fields";

function CodeInput({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <div>
      <label htmlFor="mfa-code" className="mb-1.5 block text-xs font-semibold uppercase tracking-[0.14em] text-bone/80">Authentication code</label>
      <input id="mfa-code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} className="field text-center text-2xl tracking-[0.5em]" value={value} onChange={(e) => onChange(e.target.value.replace(/\D/g, "").slice(0, 6))} />
    </div>
  );
}

export function MfaChallenge({ next }: { next: string }) {
  const router = useRouter();
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const supabase = createSupabaseBrowserClient();
    if (!supabase) return setError("Authentication is not configured.");
    setPending(true); setError(null);
    const { data: factors } = await supabase.auth.mfa.listFactors();
    const factor = factors?.totp.find((f) => f.status === "verified");
    if (!factor) { setPending(false); return setError("No authenticator is enrolled on this account."); }
    const { error: err } = await supabase.auth.mfa.challengeAndVerify({ factorId: factor.id, code });
    setPending(false);
    if (err) return setError("Invalid code. Try again.");
    router.push(next); router.refresh();
  };
  return (
    <form onSubmit={submit} className="space-y-5">
      <CodeInput value={code} onChange={setCode} />
      {error && <p role="alert" className="text-sm text-[#ff8a8a]">{error}</p>}
      <SubmitButton pending={pending} className="w-full">Verify</SubmitButton>
    </form>
  );
}

export function MfaEnroll({ enrolled }: { enrolled: boolean }) {
  const router = useRouter();
  const [qr, setQr] = useState<string | null>(null);
  const [secret, setSecret] = useState<string | null>(null);
  const [factorId, setFactorId] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, setPending] = useState(false);

  if (enrolled) return <p className="text-emerald-300">Two-factor authentication is active on your account.</p>;

  const start = async () => {
    const supabase = createSupabaseBrowserClient();
    if (!supabase) return setMsg({ ok: false, text: "Authentication is not configured." });
    const { data, error } = await supabase.auth.mfa.enroll({ factorType: "totp", friendlyName: `Authenticator ${new Date().toISOString().slice(0, 10)}` });
    if (error || !data) return setMsg({ ok: false, text: "Could not start enrolment." });
    setFactorId(data.id); setQr(data.totp.qr_code); setSecret(data.totp.secret);
  };
  const verify = async (e: React.FormEvent) => {
    e.preventDefault();
    const supabase = createSupabaseBrowserClient();
    if (!supabase || !factorId) return;
    setPending(true);
    const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId, code });
    setPending(false);
    if (error) return setMsg({ ok: false, text: "Invalid code." });
    setMsg({ ok: true, text: "Two-factor authentication enabled." });
    setSecret(null); setQr(null);
    router.refresh();
  };
  if (!qr) return <button type="button" onClick={start} className="bg-red px-6 py-3 text-xs font-semibold uppercase tracking-[0.18em] text-white hover:bg-red-deep">Set up authenticator app</button>;
  return (
    <form onSubmit={verify} className="max-w-sm space-y-5">
      <p className="text-sm text-bone/70">Scan the QR code with an authenticator app (e.g. Microsoft Authenticator, Google Authenticator, 1Password), then enter the 6-digit code.</p>
      <div className="inline-block bg-white p-3"><Image src={qr} alt="QR code for authenticator enrolment" width={180} height={180} unoptimized /></div>
      {secret && <details className="text-xs text-smoke"><summary className="cursor-pointer">Can&apos;t scan? Enter the key manually</summary><code className="mt-2 block break-all text-bone">{secret}</code></details>}
      <CodeInput value={code} onChange={setCode} />
      {msg && <p role="status" className={msg.ok ? "text-emerald-300" : "text-[#ff8a8a]"}>{msg.text}</p>}
      <SubmitButton pending={pending}>Verify &amp; enable</SubmitButton>
    </form>
  );
}
