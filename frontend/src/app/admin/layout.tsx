"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LayoutDashboard, Key, BookOpen, Home, LogOut } from "lucide-react";
import { isAuthenticated, adminLogout } from "@/lib/api";
import { cn } from "@/lib/utils";

const navItems = [
  { href: "/admin", label: "Dashboard", icon: LayoutDashboard },
  { href: "/admin/providers", label: "Providers", icon: Key },
];

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [authed, setAuthed] = useState(false);
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    setAuthed(isAuthenticated());
    setChecking(false);
  }, []);

  if (checking) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-sage-dark">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-sage-gold border-t-transparent" />
      </div>
    );
  }

  if (!authed) {
    return <>{children}</>;
  }

  return (
    <div className="flex min-h-dvh bg-sage-dark">
      <aside className="hidden w-60 shrink-0 border-r border-sage-border/30 bg-sage-deeper lg:block">
        <div className="flex h-full flex-col">
          <div className="border-b border-sage-border/30 px-5 py-4">
            <Link
              href="/"
              className="bg-gradient-to-r from-sage-gold to-amber-300 bg-clip-text text-lg font-bold text-transparent"
            >
              Sage Meridian
            </Link>
            <p className="mt-0.5 text-xs text-slate-500">Admin Console</p>
          </div>

          <nav className="flex-1 px-3 py-4">
            {navItems.map(({ href, label, icon: Icon }) => (
              <Link
                key={href}
                href={href}
                className={cn(
                  "mb-1 flex items-center gap-3 rounded-xl px-4 py-2.5 text-sm transition-colors",
                  pathname === href
                    ? "bg-sage-gold/10 font-medium text-sage-gold"
                    : "text-slate-400 hover:bg-sage-muted/30 hover:text-white"
                )}
              >
                <Icon className="h-4.5 w-4.5" />
                {label}
              </Link>
            ))}
          </nav>

          <div className="border-t border-sage-border/30 px-3 py-3">
            <Link
              href="/"
              className="mb-1 flex items-center gap-3 rounded-xl px-4 py-2.5 text-sm text-slate-400 transition-colors hover:bg-sage-muted/30 hover:text-white"
            >
              <Home className="h-4.5 w-4.5" />
              Back to App
            </Link>
            <button
              onClick={() => {
                adminLogout();
                setAuthed(false);
                window.location.href = "/admin";
              }}
              className="flex w-full items-center gap-3 rounded-xl px-4 py-2.5 text-sm text-slate-400 transition-colors hover:bg-red-500/10 hover:text-red-400"
            >
              <LogOut className="h-4.5 w-4.5" />
              Logout
            </button>
          </div>
        </div>
      </aside>

      <div className="flex flex-1 flex-col">
        <div className="flex-1">{children}</div>

        <nav className="glass-strong fixed inset-x-0 bottom-0 z-30 flex border-t border-sage-border/30 lg:hidden">
          {navItems.map(({ href, label, icon: Icon }) => (
            <Link
              key={href}
              href={href}
              className={cn(
                "flex flex-1 flex-col items-center gap-1 py-3 text-xs transition-colors",
                pathname === href
                  ? "text-sage-gold"
                  : "text-slate-500 hover:text-slate-300"
              )}
            >
              <Icon className="h-5 w-5" />
              {label}
            </Link>
          ))}
          <Link
            href="/"
            className="flex flex-1 flex-col items-center gap-1 py-3 text-xs text-slate-500 hover:text-slate-300"
          >
            <Home className="h-5 w-5" />
            Home
          </Link>
          <button
            onClick={() => {
              adminLogout();
              window.location.href = "/admin";
            }}
            className="flex flex-1 flex-col items-center gap-1 py-3 text-xs text-slate-500 hover:text-red-400"
          >
            <LogOut className="h-5 w-5" />
            Logout
          </button>
        </nav>
      </div>
    </div>
  );
}
