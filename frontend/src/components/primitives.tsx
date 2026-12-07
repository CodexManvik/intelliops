import { motion } from "framer-motion";
import type { ReactNode } from "react";
import { ArrowUpRight, WarningCircle } from "@phosphor-icons/react";
import { IS_LIVE } from "../data/mode";
import type { Severity, SituationStatus } from "../data/types";

/* ---------------------------------------------------------------------------
   Motion presets — spring physics, never linear/ease-in-out
--------------------------------------------------------------------------- */
export const springSoft = { type: "spring" as const, stiffness: 260, damping: 30, mass: 0.9 };
export const fluid = [0.32, 0.72, 0, 1] as const;

/* ---------------------------------------------------------------------------
   Card. Was a double bezel: an outer machined shell with its own border and
   padding wrapped around an inner core, which is an Apple hardware idiom and
   on a dark ground just reads as two muddy edges. One surface, one visible
   1px rule. The two-element structure is kept because callers pass layout on
   `className` and padding/overflow on `coreClassName`.
--------------------------------------------------------------------------- */
export function Bezel({
  children,
  className = "",
  coreClassName = "",
  glow = false,
}: {
  children: ReactNode;
  className?: string;
  coreClassName?: string;
  glow?: boolean;
}) {
  return (
    <div className={className}>
      <div
        className={`rounded-lg border bg-ground-raised shadow-[0_1px_2px_rgb(16_24_40/0.06)] ${
          glow ? "border-signal/50" : "border-line"
        } ${coreClassName}`}
      >
        {children}
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------------------
   Page header.

   Every view but Overview opened on a 48px marketing headline ("Situations, not
   alerts.", "Watch the agent think.") over a two-line paragraph. That is a
   landing page, and it pushed the actual working surface below the fold on a
   laptop. A console page says what it is and what you are looking at, in a
   line, and then shows it.
--------------------------------------------------------------------------- */
export function PageHead({
  title,
  hint,
  right,
}: {
  title: string;
  hint: string;
  right?: ReactNode;
}) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2 border-b border-line pb-4">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-ink">{title}</h1>
        <p className="mt-0.5 max-w-[68ch] text-sm text-ink-3">{hint}</p>
      </div>
      {right}
    </header>
  );
}

/* ---------------------------------------------------------------------------
   Eyebrow tag — microscopic pill preceding headings
--------------------------------------------------------------------------- */
export function Eyebrow({ children }: { children: ReactNode }) {
  return (
    <h2 className="text-[15px] font-semibold text-ink">
      {children}
    </h2>
  );
}

/* ---------------------------------------------------------------------------
   Action button. The primary variant is white-on-black rather than a coloured
   fill: on a near-black page that is the highest-contrast thing available, so
   the one control that commits a change reads louder than any accent could,
   and the blue stays reserved for data.
--------------------------------------------------------------------------- */
export function CTA({
  children,
  onClick,
  variant = "primary",
  icon = true,
  disabled = false,
}: {
  children: ReactNode;
  onClick?: () => void;
  variant?: "primary" | "ghost";
  icon?: boolean;
  disabled?: boolean;
}) {
  const base =
    "group inline-flex items-center gap-2 rounded-md px-3.5 py-2 text-[13px] font-medium transition-colors duration-200 active:translate-y-px disabled:opacity-40 disabled:active:translate-y-0";
  const skin =
    variant === "primary"
      ? "bg-signal text-ground-raised hover:bg-signal-dim"
      : "border border-line-strong text-ink-2 hover:border-ink-4 hover:text-ink";
  return (
    <button className={`${base} ${skin}`} onClick={onClick} disabled={disabled}>
      <span className="tracking-tight">{children}</span>
      {icon && (
        <ArrowUpRight
          size={14}
          weight="bold"
          className="transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-px"
        />
      )}
    </button>
  );
}

/* ---------------------------------------------------------------------------
   Severity + status chips — form encodes state (soft-skill: state at a glance)
--------------------------------------------------------------------------- */
const sevSkin: Record<Severity, string> = {
  critical: "bg-sev-crit/12 text-sev-crit border-sev-crit/25",
  high: "bg-sev-warn/12 text-sev-warn border-sev-warn/25",
  medium: "bg-sev-info/12 text-sev-info border-sev-info/25",
  low: "bg-surface-2 text-ink-2 border-line-strong",
};
export function SevChip({ sev }: { sev: Severity }) {
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-2xs font-medium ${sevSkin[sev]}`}>
      <span className="h-1.5 w-1.5 rounded-full bg-current" />
      {sev}
    </span>
  );
}

const statusLabel: Record<SituationStatus, string> = {
  detected: "Detected",
  diagnosed: "Diagnosed",
  acting: "Remediating",
  resolved: "Resolved",
  failed: "Failed",
  needs_attention: "Needs Attention",
  suppressed: "Suppressed",
};
const statusSkin: Record<SituationStatus, string> = {
  detected: "text-ink-2 bg-surface-2",
  diagnosed: "text-sev-info bg-sev-info/10",
  acting: "text-sev-warn bg-sev-warn/10",
  resolved: "text-sev-ok bg-sev-ok/10",
  failed: "text-sev-crit bg-sev-crit/10",
  // Its own tone plus a ring the other chips don't carry — an escalation must
  // never be mistaken for `acting` (in flight) or `failed` (the fix broke).
  needs_attention: "text-sev-attention bg-sev-attention/10 ring-1 ring-inset ring-sev-attention/35",
  suppressed: "text-signal bg-signal/10",
};
export function StatusChip({ status }: { status: SituationStatus }) {
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 font-mono text-2xs ${statusSkin[status]}`}>
      {statusLabel[status]}
    </span>
  );
}

