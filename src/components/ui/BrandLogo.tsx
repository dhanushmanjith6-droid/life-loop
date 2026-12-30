import { cn } from "@/lib/utils";

export function BrandLogo({
  compact = false,
  className,
}: {
  compact?: boolean;
  className?: string;
}) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <span className="relative flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-purple-500 via-indigo-500 to-cyan-400 p-[1.5px] shadow-[0_0_24px_rgba(139,92,246,0.45)]">
        <span className="flex h-full w-full items-center justify-center rounded-[10.5px] bg-[#070c1f]">
          <svg
            aria-hidden="true"
            viewBox="0 0 32 32"
            className="h-5 w-5"
            fill="none"
          >
            <path
              d="M6.5 16C6.5 12.6 9 10 12 10C15 10 16.5 13 18.2 16C19.9 19 21.4 22 24.4 22C27.2 22 29.5 19.4 29.5 16C29.5 12.6 27.2 10 24.4 10C21.4 10 19.9 13 18.2 16C16.5 19 15 22 12 22C9 22 6.5 19.4 6.5 16Z"
              stroke="url(#ll-grad)"
              strokeWidth="2.6"
              strokeLinecap="round"
            />
            <circle cx="12" cy="16" r="2" fill="#22D3EE" />
            <circle cx="24.4" cy="16" r="2" fill="#A855F7" />
            <defs>
              <linearGradient
                id="ll-grad"
                x1="6"
                y1="10"
                x2="30"
                y2="22"
                gradientUnits="userSpaceOnUse"
              >
                <stop stopColor="#22D3EE" />
                <stop offset="0.55" stopColor="#8B5CF6" />
                <stop offset="1" stopColor="#A855F7" />
              </linearGradient>
            </defs>
          </svg>
        </span>
      </span>
      {!compact && (
        <span className="flex flex-col leading-none">
          <span className="text-base font-bold tracking-[0.14em] text-slate-50">
            LIFE<span className="text-cyan-300">LOOP</span>
          </span>
          <span className="mt-0.5 text-[10px] tracking-[0.16em] text-slate-400 uppercase">
            Life Simulator
          </span>
        </span>
      )}
    </span>
  );
}
