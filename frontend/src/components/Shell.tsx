import type { JSX } from "react";
import { useEffect, useState } from "react";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import { Circuitry, List, ListChecks, SquaresFour, ShieldCheck, Waveform } from "@phosphor-icons/react";
import { fluid, DataModeBadge } from "./primitives";
import { IS_LIVE } from "../data/mode";
import { ThemeToggle } from "./ThemeToggle";
import { ToastHost } from "../hooks/useToast";
import { PAGE_LINKS } from "./PageBar";
import { onConnectionHealth } from "../hooks/useLiveData";
import { WarningCircle } from "@phosphor-icons/react";

export type View = "overview" | "incidents" | "governance" | "agent-activity" | "settings";

const tabs: { id: View; label: string; icon: JSX.Element }[] = [
  { id: "overview", label: "Overview", icon: <SquaresFour size={17} weight="light" /> },
  { id: "incidents", label: "Incidents", icon: <Waveform size={17} weight="light" /> },
  { id: "governance", label: "Governance", icon: <ShieldCheck size={17} weight="light" /> },
  { id: "agent-activity", label: "Agent activity", icon: <ListChecks size={17} weight="light" /> },
  { id: "settings", label: "Settings", icon: <Circuitry size={17} weight="light" /> },
];

export function Shell({
  view,
  onView,
  children,
}: {
  view: View;
  onView: (v: View) => void;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const reduce = useReducedMotion();
  // Escape closes the mobile menu; a keyboard user otherwise has no way out
  // short of tabbing back to the toggle.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);
  // A backend that has fallen over used to look exactly like a healthy, quiet
  // fleet: zeros everywhere and a "streaming" badge. Say it out loud instead.
  const [failing, setFailing] = useState(0);
  useEffect(() => onConnectionHealth(setFailing), []);

  return (
    <div className="relative min-h-[100dvh] lg:pl-60">
      <a href="#main" className="skip-link" onClick={(e) => { e.preventDefault(); document.getElementById("main")?.focus(); }}>
        Skip to content
      </a>
      {/* Top bar. Was a floating translucent pill left over from the light
          theme: it rendered as a white lozenge sitting ON TOP of the first row
          of content. A full-width bar with a single hairline under it is both
          the correct dark-UI idiom and out of the content's way. */}
      {!IS_LIVE && (
        <div
          role="note"
          className="flex flex-wrap items-center justify-center gap-x-3 gap-y-0.5 border-b border-sev-warn/25 bg-ground-raised px-4 py-1.5 text-[13px] text-ink-2"
        >
          <span className="hidden lg:inline-flex"><DataModeBadge /></span>
          <span>
            <strong className="font-medium text-sev-warn lg:hidden">Mock data. </strong>Sample incidents, no backend connected. Approve and reject only change this browser tab.
          </span>
        </div>
      )}
      <div className="sticky top-0 z-40">
      <AnimatePresence>
        {failing > 0 && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            role="alert"
            className="flex items-center justify-center gap-2 overflow-hidden border-b border-sev-crit/25 bg-sev-crit/[0.10] px-4 py-2 text-sm text-sev-crit backdrop-blur-xl"
          >
            <WarningCircle size={15} weight="fill" />
            <span>
              Can't reach the backend — {failing} data source{failing > 1 ? "s" : ""} failing. What
              you see below may be stale.
            </span>
          </motion.div>
        )}
      </AnimatePresence>
      {/* phones and narrow windows: brand and menu button */}
      <header className="flex h-14 items-center gap-3 border-b border-line bg-ground-raised px-4 lg:hidden">
        <span className="text-[15px] font-semibold text-ink">IntelliOps</span>
        <DataModeBadge failing={failing} compact />
        <button
          onClick={() => setOpen((o) => !o)}
          className="ml-auto flex h-9 w-9 items-center justify-center rounded-md border border-line-strong"
          aria-label={open ? "Close menu" : "Open menu"}
          aria-expanded={open}
          aria-controls="mobile-menu"
        >
          <List size={18} />
        </button>
      </header>
      </div>

      <aside className="fixed inset-y-0 left-0 z-40 hidden w-60 flex-col border-r border-line bg-ground-raised lg:flex">
        <div className="border-b border-line px-5 py-4">
          <p className="text-[17px] font-semibold tracking-tight text-ink">IntelliOps</p>
          <p className="text-xs text-ink-3">Incident operations</p>
        </div>
        <nav aria-label="Views" className="flex flex-col gap-0.5 p-3">
          {tabs.map((t) => (
            <button
              key={t.id}
              onClick={() => onView(t.id)}
              aria-current={view === t.id ? "page" : undefined}
              className={`flex items-center gap-3 rounded-md px-3 py-2 text-left text-sm transition-colors ${
                view === t.id ? "bg-signal/10 font-medium text-signal" : "text-ink-2 hover:bg-surface-2 hover:text-ink"
              }`}
            >
              {t.icon}
              {t.label}
            </button>
          ))}
        </nav>
        <nav aria-label="More pages" className="mt-2 flex flex-col gap-0.5 border-t border-line p-3">
          {PAGE_LINKS.map((p) => (
            <a key={p.id} href={`#/${p.id}`} className="rounded-md px-3 py-1.5 text-[13px] text-ink-3 hover:bg-surface-2 hover:text-ink">
              {p.label}
            </a>
          ))}
        </nav>
        <div className="mt-auto flex items-center justify-between gap-3 border-t border-line px-4 py-3">
          <DataModeBadge failing={failing} />
          <ThemeToggle />
        </div>
      </aside>

      {/* mobile overlay menu — staggered mask reveal */}
      <AnimatePresence>
        {open && (
          <motion.div
            id="mobile-menu"
            role="dialog"
            aria-label="Navigation"
            className="fixed inset-0 z-30 flex flex-col items-center justify-center gap-2 bg-ground pt-14 lg:hidden"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            {tabs.map((t, i) => (
              <motion.button
                key={t.id}
                onClick={() => {
                  onView(t.id);
                  setOpen(false);
                }}
                initial={{ opacity: 0, y: 24 }}
                animate={{ opacity: 1, y: 0 }}
                transition={reduce ? { duration: 0 } : { delay: 0.05 + i * 0.04, duration: 0.35, ease: fluid }}
                aria-current={view === t.id ? "page" : undefined}
                className={`flex items-center gap-3 rounded-full px-6 py-3 text-2xl font-medium tracking-tight ${
                  view === t.id ? "text-signal" : "text-ink"
                }`}
              >
                {t.icon}
                {t.label}
              </motion.button>
            ))}
            <div className="mt-6"><ThemeToggle /></div>
            <nav aria-label="More pages" className="mt-4 flex flex-wrap justify-center gap-x-5 gap-y-2 px-6 text-sm">
              {PAGE_LINKS.map((p) => (
                <a key={p.id} href={`#/${p.id}`} onClick={() => setOpen(false)} className="text-ink-3 hover:text-ink">
                  {p.label}
                </a>
              ))}
            </nav>
          </motion.div>
        )}
      </AnimatePresence>

      {/* view content */}
      <main id="main" tabIndex={-1} className="relative outline-none z-10 mx-auto w-full max-w-6xl px-4 pb-16 pt-6 sm:px-6">{children}</main>
      <ToastHost />
    </div>
  );
}
