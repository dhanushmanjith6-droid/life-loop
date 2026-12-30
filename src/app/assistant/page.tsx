"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import {
  AlertTriangle,
  ArrowUpRight,
  Bot,
  HelpCircle,
  MessageSquarePlus,
  Scale,
  Send,
  Sparkles,
  User,
} from "lucide-react";
import { AppShell } from "@/components/ui/AppShell";
import { DisclaimerBanner } from "@/components/ui/DisclaimerBanner";
import type { AiConversation } from "@/types/lifeloop";

const STARTER_PROMPTS = [
  "I'm torn between preparing for government exams for another year or switching to software development. Help me weigh the trade-offs.",
  "Should I move to a more expensive city for stronger career opportunities, or stay put and build remote skills first?",
  "How can I test starting a freelance business on evenings without risking my emergency savings?",
];

export default function AssistantPage() {
  const [conversations, setConversations] = useState<AiConversation[]>([]);
  const [activeConvId, setActiveConvId] = useState<string | null>(null);
  const [input, setInput] = useState("");
  const [forceDevMode, setForceDevMode] = useState(false);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    fetch("/api/assistant")
      .then((r) => r.json())
      .then((d) => {
        const list = (d.conversations as AiConversation[]) ?? [];
        setConversations(list);
        if (list.length > 0) setActiveConvId(list[0].id);
      })
      .finally(() => setLoading(false));
  }, []);

  const activeConv =
    conversations.find((c) => c.id === activeConvId) ?? null;

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [activeConv?.messages.length]);

  async function sendMessage(textToSend?: string) {
    const content = (textToSend ?? input).trim();
    if (!content || sending) return;
    setError(null);
    setSending(true);
    if (!textToSend) setInput("");

    try {
      const res = await fetch("/api/assistant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          conversationId: activeConvId,
          message: content,
          forceDevMode,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not get assistant reply.");
        return;
      }
      const updated = data.conversation as AiConversation;
      setConversations((prev) => {
        const exists = prev.some((c) => c.id === updated.id);
        return exists
          ? [updated, ...prev.filter((c) => c.id !== updated.id)]
          : [updated, ...prev];
      });
      setActiveConvId(updated.id);
    } catch {
      setError("Network error while reaching the AI Decision Assistant.");
    } finally {
      setSending(false);
    }
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    void sendMessage();
  }

  function handleKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    // Respect IME composition per Modern Web Guidance
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      void sendMessage();
    }
  }

  return (
    <AppShell
      title="AI Decision Assistant"
      subtitle="Clarify complex trade-offs, surface hidden risks, and design low-regret next steps grounded in your Life Twin."
    >
      <div className="space-y-5">
        <DisclaimerBanner compact />

        <div className="grid gap-5 lg:grid-cols-[270px_1fr]">
          {/* Thread History Sidebar */}
          <aside className="ll-glass flex flex-col rounded-3xl p-4">
            <button
              type="button"
              onClick={() => setActiveConvId(null)}
              className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-purple-500/30 to-cyan-500/30 border border-cyan-400/35 px-3 py-2 text-xs font-semibold text-slate-50 transition hover:brightness-110"
            >
              <MessageSquarePlus aria-hidden="true" className="h-4 w-4 text-cyan-300" />
              New Decision Thread
            </button>

            <div className="mt-4 flex-1 space-y-2 overflow-y-auto max-h-[520px]">
              {loading ? (
                <div className="h-24 animate-pulse rounded-xl bg-slate-800/40" />
              ) : conversations.length === 0 ? (
                <p className="p-2 text-xs text-slate-400">
                  Your private decision conversations are stored securely here.
                </p>
              ) : (
                conversations.map((conv) => {
                  const active = conv.id === activeConvId;
                  return (
                    <button
                      key={conv.id}
                      type="button"
                      onClick={() => setActiveConvId(conv.id)}
                      className={`w-full rounded-xl border p-3 text-left text-xs transition ${
                        active
                          ? "border-cyan-400/50 bg-cyan-500/15 text-slate-50"
                          : "border-white/10 bg-white/[0.02] text-slate-300 hover:bg-white/[0.05]"
                      }`}
                    >
                      <p className="line-clamp-2 font-medium">{conv.title}</p>
                      <p className="mt-1 text-[10px] text-slate-400">
                        {conv.messages.length} messages
                      </p>
                    </button>
                  );
                })
              )}
            </div>

            <label className="mt-4 flex min-h-[40px] cursor-pointer items-center gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2 text-xs text-slate-300">
              <input
                type="checkbox"
                checked={forceDevMode}
                onChange={(e) => setForceDevMode(e.target.checked)}
                className="h-4 w-4"
              />
              <span>Instant Dev Mode</span>
            </label>
          </aside>

          {/* Main Conversation Panel */}
          <section className="ll-glass flex min-h-[600px] flex-col rounded-3xl p-5">
            <div className="flex-1 space-y-5 overflow-y-auto pr-1 max-h-[560px]">
              {!activeConv || activeConv.messages.length === 0 ? (
                <div className="flex h-full flex-col items-center justify-center py-10 text-center">
                  <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-purple-500/30 to-cyan-500/30 text-cyan-300">
                    <Bot aria-hidden="true" className="h-7 w-7" />
                  </div>
                  <h2 className="mt-4 text-lg font-bold text-slate-50">
                    Think through a complex life choice together
                  </h2>
                  <p className="mt-1.5 max-w-lg text-xs text-slate-400">
                    I review your Life Twin constraints, ask clarifying
                    questions, expose trade-offs and risks, and suggest
                    practical experiments—without ever pretending to know the
                    future.
                  </p>
                  <div className="mt-6 grid w-full max-w-2xl gap-2.5 text-left">
                    {STARTER_PROMPTS.map((prompt) => (
                      <button
                        key={prompt}
                        type="button"
                        onClick={() => void sendMessage(prompt)}
                        className="rounded-2xl border border-indigo-400/25 bg-white/[0.03] p-3.5 text-xs text-slate-200 transition hover:border-cyan-400/50 hover:bg-cyan-500/10"
                      >
                        &ldquo;{prompt}&rdquo;
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                activeConv.messages.map((msg) => (
                  <div
                    key={msg.id}
                    className={`flex gap-3 ${
                      msg.role === "user" ? "justify-end" : "justify-start"
                    }`}
                  >
                    {msg.role === "assistant" && (
                      <span className="mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-purple-500/25 text-cyan-300">
                        <Bot aria-hidden="true" className="h-4 w-4" />
                      </span>
                    )}

                    <div
                      className={`max-w-3xl space-y-3 rounded-2xl p-4 text-sm ${
                        msg.role === "user"
                          ? "bg-gradient-to-r from-purple-600/40 to-indigo-600/40 border border-purple-400/35 text-slate-50"
                          : "border border-indigo-400/25 bg-[#060c1f]/90 text-slate-200"
                      }`}
                    >
                      <p className="whitespace-pre-wrap leading-relaxed">
                        {msg.content}
                      </p>

                      {msg.role === "assistant" && msg.structuredMeta && (
                        <div className="space-y-3 pt-1 text-xs">
                          {/* Trade-offs */}
                          {msg.structuredMeta.tradeoffs &&
                            msg.structuredMeta.tradeoffs.length > 0 && (
                              <div className="rounded-xl border border-cyan-400/20 bg-cyan-950/15 p-3">
                                <p className="inline-flex items-center gap-1.5 font-semibold text-cyan-300">
                                  <Scale aria-hidden="true" className="h-3.5 w-3.5" />
                                  Key Trade-Offs
                                </p>
                                <div className="mt-2 grid gap-2 sm:grid-cols-2">
                                  {msg.structuredMeta.tradeoffs.map((t, i) => (
                                    <div
                                      key={i}
                                      className="rounded-lg bg-slate-950/70 p-2.5"
                                    >
                                      <p className="font-semibold text-slate-100">
                                        {t.option}
                                      </p>
                                      <p className="mt-1 text-emerald-300">
                                        + {t.upside}
                                      </p>
                                      <p className="mt-0.5 text-rose-300">
                                        − {t.downside}
                                      </p>
                                    </div>
                                  ))}
                                </div>
                              </div>
                            )}

                          {/* Risks & Next Steps */}
                          <div className="grid gap-2.5 sm:grid-cols-2">
                            {msg.structuredMeta.risks &&
                              msg.structuredMeta.risks.length > 0 && (
                                <div className="rounded-xl border border-rose-400/20 bg-rose-950/15 p-3">
                                  <p className="inline-flex items-center gap-1 font-semibold text-rose-300">
                                    <AlertTriangle aria-hidden="true" className="h-3.5 w-3.5" />
                                    Watch-Out Risks
                                  </p>
                                  <ul className="mt-1.5 list-disc space-y-1 pl-4 text-slate-300">
                                    {msg.structuredMeta.risks.map((r, i) => (
                                      <li key={i}>{r}</li>
                                    ))}
                                  </ul>
                                </div>
                              )}
                            {msg.structuredMeta.nextSteps &&
                              msg.structuredMeta.nextSteps.length > 0 && (
                                <div className="rounded-xl border border-emerald-400/20 bg-emerald-950/15 p-3">
                                  <p className="font-semibold text-emerald-300">
                                    Practical Next Steps
                                  </p>
                                  <ul className="mt-1.5 list-disc space-y-1 pl-4 text-slate-300">
                                    {msg.structuredMeta.nextSteps.map((s, i) => (
                                      <li key={i}>{s}</li>
                                    ))}
                                  </ul>
                                </div>
                              )}
                          </div>

                          {/* Follow-up Questions */}
                          {msg.structuredMeta.followUpQuestions &&
                            msg.structuredMeta.followUpQuestions.length > 0 && (
                              <div className="rounded-xl border border-purple-400/20 bg-purple-950/20 p-3">
                                <p className="inline-flex items-center gap-1 font-semibold text-purple-300">
                                  <HelpCircle aria-hidden="true" className="h-3.5 w-3.5" />
                                  Clarifying Follow-Up Questions (Click to Answer)
                                </p>
                                <div className="mt-2 flex flex-wrap gap-1.5">
                                  {msg.structuredMeta.followUpQuestions.map(
                                    (q, i) => (
                                      <button
                                        key={i}
                                        type="button"
                                        onClick={() =>
                                          setInput(`Regarding "${q}": `)
                                        }
                                        className="rounded-lg border border-purple-400/30 bg-white/5 px-2.5 py-1.5 text-left text-[11px] text-purple-100 hover:bg-purple-500/20"
                                      >
                                        {q}
                                      </button>
                                    )
                                  )}
                                </div>
                              </div>
                            )}

                          {/* Link to What-If Simulator */}
                          {msg.structuredMeta.suggestedSimulationPrompt && (
                            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-2">
                              <span className="text-[11px] text-slate-400">
                                {msg.structuredMeta.epistemicNote}
                              </span>
                              <Link
                                href={`/simulator?prompt=${encodeURIComponent(
                                  msg.structuredMeta.suggestedSimulationPrompt
                                )}`}
                                className="inline-flex items-center gap-1 rounded-lg bg-cyan-500/20 px-2.5 py-1.5 font-semibold text-cyan-200 hover:bg-cyan-500/30"
                              >
                                <Sparkles aria-hidden="true" className="h-3.5 w-3.5" />
                                Run in What-If Simulator
                                <ArrowUpRight aria-hidden="true" className="h-3.5 w-3.5" />
                              </Link>
                            </div>
                          )}
                        </div>
                      )}
                    </div>

                    {msg.role === "user" && (
                      <span className="mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-cyan-500/20 text-cyan-200">
                        <User aria-hidden="true" className="h-4 w-4" />
                      </span>
                    )}
                  </div>
                ))
              )}
              <div ref={bottomRef} />
            </div>

            {error && (
              <div
                role="alert"
                className="mt-3 rounded-xl border border-rose-500/40 bg-rose-950/40 px-4 py-2.5 text-xs text-rose-200"
              >
                {error}
              </div>
            )}

            <form
              onSubmit={handleSubmit}
              className="mt-4 flex items-end gap-2.5 border-t border-white/10 pt-4"
            >
              <label htmlFor="assistant-input" className="visually-hidden">
                Ask the AI Decision Assistant
              </label>
              <textarea
                id="assistant-input"
                rows={2}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Describe a decision, trade-off, or answer one of the follow-up questions... (Enter to send)"
                className="min-h-[52px] flex-1 rounded-2xl border border-indigo-400/30 bg-[#050a1c] px-4 py-3 text-sm text-slate-100 placeholder:text-slate-500 focus:border-cyan-400"
              />
              <button
                type="submit"
                disabled={sending || !input.trim()}
                aria-label="Send message"
                className="inline-flex min-h-[52px] items-center gap-1.5 rounded-2xl bg-gradient-to-r from-purple-500 to-cyan-400 px-5 py-3 text-sm font-semibold text-slate-950 transition hover:brightness-110 disabled:opacity-50"
              >
                <Send aria-hidden="true" className="h-4 w-4" />
                {sending ? "Thinking..." : "Send"}
              </button>
            </form>
          </section>
        </div>
      </div>
    </AppShell>
  );
}
