import { Code2 } from "lucide-react";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import {
  Activity, Award, BookOpen, Box, BrainCircuit, ChevronLeft, CircuitBoard, Clock,
  Cpu, FileCode2, FileText, FlaskConical, FolderCode, Gauge, GraduationCap, Keyboard,
  Headphones, Library, Menu, Moon, Network, PanelRightOpen, Search, Settings, Sparkles, Sun, Timer, Upload, X, Zap,
  type LucideIcon,
} from "lucide-react";
import type { ModulePath } from "@/components/LabUi";
import type { ComponentProps as __ComponentProps } from "react";
import { VideoSidePanel, VideoSidePanelTrigger } from "@/components/VideoSidePanel";
import { AiTutorPanel, AiTutorPanelProvider, AiTutorPanelTrigger } from "@/components/AiTutorPanel";
import { StudyAudioDock } from "@/components/StudyAudioDock";
import { PomodoroDock } from "@/components/PomodoroDock";
import { Toaster } from "@/components/ui/sonner";
import { useMicroLabStore } from "@/store/microlabStore";
import { cn } from "@/lib/utils";

const NAV_HEX: Record<string, string> = {
  "/": "00H",
  "/learn": "01H",
  "/simulator-8085": "85H",
  "/dyna85": "D85",
  "/code-lab": "ASM",
  "/simulator-8086": "86H",
  "/architecture": "CPU",
  "/timing": "CLK",
  "/interfacing": "MEM",
  "/interrupts": "INT",
  "/hardware": "I/O",
  "/practice": "ASM",
  "/labs": "LAB",
  "/assignments": "HW",
  "/exams": "EXM",
  "/pomodoro": "TMR",
  "/focus-audio": "AUD",
  "/lectures": "VID",
  "/ai-tutor": "AI",
  "/past-questions": "PYQ",
  "/past-solutions": "SOL",
  "/reference": "REF",
  "/helping-materials": "DOC",
  "/contribute": "ADD",
  "/projects": "PRJ",
  "/progress": "STS",
  "/settings": "CFG",
};

const NAV: Array<{ section: string; items: Array<{ to: ModulePath; label: string; icon: LucideIcon }> }> = [
  { section: "Workspace", items: [
    { to: "/", label: "Dashboard", icon: Gauge },
    { to: "/learn", label: "Learn", icon: BookOpen },
  ]},
  { section: "Simulation", items: [
    { to: "/simulator-8085", label: "8085 Simulator", icon: Cpu },
      { to: "/dyna85", label: "DYNA-85 Trainer Kit", icon: Cpu },
      { to: "/code-lab", label: "8085 Code Practice Lab", icon: Code2 },
    { to: "/simulator-8086", label: "8086 Simulator", icon: BrainCircuit },
    { to: "/architecture", label: "Architecture Explorer", icon: Box },
    { to: "/timing", label: "Timing Diagram Studio", icon: Activity },
    { to: "/interfacing", label: "Memory & I/O Laboratory", icon: CircuitBoard },
    { to: "/interrupts", label: "Interrupt Laboratory", icon: Zap },
    { to: "/hardware", label: "Virtual Hardware", icon: Network },
  ]},
  { section: "Coursework", items: [
    { to: "/practice", label: "Programming Practice", icon: Keyboard },
    { to: "/labs", label: "Practical Laboratory", icon: FlaskConical },
    { to: "/assignments", label: "Assignments", icon: FileCode2 },
    { to: "/exams", label: "Quizzes & Exams", icon: GraduationCap },
  ]},
  { section: "Study Tools", items: [
    { to: "/pomodoro", label: "Pomodoro", icon: Timer },
    { to: "/focus-audio", label: "Focus Audio", icon: Headphones },
    { to: "/lectures", label: "Lectures", icon: PanelRightOpen },
    { to: "/ai-tutor", label: "AI Tutor", icon: Sparkles },
  ]},
  { section: "Past Papers", items: [
    { to: "/past-questions", label: "Past Year Questions", icon: FileText },
    { to: "/past-solutions", label: "Past Year Solutions", icon: Clock },
  ]},
  { section: "Library", items: [
    { to: "/reference", label: "Reference Library", icon: Library },
    { to: "/helping-materials", label: "Helping Materials", icon: FileText },
    { to: "/contribute", label: "Contribute Resources", icon: Upload },
    { to: "/projects", label: "My Projects", icon: FolderCode },
    { to: "/progress", label: "Progress & Analytics", icon: Award },
    { to: "/settings", label: "Settings", icon: Settings },
  ]},
];

