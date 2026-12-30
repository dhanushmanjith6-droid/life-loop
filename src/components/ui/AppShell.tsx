"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import {
  Activity,
  BookMarked,
  Bot,
  Brain,
  Calendar,
  Compass,
  Dices,
  FlaskConical,
  GitCompare,
  GitFork,
  LayoutDashboard,
  Lock,
  LogOut,
  Menu,
  Radar,
  Shield,
  Sparkles,
  UserCircle2,
  X,
} from "lucide-react";
import type { AiMode, AuthUser, StorageMode } from "@/types/lifeloop";
import { BrandLogo } from "./BrandLogo";
import { cn } from "@/lib/utils";

interface NavItem {
  href: string;
  label: string;
  icon: typeof LayoutDashboard;
  group: "core" | "intelligence";
}

const NAV_ITEMS: NavItem[] = [
  { href: "/dashboard", label: "Life Twin Dashboard", icon: LayoutDashboard, group: "core" },
  { href: "/profile", label: "My Life Twin", icon: UserCircle2, group: "core" },
  { href: "/simulator", label: "What-If Simulator", icon: Sparkles, group: "core" },
  { href: "/compare", label: "Scenario Compare", icon: GitCompare, group: "core" },
  { href: "/timeline", label: "Future Timeline", icon: GitFork, group: "core" },
  { href: "/future-map", label: "Interactive Future Map", icon: Compass, group: "intelligence" },
  { href: "/lab", label: "Simulation Lab", icon: Dices, group: "intelligence" },
  { href: "/adaptive", label: "Adaptive & Twin Memory", icon: Brain, group: "intelligence" },
  { href: "/journal", label: "Decision Journal", icon: BookMarked, group: "intelligence" },
  { href: "/opportunities", label: "Opportunity Radar", icon: Radar, group: "intelligence" },
  { href: "/calendar", label: "Calendar Schedule", icon: Calendar, group: "intelligence" },
  { href: "/assistant", label: "AI & Voice Assistant", icon: Bot, group: "core" },
  { href: "/experiments", label: "Life Experiments", icon: FlaskConical, group: "core" },
  { href: "/settings", label: "Settings & Privacy", icon: Shield, group: "core" },
];

