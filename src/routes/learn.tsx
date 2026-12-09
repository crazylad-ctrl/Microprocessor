import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { BookOpen, Check, CheckCircle2, ChevronRight, Circle, Lightbulb, MessageSquareText, RotateCcw, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PageHeader, Panel, Tag } from "@/components/LabUi";
import { IoeNotesQuizSection } from "@/components/IoeNotesQuizSection";
import { ALL_SYLLABUS_TOPICS, ENEX_CURRICULUM, type SyllabusTopic } from "@/data/curriculum";
import { useMicroLabStore } from "@/store/microlabStore";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/learn")({ head: () => ({ meta: [
  { title: "ENEX 201 Interactive Curriculum · MicroLab" }, { name: "description", content: "Learn all six ENEX 201 chapters with theory, definitions, examples, revision notes and interactive questions." },
  { property: "og:title", content: "Complete ENEX 201 Microprocessors Curriculum" }, { property: "og:description", content: "Theory and simulations for every prescribed microprocessor topic." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" },
] }), component: Learn });

function Learn() {
  const { state, toggleLessonComplete, markLessonViewed } = useMicroLabStore();
  const [chapterNumber, setChapterNumber] = useState(1);
  const chapter = ENEX_CURRICULUM.find((c) => c.number === chapterNumber) ?? ENEX_CURRICULUM[0]!;
  const [topicId, setTopicId] = useState(chapter.topics[0]!.id);
  const topic = ALL_SYLLABUS_TOPICS.find((t) => t.id === topicId) ?? chapter.topics[0]!;
  const [answer, setAnswer] = useState<number | null>(null);
  const [cycleStep, setCycleStep] = useState(0);
  const [assistantInput, setAssistantInput] = useState("");
  const [assistantReply, setAssistantReply] = useState("Ask about this lesson, an instruction, flags, or examination revision. Answers use the built-in course knowledge and never claim untested code is correct.");
  const completed = state.completedLessons.includes(topic.id);
  useEffect(() => { markLessonViewed(topic.id); setAnswer(null); // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [topic.id]);
  const chapterDone = chapter.topics.filter((t) => state.completedLessons.includes(t.id)).length;
  const cycle = [{ title:"Fetch", text:"PC supplies the address; memory returns the opcode into IR; PC advances." },{ title:"Decode", text:"The instruction decoder identifies the operation, operands and required machine cycles." },{ title:"Execute", text:"The ALU, registers or memory perform the operation; flags and PC update as documented." }];
  const explain = () => {
    const q = assistantInput.toLowerCase();
    if (q.includes("flag")) setAssistantReply("Flags are status bits changed by documented arithmetic, logical and compare operations. For example, 8085 INR/DCR preserve CY, while ADD updates all five primary flags. Use the simulator to verify a specific instruction.");
    else if (q.includes("example") || q.includes("summary")) setAssistantReply(`${topic.code} worked example: ${topic.workedExample}`);
    else if (q.includes("exam") || q.includes("revision")) setAssistantReply(topic.revisionNotes.join(" · "));
    else if (q.trim()) setAssistantReply(`${topic.title}: ${topic.summary} Key definition: ${topic.definitions[0]?.term} — ${topic.definitions[0]?.meaning}`);
  };

  return <div className="p-4 md:p-6 lg:p-8"><PageHeader eyebrow="Interactive textbook · 45 hours · 60 marks" title="ENEX 201 Learning Studio" description="Every prescribed topic includes theory, definitions, worked examples, common mistakes, revision notes, a knowledge check and a relevant simulator link." />
    <div className="grid gap-6 xl:grid-cols-[290px_1fr]">
      <Panel title="Course syllabus" subtitle={`${state.completedLessons.length}/${ALL_SYLLABUS_TOPICS.length} lessons complete`} flush><div className="flex gap-2 overflow-x-auto border-b p-3 xl:block xl:space-y-2">{ENEX_CURRICULUM.map((c) => <button key={c.number} onClick={() => { setChapterNumber(c.number); setTopicId(c.topics[0]!.id); }} className={cn("min-w-52 rounded-md border p-3 text-left xl:w-full", c.number === chapterNumber ? "border-primary/40 bg-primary/5" : "hover:bg-accent")}><div className="flex items-center gap-2"><span className="font-mono text-xs text-primary">0{c.number}</span><span className="text-xs font-medium">{c.title}</span></div><p className="mt-1 text-[10px] text-muted-foreground">{c.hours} hours · {c.marks} marks · {c.topics.length} topics</p></button>)}</div><div className="max-h-[520px] overflow-y-auto p-2">{chapter.topics.map((t) => <button key={t.id} onClick={() => setTopicId(t.id)} className={cn("mb-1 flex w-full items-start gap-2 rounded p-2 text-left text-xs", t.id === topic.id ? "bg-accent text-foreground" : "text-muted-foreground hover:bg-accent/50")}><span className="font-mono text-[10px] text-primary">{t.code}</span><span className="flex-1">{t.title}</span>{state.completedLessons.includes(t.id) ? <CheckCircle2 className="size-3.5 shrink-0 text-signal-emerald" /> : <Circle className="size-3.5 shrink-0" />}</button>)}</div></Panel>
      <div className="min-w-0 space-y-6">
        <div className="rounded-lg border bg-card p-5 md:p-6"><div className="flex flex-wrap items-start justify-between gap-3"><div><div className="flex items-center gap-2"><Tag tone="cyan">Topic {topic.code}</Tag><Tag>{chapter.hours}h chapter · {chapter.marks} marks</Tag></div><h2 className="mt-3 text-2xl font-semibold tracking-tight">{topic.title}</h2></div><Button variant={completed ? "outline" : "default"} onClick={() => toggleLessonComplete(topic.id)}>{completed ? <Check /> : <BookOpen />}{completed ? "Completed" : "Mark complete"}</Button></div><div className="mt-5 grid gap-3 sm:grid-cols-2">{topic.objectives.map((o) => <p key={o} className="flex items-center gap-2 text-xs text-muted-foreground"><ChevronRight className="size-3.5 text-primary" />{o}</p>)}</div></div>
        <Panel title="Concept explanation"><p className="text-sm leading-7 text-muted-foreground">{topic.summary}</p><div className="mt-5 grid gap-3 md:grid-cols-2">{topic.definitions.map((d) => <div key={d.term} className="rounded-md border bg-background p-4"><p className="font-mono text-xs text-primary">{d.term}</p><p className="mt-2 text-xs leading-5 text-muted-foreground">{d.meaning}</p></div>)}</div></Panel>
        <Panel title="Fetch → Decode → Execute explorer" subtitle="A conceptual visualization tied to the stored-program processing cycle"><div className="grid gap-3 sm:grid-cols-3">{cycle.map((s,i) => <button key={s.title} onClick={() => setCycleStep(i)} className={cn("rounded-md border p-4 text-left", cycleStep === i ? "border-primary bg-primary/5" : "hover:bg-accent")}><span className="font-mono text-[10px] text-primary">0{i+1}</span><p className="mt-1 text-sm font-medium">{s.title}</p></button>)}</div><p className="mt-3 rounded border bg-background p-3 text-xs leading-5 text-muted-foreground">{cycle[cycleStep]?.text}</p></Panel>
        <div className="grid gap-6 lg:grid-cols-2"><Panel title="Worked example"><p className="rounded-md border-l-2 border-primary bg-primary/5 p-4 font-mono text-xs leading-6">{topic.workedExample}</p>{topic.simulatorLink && <Link to={topic.simulatorLink} className="mt-4 inline-flex items-center gap-2 text-xs text-primary">Open related interactive tool <ChevronRight className="size-3.5" /></Link>}</Panel><Panel title="Common mistakes"><ul className="space-y-2">{topic.commonMistakes.map((m) => <li key={m} className="flex gap-2 text-xs leading-5 text-muted-foreground"><span className="text-signal-rose">×</span>{m}</li>)}</ul><p className="mb-2 mt-5 text-xs font-medium">Quick revision</p><ul className="space-y-2">{topic.revisionNotes.map((n) => <li key={n} className="flex gap-2 text-xs leading-5 text-muted-foreground"><Lightbulb className="mt-0.5 size-3.5 shrink-0 text-signal-amber" />{n}</li>)}</ul></Panel></div>
        <Panel title="Knowledge check" subtitle="Immediate explanation after answering"><p className="mb-4 text-sm font-medium">{topic.mcq.question}</p><div className="grid gap-2 md:grid-cols-2">{topic.mcq.options.map((option,i) => <button key={option} onClick={() => setAnswer(i)} className={cn("rounded-md border p-3 text-left text-xs", answer === i ? i === topic.mcq.correctIndex ? "border-signal-emerald bg-signal-emerald/10" : "border-destructive bg-destructive/10" : "hover:bg-accent")}><span className="mr-2 font-mono text-primary">{String.fromCharCode(65+i)}.</span>{option}</button>)}</div>{answer !== null && <div className={cn("mt-4 rounded border p-3 text-xs leading-5", answer === topic.mcq.correctIndex ? "border-signal-emerald/30 text-signal-emerald" : "border-signal-amber/30 text-signal-amber")}><strong>{answer === topic.mcq.correctIndex ? "Correct. " : "Not quite. "}</strong>{topic.mcq.explanation}</div>}</Panel>
        <Panel title="MicroLab course explainer" subtitle="Built-in curriculum guidance · no external AI or untested code claims" action={<MessageSquareText className="size-4 text-primary" />}><p className="min-h-16 rounded-md border bg-background p-3 text-xs leading-5 text-muted-foreground">{assistantReply}</p><div className="mt-3 flex gap-2"><Input value={assistantInput} onChange={(e) => setAssistantInput(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") explain(); }} placeholder="Ask about flags, examples, or exam revision…" aria-label="Ask the course explainer" /><Button onClick={explain} disabled={!assistantInput.trim()}><Send />Explain</Button></div></Panel>
        <IoeNotesQuizSection chapterNumber={chapterNumber} />
      </div>
    </div>
  </div>;
}
