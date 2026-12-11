"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, X } from "lucide-react";
import { useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";

type Item = { href: string; label: string };

export function AdminNav({ header, core, groups, system, user }: { header: ReactNode; core: Item[]; groups: [string, Item[]][]; system: Item[]; user: { name: string; role: string } }) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const link = (i: Item) => {
    const active = i.href === "/admin" ? path === "/admin" : path.startsWith(i.href);
    return <li key={i.href}><Link href={i.href} onClick={() => setOpen(false)} aria-current={active ? "page" : undefined} className={cn("block border-l-2 px-3 py-1.5 text-sm", active ? "border-red bg-char text-bone" : "border-transparent text-bone/65 hover:text-bone")}>{i.label}</Link></li>;
  };
  return (
    <>
      <button type="button" className="fixed right-4 top-4 z-50 grid h-10 w-10 place-items-center border border-steel bg-coal lg:hidden" onClick={() => setOpen(!open)} aria-label={open ? "Close admin menu" : "Open admin menu"} aria-expanded={open}>{open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}</button>
      <aside className={cn("fixed inset-y-0 left-0 z-40 w-72 shrink-0 overflow-y-auto border-r border-steel bg-coal px-4 py-6 transition-transform lg:sticky lg:top-0 lg:h-screen lg:translate-x-0", open ? "translate-x-0" : "-translate-x-full")}>
        <div className="mb-8 px-3">{header}<p className="mt-3 text-xs text-smoke">{user.name} · {user.role.replace("_", " ")}</p></div>
        <nav aria-label="Admin">
          <ul className="space-y-0.5">{core.map(link)}</ul>
          {groups.map(([g, items]) => (
            <div key={g} className="mt-6"><p className="eyebrow mb-2 px-3 text-[0.6rem]">{g}</p><ul className="space-y-0.5">{items.map(link)}</ul></div>
          ))}
          {system.length > 0 && <div className="mt-6"><p className="eyebrow mb-2 px-3 text-[0.6rem]">System</p><ul className="space-y-0.5">{system.map(link)}</ul></div>}
          <div className="mt-8 border-t border-steel pt-4"><ul className="space-y-0.5">{link({ href: "/account", label: "My account" })}{link({ href: "/", label: "View website" })}</ul></div>
        </nav>
      </aside>
    </>
  );
}