export function AppShell({
  title,
  subtitle,
  actions,
  children,
}: {
  title: string;
  subtitle?: string;
  actions?: ReactNode;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [runtime, setRuntime] = useState<{
    storageMode: StorageMode;
    aiMode: AiMode;
    aiModel: string;
  } | null>(null);
  const [authChecked, setAuthChecked] = useState(false);

  useEffect(() => {
    let active = true;
    fetch("/api/auth/me")
      .then((res) => res.json())
      .then((data) => {
        if (!active) return;
        setUser(data.user ?? null);
        setRuntime(data.runtime ?? null);
        setAuthChecked(true);
        if (!data.user) {
          router.replace(`/auth/login?next=${encodeURIComponent(pathname)}`);
        }
      })
      .catch(() => {
        if (active) setAuthChecked(true);
      });
    return () => {
      active = false;
    };
  }, [pathname, router]);

  async function handleSignOut() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/");
    router.refresh();
  }

  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[268px_1fr]">
      {/* Desktop Sidebar */}
      <aside className="hidden border-r border-indigo-500/20 bg-[#060b1d]/90 backdrop-blur-xl lg:flex lg:flex-col">
        <div className="flex h-18 items-center justify-between border-b border-indigo-500/15 px-5 py-4">
          <Link href="/dashboard" aria-label="LIFELOOP Dashboard">
            <BrandLogo />
          </Link>
        </div>

        <nav
          aria-label="Primary application"
          className="flex-1 space-y-4 overflow-y-auto px-3 py-4"
        >
          {(
            [
              ["core", "Core Workspace"],
              ["intelligence", "Intelligence & Execution"],
            ] as const
          ).map(([groupKey, groupTitle]) => (
            <div key={groupKey} className="space-y-1">
              <p className="px-3 pb-1 font-mono-telemetry text-[10px] font-semibold tracking-wider text-slate-500 uppercase">
                {groupTitle}
              </p>
              {NAV_ITEMS.filter((item) => item.group === groupKey).map((item) => {
                const Icon = item.icon;
                const active =
                  pathname === item.href ||
                  (item.href !== "/dashboard" && pathname.startsWith(item.href));
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "flex min-h-[40px] items-center gap-3 rounded-xl px-3.5 py-2 text-sm font-medium transition-all",
                      active
                        ? "border border-cyan-400/35 bg-gradient-to-r from-purple-600/30 via-indigo-600/25 to-cyan-500/20 text-white shadow-[0_0_24px_rgba(34,211,238,0.14)]"
                        : "border border-transparent text-slate-300 hover:border-indigo-400/20 hover:bg-white/5 hover:text-white"
                    )}
                  >
                    <Icon
                      aria-hidden="true"
                      className={cn(
                        "h-4 w-4 shrink-0",
                        active ? "text-cyan-300" : "text-slate-400"
                      )}
                    />
                    <span className="truncate">{item.label}</span>
                  </Link>
                );
              })}
            </div>
          ))}
        </nav>

        {/* Runtime & Privacy Telemetry */}
        <div className="space-y-3 border-t border-indigo-500/15 p-4">
          <div className="rounded-xl border border-indigo-500/20 bg-slate-900/60 p-3 text-xs">
            <div className="flex items-center justify-between text-slate-300">
              <span className="inline-flex items-center gap-1.5 font-medium text-emerald-300">
                <Lock aria-hidden="true" className="h-3.5 w-3.5" />
                Private Vault
              </span>
              <span className="font-mono-telemetry text-[10px] text-slate-400">
                AES-256
              </span>
            </div>
            {runtime && (
              <div className="mt-2 space-y-1 text-[11px] text-slate-400">
                <div className="flex items-center justify-between">
                  <span>AI Engine</span>
                  <span
                    className={
                      runtime.aiMode === "live"
                        ? "text-cyan-300"
                        : "text-amber-300"
                    }
                  >
                    {runtime.aiMode === "live" ? "Live Gemini" : "Dev Mode"}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span>Database</span>
                  <span
                    className={
                      runtime.storageMode === "supabase"
                        ? "text-emerald-300"
                        : "text-purple-300"
                    }
                  >
                    {runtime.storageMode === "supabase"
                      ? "Supabase PG"
                      : "Local Dev DB"}
                  </span>
                </div>
              </div>
            )}
          </div>

          {user && (
            <div className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2.5">
              <div className="min-w-0">
                <p className="truncate text-xs font-semibold text-slate-100">
                  {user.displayName}
                </p>
                <p className="truncate text-[11px] text-slate-400">
                  {user.email}
                </p>
              </div>
              <button
                type="button"
                onClick={handleSignOut}
                aria-label="Sign out"
                className="rounded-lg p-2 text-slate-400 transition-colors hover:bg-rose-500/20 hover:text-rose-200"
              >
                <LogOut aria-hidden="true" className="h-4 w-4" />
              </button>
            </div>
          )}
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-col">
        {/* Top Mobile/Header Bar */}
        <header className="sticky top-0 z-30 flex items-center justify-between gap-4 border-b border-indigo-500/15 bg-[#050919]/85 px-4 py-3.5 backdrop-blur-xl sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen((v) => !v)}
              aria-expanded={mobileOpen}
              aria-controls="mobile-nav-drawer"
              aria-label="Toggle navigation menu"
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-indigo-400/25 bg-slate-900/80 text-slate-200 lg:hidden"
            >
              {mobileOpen ? (
                <X aria-hidden="true" className="h-5 w-5" />
              ) : (
                <Menu aria-hidden="true" className="h-5 w-5" />
              )}
            </button>
            <div className="min-w-0">
              <h1 className="truncate text-lg font-bold tracking-tight text-slate-50 sm:text-xl">
                {title}
              </h1>
              {subtitle && (
                <p className="truncate text-xs text-slate-400 sm:text-sm">
                  {subtitle}
                </p>
              )}
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2.5">
            {actions}
            <Link
              href="/simulator"
              className="hidden items-center gap-1.5 rounded-xl bg-gradient-to-r from-purple-500 to-cyan-400 px-3.5 py-2 text-xs font-semibold text-slate-950 shadow-[0_0_24px_rgba(34,211,238,0.28)] transition hover:brightness-110 sm:inline-flex"
            >
              <Activity aria-hidden="true" className="h-3.5 w-3.5" />
              New Simulation
            </Link>
          </div>
        </header>

        {/* Mobile Drawer */}
        {mobileOpen && (
          <nav
            id="mobile-nav-drawer"
            aria-label="Mobile navigation"
            className="border-b border-indigo-500/20 bg-[#070d22] px-4 py-3 lg:hidden"
          >
            <div className="grid grid-cols-2 gap-2">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = pathname === item.href;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileOpen(false)}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "flex min-h-[44px] items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium",
                      active
                        ? "bg-purple-600/30 text-cyan-200"
                        : "bg-white/5 text-slate-300"
                    )}
                  >
                    <Icon aria-hidden="true" className="h-4 w-4 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </Link>
                );
              })}
            </div>
            {user && (
              <div className="mt-3 flex items-center justify-between border-t border-white/10 pt-3">
                <span className="truncate text-xs text-slate-400">
                  {user.email}
                </span>
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-rose-500/20 px-3 py-1.5 text-xs font-medium text-rose-200"
                >
                  <LogOut aria-hidden="true" className="h-3.5 w-3.5" />
                  Sign out
                </button>
              </div>
            )}
          </nav>
        )}

        <main
          id="main-content"
          tabIndex={-1}
          className="flex-1 px-4 py-6 sm:px-6 lg:px-8"
        >
          {!authChecked ? (
            <div className="mx-auto max-w-6xl space-y-4">
              <div className="h-28 animate-pulse rounded-2xl bg-slate-800/40" />
              <div className="grid gap-4 md:grid-cols-3">
                <div className="h-40 animate-pulse rounded-2xl bg-slate-800/40" />
                <div className="h-40 animate-pulse rounded-2xl bg-slate-800/40" />
                <div className="h-40 animate-pulse rounded-2xl bg-slate-800/40" />
              </div>
            </div>
          ) : (
            <div className="mx-auto max-w-7xl">{children}</div>
          )}
        </main>
      </div>
    </div>
  );
}
