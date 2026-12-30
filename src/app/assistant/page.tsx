"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import {
  AlertTriangle,
  ArrowUpRight,
  BookmarkPlus,
  Bot,
  CheckCircle2,
  HelpCircle,
  MessageSquarePlus,
  Mic,
  MicOff,
  Scale,
  Send,
  Sparkles,
  User,
  Volume2,
  VolumeX,
} from "lucide-react";
import { AppShell } from "@/components/ui/AppShell";
import { DisclaimerBanner } from "@/components/ui/DisclaimerBanner";
import type { AiConversation } from "@/types/lifeloop";

const STARTER_PROMPTS = [
  "I'm torn between preparing for government exams for another year or switching to software development. Help me weigh the trade-offs.",
  "Should I move to a more expensive city for stronger career opportunities, or stay put and build remote skills first?",
  "How can I test starting a freelance business on evenings without risking my emergency savings?",
];

interface BrowserSpeechRecognition {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

export default function AssistantPage() {
  const [conversations, setConversations] = useState<AiConversation[]>([]);
  const [activeConvId, setActiveConvId] = useState<string | null>(null);
  const [input, setInput] = useState("");
  const [forceDevMode, setForceDevMode] = useState(false);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [voiceToast, setVoiceToast] = useState<string | null>(null);

  // Voice AI Assistant controls (Web Speech API with graceful feature detection)
  const [speechSupported, setSpeechSupported] = useState(false);
  const [listening, setListening] = useState(false);
  const [speakReplies, setSpeakReplies] = useState(false);
  const recognitionRef = useRef<BrowserSpeechRecognition | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const win = window as unknown as {
      SpeechRecognition?: new () => BrowserSpeechRecognition;
      webkitSpeechRecognition?: new () => BrowserSpeechRecognition;
    };
    if (win.SpeechRecognition || win.webkitSpeechRecognition) {
      setSpeechSupported(true);
    }

    fetch("/api/assistant")
      .then((r) => r.json())
      .then((d) => {
        const list = (d.conversations as AiConversation[]) ?? [];
        setConversations(list);
        if (list.length > 0) setActiveConvId(list[0].id);
      })
      .finally(() => setLoading(false));

    return () => {
      recognitionRef.current?.stop();
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const activeConv =
    conversations.find((c) => c.id === activeConvId) ?? null;

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [activeConv?.messages.length]);

  function toggleVoiceDictation() {
    setError(null);
    if (listening) {
      recognitionRef.current?.stop();
      setListening(false);
      return;
    }

    const win = window as unknown as {
      SpeechRecognition?: new () => BrowserSpeechRecognition;
      webkitSpeechRecognition?: new () => BrowserSpeechRecognition;
    };
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!SpeechRec) {
      setError(
        "Voice transcription is not supported in this browser. Type your message or use Chrome/Edge for live dictation."
      );
      return;
    }

    const rec = new SpeechRec();
    rec.continuous = true;
    rec.interimResults = true;
    rec.lang = "en-US";
    rec.onresult = (event) => {
      let transcript = "";
      for (let i = 0; i < event.results.length; i++) {
        transcript += event.results[i][0]?.transcript ?? "";
      }
      setInput(transcript.trim());
    };
    rec.onerror = (ev) => {
      setListening(false);
      if (ev.error !== "aborted") {
        setError(`Voice capture paused (${ev.error}). You can edit or send the transcript below.`);
      }
    };
    rec.onend = () => {
      setListening(false);
    };
    recognitionRef.current = rec;
    rec.start();
    setListening(true);
  }

