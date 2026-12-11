import type { Metadata } from "next";
import Link from "next/link";
import { AuthShell } from "@/components/auth/AuthShell";
import { LoginForm } from "@/components/auth/AuthForms";

export const metadata: Metadata = { title: "Log in", description: "Log in to your FIXERR MUSIC account to see your orders and downloads and to open fan club content for your membership tier.", robots: { index: false } };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string; error?: string }> }) {
  const { next, error } = await searchParams;
  return (
    <AuthShell title="Log in" intro="Access your orders, downloads and fan club content." footer={<>New here? <Link href="/register" className="text-red underline">Create an account</Link></>}>
      {error && <p role="alert" className="mb-5 text-sm text-[#ff8a8a]">That link is invalid or has expired. Please try again.</p>}
      <LoginForm next={next} />
    </AuthShell>
  );
}
