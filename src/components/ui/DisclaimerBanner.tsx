import { Info, Sparkles } from "lucide-react";
import type { AiMode } from "@/types/lifeloop";

export function DisclaimerBanner({
  aiMode,
  aiModel,
  compact = false,
}: {
  aiMode?: AiMode;
  aiModel?: string;
  compact?: boolean;
}) {
  return (
    <div
      role="note"
      className={`rounded-xl border border-cyan-400/20 bg-cyan-950/25 ${
        compact ? "px-3.5 py-2.5 text-xs" : "px-4 py-3 text-xs sm:text-sm"
      } text-slate-300`}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex items-start gap-2.5">
          <Info
            aria-hidden="true"
            className="mt-0.5 h-4 w-4 shrink-0 text-cyan-300"
          />
          <p>
            <strong className="font-semibold text-cyan-200">
              Possibility Simulation, Not Prediction:
            </strong>{" "}
            Simulated paths explore potential trade-offs based on your current
            Life Twin inputs and stated assumptions. Real outcomes depend on
            execution, timing, and unpredictable real-world events.
          </p>
        </div>
        {aiMode === "development" && (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/35 bg-amber-500/15 px-2.5 py-1 text-[11px] font-medium text-amber-200">
            <Sparkles aria-hidden="true" className="h-3 w-3" />
            Development Mode Engine
          </span>
        )}
        {aiMode === "live" && (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-purple-400/35 bg-purple-500/15 px-2.5 py-1 text-[11px] font-medium text-purple-200">
            <Sparkles aria-hidden="true" className="h-3 w-3" />
            Live AI · {aiModel || "gemini-helium"}
          </span>
        )}
      </div>
    </div>
  );
}