/* ---------------------------------------------------------------------------
   Sparkline — area fill + faint grid + emphasized endpoint
--------------------------------------------------------------------------- */
export function Sparkline({
  data,
  color = "rgb(var(--chart-1))",
  height = 44,
  width = 160,
}: {
  data: number[];
  color?: string;
  height?: number;
  width?: number;
}) {
  // An empty or single-point series used to throw (data[length-1] on []) or
  // emit NaN coordinates. Render nothing rather than a broken path.
  if (!data || data.length < 2) return null;
  const max = Math.max(...data);
  const min = Math.min(...data);
  const span = max - min || 1;
  const pts = data.map((v, i) => {
    const x = (i / (data.length - 1)) * width;
    const y = height - ((v - min) / span) * (height - 8) - 4;
    return [x, y] as const;
  });
  const line = pts.map((p, i) => `${i ? "L" : "M"}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(" ");
  const area = `${line} L${width},${height} L0,${height} Z`;
  const last = pts[pts.length - 1];
  const id = `g${Math.round(width)}${color.replace(/[^a-zA-Z0-9]/g, "")}`;
  return (
    <svg width={width} height={height} className="overflow-visible" aria-hidden>
      <defs>
        <linearGradient id={id} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stopOpacity="0.28" style={{ stopColor: color }} />
          <stop offset="100%" stopOpacity="0" style={{ stopColor: color }} />
        </linearGradient>
      </defs>
      <line
        x1="0"
        y1={height / 2}
        x2={width}
        y2={height / 2}
        style={{ stroke: "rgb(var(--line))" }}
      />
      <path d={area} fill={`url(#${id})`} />
      <path
        d={line}
        fill="none"
        style={{ stroke: color }}
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx={last[0]} cy={last[1]} r="3" style={{ fill: color }} />
      <circle cx={last[0]} cy={last[1]} r="6" fillOpacity="0.25" style={{ fill: color }} />
    </svg>
  );
}

/* ---------------------------------------------------------------------------
   Animated count-up number
--------------------------------------------------------------------------- */
export function timeAgo(ts: number | string): string {
  const ms = typeof ts === "number" ? ts : new Date(ts).getTime();
  if (!Number.isFinite(ms)) return "—"; // never render NaN
  const s = Math.floor((Date.now() - ms) / 1000);
  if (s < 0) return "just now";
  if (s < 60) return `${s}s ago`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.floor(h / 24);
  return `${d}d ago`;
}

export { motion };

/* ---------------------------------------------------------------------------
   Data-mode indicator. Mock is the default build mode, so the console must
   never let sample incidents be mistaken for a real fleet. Mock gets a
   warning-toned pill (text + dot, not colour alone); live reports the stream.
--------------------------------------------------------------------------- */
export function DataModeBadge({ failing = 0, compact = false }: { failing?: number; compact?: boolean }) {
  if (!IS_LIVE) {
    return (
      <span
        className="inline-flex items-center gap-1.5 rounded-md border border-sev-warn/35 bg-sev-warn/10 px-2 py-0.5 text-2xs font-medium text-sev-warn"
        title="Mock data mode (VITE_DATA_MODE is not set to live): every incident, metric and approval here is bundled sample data."
      >
        <span className="h-1.5 w-1.5 rounded-full bg-current" aria-hidden />
        {compact ? "Mock" : "Mock data"}
      </span>
    );
  }
  const down = failing > 0;
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-2xs font-medium ${
        down ? "border-sev-crit/35 bg-sev-crit/10 text-sev-crit" : "border-sev-ok/35 bg-sev-ok/10 text-sev-ok"
      }`}
      title={down ? "Live mode: some data sources are failing." : "Live mode: reading from the IntelliOps backend."}
    >
      <span className={`h-1.5 w-1.5 rounded-full bg-current ${down ? "" : "animate-beat"}`} aria-hidden />
      {down ? `Live · ${failing} down` : "Live"}
    </span>
  );
}

/* ---------------------------------------------------------------------------
   Empty / loading / error states.
--------------------------------------------------------------------------- */
export function EmptyState({
  title,
  children,
  icon,
  className = "",
}: {
  title: string;
  children?: ReactNode;
  icon?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`flex flex-col items-center justify-center rounded-lg border border-dashed border-line-strong px-6 py-12 text-center ${className}`}
    >
      {icon && <span className="mb-3 text-ink-3">{icon}</span>}
      <p className="text-sm font-medium text-ink">{title}</p>
      {children && <p className="mt-1 max-w-[52ch] text-[13px] leading-relaxed text-ink-3">{children}</p>}
    </div>
  );
}

export function ErrorState({
  title = "Could not load data",
  detail,
  className = "",
}: {
  title?: string;
  detail?: string | null;
  className?: string;
}) {
  return (
    <div role="alert" className={`rounded-lg border border-sev-crit/30 bg-sev-crit/[0.07] p-4 ${className}`}>
      <div className="flex items-center gap-2 text-sm font-medium text-sev-crit">
        <WarningCircle size={16} weight="fill" aria-hidden />
        {title}
      </div>
      <p className="mt-1 text-[13px] text-ink-2">
        The request failed. The console keeps retrying every few seconds; what is shown may be stale.
      </p>
      {detail && <p className="mt-1.5 break-words font-mono text-2xs text-ink-3">{detail}</p>}
    </div>
  );
}

/** Placeholder block. Shimmer is the existing `sweep` keyframe; the global
 *  reduced-motion rule collapses it to a static block. */
export function Skeleton({ className = "" }: { className?: string }) {
  return (
    <div className={`relative overflow-hidden rounded-md bg-surface-2 ${className}`} aria-hidden>
      <div className="absolute inset-0 animate-sweep bg-gradient-to-r from-transparent via-surface-3/60 to-transparent" />
    </div>
  );
}
