import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { AlarmClock, CheckCircle2, FilePlus2, GraduationCap, RotateCcw, Shuffle, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { PageHeader, Panel, Tag } from "@/components/LabUi";
import { ENEX_CURRICULUM } from "@/data/curriculum";
import type { ExamQuestion } from "@/lib/assessment";
import { buildChapterBank, buildShuffledMockPaper } from "@/lib/questionGenerator";
import { useMicroLabStore } from "@/store/microlabStore";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/exams")({ head: () => ({ meta: [
  { title: "Quizzes & 60-Mark Mock Exams · MicroLab" }, { name: "description", content: "Generate syllabus-balanced ENEX 201 chapter quizzes and timed 60-mark practice examinations with explanations." },
  { property: "og:title", content: "ENEX 201 Examination Preparation" }, { property: "og:description", content: "Practice quizzes and balanced generated mock examinations for all six chapters." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" },
] }), component: Exams });


function Exams() {
  const { state, update, saveQuizAttempt } = useMicroLabStore();
  const [paper, setPaper] = useState<ExamQuestion[]>([]);
  const [title, setTitle] = useState("");
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [submitted, setSubmitted] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [customOpen, setCustomOpen] = useState(false);
  const [quizCount, setQuizCount] = useState<10 | 20 | 50 | 100>(100);
  const [activeChapter, setActiveChapter] = useState<number | "mock" | null>(null);
  const [custom, setCustom] = useState({ chapter: 1, question: "", options: ["","","",""], correctIndex: 0, explanation: "" });
  const score = useMemo(() => paper.reduce((n,q) => n + (answers[q.id] === q.correctIndex ? q.marks : 0), 0), [paper, answers]);
  const total = paper.reduce((n,q) => n + q.marks, 0);
  const answered = paper.filter((q) => answers[q.id] !== undefined).length;
  useEffect(() => {
    if (!paper.length || submitted || seconds <= 0) return;
    const id = window.setInterval(() => setSeconds((s) => Math.max(0, s - 1)), 1000);
    return () => window.clearInterval(id);
  }, [paper.length, submitted, seconds]);
  useEffect(() => { if (seconds === 0 && paper.length && !submitted && answered > 0) submit(); // auto-submit expired timed paper
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [seconds]);
  const startMock = () => { const p = buildShuffledMockPaper(state.customQuestions); setActiveChapter("mock"); setPaper(p); setTitle("Generated 60-mark Mock Examination (Shuffled)"); setAnswers({}); setSubmitted(false); setSeconds(45 * 60); window.scrollTo({ top: 0, behavior: "smooth" }); };
  const startChapter = (chapter: number, count: 10 | 20 | 50 | 100 = quizCount) => { setActiveChapter(chapter); setPaper(buildChapterBank(chapter, count)); setTitle(`Chapter ${chapter} · ${count} Shuffled Questions`); setAnswers({}); setSubmitted(false); setSeconds(Math.max(10, Math.round(count * 0.75)) * 60); window.scrollTo({ top: 0, behavior: "smooth" }); };
  function submit() {
    if (!paper.length || submitted) return;
    setSubmitted(true); setSeconds(0);
    const weak = ENEX_CURRICULUM.filter((c) => paper.some((q) => q.chapter === c.number && answers[q.id] !== q.correctIndex)).map((c) => c.number);
    saveQuizAttempt({ id: `attempt-${Date.now()}`, title, chapter: title.includes("Mock") ? "mock" : paper[0]?.chapter ?? 1, score, total, weakChapters: weak, date: new Date().toISOString() });
  }
  const addCustom = () => {
    if (!custom.question.trim() || custom.options.some((o) => !o.trim()) || !custom.explanation.trim()) return;
    update((s) => ({ ...s, customQuestions: [...s.customQuestions, { id: `custom-${Date.now()}`, chapter: custom.chapter, marks: 3, question: custom.question, options: [...custom.options] as [string,string,string,string], correctIndex: custom.correctIndex, explanation: custom.explanation }] }));
    setCustom({ chapter: 1, question: "", options: ["","","",""], correctIndex: 0, explanation: "" }); setCustomOpen(false);
  };
  const weakNames = ENEX_CURRICULUM.filter((c) => paper.some((q) => q.chapter === c.number && answers[q.id] !== q.correctIndex));

  return <div className="p-4 md:p-6 lg:p-8"><PageHeader eyebrow="Examination preparation · generated practice, not official past papers" title="Quizzes & Exams" description="Build a timed chapter quiz or a balanced 60-mark mock using the indicative 6/15/18/12/6/3 chapter distribution." actions={<div className="flex flex-wrap items-center gap-2"><div className="flex items-center gap-1 rounded-md border bg-card p-1 text-xs">{([10, 20, 50, 100] as const).map((n) => <button key={n} onClick={() => setQuizCount(n)} className={cn("rounded px-2 py-1 font-mono text-[11px]", quizCount === n ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-accent")}>{n} Qs</button>)}</div><Button variant="outline" onClick={() => setCustomOpen((v) => !v)}><FilePlus2 />Add custom question</Button></div>} />
    <div className="mb-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{ENEX_CURRICULUM.map((c) => <button key={c.number} onClick={() => startChapter(c.number)} className="rounded-lg border bg-card p-4 text-left hover:border-primary/40"><div className="flex items-center justify-between"><span className="font-mono text-xs text-primary">CHAPTER {c.number}</span><Tag>{c.marks} marks</Tag></div><p className="mt-2 text-sm font-medium">{c.title}</p><p className="mt-1 text-[10px] text-muted-foreground">100 shuffled MCQs · click to generate</p></button>)}<button onClick={startMock} className="rounded-lg border border-primary/40 bg-primary/5 p-4 text-left hover:bg-primary/10 sm:col-span-2"><GraduationCap className="mb-3 size-6 text-primary" /><p className="text-sm font-medium">Generate full 60-mark mock</p><p className="mt-1 text-xs text-muted-foreground">20 shuffled questions × 3 marks · 600-question bank · 45 min</p></button></div>
    {customOpen && <Panel title="Add a practice question" subtitle="Custom questions are saved locally and prioritized in the next mock" className="mb-6"><div className="grid gap-3"><label className="text-xs">Chapter<select value={custom.chapter} onChange={(e) => setCustom((c) => ({ ...c, chapter:Number(e.target.value) }))} className="h-9 w-full rounded-md border bg-background px-2">{ENEX_CURRICULUM.map((c) => <option key={c.number} value={c.number}>{c.number} — {c.title}</option>)}</select></label><Textarea value={custom.question} onChange={(e) => setCustom((c) => ({ ...c, question:e.target.value }))} placeholder="Question" />{custom.options.map((o,i) => <div key={i} className="flex items-center gap-2"><input type="radio" name="correct" aria-label={`Option ${i+1} is correct`} checked={custom.correctIndex === i} onChange={() => setCustom((c) => ({ ...c, correctIndex:i }))} /><Input value={o} onChange={(e) => setCustom((c) => ({ ...c, options:c.options.map((x,j) => j === i ? e.target.value : x) }))} placeholder={`Option ${String.fromCharCode(65+i)}`} /></div>)}<Textarea value={custom.explanation} onChange={(e) => setCustom((c) => ({ ...c, explanation:e.target.value }))} placeholder="Explanation shown after submission" /><Button onClick={addCustom} disabled={!custom.question.trim() || custom.options.some((o) => !o.trim()) || !custom.explanation.trim()}>Save question</Button></div></Panel>}
    {paper.length > 0 && <Panel title={title} subtitle={`${answered}/${paper.length} answered · ${total} marks`} action={<div className="flex items-center gap-2 font-mono text-sm text-primary"><AlarmClock className="size-4" />{Math.floor(seconds / 60).toString().padStart(2,"0")}:{(seconds % 60).toString().padStart(2,"0")}</div>}>
      {submitted && <div className="mb-6 rounded-lg border border-primary/30 bg-primary/5 p-5"><div className="flex flex-wrap items-center gap-4"><div><p className="text-xs text-muted-foreground">Your score</p><p className="font-mono text-3xl text-primary">{score} / {total}</p></div><div className="ml-auto text-right"><p className="text-sm">{Math.round(score / total * 100)}%</p><p className="text-xs text-muted-foreground">{score / total >= 0.6 ? "Strong foundation — review the explanations." : "Review weak chapters and retake a fresh quiz."}</p></div></div>{weakNames.length > 0 && <p className="mt-3 text-xs text-muted-foreground">Weak areas: {weakNames.map((c) => `Ch. ${c.number} ${c.title}`).join(" · ")}</p>}</div>}
      <div className="space-y-5">{paper.map((q,qi) => <div key={q.id} className="rounded-lg border bg-background p-4"><div className="mb-3 flex items-start gap-3"><span className="font-mono text-xs text-primary">Q{qi+1}</span><p className="flex-1 text-sm font-medium leading-6">{q.question}</p><Tag>Ch {q.chapter} · {q.marks} mark{q.marks > 1 ? "s" : ""}</Tag></div><div className="grid gap-2 md:grid-cols-2">{q.options.map((option,i) => <button key={option} disabled={submitted} onClick={() => setAnswers((a) => ({ ...a, [q.id]:i }))} className={cn("rounded border p-3 text-left text-xs disabled:cursor-default", answers[q.id] === i ? submitted ? i === q.correctIndex ? "border-signal-emerald bg-signal-emerald/10" : "border-destructive bg-destructive/10" : "border-primary bg-primary/10" : submitted && i === q.correctIndex ? "border-signal-emerald" : "hover:bg-accent")}><span className="mr-2 font-mono text-primary">{String.fromCharCode(65+i)}.</span>{option}{submitted && answers[q.id] === i && (i === q.correctIndex ? <CheckCircle2 className="float-right size-4 text-signal-emerald" /> : <XCircle className="float-right size-4 text-destructive" />)}</button>)}</div>{submitted && <p className="mt-3 rounded border-l-2 border-primary bg-muted/30 p-3 text-xs leading-5 text-muted-foreground">{q.explanation}</p>}</div>)}</div>
      <div className="sticky bottom-3 mt-6 flex justify-end gap-2 rounded-lg border bg-popover p-3 shadow-lg"><Button variant="outline" onClick={() => { if (activeChapter === "mock") startMock(); else if (typeof activeChapter === "number") startChapter(activeChapter, quizCount); }}><Shuffle />Reshuffle</Button><Button variant="outline" onClick={() => { setPaper([]); setSubmitted(false); setActiveChapter(null); }}><RotateCcw />Close paper</Button><Button onClick={submit} disabled={submitted || answered === 0}>{submitted ? "Submitted" : `Submit ${answered}/${paper.length}`}</Button></div>
    </Panel>}
    {state.quizAttempts.length > 0 && <Panel title="Recent attempts" className="mt-6"><div className="grid gap-2 md:grid-cols-3">{state.quizAttempts.slice(0,6).map((a) => <div key={a.id} className="rounded border p-3"><p className="truncate text-xs font-medium">{a.title}</p><p className="mt-1 font-mono text-lg text-primary">{a.score}/{a.total}</p><p className="text-[10px] text-muted-foreground">{new Date(a.date).toLocaleDateString()}</p></div>)}</div></Panel>}
  </div>;
}
