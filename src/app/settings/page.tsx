"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, type ChangeEvent } from "react";
import {
  CheckCircle2,
  Download,
  EyeOff,
  Lock,
  ShieldCheck,
  Trash2,
  Upload,
} from "lucide-react";
import { AppShell } from "@/components/ui/AppShell";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { formatShortDate } from "@/lib/utils";
import type { PrivacySettings } from "@/types/lifeloop";

export default function SettingsPrivacyPage() {
  const router = useRouter();
  const [settings, setSettings] = useState<PrivacySettings | null>(null);
  const [securityMeta, setSecurityMeta] = useState<{
    storageMode: string;
    encryptionAlgorithm: string;
    productionKeyConfigured: boolean;
    publicExposureBlocked: boolean;
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Private vault file upload
  const [uploading, setUploading] = useState(false);
  const [uploadedPath, setUploadedPath] = useState<string | null>(null);

  // Destructive Account Deletion modal
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [confirmPhrase, setConfirmPhrase] = useState("");
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    fetch("/api/privacy")
      .then((r) => r.json())
      .then((d) => {
        setSettings(d.settings ?? null);
        setSecurityMeta(d.securityMeta ?? null);
      })
      .catch(() => setError("Could not load privacy settings."))
      .finally(() => setLoading(false));
  }, []);

  async function toggleSetting(
    key: keyof Pick<
      PrivacySettings,
      | "shareProfileWithAi"
      | "shareFinancialBandsWithAi"
      | "allowScenarioHistoryContext"
      | "allowAnonymizedExport"
      | "encryptSensitiveFields"
    >
  ) {
    if (!settings) return;
    const nextValue = !settings[key];
    setSettings({ ...settings, [key]: nextValue });
    setSaving(true);
    setStatusMessage(null);
    setError(null);
    try {
      const res = await fetch("/api/privacy", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ [key]: nextValue }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Failed to save privacy preference.");
        return;
      }
      setSettings(json.settings);
      setStatusMessage("Privacy preferences updated.");
    } finally {
      setSaving(false);
    }
  }

  async function handleFileUpload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setError(null);
    setStatusMessage(null);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/storage/upload", {
        method: "POST",
        body: fd,
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Upload failed.");
        return;
      }
      setUploadedPath(json.uploaded?.storagePath ?? null);
      setStatusMessage("File stored inside your owner-only private vault.");
    } finally {
      setUploading(false);
    }
  }

  async function handleConfirmDelete() {
    setError(null);
    if (confirmPhrase !== "DELETE MY LIFELOOP DATA") {
      setError('Type "DELETE MY LIFELOOP DATA" exactly to confirm permanent deletion.');
      return;
    }
    setDeleting(true);
    try {
      const res = await fetch("/api/privacy/account", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ confirmationPhrase: confirmPhrase }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Account deletion failed.");
        setDeleting(false);
        return;
      }
      setDeleteDialogOpen(false);
      router.push("/");
      router.refresh();
    } catch {
      setError("Network error while deleting account.");
      setDeleting(false);
    }
  }

  return (
    <AppShell
      title="Settings & Privacy"
      subtitle="Control your encrypted data vault, AI context sharing boundaries, data exports, and account erasure."
    >
      {loading ? (
        <div className="h-80 animate-pulse rounded-3xl bg-slate-800/40" />
      ) : (
        <div className="space-y-6">
          {error && (
            <div
              role="alert"
              className="rounded-xl border border-rose-500/40 bg-rose-950/40 px-4 py-3 text-sm text-rose-200"
            >
              {error}
            </div>
          )}

          {statusMessage && (
            <div
              role="status"
              aria-live="polite"
              className="flex items-center gap-2 rounded-xl border border-emerald-400/35 bg-emerald-950/35 px-4 py-3 text-sm text-emerald-200"
            >
              <CheckCircle2 aria-hidden="true" className="h-4 w-4 shrink-0" />
              {statusMessage}
            </div>
          )}

          {/* Security Architecture Status */}
          <section className="ll-glass-cyan rounded-3xl p-6">
            <div className="flex items-center gap-2.5">
              <ShieldCheck aria-hidden="true" className="h-5 w-5 text-emerald-300" />
              <h2 className="text-base font-bold text-slate-50">
                Active Security &amp; Isolation Guarantees
              </h2>
            </div>

            <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-2xl border border-emerald-400/25 bg-emerald-950/20 p-4">
                <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-300">
                  <Lock aria-hidden="true" className="h-3.5 w-3.5" />
                  Field Encryption
                </p>
                <p className="mt-1 font-mono-telemetry text-sm font-bold text-slate-100">
                  {securityMeta?.encryptionAlgorithm || "AES-256-GCM"}
                </p>
                <p className="mt-0.5 text-[11px] text-slate-400">
                  Financial figures encrypted before database storage.
                </p>
              </div>

              <div className="rounded-2xl border border-cyan-400/25 bg-cyan-950/20 p-4">
                <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-cyan-300">
                  <EyeOff aria-hidden="true" className="h-3.5 w-3.5" />
                  Public Exposure
                </p>
                <p className="mt-1 font-mono-telemetry text-sm font-bold text-slate-100">
                  Disabled (Locked)
                </p>
                <p className="mt-0.5 text-[11px] text-slate-400">
                  No public simulation URLs or searchable user profiles.
                </p>
              </div>

              <div className="rounded-2xl border border-purple-400/25 bg-purple-950/20 p-4">
                <p className="text-xs font-semibold text-purple-300">
                  Database Isolation
                </p>
                <p className="mt-1 font-mono-telemetry text-sm font-bold text-slate-100">
                  {securityMeta?.storageMode === "supabase"
                    ? "Supabase RLS"
                    : "Local Dev Vault"}
                </p>
                <p className="mt-0.5 text-[11px] text-slate-400">
                  Every query scoped strictly to authenticated user ID.
                </p>
              </div>

              <div className="rounded-2xl border border-indigo-400/25 bg-indigo-950/20 p-4">
                <p className="text-xs font-semibold text-indigo-300">
                  Last Data Export
                </p>
                <p className="mt-1 font-mono-telemetry text-sm font-bold text-slate-100">
                  {settings?.lastExportAt
                    ? formatShortDate(settings.lastExportAt)
                    : "Never exported"}
                </p>
                <p className="mt-0.5 text-[11px] text-slate-400">
                  Download a complete JSON copy anytime.
                </p>
              </div>
            </div>
          </section>

          {/* Granular User-Controlled Data Sharing */}
          {settings && (
            <section className="ll-glass rounded-3xl p-6 space-y-4">
              <h2 className="text-base font-bold text-slate-50">
                User-Controlled AI &amp; Data Sharing Boundaries
              </h2>
              <p className="text-xs text-slate-400">
                Choose exactly which parts of your Life Twin may be included when
                generating simulations or conversing with the AI Decision Assistant.
              </p>

              <div className="space-y-3">
                {(
                  [
                    {
                      key: "shareProfileWithAi",
                      title: "Include Life Twin Profile in AI Prompts",
                      desc: "Uses your skills, available time, career summary, and preferences to tailor scenarios.",
                    },
                    {
                      key: "shareFinancialBandsWithAi",
                      title: "Include Financial Context in AI Simulations",
                      desc: "Allows cost feasibility and runway calculations using your stated savings and monthly targets.",
                    },
                    {
                      key: "allowScenarioHistoryContext",
                      title: "Allow AI Assistant to Reference Past Simulations",
                      desc: "Helps the assistant compare follow-up questions against your recent What-If scenarios.",
                    },
                    {
                      key: "encryptSensitiveFields",
                      title: "Enforce AES-256-GCM Sensitive Field Encryption",
                      desc: "Keeps financial inputs encrypted at rest with per-record initialization vectors.",
                    },
                  ] as const
                ).map((item) => (
                  <label
                    key={item.key}
                    className="flex cursor-pointer items-start justify-between gap-4 rounded-2xl border border-white/10 bg-white/[0.02] p-4 transition hover:border-cyan-400/35"
                  >
                    <div>
                      <p className="text-sm font-semibold text-slate-100">
                        {item.title}
                      </p>
                      <p className="mt-0.5 text-xs text-slate-400">
                        {item.desc}
                      </p>
                    </div>
                    <input
                      type="checkbox"
                      disabled={saving}
                      checked={settings[item.key]}
                      onChange={() => void toggleSetting(item.key)}
                      className="mt-1 h-5 w-5 shrink-0"
                    />
                  </label>
                ))}
              </div>
            </section>
          )}

          {/* Private Storage Vault & Data Portability */}
          <div className="grid gap-6 lg:grid-cols-2">
            <section className="ll-glass rounded-3xl p-6 space-y-4">
              <div className="flex items-center gap-2">
                <Upload aria-hidden="true" className="h-5 w-5 text-cyan-300" />
                <h2 className="text-base font-bold text-slate-50">
                  Private Vault Upload (Supabase Storage)
                </h2>
              </div>
              <p className="text-xs text-slate-400">
                Upload a private avatar or personal reference file (PNG, JPEG,
                WebP, PDF, JSON · max 5 MB) stored inside an owner-only bucket.
              </p>
              <label className="flex min-h-[56px] cursor-pointer items-center justify-center gap-2 rounded-2xl border border-dashed border-cyan-400/40 bg-cyan-950/15 px-4 py-3 text-xs font-semibold text-cyan-200 transition hover:bg-cyan-950/30">
                <Upload aria-hidden="true" className="h-4 w-4" />
                <span>{uploading ? "Uploading to Private Vault..." : "Choose Private File"}</span>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp,application/pdf,application/json"
                  onChange={handleFileUpload}
                  disabled={uploading}
                  className="visually-hidden"
                />
              </label>
              {uploadedPath && (
                <p className="font-mono-telemetry text-[11px] text-emerald-300 break-all">
                  Stored securely at: {uploadedPath}
                </p>
              )}
            </section>

            <section className="ll-glass rounded-3xl p-6 space-y-4">
              <div className="flex items-center gap-2">
                <Download aria-hidden="true" className="h-5 w-5 text-purple-300" />
                <h2 className="text-base font-bold text-slate-50">
                  Export Personal Data
                </h2>
              </div>
              <p className="text-xs text-slate-400">
                Download a complete machine-readable JSON archive containing
                your Life Twin profile, simulations, scenarios, experiments,
                check-ins, milestones, savings entries, and AI conversations.
              </p>
              <a
                href="/api/privacy/export"
                download
                className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl border border-purple-400/40 bg-purple-500/20 px-5 py-2.5 text-xs font-semibold text-purple-100 transition hover:bg-purple-500/30"
              >
                <Download aria-hidden="true" className="h-4 w-4" />
                Download Complete JSON Archive
              </a>
            </section>
          </div>

          {/* Danger Zone: Permanent Account & Data Deletion */}
          <section className="rounded-3xl border border-rose-500/35 bg-rose-950/20 p-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="text-base font-bold text-rose-200">
                  Permanent Account &amp; Data Deletion
                </h2>
                <p className="mt-1 max-w-2xl text-xs text-rose-200/80">
                  Permanently erases your account, encrypted Life Twin profile,
                  all What-If simulations, scenarios, experiments, AI chat
                  history, savings entries, and private vault files. This action
                  cannot be undone.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setConfirmPhrase("");
                  setDeleteDialogOpen(true);
                }}
                className="inline-flex min-h-[46px] items-center gap-2 rounded-xl bg-rose-600 px-5 py-2.5 text-xs font-semibold text-white transition hover:bg-rose-500"
              >
                <Trash2 aria-hidden="true" className="h-4 w-4" />
                Delete Account &amp; All Data
              </button>
            </div>
          </section>

          <ConfirmDialog
            open={deleteDialogOpen}
            destructive
            busy={deleting}
            title="Permanently Delete Your LIFELOOP Account?"
            description="Every simulation, timeline, encrypted financial entry, life experiment, and AI conversation tied to your account will be permanently wiped."
            confirmLabel="Erase Everything Forever"
            cancelLabel="Keep My Account"
            onClose={() => setDeleteDialogOpen(false)}
            onConfirm={() => void handleConfirmDelete()}
          >
            <div className="space-y-2">
              <label
                htmlFor="delete-confirm-phrase"
                className="block text-xs font-medium text-rose-200"
              >
                Type{" "}
                <span className="font-mono-telemetry font-bold">
                  DELETE MY LIFELOOP DATA
                </span>{" "}
                to confirm:
              </label>
              <input
                id="delete-confirm-phrase"
                type="text"
                value={confirmPhrase}
                onChange={(e) => setConfirmPhrase(e.target.value)}
                placeholder="DELETE MY LIFELOOP DATA"
                className="min-h-[44px] w-full rounded-xl border border-rose-400/40 bg-[#050a1c] px-3 text-sm text-slate-100"
              />
            </div>
          </ConfirmDialog>
        </div>
      )}
    </AppShell>
  );
}