  function speakText(text: string) {
    if (!speakReplies || typeof window === "undefined" || !("speechSynthesis" in window)) {
      return;
    }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text.slice(0, 600));
    utterance.rate = 1.02;
    window.speechSynthesis.speak(utterance);
  }

  async function saveVoiceNoteToMemory(noteText: string) {
    const trimmed = noteText.trim();
    if (!trimmed) return;
    setVoiceToast(null);
    const res = await fetch("/api/memory", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        category: "voice_note",
        title: `Voice Note: ${trimmed.slice(0, 54)}${trimmed.length > 54 ? "…" : ""}`,
        content: trimmed,
        sourceType: "voice_assistant",
        importance: 4,
        pinned: false,
        includeInAi: true,
      }),
    });
    if (res.ok) {
      setVoiceToast("Saved transcript note to AI Digital Twin Memory.");
    }
  }

  async function sendMessage(textToSend?: string) {
    const content = (textToSend ?? input).trim();
    if (!content || sending) return;
    if (listening) {
      recognitionRef.current?.stop();
      setListening(false);
    }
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
      if (data.assistantMessage?.content) {
        speakText(data.assistantMessage.content);
      }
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
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      void sendMessage();
    }
  }

  return (
    <AppShell
      title="AI Decision & Voice Assistant"
      subtitle="Discuss life decisions via text or live voice dictation, recall your Digital Twin Memory, and save key insights as notes."
      actions={
        <button
          type="button"
          aria-pressed={speakReplies}
          onClick={() => {
            if (speakReplies && typeof window !== "undefined" && "speechSynthesis" in window) {
              window.speechSynthesis.cancel();
            }
            setSpeakReplies((v) => !v);
          }}
          className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition ${
            speakReplies
              ? "border-cyan-400/50 bg-cyan-500/20 text-cyan-100"
              : "border-white/15 bg-white/5 text-slate-300 hover:bg-white/10"
          }`}
        >
          {speakReplies ? (
            <>
              <Volume2 aria-hidden="true" className="h-4 w-4 text-cyan-300" />
              Voice Replies On
            </>
          ) : (
            <>
              <VolumeX aria-hidden="true" className="h-4 w-4" />
              Voice Replies Off
            </>
          )}
        </button>
      }
    >
      <div className="space-y-5">
        <DisclaimerBanner compact />

        {voiceToast && (
          <div
            role="status"
            aria-live="polite"
            className="flex items-center gap-2 rounded-xl border border-emerald-400/35 bg-emerald-950/35 px-4 py-2.5 text-xs text-emerald-200"
          >
            <CheckCircle2 aria-hidden="true" className="h-4 w-4 shrink-0" />
            {voiceToast}
          </div>
        )}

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
                  Your private decision conversations &amp; voice sessions are saved here.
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
                    Talk or Type Through Complex Life Choices
                  </h2>
                  <p className="mt-1.5 max-w-lg text-xs text-slate-400">
                    Grounded in your Life Twin profile and approved Digital Twin
                    Memories. Tap the microphone button below to dictate your
                    thoughts live and save voice notes.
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
                          {msg.structuredMeta.tradeoffs &&
                            msg.structuredMeta.tradeoffs.length > 0 && (
                              <div className="rounded-xl border border-cyan-400/20 bg-cyan-950/15 p-3">
                                <p className="inline-flex items-center gap-1.5 font-semibold text-cyan-300">
                                  <Scale aria-hidden="true" className="h-3.5 w-3.5" />
                                  Key Trade-Offs
                                </p>
                                <div className="mt-2 grid gap-2 sm:grid-cols-2">
                                  {msg.structuredMeta.tradeoffs.map((t, i) => (
                                    <div key={i} className="rounded-lg bg-slate-950/70 p-2.5">
                                      <p className="font-semibold text-slate-100">{t.option}</p>
                                      <p className="mt-1 text-emerald-300">+ {t.upside}</p>
                                      <p className="mt-0.5 text-rose-300">− {t.downside}</p>
                                    </div>
                                  ))}
                                </div>
                              </div>
                            )}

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

                          {msg.structuredMeta.followUpQuestions &&
                            msg.structuredMeta.followUpQuestions.length > 0 && (
                              <div className="rounded-xl border border-purple-400/20 bg-purple-950/20 p-3">
                                <p className="inline-flex items-center gap-1 font-semibold text-purple-300">
                                  <HelpCircle aria-hidden="true" className="h-3.5 w-3.5" />
                                  Clarifying Follow-Up Questions
                                </p>
                                <div className="mt-2 flex flex-wrap gap-1.5">
                                  {msg.structuredMeta.followUpQuestions.map((q, i) => (
                                    <button
                                      key={i}
                                      type="button"
                                      onClick={() => setInput(`Regarding "${q}": `)}
                                      className="rounded-lg border border-purple-400/30 bg-white/5 px-2.5 py-1.5 text-left text-[11px] text-purple-100 hover:bg-purple-500/20"
                                    >
                                      {q}
                                    </button>
                                  ))}
                                </div>
                              </div>
                            )}

                          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-2">
                            <button
                              type="button"
                              onClick={() => void saveVoiceNoteToMemory(msg.content)}
                              className="inline-flex items-center gap-1 rounded-lg border border-purple-400/30 bg-purple-500/15 px-2.5 py-1.5 font-semibold text-purple-200 hover:bg-purple-500/25"
                            >
                              <BookmarkPlus aria-hidden="true" className="h-3.5 w-3.5" />
                              Save Insight to Twin Memory
                            </button>
                            {msg.structuredMeta.suggestedSimulationPrompt && (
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
                            )}
                          </div>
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
              <div role="alert" className="mt-3 rounded-xl border border-rose-500/40 bg-rose-950/40 px-4 py-2.5 text-xs text-rose-200">
                {error}
              </div>
            )}

            {/* Composer with Live Voice Dictation & Save Voice Note */}
            <form
              onSubmit={handleSubmit}
              className="mt-4 space-y-2 border-t border-white/10 pt-4"
            >
              {listening && (
                <p role="status" aria-live="polite" className="flex items-center gap-2 text-xs font-semibold text-rose-300">
                  <span className="h-2.5 w-2.5 rounded-full bg-rose-500" />
                  Listening live — speak your decision thoughts, then click Send or Save Voice Note.
                </p>
              )}
              <div className="flex items-end gap-2">
                <button
                  type="button"
                  aria-pressed={listening}
                  aria-label={listening ? "Stop voice dictation" : "Start voice dictation"}
                  onClick={toggleVoiceDictation}
                  className={`flex min-h-[52px] min-w-[52px] items-center justify-center rounded-2xl border transition ${
                    listening
                      ? "border-rose-400 bg-rose-500/25 text-rose-200"
                      : speechSupported
                        ? "border-cyan-400/35 bg-cyan-500/15 text-cyan-200 hover:bg-cyan-500/25"
                        : "border-white/15 bg-white/5 text-slate-400"
                  }`}
                >
                  {listening ? (
                    <MicOff aria-hidden="true" className="h-5 w-5" />
                  ) : (
                    <Mic aria-hidden="true" className="h-5 w-5" />
                  )}
                </button>

                <label htmlFor="assistant-input" className="visually-hidden">
                  Ask the AI Decision Assistant by text or voice
                </label>
                <textarea
                  id="assistant-input"
                  rows={2}
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={handleKeyDown}
                  placeholder="Type or tap the mic to dictate a decision... (Enter to send)"
                  className="min-h-[52px] flex-1 rounded-2xl border border-indigo-400/30 bg-[#050a1c] px-4 py-3 text-sm text-slate-100 placeholder:text-slate-500 focus:border-cyan-400"
                />

                {input.trim().length >= 8 && (
                  <button
                    type="button"
                    onClick={() => void saveVoiceNoteToMemory(input)}
                    aria-label="Save current transcript as voice note in memory"
                    className="hidden min-h-[52px] items-center gap-1.5 rounded-2xl border border-purple-400/35 bg-purple-500/15 px-3.5 text-xs font-semibold text-purple-200 hover:bg-purple-500/25 sm:inline-flex"
                  >
                    <BookmarkPlus aria-hidden="true" className="h-4 w-4" />
                    Save Note
                  </button>
                )}

                <button
                  type="submit"
                  disabled={sending || !input.trim()}
                  aria-label="Send message"
                  className="inline-flex min-h-[52px] items-center gap-1.5 rounded-2xl bg-gradient-to-r from-purple-500 to-cyan-400 px-5 py-3 text-sm font-semibold text-slate-950 transition hover:brightness-110 disabled:opacity-50"
                >
                  <Send aria-hidden="true" className="h-4 w-4" />
                  {sending ? "Thinking..." : "Send"}
                </button>
              </div>
            </form>
          </section>
        </div>
      </div>
    </AppShell>
  );
}
