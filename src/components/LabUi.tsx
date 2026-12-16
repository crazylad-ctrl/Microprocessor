import type { ReactNode } from "react";
import { ArrowRight, Binary } from "lucide-react";
import { Link } from "@tanstack/react-router";
import { cn } from "@/lib/utils";
import type { NumberFormat } from "@/store/microlabStore";

export function PageHeader({ eyebrow, title, description, actions }: { eyebrow: string; title: string; description: string; actions?: ReactNode }) {
  return <div className="mb-6 flex flex-col justify-between gap-4 md:flex-row md:items-end">
    <div><p className="mb-2 font-mono text-[10px] uppercase tracking-[0.2em] text-primary">{eyebrow}</p><h1 className="text-2xl font-semibold tracking-tight md:text-3xl">{title}</h1><p className="mt-2 max-w-3xl text-sm leading-6 text-muted-foreground">{description}</p></div>
    {actions && <div className="flex shrink-0 flex-wrap gap-2">{actions}</div>}
  </div>;
}

export function Panel({ title, subtitle, action, children, className, flush = false }: { title?: string; subtitle?: string; action?: ReactNode; children: ReactNode; className?: string; flush?: boolean }) {
  return <section className={cn("min-w-0 overflow-hidden rounded-lg border bg-card shadow-sm", className)}>
    {(title || action) && <div className="flex min-h-12 flex-wrap items-center gap-2 border-b px-3 py-2.5 sm:gap-3 sm:px-4 sm:py-3"><div className="min-w-0 flex-1"><h2 className="text-sm font-medium">{title}</h2>{subtitle && <p className="mt-0.5 text-xs text-muted-foreground">{subtitle}</p>}</div>{action && <div className="ml-auto flex flex-wrap items-center gap-2">{action}</div>}</div>}
    <div className={cn(!flush && "p-3 sm:p-4")}>{children}</div>
  </section>;
}

export function StatCard({ label, value, detail, icon: Icon, progress }: { label: string; value: string; detail?: string; icon: typeof Binary; progress?: number }) {
  return <div className="rounded-lg border bg-card p-4"><div className="flex items-center justify-between"><p className="text-xs text-muted-foreground">{label}</p><Icon className="size-4 text-primary" /></div><p className="mt-3 font-mono text-2xl font-medium tracking-tight">{value}</p>{detail && <p className="mt-1 text-[11px] text-muted-foreground">{detail}</p>}{progress !== undefined && <Meter value={progress} className="mt-3" />}</div>;
}

export function Meter({ value, className, tone = "primary" }: { value: number; className?: string; tone?: "primary" | "emerald" | "amber" }) {
  return <div className={cn("h-1.5 overflow-hidden rounded-full bg-muted", className)} role="progressbar" aria-valuenow={Math.round(value)} aria-valuemin={0} aria-valuemax={100}><div className={cn("h-full rounded-full transition-[width] duration-500", tone === "primary" && "bg-primary", tone === "emerald" && "bg-signal-emerald", tone === "amber" && "bg-signal-amber")} style={{ width: `${Math.max(0, Math.min(100, value))}%` }} /></div>;
}

export function Tag({ children, tone = "default" }: { children: ReactNode; tone?: "default" | "cyan" | "green" | "amber" | "rose" }) {
  return <span className={cn("inline-flex items-center rounded border px-2 py-0.5 font-mono text-[10px] uppercase tracking-wide", tone === "default" && "border-border bg-muted text-muted-foreground", tone === "cyan" && "border-signal-cyan/30 bg-signal-cyan/10 text-signal-cyan", tone === "green" && "border-signal-emerald/30 bg-signal-emerald/10 text-signal-emerald", tone === "amber" && "border-signal-amber/30 bg-signal-amber/10 text-signal-amber", tone === "rose" && "border-signal-rose/30 bg-signal-rose/10 text-signal-rose")}>{children}</span>;
}

export type ModulePath = "/" | "/learn" | "/simulator-8085" | "/dyna85" | "/code-lab" | "/simulator-8086" | "/architecture" | "/timing" | "/interfacing" | "/interrupts" | "/hardware" | "/practice" | "/labs" | "/assignments" | "/exams" | "/reference" | "/past-questions" | "/past-solutions" | "/helping-materials" | "/contribute" | "/pomodoro" | "/focus-audio" | "/lectures" | "/ai-tutor" | "/projects" | "/progress" | "/settings";

export function QuickLink({ to, title, detail, icon: Icon }: { to: ModulePath; title: string; detail: string; icon: typeof Binary }) {
  return <Link to={to} className="group flex items-center gap-3 rounded-lg border bg-card p-4 transition-colors hover:border-primary/40 hover:bg-accent/40"><span className="grid size-9 shrink-0 place-items-center rounded-md bg-primary/10 text-primary"><Icon className="size-4" /></span><span className="min-w-0"><span className="block text-sm font-medium">{title}</span><span className="mt-0.5 block truncate text-xs text-muted-foreground">{detail}</span></span><ArrowRight className="ml-auto size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-primary" /></Link>;
}

export function formatNumber(value: number, bits: 8 | 16 | 20, format: NumberFormat) {
  const masked = value & (bits === 20 ? 0xfffff : bits === 16 ? 0xffff : 0xff);
  if (format === "dec") return masked.toString(10);
  if (format === "bin") return `${masked.toString(2).padStart(bits, "0")}B`;
  return `${masked.toString(16).toUpperCase().padStart(bits / 4, "0")}H`;
}

export function BitRow({ value, bits = 8 }: { value: number; bits?: 8 | 16 }) {
  return <div className="flex gap-1 overflow-x-auto pb-1">{Array.from({ length: bits }, (_, i) => bits - 1 - i).map((bit) => <span key={bit} className={cn("grid h-6 min-w-5 flex-1 place-items-center rounded border font-mono text-[10px]", (value & (1 << bit)) !== 0 ? "border-primary/40 bg-primary/15 text-primary" : "bg-muted text-muted-foreground")}>{(value >> bit) & 1}</span>)}</div>;
}
