import { useEffect, useMemo, useState } from "react";
import { BookOpen, CheckCircle2, ExternalLink, FileText, Shuffle, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Panel, Tag } from "@/components/LabUi";
import {
  IOE_CHAPTER_NOTES,
  IOE_HUB_URL,
  IOE_RANDOM_QUESTIONS,
  type IoeQuestion,
} from "@/data/ioeNotesBank";
import { cn } from "@/lib/utils";

function shuffleArray<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = arr[i]!;
    arr[i] = arr[j]!;
    arr[j] = tmp;
  }
  return arr;
}

export function IoeNotesQuizSection({ chapterNumber }: { chapterNumber: number }) {
  const notes = IOE_CHAPTER_NOTES[chapterNumber] ?? IOE_CHAPTER_NOTES[1]!;
  const [scope, setScope] = useState<"chapter" | "all">("chapter");
  const [batchSize, setBatchSize] = useState<5 | 10 | 15>(10);
  const [quiz, setQuiz] = useState<IoeQuestion[]>([]);
  const [answers, setAnswers] = useState<Record<string, number>>({});

  const pool = useMemo(() => {
    if (scope === "all") return IOE_RANDOM_QUESTIONS;
    const filtered = IOE_RANDOM_QUESTIONS.filter((q) => q.chapter === chapterNumber);
    return filtered.length > 0 ? filtered : IOE_RANDOM_QUESTIONS;
  }, [scope, chapterNumber]);

  const dealRandomQuiz = (sourcePool: IoeQuestion[], size: number) => {
    setQuiz(shuffleArray(sourcePool).slice(0, Math.min(size, sourcePool.length)));
    setAnswers({});
  };

  useEffect(() => {
    dealRandomQuiz(pool, batchSize);
  }, [pool, batchSize]);

  const answeredCount = Object.keys(answers).length;
  const correctCount = quiz.filter((q) => answers[q.id] === q.correctIndex).length;

  return (
    <div className="space-y-6">
      <Panel
        title={notes.title}
        subtitle={`Compiled by ${notes.author} · Ref: ${notes.reference}`}
        action={
          <div className="flex flex-wrap items-center gap-2">
            <a
              href={notes.pdfUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-md border border-border bg-background px-2.5 py-1.5 text-xs font-medium text-foreground hover:border-primary/40 hover:text-primary"
            >
              <FileText className="size-3.5 text-primary" />
              Open PDF
              <ExternalLink className="size-3" />
            </a>
            <a
              href={IOE_HUB_URL}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-md border border-border bg-background px-2.5 py-1.5 text-xs text-muted-foreground hover:border-primary/40 hover:text-foreground"
            >
              <BookOpen className="size-3.5" />
              All IOE Notes &amp; Tutorials
              <ExternalLink className="size-3" />
            </a>
          </div>
        }
      >
        <div className="grid gap-4 md:grid-cols-2">
          {notes.sections.map((sec) => (
            <div key={sec.heading} className="rounded-lg border border-border bg-background p-4">
              <p className="font-mono text-xs font-semibold text-primary">{sec.heading}</p>
              <ul className="mt-2.5 space-y-2">
                {sec.points.map((pt) => (
                  <li key={pt} className="text-xs leading-5 text-muted-foreground">
                    • {pt}
                  </li>
                ))}
              </ul>
              {sec.codeOrFormula && (
                <pre className="mt-3 overflow-x-auto rounded-md border border-border bg-card p-3 font-mono text-[11px] leading-5 text-foreground">
                  {sec.codeOrFormula}
                </pre>
              )}
            </div>
          ))}
        </div>
      </Panel>

      <Panel
        title="Randomized IOE Question Bank"
        subtitle={`${pool.length} questions available · freshly shuffled every drill`}
        action={
          <div className="flex flex-wrap items-center gap-2">
            <Tag tone="cyan">
              Score: {correctCount}/{answeredCount}
            </Tag>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => dealRandomQuiz(pool, batchSize)}
              className="h-8 gap-1.5 text-xs"
            >
              <Shuffle className="size-3.5" />
              Shuffle New Set
            </Button>
          </div>
        }
      >
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setScope("chapter")}
              className={cn(
                "rounded-md border px-2.5 py-1 text-xs transition-colors",
                scope === "chapter"
                  ? "border-primary bg-primary/10 font-medium text-primary"
                  : "border-border bg-background text-muted-foreground hover:text-foreground",
              )}
            >
              Chapter {chapterNumber} Only
            </button>
            <button
              type="button"
              onClick={() => setScope("all")}
              className={cn(
                "rounded-md border px-2.5 py-1 text-xs transition-colors",
                scope === "all"
                  ? "border-primary bg-primary/10 font-medium text-primary"
                  : "border-border bg-background text-muted-foreground hover:text-foreground",
              )}
            >
              All Chapters Mix ({IOE_RANDOM_QUESTIONS.length})
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            {([5, 10, 15] as const).map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => setBatchSize(n)}
                className={cn(
                  "rounded-md border px-2.5 py-1 font-mono text-xs transition-colors",
                  batchSize === n
                    ? "border-primary bg-primary/10 font-medium text-primary"
                    : "border-border bg-background text-muted-foreground hover:text-foreground",
                )}
              >
                {n} Qs
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-4">
          {quiz.map((q, idx) => {
            const picked = answers[q.id];
            const isAnswered = picked !== undefined;
            const isCorrect = picked === q.correctIndex;
            return (
              <div key={q.id} className="rounded-lg border border-border bg-background p-4">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-primary">
                    Q{idx + 1} · Ch {q.chapter} · {q.topic}
                  </span>
                  {isAnswered &&
                    (isCorrect ? (
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-signal-emerald">
                        <CheckCircle2 className="size-3.5" /> Correct
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-destructive">
                        <XCircle className="size-3.5" /> Review
                      </span>
                    ))}
                </div>
                <p className="mb-3 text-sm font-medium text-foreground">{q.question}</p>
                <div className="grid gap-2 md:grid-cols-2">
                  {q.options.map((opt, optIdx) => {
                    const selected = picked === optIdx;
                    const showRight = isAnswered && optIdx === q.correctIndex;
                    return (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => setAnswers((prev) => ({ ...prev, [q.id]: optIdx }))}
                        className={cn(
                          "rounded-md border p-2.5 text-left text-xs transition-colors",
                          selected
                            ? isCorrect
                              ? "border-signal-emerald bg-signal-emerald/10 text-foreground"
                              : "border-destructive bg-destructive/10 text-foreground"
                            : showRight
                              ? "border-signal-emerald/60 bg-signal-emerald/5 text-foreground"
                              : "border-border bg-card text-muted-foreground hover:bg-accent hover:text-foreground",
                        )}
                      >
                        <span className="mr-2 font-mono text-primary">
                          {String.fromCharCode(65 + optIdx)}.
                        </span>
                        {opt}
                      </button>
                    );
                  })}
                </div>
                {isAnswered && (
                  <p className="mt-3 rounded-md border border-border bg-card p-2.5 text-xs leading-5 text-muted-foreground">
                    <strong className="text-foreground">Explanation: </strong>
                    {q.explanation}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </Panel>
    </div>
  );
}
