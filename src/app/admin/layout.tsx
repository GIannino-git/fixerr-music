import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ShieldAlert } from "lucide-react";
import { checkStaff } from "@/lib/auth";
import { AdminNav } from "@/components/admin/AdminNav";
import { Logo } from "@/components/ui/Logo";
import { resources } from "@/lib/admin/resources";
import { hasPermission, type Permission } from "@/lib/rbac";

export const metadata: Metadata = { title: "Admin", robots: { index: false, follow: false } };

function Gate({ title, body, children }: { title: string; body: string; children?: React.ReactNode }) {
  return (
    <div className="mx-auto grid min-h-screen max-w-lg content-center px-6">
      <ShieldAlert className="h-10 w-10 text-red" />
      <h1 className="display mt-4 text-5xl">{title}</h1>
      <p className="mt-3 text-bone/70">{body}</p>
      <div className="mt-6 flex gap-4 text-sm">{children}<Link href="/" className="underline">Back to website</Link></div>
    </div>
  );
}

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const check = await checkStaff("dashboard.view");
  if (!check.ok) {
    if (check.reason === "unauthenticated") redirect("/login?next=/admin");
    if (check.reason === "not_configured") return <Gate title="Setup required" body="The admin dashboard needs Supabase (database + authentication). Follow DEPLOYMENT.md to connect it, run the migrations and create the first administrator." />;
    if (check.reason === "mfa_required") return <Gate title="Two-factor required" body="Staff accounts must use two-factor authentication. Enrol an authenticator app, then sign in again with your code."><Link href="/account/security" className="text-red underline">Set up two-factor</Link></Gate>;
    return <Gate title="Access denied" body="Your account does not have access to the admin dashboard." />;
  }
  const { user } = check;
  const has = (p: Permission) => hasPermission(user.roles, p);
  const groups = Object.entries(
    resources.filter((r) => has(r.permission)).reduce<Record<string, { href: string; label: string }[]>>((acc, r) => {
      (acc[r.group] ??= []).push({ href: `/admin/${r.key}`, label: r.label });
      return acc;
    }, {}),
  );
  const core = [
    { href: "/admin", label: "Overview", show: true },
    { href: "/admin/bookings", label: "Bookings", show: has("bookings.manage") },
    { href: "/admin/orders", label: "Orders", show: has("orders.view") },
    { href: "/admin/finance", label: "Finance", show: has("finance.view") },
    { href: "/admin/content", label: "Website content", show: has("content.manage") || has("seo.manage") },
    { href: "/admin/media", label: "Media library", show: has("media.manage") },
  ].filter((i) => i.show);
  // Links are added here only when the page exists (AUTH-13: no dead links).
  const system = [
    { href: "/admin/settings", label: "Settings", show: has("modules.manage") || has("settings.manage") || has("branding.manage") },
    { href: "/admin/users", label: "Users", show: has("users.view") },
    { href: "/admin/invitations", label: "Staff invitations", show: has("admins.manage") },
    { href: "/admin/security", label: "Security log", show: has("security.view") },
  ].filter((i) => i.show);
  return (
    <div className="flex min-h-screen bg-ink" data-admin>
      <AdminNav header={<Link href="/admin" aria-label="Admin home"><Logo className="h-6" /></Link>} core={core} groups={groups} system={system} user={{ name: user.displayName, role: user.role }} />
      <main id="main" className="min-w-0 flex-1 px-5 py-8 md:px-10 md:py-10">{children}</main>
    </div>
  );
}
