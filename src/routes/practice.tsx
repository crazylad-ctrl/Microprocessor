import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { CheckCircle2, Code2, Copy, Eye, EyeOff, Lightbulb, Play, RotateCcw, Send, Wrench } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CodeEditor } from "@/components/CodeEditor";
import { PageHeader, Panel, Tag } from "@/components/LabUi";
import { PROGRAMMING_CHALLENGES } from "@/data/practice";
import { evaluateChallenge, type EvaluationResult } from "@/lib/assessment";
import { useMicroLabStore } from "@/store/microlabStore";
import { cn } from "@/lib/utils";

const DRAFT_STORAGE_KEY = "microlab_practice_drafts_v1";

function loadDrafts(): Record<string, string> {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(DRAFT_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as Record<string, string>) : {};
  } catch {
    return {};
  }
}

function saveDrafts(drafts: Record<string, string>) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(drafts));
  } catch {
    // ignore storage errors
  }
}

export const Route = createFileRoute("/practice")({
  head: () => ({
    meta: [
      { title: "Assembly Programming Practice · MicroLab" },
      { name: "description", content: "Solve 8085 and 8086 challenges evaluated against actual CPU registers, memory and terminal state." },
      { property: "og:title", content: "Auto-graded Assembly Programming Practice" },
      { property: "og:description", content: "Real emulator test cases for Intel 8085 and 8086 programming challenges." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Practice,
});

function Practice() {
  const { state, update, markChallengeSolved, recordExecution } = useMicroLabStore();
  const navigate = useNavigate();
  const [drafts, setDrafts] = useState<Record<string, string>>(() => loadDrafts());
  const [selectedId, setSelectedId] = useState(PROGRAMMING_CHALLENGES[0]!.id);
  const challenge = PROGRAMMING_CHALLENGES.find((c) => c.id === selectedId) ?? PROGRAMMING_CHALLENGES[0]!;
  const code = drafts[challenge.id] ?? challenge.starter;
  const [processorFilter, setProcessorFilter] = useState("All");
  const [learningMode, setLearningMode] = useState(true);
  const [showHint, setShowHint] = useState(false);
  const [showSolution, setShowSolution] = useState(false);
  const [copiedSolution, setCopiedSolution] = useState(false);
  const [result, setResult] = useState<EvaluationResult | null>(null);

  const filtered = PROGRAMMING_CHALLENGES.filter((c) => processorFilter === "All" || c.processor === processorFilter);

  const setCodeForCurrent = (nextCode: string) => {
    setDrafts((prev) => {
      const updated = { ...prev, [challenge.id]: nextCode };
      saveDrafts(updated);
      return updated;
    });
    setResult(null);
  };

  const select = (id: string) => {
    setSelectedId(id);
    setResult(null);
    setShowHint(false);
    setShowSolution(false);
    setCopiedSolution(false);
  };

  const changeFilter = (proc: string) => {
    setProcessorFilter(proc);
    const nextList = PROGRAMMING_CHALLENGES.filter((c) => proc === "All" || c.processor === proc);
    if (nextList.length > 0 && !nextList.some((c) => c.id === selectedId)) {
      select(nextList[0]!.id);
    }
  };

  const resetStarter = () => {
    setDrafts((prev) => {
      const next = { ...prev };
      delete next[challenge.id];
      saveDrafts(next);
      return next;
    });
    setResult(null);
  };

  const copyReferenceSolution = () => {
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      void navigator.clipboard.writeText(challenge.solution);
      setCopiedSolution(true);
      window.setTimeout(() => setCopiedSolution(false), 1500);
    }
  };

  const submit = () => {
    const evaluated = evaluateChallenge(challenge, code);
    setResult(evaluated);
    recordExecution(challenge.processor);
    if (evaluated.passed) markChallengeSolved(challenge.id);
  };

  const debug = () => {
    update((s) =>
      challenge.processor === "8085"
        ? { ...s, activeEditor8085: code }
        : { ...s, activeEditor8086: code }
    );
    navigate({ to: challenge.processor === "8085" ? "/simulator-8085" : "/simulator-8086" });
  };

  return (
    <div className="p-4 md:p-6 lg:p-8">
      <PageHeader
        eyebrow="Programming practice · actual CPU-state grading"
        title="Assembly Challenge Workbench"
        description="Write a solution, run hidden-state-inspired test cases against the emulator, inspect failures, then open the same code in the visual debugger."
        actions={
          <div className="flex rounded-md border bg-card p-0.5">
            <Button
              size="sm"
              variant={learningMode ? "default" : "ghost"}
              className={cn(!learningMode && "text-muted-foreground hover:text-foreground")}
              onClick={() => setLearningMode(true)}
            >
              Learning mode
            </Button>
            <Button
              size="sm"
              variant={!learningMode ? "default" : "ghost"}
              className={cn(learningMode && "text-muted-foreground hover:text-foreground")}
              onClick={() => {
                setLearningMode(false);
                setShowHint(false);
                setShowSolution(false);
              }}
            >
              Challenge mode
            </Button>
          </div>
        }
      />

      <div className="grid gap-6 xl:grid-cols-[300px_1fr]">
        <Panel
          title="Challenge library"
          subtitle={`${state.solvedChallenges.length}/${PROGRAMMING_CHALLENGES.length} solved`}
          action={<Code2 className="size-4 text-primary" />}
          flush
        >
          <div className="flex gap-1 border-b p-2">
            {["All", "8085", "8086"].map((p) => (
              <Button
                key={p}
                size="sm"
                variant={processorFilter === p ? "secondary" : "ghost"}
                onClick={() => changeFilter(p)}
              >
                {p}
              </Button>
            ))}
          </div>
          <div className="p-2">
            {filtered.map((c) => (
              <button
                key={c.id}
                onClick={() => select(c.id)}
                className={cn(
                  "mb-2 w-full rounded-md border p-3 text-left",
                  c.id === selectedId ? "border-primary/40 bg-primary/5" : "hover:bg-accent"
                )}
              >
                <div className="flex items-center justify-between gap-2">
                  <Tag tone={c.processor === "8085" ? "cyan" : "green"}>{c.processor}</Tag>
                  {state.solvedChallenges.includes(c.id) && (
                    <CheckCircle2 className="size-4 text-signal-emerald" />
                  )}
                </div>
                <p className="mt-2 text-xs font-medium">{c.title}</p>
                <p className="mt-1 text-[10px] text-muted-foreground">
                  {c.difficulty} · {c.category}
                </p>
              </button>
            ))}
          </div>
        </Panel>

        <div className="space-y-6">
          <Panel
            title={challenge.title}
            subtitle={`${challenge.processor} · ${challenge.difficulty} · ${challenge.category}`}
            action={
              <Tag tone="cyan">
                {challenge.testCases.length} {challenge.testCases.length === 1 ? "test case" : "test cases"}
              </Tag>
            }
          >
            <p className="text-sm leading-6">{challenge.statement}</p>
            <div className="mt-4 grid gap-3 md:grid-cols-2">
              <div className="rounded border p-3">
                <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Learning objective</p>
                <p className="mt-1 text-xs">{challenge.objective}</p>
              </div>
              <div className="rounded border p-3">
                <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Example</p>
                <p className="mt-1 font-mono text-xs text-primary">{challenge.example}</p>
              </div>
              <div className="rounded border p-3">
                <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Input</p>
                <p className="mt-1 text-xs">{challenge.input}</p>
              </div>
              <div className="rounded border p-3">
                <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Expected output</p>
                <p className="mt-1 text-xs">{challenge.output}</p>
              </div>
            </div>
            <p className="mt-3 text-[11px] text-muted-foreground">Constraints: {challenge.constraints}</p>
          </Panel>

          <Panel
            title="Your solution"
            subtitle="Evaluation executes your actual source; drafts are saved automatically"
          >
            <CodeEditor value={code} onChange={setCodeForCurrent} className="h-80" />
            <div className="mt-3 flex flex-wrap gap-2">
              <Button onClick={submit}>
                <Send />
                Run tests &amp; submit
              </Button>
              <Button variant="outline" onClick={debug}>
                <Wrench />
                Run in visual debugger
              </Button>
              <Button variant="outline" onClick={resetStarter}>
                <RotateCcw />
                Reset code
              </Button>
              {learningMode && (
                <>
                  <Button variant="ghost" onClick={() => setShowHint((v) => !v)}>
                    <Lightbulb />
                    {showHint ? "Hide hint" : "Show hint"}
                  </Button>
                  <Button variant="ghost" onClick={() => setShowSolution((v) => !v)}>
                    {showSolution ? <EyeOff /> : <Eye />}
                    {showSolution ? "Hide solution" : "Reveal solution"}
                  </Button>
                </>
              )}
            </div>

            {showHint && (
              <p className="mt-3 rounded border border-signal-amber/30 bg-signal-amber/5 p-3 text-xs text-signal-amber">
                Hint: {challenge.hint}
              </p>
            )}

            {showSolution && (
              <div className="mt-3 rounded-md border bg-muted/30 p-3">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <p className="text-xs text-muted-foreground">
                    Reference solution (read-only) — reveal only after attempting the problem.
                  </p>
                  <Button size="sm" variant="outline" onClick={copyReferenceSolution}>
                    <Copy className="size-3.5" />
                    {copiedSolution ? "Copied" : "Copy"}
                  </Button>
                </div>
                <pre
                  aria-label="Reference solution"
                  className="max-h-56 overflow-auto rounded border bg-background p-3 font-mono text-xs leading-6 text-foreground"
                >
                  {challenge.solution}
                </pre>
              </div>
            )}
          </Panel>

          {result && (
            <Panel
              title={result.passed ? "All tests passed" : "Evaluation feedback"}
              subtitle={result.message}
              action={result.passed ? <CheckCircle2 className="size-5 text-signal-emerald" /> : undefined}
            >
              <div className="space-y-2">
                {result.results.map((r) => (
                  <div
                    key={r.name}
                    className={cn(
                      "rounded border p-3",
                      r.passed
                        ? "border-signal-emerald/30 bg-signal-emerald/5"
                        : "border-destructive/30 bg-destructive/5"
                    )}
                  >
                    <p
                      className={cn(
                        "flex items-center gap-2 text-xs font-medium",
                        r.passed ? "text-signal-emerald" : "text-destructive"
                      )}
                    >
                      {r.passed ? <CheckCircle2 className="size-4" /> : <Play className="size-3" />}
                      {r.name}
                    </p>
                    <p className="mt-1 font-mono text-[10px] leading-5 text-muted-foreground">{r.detail}</p>
                  </div>
                ))}
              </div>
            </Panel>
          )}
        </div>
      </div>
    </div>
  );
}
