"use client";

import { useEffect, useState, type FormEvent } from "react";
import {
  Bookmark,
  CheckCircle2,
  ExternalLink,
  Plus,
  Radar,
  Rss,
  Trash2,
} from "lucide-react";
import { AppShell } from "@/components/ui/AppShell";
import type { OpportunityItem } from "@/types/lifeloop";

export default function OpportunityRadarPage() {
  const [opportunities, setOpportunities] = useState<OpportunityItem[]>([]);
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [feedUrl, setFeedUrl] = useState("");
  const [connectedFeed, setConnectedFeed] = useState<string | null>(null);
  const [feedWarning, setFeedWarning] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  async function loadRadar(customFeed?: string | null) {
    setLoading(true);
    setFeedWarning(null);
    try {
      const qs = customFeed ? `?feedUrl=${encodeURIComponent(customFeed)}` : "";
      const res = await fetch(`/api/opportunities${qs}`);
      const json = await res.json();
      setOpportunities(json.opportunities ?? []);
      setFeedWarning(json.feedWarning ?? null);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadRadar(null);
  }, []);

  async function handleConnectFeed(e: FormEvent) {
    e.preventDefault();
    if (!feedUrl.trim()) return;
    setConnectedFeed(feedUrl.trim());
    await loadRadar(feedUrl.trim());
  }

  async function handleSaveOpportunity(
    item: OpportunityItem,
    addAsMilestone: boolean
  ) {
    setBusy(true);
    setStatusMsg(null);
    try {
      const res = await fetch("/api/opportunities", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          externalId: item.externalId,
          title: item.title,
          provider: item.provider,
          category: item.category,
          url: item.url,
          summary: item.summary,
          estimatedCost: item.estimatedCost,
          timeCommitment: item.timeCommitment,
          matchedSkills: item.matchedSkills,
          relevanceScore: item.relevanceScore,
          status: "saved",
          sourceFeedUrl: item.sourceFeedUrl ?? null,
          addAsMilestone,
        }),
      });
      if (res.ok) {
        setStatusMsg(
          addAsMilestone
            ? `Saved "${item.title}" and added it to your Dashboard Milestones.`
            : `Saved "${item.title}" to your Opportunity Radar bookmarks.`
        );
        await loadRadar(connectedFeed);
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleRemoveBookmark(bookmarkId: string) {
    await fetch(`/api/opportunities/${bookmarkId}`, { method: "DELETE" });
    await loadRadar(connectedFeed);
  }

  const filtered =
    categoryFilter === "all"
      ? opportunities
      : categoryFilter === "saved"
        ? opportunities.filter((o) => Boolean(o.bookmarkStatus))
        : opportunities.filter((o) => o.category === categoryFilter);

  return (
    <AppShell
      title="Opportunity Radar"
      subtitle="Surface relevant learning tracks, career accelerators, fellowships, and custom RSS/JSON feeds ranked against your Life Twin."
    >
      <div className="space-y-6">
        {/* Connect External Opportunity Source */}
        <form onSubmit={handleConnectFeed} className="ll-glass-cyan rounded-3xl p-5 space-y-3">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-50">
            <Rss aria-hidden="true" className="h-4 w-4 text-cyan-300" />
            Connect an External Opportunity Feed (Public HTTPS RSS, Atom, or JSON)
          </div>
          <div className="flex flex-wrap gap-2.5">
            <input
              type="url"
              aria-label="External opportunity feed URL"
              value={feedUrl}
              onChange={(e) => setFeedUrl(e.target.value)}
              placeholder="https://example.org/opportunities/feed.xml or jobs.json"
              className="min-h-[44px] flex-1 rounded-xl border border-cyan-400/30 bg-[#050a1c] px-3.5 text-xs text-slate-100"
            />
            <button
              type="submit"
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-cyan-400 px-4 text-xs font-semibold text-slate-950 hover:brightness-110"
            >
              <Radar aria-hidden="true" className="h-4 w-4" />
              Scan &amp; Rank Feed
            </button>
          </div>
          {feedWarning && (
            <p role="alert" className="text-xs text-amber-200">
              {feedWarning}
            </p>
          )}
        </form>

        {statusMsg && (
          <div role="status" aria-live="polite" className="flex items-center gap-2 rounded-xl border border-emerald-400/35 bg-emerald-950/35 px-4 py-3 text-sm text-emerald-200">
            <CheckCircle2 aria-hidden="true" className="h-4 w-4 shrink-0" />
            {statusMsg}
          </div>
        )}

        {/* Filter Bar */}
        <div className="flex flex-wrap gap-2">
          {[
            ["all", "All Ranked"],
            ["saved", "Saved Bookmarks"],
            ["learning", "Learning"],
            ["career", "Career"],
            ["freelance", "Freelance"],
            ["grant", "Grants / Study Abroad"],
            ["goal", "Financial / Goals"],
          ].map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setCategoryFilter(key)}
              className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                categoryFilter === key
                  ? "bg-purple-500 text-white"
                  : "border border-white/10 bg-white/[0.03] text-slate-300 hover:bg-white/10"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {/* Opportunity Cards */}
        {loading ? (
          <div className="grid gap-4 md:grid-cols-2">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="h-52 animate-pulse rounded-3xl bg-slate-800/40" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="ll-glass rounded-3xl p-8 text-center text-sm text-slate-400">
            No opportunities match this filter right now.
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {filtered.map((item) => (
              <article
                key={item.externalId}
                className="ll-glass flex flex-col rounded-3xl p-5 text-xs space-y-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <span className="rounded-md bg-cyan-500/20 px-2 py-0.5 font-mono-telemetry text-[10px] text-cyan-200 uppercase">
                      {item.category}
                    </span>
                    <span className="ml-2 text-slate-400">{item.provider}</span>
                    <h2 className="mt-1.5 text-base font-bold text-slate-50">
                      {item.title}
                    </h2>
                  </div>
                  <div className="shrink-0 rounded-xl border border-purple-400/35 bg-purple-500/15 px-2.5 py-1 text-center">
                    <p className="font-mono-telemetry text-sm font-bold text-purple-100">
                      {item.relevanceScore}%
                    </p>
                    <p className="text-[9px] text-purple-300 uppercase">Match</p>
                  </div>
                </div>

                <p className="leading-relaxed text-slate-300">{item.summary}</p>
                <p className="text-[11px] text-cyan-200/90">{item.matchReason}</p>

                <div className="flex flex-wrap gap-3 text-[11px] text-slate-400">
                  <span>Cost: <strong className="text-slate-200">{item.estimatedCost}</strong></span>
                  <span>Time: <strong className="text-slate-200">{item.timeCommitment}</strong></span>
                </div>

                <div className="mt-auto flex flex-wrap items-center gap-2 pt-3 border-t border-white/10">
                  {item.url && (
                    <a
                      href={item.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-[38px] items-center gap-1 rounded-xl border border-white/15 bg-white/5 px-3 font-semibold text-slate-100 hover:bg-white/10"
                    >
                      Explore
                      <ExternalLink aria-hidden="true" className="h-3.5 w-3.5" />
                    </a>
                  )}
                  {item.bookmarkId ? (
                    <button
                      type="button"
                      onClick={() => void handleRemoveBookmark(item.bookmarkId!)}
                      className="inline-flex min-h-[38px] items-center gap-1 rounded-xl border border-emerald-400/35 bg-emerald-500/15 px-3 font-semibold text-emerald-200 hover:bg-rose-500/20 hover:text-rose-200"
                    >
                      <Trash2 aria-hidden="true" className="h-3.5 w-3.5" />
                      Saved (Remove)
                    </button>
                  ) : (
                    <>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleSaveOpportunity(item, false)}
                        className="inline-flex min-h-[38px] items-center gap-1 rounded-xl border border-cyan-400/35 bg-cyan-500/15 px-3 font-semibold text-cyan-200 hover:bg-cyan-500/25"
                      >
                        <Bookmark aria-hidden="true" className="h-3.5 w-3.5" />
                        Save
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleSaveOpportunity(item, true)}
                        className="inline-flex min-h-[38px] items-center gap-1 rounded-xl bg-purple-500/25 px-3 font-semibold text-purple-100 hover:bg-purple-500/35"
                      >
                        <Plus aria-hidden="true" className="h-3.5 w-3.5" />
                        Add to Goals
                      </button>
                    </>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </AppShell>
  );
}