function __AppShellContent({ children }: { children: ReactNode }) {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const { state, update } = useMicroLabStore();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [query, setQuery] = useState("");
  const allItems = useMemo(() => NAV.flatMap((g) => g.items), []);
  const results = allItems.filter((item) => item.label.toLowerCase().includes(query.toLowerCase()));

  useEffect(() => setMobileOpen(false), [pathname]);

  const sidebar = (
    <aside className={cn(
      "fixed inset-y-0 left-0 z-50 flex max-w-[85vw] flex-col border-r border-sidebar-border bg-sidebar text-sidebar-foreground transition-[width,transform] duration-200",
      collapsed ? "w-16" : "w-64",
      mobileOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0",
    )}>
      <div className="flex h-16 shrink-0 items-center gap-3 border-b border-sidebar-border px-4">
        <Link to="/" className="flex min-w-0 items-center gap-3" aria-label="MicroLab dashboard">
          <span className="grid size-8 shrink-0 place-items-center rounded-md bg-primary text-primary-foreground shadow-[0_0_20px_color-mix(in_oklab,var(--primary)_25%,transparent)]"><CircuitBoard className="size-5" /></span>
          {!collapsed && <span className="min-w-0"><span className="block text-base font-semibold tracking-tight">MicroLab</span><span className="block truncate font-mono text-[9px] uppercase tracking-[0.18em] text-muted-foreground">8085 / 8086</span></span>}
        </Link>
        <button onClick={() => setMobileOpen(false)} className="ml-auto rounded-md p-2 hover:bg-sidebar-accent lg:hidden" aria-label="Close navigation"><X className="size-4" /></button>
      </div>
      <nav className="flex-1 overflow-y-auto px-2 py-3" aria-label="Main navigation">
        {NAV.map((group) => (
          <div key={group.section} className="mb-3">
            {!collapsed && <p className="mb-1 px-3 font-mono text-[9px] uppercase tracking-[0.18em] text-muted-foreground">{group.section}</p>}
            {group.items.map((item) => {
              const active = item.to === "/" ? pathname === "/" : pathname.startsWith(item.to);
              return <Link key={item.to} to={item.to} title={collapsed ? item.label : undefined} className={cn(
                "mb-0.5 flex h-9 items-center gap-3 rounded-md px-3 text-[13px] transition-colors",
                active ? "border-l-2 border-primary bg-sidebar-accent text-primary" : "text-muted-foreground hover:bg-sidebar-accent/70 hover:text-sidebar-foreground",
                collapsed && "justify-center px-0",
              )}><item.icon className={cn("size-4 shrink-0", active && "text-primary")} />{!collapsed && <span className="truncate">{item.label}</span>}{active && !collapsed && <span className="ml-auto border-l border-primary/30 pl-2 font-mono text-[9px] font-semibold tracking-[0.16em] text-primary/85">{NAV_HEX[item.to] ?? "→"}</span>}</Link>;
            })}
            {group.section === "Study Tools" && (
              <button
                type="button"
                onClick={() => update((s) => ({ ...s, theme: s.theme === "dark" ? "light" : "dark" }))}
                title={collapsed ? (state.theme === "dark" ? "Light Theme" : "Dark Theme") : undefined}
                aria-label="Toggle color theme"
                className={cn(
                  "mb-0.5 flex h-9 w-full items-center gap-3 rounded-md px-3 text-[13px] text-muted-foreground transition-colors hover:bg-sidebar-accent/70 hover:text-sidebar-foreground",
                  collapsed && "justify-center px-0",
                )}
              >
                {state.theme === "dark" ? <Sun className="size-4 shrink-0" /> : <Moon className="size-4 shrink-0" />}
                {!collapsed && <span className="truncate">{state.theme === "dark" ? "Light Theme" : "Dark Theme"}</span>}
              </button>
            )}
          </div>
        ))}
      </nav>
      <div className="border-t border-sidebar-border p-2">
        <button onClick={() => setCollapsed((v) => !v)} className="hidden h-9 w-full items-center justify-center gap-2 rounded-md text-xs text-muted-foreground hover:bg-sidebar-accent lg:flex" aria-label={collapsed ? "Expand navigation" : "Collapse navigation"}><ChevronLeft className={cn("size-4 transition-transform", collapsed && "rotate-180")} />{!collapsed && "Collapse"}</button>
        {!collapsed && (
          <div className="px-2 pb-1 pt-2 text-center font-mono text-[9px] leading-relaxed text-muted-foreground">
            <p>ENEX 201 · LOCAL WORKSPACE</p>
            <p className="mt-0.5 tracking-[0.12em] text-foreground/75">© Made by Ujjwal Subedi</p>
          </div>
        )}
      </div>
    </aside>
  );

  return <div className="min-h-screen overflow-x-clip bg-background">
    {sidebar}
    {mobileOpen && <button aria-label="Close navigation overlay" onClick={() => setMobileOpen(false)} className="fixed inset-0 z-40 bg-background/80 backdrop-blur-sm lg:hidden" />}
    <div className={cn("min-h-screen transition-[padding] duration-200", collapsed ? "lg:pl-16" : "lg:pl-64")}>
      <header className="sticky top-0 z-30 flex h-14 items-center gap-2 border-b bg-background/90 px-3 backdrop-blur-xl sm:h-16 sm:gap-3 sm:px-4 md:px-6">
        <button onClick={() => setMobileOpen(true)} className="shrink-0 rounded-md p-2 hover:bg-accent lg:hidden" aria-label="Open navigation"><Menu className="size-5" /></button>
        <div className="relative min-w-0 flex-1 max-w-md">
          <Search className="pointer-events-none absolute left-3 top-2.5 size-4 text-muted-foreground" />
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Find a laboratory or tool…" aria-label="Search modules" className="h-9 w-full rounded-md border bg-card pl-9 pr-3 text-sm outline-none placeholder:text-muted-foreground focus:ring-1 focus:ring-ring" />
          {query && <div className="absolute left-0 right-0 top-11 z-50 max-h-[60vh] overflow-y-auto rounded-lg border bg-popover p-1 shadow-xl">{results.length ? results.map((r) => <Link key={r.to} to={r.to} onClick={() => setQuery("")} className="flex items-center gap-2 rounded-md px-3 py-2 text-sm hover:bg-accent"><r.icon className="size-4 text-primary" />{r.label}</Link>) : <p className="p-3 text-sm text-muted-foreground">No matching module</p>}</div>}
        </div>
        <div className="ml-auto hidden items-center gap-2 rounded-md border bg-card px-3 py-1.5 font-mono text-[10px] text-muted-foreground md:flex"><span className="size-1.5 rounded-full bg-signal-emerald animate-signal-pulse" />LOCAL ENGINE ONLINE</div>
        <div className="hidden sm:flex items-center gap-2">
          <PomodoroDock />
          <StudyAudioDock />
          <VideoSidePanelTrigger />
          <AiTutorPanelTrigger />
        </div>
        <button onClick={() => update((s) => ({ ...s, theme: s.theme === "dark" ? "light" : "dark" }))} className="grid size-9 shrink-0 place-items-center rounded-md border bg-card text-muted-foreground hover:text-foreground" aria-label="Toggle color theme">{state.theme === "dark" ? <Sun className="size-4" /> : <Moon className="size-4" />}</button>
      </header>
      <main className="min-w-0">{children}</main>
    </div>
    <VideoSidePanel />
      <AiTutorPanel />
    <Toaster position="bottom-right" />
  </div>;
}

export function AppShell(props: __ComponentProps<typeof __AppShellContent>) {
  return (
    <AiTutorPanelProvider>
      <__AppShellContent {...props} />
    </AiTutorPanelProvider>
  );
}
