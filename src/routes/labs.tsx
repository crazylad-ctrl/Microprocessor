import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { CheckCircle2, ChevronRight, FlaskConical, Play, Printer, Wrench } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { CodeEditor } from "@/components/CodeEditor";
import { PageHeader, Panel, Tag } from "@/components/LabUi";
import { PRACTICAL_LABS, type LabExperiment } from "@/data/labs";
import { Cpu8085, hex2, hex4 } from "@/emulators/cpu8085";
import { Cpu8086, hex4_86 } from "@/emulators/cpu8086";
import { useMicroLabStore } from "@/store/microlabStore";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/labs")({ head: () => ({ meta: [
  { title: "12 Practical Lab Experiments · MicroLab" }, { name: "description", content: "Complete ENEX 201 practical experiments with executable programs, automatic evaluation, viva questions and printable reports." },
  { property: "og:title", content: "ENEX 201 Virtual Practical Laboratory" }, { property: "og:description", content: "All twelve prescribed microprocessor laboratory experiments." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" },
] }), component: PracticalLabs });

interface LabRun { output: string; passed: boolean; before: string; after: string; changes: string[] }
function executeLab(lab: LabExperiment, source: string): LabRun {
  if (lab.processor === "8085") {
    const cpu = new Cpu8085(); const asm = cpu.assembleAndLoad(source, 0x2000, true);
    if (!asm.ok) return { output: asm.errors.map((e) => `Line ${e.line}: ${e.message}`).join("\n"), passed:false, before:"Not executed", after:"Assembly failed", changes:[] };
    for (const [a,v] of Object.entries(lab.preloadMemory ?? {})) cpu.memory[Number(a)] = v;
    cpu.run(5000); const before = cpu.history[0]?.regs; const expected: Record<number,Record<number,number>> = { 1:{0x2500:0x26},2:{0x2500:0x9c,0x2501:0x3a},3:{0x2500:0x21,0x2501:1},4:{0x2500:0x0a,0x2501:7},5:{0x2500:0x28},6:{0x2500:0x54,0x2501:0},12:{0x2510:0x99} };
    const checks = expected[lab.number] ?? {}; const failures = Object.entries(checks).filter(([a,v]) => cpu.memory[Number(a)] !== v);
    const registerPass = lab.number === 5 ? cpu.regs.A === 0x28 && cpu.regs.B === 0x55 && cpu.regs.SP === 0x27ff : true;
    const passed = cpu.halted && failures.length === 0 && registerPass;
    const changes = Object.entries(checks).map(([a]) => `Memory[${Number(a).toString(16).toUpperCase()}H] = ${hex2(cpu.memory[Number(a)] ?? 0)}H`);
    return { output: `${cpu.halted ? "HLT reached" : "Execution limit or incomplete stop"}\nA=${hex2(cpu.regs.A)}H B=${hex2(cpu.regs.B)}H C=${hex2(cpu.regs.C)}H HL=${hex4(cpu.getHL())}H SP=${hex4(cpu.regs.SP)}H\n${changes.join("\n")}`, passed, before: before ? `A=${hex2(before.A)}H PC=${hex4(before.PC)}H SP=${hex4(before.SP)}H` : "Initial reset state", after:`A=${hex2(cpu.regs.A)}H PC=${hex4(cpu.regs.PC)}H SP=${hex4(cpu.regs.SP)}H`, changes };
  }
  const cpu = new Cpu8086(); const asm = cpu.assembleAndLoad(source);
  if (!asm.ok) return { output:asm.errors.map((e) => `Line ${e.line}: ${e.message}`).join("\n"),passed:false,before:"Not executed",after:"Assembly failed",changes:[] };
  cpu.run(5000); const before = cpu.history[0]?.regs;
  let passed = cpu.halted;
  if (lab.number === 7) passed = passed && cpu.regs.CX === 0x129a;
  if (lab.number === 8) { const total = asm.symbols["TOTAL"]; const low = total ? cpu.memory[(cpu.regs.DS << 4) + total.offset] ?? 0 : 0; const high = total ? cpu.memory[(cpu.regs.DS << 4) + total.offset + 1] ?? 0 : 0; passed = passed && (low | high << 8) === 150 && cpu.regs.CX === 0; }
  if (lab.number === 9) passed = passed && cpu.terminalText === "ENEX 201 LAB 09: ABCDE";
  if (lab.number === 10) passed = passed && cpu.terminalText.includes("##########") && cpu.cursorRow === 3;
  if (lab.number === 11) passed = passed && cpu.terminalText === "AX IS GREATER";
  return { output:`${cpu.halted ? "Program terminated via INT 21H" : "Program did not terminate cleanly"}\nAX=${hex4_86(cpu.regs.AX)}H BX=${hex4_86(cpu.regs.BX)}H CX=${hex4_86(cpu.regs.CX)}H DX=${hex4_86(cpu.regs.DX)}H\nTerminal: ${cpu.terminalText || "(no text output)"}\nCursor: row ${cpu.cursorRow}, col ${cpu.cursorCol}`,passed,before:before ? `CS:IP=${hex4_86(before.CS)}:${hex4_86(before.IP)} SS:SP=${hex4_86(before.SS)}:${hex4_86(before.SP)}` : "Initial reset state",after:`CS:IP=${hex4_86(cpu.regs.CS)}:${hex4_86(cpu.regs.IP)} SS:SP=${hex4_86(cpu.regs.SS)}:${hex4_86(cpu.regs.SP)}`,changes:cpu.terminalText ? [`Terminal output: ${cpu.terminalText}`] : [] };
}

