"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { ArrowRight, Eye, EyeOff, Lock, ShieldCheck } from "lucide-react";
import { BrandLogo } from "@/components/ui/BrandLogo";

export default function RegisterPage() {
  const router = useRouter();
  const [displayName, setDisplayName] = useState("");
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
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ displayName, email, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Registration failed. Please check your inputs.");
        setSubmitting(false);
        return;
      }
      router.push("/onboarding");
      router.refresh();
    } catch {
      setError("Network error while creating your account. Please try again.");
      setSubmitting(false);
    }
  }

  return (
    <div className="ll-grid-overlay flex min-h-screen flex-col items-center justify-center px-4 py-12">
      <div className="w-full max-w-md">
        <div className="mb-8 flex justify-center">
          <Link href="/" aria-label="LIFELOOP Home">
            <BrandLogo />
          </Link>
        </div>

        <main
          id="main-content"
          tabIndex={-1}
          className="ll-glass rounded-3xl p-6 sm:p-8"
        >
          <h1 className="text-2xl font-bold text-slate-50">
            Create your private Life Twin
          </h1>
          <p className="mt-1.5 text-sm text-slate-400">
            Start simulating future paths with encrypted personal context.
          </p>

          {error && (
            <div
              role="alert"
              className="mt-5 rounded-xl border border-rose-500/40 bg-rose-950/40 px-4 py-3 text-sm text-rose-200"
            >
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-6 space-y-5" noValidate={false}>
            <div>
              <label
                htmlFor="full-name"
                className="mb-1.5 block text-sm font-medium text-slate-200"
              >
                Full name <span aria-hidden="true" className="text-cyan-300">*</span>
              </label>
              <input
                id="full-name"
                name="name"
                type="text"
                autoComplete="name"
                enterKeyHint="next"
                required
                minLength={2}
                maxLength={80}
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="Alex Rivera"
                className="min-h-[48px] w-full rounded-xl border border-indigo-400/30 bg-[#060b1e] px-3.5 py-2.5 text-slate-100 placeholder:text-slate-500 focus:border-cyan-400"
              />
            </div>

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
                  htmlFor="new-password"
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
              <p id="password-constraints" className="mb-1.5 text-xs text-slate-400">
                Use at least 8 characters. Password managers and pasting are supported.
              </p>
              <input
                id="new-password"
                name="new-password"
                type={showPassword ? "text" : "password"}
                autoComplete="new-password"
                enterKeyHint="done"
                minLength={8}
                required
                aria-describedby="password-constraints"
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
              {submitting ? "Creating private vault..." : "Create account"}
              {!submitting && <ArrowRight aria-hidden="true" className="h-4 w-4" />}
            </button>
          </form>

          <div className="mt-6 flex items-center gap-2 rounded-xl border border-emerald-400/20 bg-emerald-950/20 px-3.5 py-2.5 text-xs text-emerald-200">
            <ShieldCheck aria-hidden="true" className="h-4 w-4 shrink-0" />
            <span>
              Zero public profiles. Sensitive financial inputs are encrypted with
              AES-256-GCM.
            </span>
          </div>

          <p className="mt-5 text-center text-sm text-slate-400">
            Already have a Life Twin?{" "}
            <Link
              href="/auth/login"
              className="font-semibold text-cyan-300 hover:underline"
            >
              Sign in
            </Link>
          </p>
        </main>

        <p className="mt-4 flex items-center justify-center gap-1.5 text-xs text-slate-500">
          <Lock aria-hidden="true" className="h-3.5 w-3.5" />
          Protected session authentication
        </p>
      </div>
    </div>
  );
}
