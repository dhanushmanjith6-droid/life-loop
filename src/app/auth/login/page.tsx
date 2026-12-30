"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState, type FormEvent } from "react";
import { ArrowRight, Eye, EyeOff, Lock } from "lucide-react";
import { BrandLogo } from "@/components/ui/BrandLogo";

function LoginFormInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = searchParams.get("next") || "/dashboard";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Invalid email or password.");
        setSubmitting(false);
        return;
      }
      router.push(nextPath.startsWith("/") ? nextPath : "/dashboard");
      router.refresh();
    } catch {
      setError("Unable to reach authentication service. Please try again.");
      setSubmitting(false);
    }
  }

  return (
    <main
      id="main-content"
      tabIndex={-1}
      className="ll-glass rounded-3xl p-6 sm:p-8"
    >
      <h1 className="text-2xl font-bold text-slate-50">Welcome back</h1>
      <p className="mt-1.5 text-sm text-slate-400">
        Sign in to access your private Life Twin and saved simulations.
      </p>

      {error && (
        <div
          role="alert"
          className="mt-5 rounded-xl border border-rose-500/40 bg-rose-950/40 px-4 py-3 text-sm text-rose-200"
        >
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="mt-6 space-y-5">
        <div>
          <label
            htmlFor="email"
            className="mb-1.5 block text-sm font-medium text-slate-200"
          >
            Email address <span aria-hidden="true" className="text-cyan-300">*</span>
          </label>
          <input
            id="email"
            name="email"
            type="email"
            autoComplete="username"
            spellCheck={false}
            enterKeyHint="next"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            className="min-h-[48px] w-full rounded-xl border border-indigo-400/30 bg-[#060b1e] px-3.5 py-2.5 text-slate-100 placeholder:text-slate-500 focus:border-cyan-400"
          />
        </div>

        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <label
              htmlFor="current-password"
              className="text-sm font-medium text-slate-200"
            >
              Password <span aria-hidden="true" className="text-cyan-300">*</span>
            </label>
            <button
              type="button"
              aria-pressed={showPassword}
              aria-label={showPassword ? "Hide password" : "Show password"}
              onClick={() => setShowPassword((v) => !v)}
              className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-cyan-300 hover:bg-white/5"
            >
              {showPassword ? (
                <>
                  <EyeOff aria-hidden="true" className="h-3.5 w-3.5" />
                  Hide
                </>
              ) : (
                <>
                  <Eye aria-hidden="true" className="h-3.5 w-3.5" />
                  Show
                </>
              )}
            </button>
          </div>
          <input
            id="current-password"
            name="current-password"
            type={showPassword ? "text" : "password"}
            autoComplete="current-password"
            enterKeyHint="done"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="min-h-[48px] w-full rounded-xl border border-indigo-400/30 bg-[#060b1e] px-3.5 py-2.5 text-slate-100 focus:border-cyan-400"
          />
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-purple-500 via-indigo-500 to-cyan-400 px-5 py-3 text-sm font-semibold text-slate-950 shadow-[0_0_28px_rgba(34,211,238,0.3)] transition hover:brightness-110 disabled:opacity-50"
        >
          {submitting ? "Signing in..." : "Sign in"}
          {!submitting && <ArrowRight aria-hidden="true" className="h-4 w-4" />}
        </button>
      </form>

      <p className="mt-6 text-center text-sm text-slate-400">
        New to LIFELOOP?{" "}
        <Link
          href="/auth/register"
          className="font-semibold text-cyan-300 hover:underline"
        >
          Create an account
        </Link>
      </p>
    </main>
  );
}

export default function LoginPage() {
  return (
    <div className="ll-grid-overlay flex min-h-screen flex-col items-center justify-center px-4 py-12">
      <div className="w-full max-w-md">
        <div className="mb-8 flex justify-center">
          <Link href="/" aria-label="LIFELOOP Home">
            <BrandLogo />
          </Link>
        </div>
        <Suspense
          fallback={
            <div className="ll-glass h-96 animate-pulse rounded-3xl p-8" />
          }
        >
          <LoginFormInner />
        </Suspense>
        <p className="mt-4 flex items-center justify-center gap-1.5 text-xs text-slate-500">
          <Lock aria-hidden="true" className="h-3.5 w-3.5" />
          End-to-end session security
        </p>
      </div>
    </div>
  );
}
