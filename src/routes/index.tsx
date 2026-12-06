import { createFileRoute } from "@tanstack/react-router";
import { Activity, Award, BookOpen, Box, CheckCircle2, CircuitBoard, Clock3, Code2, Cpu, FlaskConical, FolderCode, GraduationCap, Play, Zap } from "lucide-react";
import { Link } from "@tanstack/react-router";
import { Meter, PageHeader, Panel, QuickLink, StatCard, Tag } from "@/components/LabUi";
import { useMicroLabStore } from "@/store/microlabStore";
import { ALL_SYLLABUS_TOPICS, ENEX_CURRICULUM } from "@/data/curriculum";
import { PRACTICAL_LABS } from "@/data/labs";

export const Route = createFileRoute("/")({
  head: () => ({ meta: [
    { title: "Dashboard · MicroLab 8085/8086" },
    { name: "description", content: "Your ENEX 201 microprocessor learning progress, projects, laboratories and simulator workspace." },
    { property: "og:title", content: "MicroLab 8085/8086 — Understand Every Instruction" },
    { property: "og:description", content: "A complete virtual microprocessor laboratory for ENEX 201." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" },
  ] }),
  component: Dashboard,
});

function Dashboard() {
  const { state } = useMicroLabStore();
  const syllabus = Math.round((state.completedLessons.length / ALL_SYLLABUS_TOPICS.length) * 100);
  const chapter2 = ENEX_CURRICULUM.find((c) => c.number === 2)?.topics ?? [];
  const chapter3 = ENEX_CURRICULUM.find((c) => c.number === 3)?.topics ?? [];
  const p8085 = Math.round(chapter2.filter((t) => state.completedLessons.includes(t.id)).length / chapter2.length * 100);
  const p8086 = Math.round(chapter3.filter((t) => state.completedLessons.includes(t.id)).length / chapter3.length * 100);
  const labProgress = Math.round(state.completedLabs.length / PRACTICAL_LABS.length * 100);
  const assignmentDone = state.assignments.filter((a) => a.status !== "pending").length;
  const recent = state.recentLessons.map((id) => ALL_SYLLABUS_TOPICS.find((t) => t.id === id)).filter(Boolean).slice(0, 4);
  const upcoming = ALL_SYLLABUS_TOPICS.filter((t) => !state.completedLessons.includes(t.id)).slice(0, 4);
  const examAttempts = state.quizAttempts.length;
  const average = examAttempts ? Math.round(state.quizAttempts.reduce((n, a) => n + a.score / a.total, 0) / examAttempts * 100) : 0;

  return <div className="p-4 md:p-6 lg:p-8">
    <PageHeader eyebrow="ENEX 201 · Microprocessors" title="Laboratory overview" description="Learn the theory, execute real assembly, inspect every state change, and master the microprocessor one instruction at a time." actions={<><Link to="/learn" className="inline-flex h-9 items-center gap-2 rounded-md border bg-card px-4 text-sm hover:bg-accent"><BookOpen className="size-4" />Continue learning</Link><Link to="/simulator-8085" className="inline-flex h-9 items-center gap-2 rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90"><Play className="size-4" />Launch 8085</Link></>} />

    <div className="mb-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      <StatCard label="Syllabus completion" value={`${syllabus}%`} detail={`${state.completedLessons.length} of ${ALL_SYLLABUS_TOPICS.length} lessons`} icon={BookOpen} progress={syllabus} />
      <StatCard label="Programs executed" value={state.programsExecuted.toString()} detail={`${state.executions8085} on 8085 · ${state.executions8086} on 8086`} icon={Activity} />
      <StatCard label="Practical laboratory" value={`${state.completedLabs.length}/12`} detail={`${labProgress}% experiments complete`} icon={FlaskConical} progress={labProgress} />
      <StatCard label="Learning streak" value={`${state.streakDays} day${state.streakDays === 1 ? "" : "s"}`} detail="Execute a program to stay active" icon={Zap} />
    </div>

    <div className="grid gap-6 xl:grid-cols-[1.55fr_1fr]">
      <div className="space-y-6">
        <Panel title="Quick launch" subtitle="Move from concept to execution">
          <div className="grid gap-3 sm:grid-cols-2">
            <QuickLink to="/simulator-8085" title="8085 Simulator" detail="Assemble, execute & reverse debug" icon={Cpu} />
            <QuickLink to="/simulator-8086" title="8086 Simulator" detail="BIU/EU, DOS & BIOS interrupts" icon={CircuitBoard} />
            <QuickLink to="/practice" title="Practice Assembly" detail="Auto-graded CPU-state challenges" icon={Code2} />
            <QuickLink to="/labs" title="Start a Lab Experiment" detail="12 prescribed practical sessions" icon={FlaskConical} />
            <QuickLink to="/architecture" title="Explore CPU Architecture" detail="Pins, buses & segment addressing" icon={Box} />
            <QuickLink to="/exams" title="Prepare for Examination" detail="Chapter quizzes & 60-mark mock" icon={GraduationCap} />
          </div>
        </Panel>
        <Panel title="Processor learning paths" subtitle="Progress is calculated from completed lessons">
          <div className="space-y-5">
            <div><div className="mb-2 flex items-center justify-between text-sm"><span className="flex items-center gap-2"><Cpu className="size-4 text-primary" />Intel 8085</span><span className="font-mono text-xs text-muted-foreground">{p8085}%</span></div><Meter value={p8085} /></div>
            <div><div className="mb-2 flex items-center justify-between text-sm"><span className="flex items-center gap-2"><CircuitBoard className="size-4 text-primary" />Intel 8086</span><span className="font-mono text-xs text-muted-foreground">{p8086}%</span></div><Meter value={p8086} /></div>
            <div className="grid grid-cols-3 gap-3 border-t pt-4 text-center"><div><p className="font-mono text-lg">{state.solvedChallenges.length}</p><p className="text-[11px] text-muted-foreground">Challenges solved</p></div><div><p className="font-mono text-lg">{assignmentDone}/{state.assignments.length}</p><p className="text-[11px] text-muted-foreground">Assignments</p></div><div><p className="font-mono text-lg">{examAttempts ? `${average}%` : "—"}</p><p className="text-[11px] text-muted-foreground">Exam average</p></div></div>
          </div>
        </Panel>
      </div>
      <div className="space-y-6">
        <Panel title="Continue where you left off" action={<Link to="/learn" className="text-xs text-primary">View syllabus</Link>}>
          {recent.length ? <div className="space-y-2">{recent.map((topic) => topic && <Link to="/learn" key={topic.id} className="flex items-center gap-3 rounded-md border p-3 hover:bg-accent/50"><Tag tone="cyan">{topic.code}</Tag><span className="min-w-0 flex-1 truncate text-sm">{topic.title}</span><Clock3 className="size-3.5 text-muted-foreground" /></Link>)}</div> : <div className="rounded-md border border-dashed p-5 text-center"><BookOpen className="mx-auto mb-2 size-5 text-muted-foreground" /><p className="text-sm">Your lesson history starts here.</p><Link to="/learn" className="mt-2 inline-block text-xs text-primary">Open Chapter 1 →</Link></div>}
        </Panel>
        <Panel title="Recommended next" subtitle="Next incomplete syllabus topics">
          <div className="space-y-3">{upcoming.map((topic) => <Link to="/learn" key={topic.id} className="flex gap-3 text-sm hover:text-primary"><span className="font-mono text-xs text-primary">{topic.code}</span><span className="flex-1">{topic.title}</span></Link>)}</div>
        </Panel>
        <Panel title="Recent projects" action={<FolderCode className="size-4 text-muted-foreground" />}>
          <div className="space-y-2">{state.projects.slice(0, 3).map((p) => <Link to="/projects" key={p.id} className="flex items-center gap-3 rounded-md p-2 hover:bg-accent/50"><span className="grid size-8 place-items-center rounded bg-muted"><Code2 className="size-4 text-primary" /></span><span className="min-w-0 flex-1"><span className="block truncate text-xs font-medium">{p.name}</span><span className="text-[10px] text-muted-foreground">{p.processor} · {p.folder}</span></span></Link>)}</div>
        </Panel>
        {state.quizAttempts.length > 0 && <Panel title="Latest assessment"><div className="flex items-center gap-3"><Award className="size-8 text-signal-amber" /><div><p className="text-sm">{state.quizAttempts[0]?.title}</p><p className="text-xs text-muted-foreground">Scored {state.quizAttempts[0]?.score}/{state.quizAttempts[0]?.total}</p></div><CheckCircle2 className="ml-auto size-5 text-signal-emerald" /></div></Panel>}
      </div>
    </div>
  </div>;
}