function PracticalLabs() {
  const { state, markLabComplete, recordExecution, update } = useMicroLabStore(); const navigate = useNavigate();
  const [number, setNumber] = useState(1); const lab = PRACTICAL_LABS.find((l) => l.number === number) ?? PRACTICAL_LABS[0]!;
  const [source, setSource] = useState(lab.code); const [run, setRun] = useState<LabRun | null>(null); const [tab, setTab] = useState("manual"); const [vivaOpen, setVivaOpen] = useState(0); const [student, setStudent] = useState("");
  const select = (n: number) => { const next = PRACTICAL_LABS.find((l) => l.number === n)!; setNumber(n); setSource(next.code); setRun(null); setTab("manual"); };
  const execute = () => { const result = executeLab(lab,source); setRun(result); recordExecution(lab.processor); if (result.passed) markLabComplete(lab.number); };
  const debug = () => { update((s) => lab.processor === "8085" ? { ...s, activeEditor8085:source } : { ...s, activeEditor8086:source }); navigate({ to:lab.processor === "8085" ? "/simulator-8085" : "/simulator-8086" }); };
  return <div className="p-4 md:p-6 lg:p-8"><PageHeader eyebrow="University practical mode · 12 prescribed experiments" title="Practical Laboratory" description="Follow the manual, execute and modify the program, compare actual CPU state with expected results, answer viva questions, and print a complete report." actions={<Button variant="outline" onClick={() => window.print()}><Printer />Print lab report</Button>} />
    <div className="grid gap-6 xl:grid-cols-[280px_1fr]"><Panel title="Experiment index" subtitle={`${state.completedLabs.length}/12 verified complete`} flush><div className="p-2">{PRACTICAL_LABS.map((l) => <button key={l.number} onClick={() => select(l.number)} className={cn("mb-1 flex w-full items-start gap-2 rounded p-3 text-left",l.number === number ? "bg-primary/10 text-primary" : "hover:bg-accent")}><span className="font-mono text-[10px]">{l.number.toString().padStart(2,"0")}</span><span className="flex-1 text-[11px] leading-4">{l.title}</span>{state.completedLabs.includes(l.number) && <CheckCircle2 className="size-3.5 shrink-0 text-signal-emerald" />}</button>)}</div></Panel>
      <div className="min-w-0 space-y-6"><Panel title={`Experiment ${lab.number}: ${lab.title}`} subtitle={`${lab.processor} · ${lab.apparatus.join(" · ")}`} action={<Tag tone={run?.passed ? "green" : "cyan"}>{run ? run.passed ? "Verified" : "Needs revision" : "Ready"}</Tag>}>
        <div className="mb-5 flex gap-1 border-b">{["manual","program","viva","report"].map((t) => <button key={t} onClick={() => setTab(t)} className={cn("border-b-2 px-4 py-2 text-xs capitalize",tab === t ? "border-primary text-primary" : "border-transparent text-muted-foreground")}>{t === "viva" ? "Viva questions" : t}</button>)}</div>
        {tab === "manual" && <div className="space-y-5"><div><h3 className="mb-2 text-sm font-medium">Objectives</h3><ul className="grid gap-2 md:grid-cols-2">{lab.objectives.map((o) => <li key={o} className="flex gap-2 text-xs text-muted-foreground"><ChevronRight className="size-3.5 text-primary" />{o}</li>)}</ul></div><div><h3 className="mb-2 text-sm font-medium">Theoretical background</h3><p className="text-xs leading-6 text-muted-foreground">{lab.theory}</p></div><div className="rounded border-l-2 border-primary bg-primary/5 p-4"><h3 className="text-xs font-medium">Problem statement</h3><p className="mt-2 text-sm">{lab.problemStatement}</p></div><div><h3 className="mb-3 text-sm font-medium">Algorithm & flow</h3><div className="space-y-2">{lab.algorithm.map((s,i) => <div key={s} className="flex items-center gap-3"><span className="grid size-7 shrink-0 place-items-center rounded border bg-background font-mono text-[10px] text-primary">{i+1}</span><p className="flex-1 rounded border bg-background p-2 text-xs">{s}</p></div>)}</div></div><p className="text-xs text-muted-foreground"><strong>Expected:</strong> {lab.expectedOutput}</p></div>}
        {tab === "program" && <div><CodeEditor value={source} onChange={(v) => { setSource(v); setRun(null); }} className="h-80" /><div className="mt-3 flex gap-2"><Button onClick={execute}><Play />Execute & evaluate</Button><Button variant="outline" onClick={debug}><Wrench />Open in debugger</Button></div>{run && <div className="mt-4 grid gap-3 lg:grid-cols-2"><pre className={cn("whitespace-pre-wrap rounded border p-4 font-mono text-[11px] leading-5",run.passed ? "border-signal-emerald/30 bg-signal-emerald/5" : "border-signal-amber/30 bg-signal-amber/5")}>{run.output}</pre><div className="rounded border p-4 text-xs"><p><span className="text-muted-foreground">Before:</span> <span className="font-mono">{run.before}</span></p><p className="mt-2"><span className="text-muted-foreground">After:</span> <span className="font-mono">{run.after}</span></p><p className={cn("mt-4 font-medium",run.passed ? "text-signal-emerald" : "text-signal-amber")}>{run.passed ? "Expected CPU state verified. Experiment marked complete." : "Compare actual state with expected output and revise your program."}</p></div></div>}</div>}
        {tab === "viva" && <div className="space-y-3">{lab.vivaQuestions.map((v,i) => <div key={v.q} className="rounded border"><button onClick={() => setVivaOpen(vivaOpen === i ? -1 : i)} className="flex w-full items-center gap-2 p-3 text-left text-xs font-medium"><span className="font-mono text-primary">V{i+1}</span>{v.q}<ChevronRight className={cn("ml-auto size-4 transition-transform",vivaOpen === i && "rotate-90")} /></button>{vivaOpen === i && <p className="border-t bg-background p-3 text-xs leading-5 text-muted-foreground">{v.a}</p>}</div>)}<div className="rounded border border-signal-cyan/30 bg-signal-cyan/5 p-4"><p className="text-xs font-medium">Additional exercise</p><p className="mt-2 text-xs text-muted-foreground">{lab.additionalExercise}</p></div></div>}
        {tab === "report" && <div className="rounded border bg-background p-5"><div className="mb-5 flex items-end justify-between border-b pb-4"><div><FlaskConical className="mb-2 size-5 text-primary" /><h3 className="text-lg font-semibold">ENEX 201 Laboratory Report</h3><p className="text-xs text-muted-foreground">Experiment {lab.number} · {lab.title}</p></div><Tag>{lab.processor}</Tag></div><label className="mb-4 block text-xs">Student name<Input value={student} onChange={(e) => setStudent(e.target.value)} className="mt-1" placeholder="Enter name for printable report" /></label><div className="space-y-3 text-xs leading-5"><p><strong>Student:</strong> {student || "________________"}</p><p><strong>Objective:</strong> {lab.objectives.join("; ")}</p><p><strong>Apparatus:</strong> {lab.apparatus.join(", ")}</p><p><strong>Problem:</strong> {lab.problemStatement}</p><p><strong>Expected result:</strong> {lab.expectedOutput}</p><p><strong>Actual result:</strong> {run ? run.output : "Execute the program to insert measured results."}</p><p><strong>Conclusion:</strong> {run?.passed ? "The measured processor state matches the expected result." : "Awaiting verified execution."}</p></div></div>}
      </Panel></div></div>
  </div>;
}
