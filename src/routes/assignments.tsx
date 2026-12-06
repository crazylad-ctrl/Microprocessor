import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { CalendarDays, CheckCircle2, FileCode2, Send, Wrench } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CodeEditor } from "@/components/CodeEditor";
import { PageHeader, Panel, Tag } from "@/components/LabUi";
import { useMicroLabStore, type AssignmentItem } from "@/store/microlabStore";
import { Cpu8085 } from "@/emulators/cpu8085";
import { Cpu8086 } from "@/emulators/cpu8086";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/assignments")({ head: () => ({ meta: [
  { title: "Microprocessor Assignments · MicroLab" }, { name: "description", content: "Write, execute, debug and submit ENEX 201 assembly assignments from a persistent local workspace." },
  { property: "og:title", content: "ENEX 201 Assignment Workspace" }, { property: "og:description", content: "Assignment prompts, assembly submission and execution checks." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" },
] }), component: Assignments });

function executionCheck(assignment: AssignmentItem, source: string) {
  if (assignment.processor === "8085") { const cpu = new Cpu8085(); const asm = cpu.assembleAndLoad(source,0x2000,true); if (!asm.ok) return { ok:false,message:asm.errors.map((e) => `Line ${e.line}: ${e.message}`).join("; ") }; const run = cpu.run(5000); return { ok:run.reason === "halted",message:run.reason === "halted" ? `Execution check passed: HLT after ${run.steps} instructions. Submission still requires instructor review for full correctness.` : "Execution limit reached; check loop termination." }; }
  const cpu = new Cpu8086(); const asm = cpu.assembleAndLoad(source); if (!asm.ok) return { ok:false,message:asm.errors.map((e) => `Line ${e.line}: ${e.message}`).join("; ") }; const run = cpu.run(5000); return { ok:run.reason === "halted",message:run.reason === "halted" ? `Execution check passed: clean DOS termination after ${run.steps} instructions. Submission requires instructor review for full correctness.` : run.reason === "input" ? "Program is waiting for keyboard input." : "Execution limit reached; check loop termination." };
}

function Assignments() {
  const { state, update, recordExecution } = useMicroLabStore(); const navigate = useNavigate();
  const [selectedId,setSelectedId] = useState(state.assignments[0]?.id ?? ""); const assignment = state.assignments.find((a) => a.id === selectedId) ?? state.assignments[0];
  const [code,setCode] = useState(assignment?.submittedCode ?? ""); const [message,setMessage] = useState(""); const [ok,setOk] = useState(false);
  if (!assignment) return null;
  const select = (a: AssignmentItem) => { setSelectedId(a.id); setCode(a.submittedCode ?? ""); setMessage(""); };
  const saveDraft = () => { update((s) => ({ ...s,assignments:s.assignments.map((a) => a.id === assignment.id ? { ...a,submittedCode:code } : a) })); setMessage("Draft saved locally."); setOk(true); };
  const submit = () => { const result = executionCheck(assignment,code); setMessage(result.message); setOk(result.ok); recordExecution(assignment.processor); update((s) => ({ ...s,assignments:s.assignments.map((a) => a.id === assignment.id ? { ...a,submittedCode:code,status:"submitted" } : a) })); };
  const debug = () => { update((s) => assignment.processor === "8085" ? { ...s,activeEditor8085:code } : { ...s,activeEditor8086:code }); navigate({ to:assignment.processor === "8085" ? "/simulator-8085" : "/simulator-8086" }); };
  return <div className="p-4 md:p-6 lg:p-8"><PageHeader eyebrow="Coursework · locally persisted submissions" title="Assignments" description="Develop your assembly response, run an execution check, debug the same source, and submit it for instructor review." />
    <div className="grid gap-6 lg:grid-cols-[340px_1fr]"><Panel title="Assignment list" subtitle={`${state.assignments.filter((a) => a.status !== "pending").length}/${state.assignments.length} submitted`}><div className="space-y-3">{state.assignments.map((a) => <button key={a.id} onClick={() => select(a)} className={cn("w-full rounded-lg border p-4 text-left",a.id === assignment.id ? "border-primary/40 bg-primary/5" : "hover:bg-accent")}><div className="flex justify-between"><Tag tone={a.processor === "8085" ? "cyan" : "green"}>{a.processor}</Tag><Tag tone={a.status === "pending" ? "amber" : "green"}>{a.status}</Tag></div><p className="mt-3 text-xs font-medium leading-5">{a.title}</p><p className="mt-2 flex items-center gap-1 text-[10px] text-muted-foreground"><CalendarDays className="size-3" />Due {a.dueDate} · {a.chapter}</p></button>)}</div></Panel>
      <div className="space-y-6"><Panel title={assignment.title} subtitle={`${assignment.chapter} · ${assignment.processor}`} action={<FileCode2 className="size-5 text-primary" />}><p className="rounded border-l-2 border-primary bg-primary/5 p-4 text-sm leading-6">{assignment.prompt}</p><p className="mt-3 text-xs text-muted-foreground">Submission workflow: save a draft, assemble and execute to HLT/INT 21H AH=4CH, then submit. The execution check is not presented as proof of full correctness.</p></Panel><Panel title="Assembly response" subtitle={assignment.status === "submitted" ? "Submitted version · you can revise and resubmit" : "Unsaved changes remain in this editor until saved"}><CodeEditor value={code} onChange={setCode} className="h-96" /><div className="mt-3 flex flex-wrap gap-2"><Button variant="outline" onClick={saveDraft}>Save draft</Button><Button variant="outline" onClick={debug} disabled={!code.trim()}><Wrench />Debug</Button><Button onClick={submit} disabled={!code.trim()}><Send />Check & submit</Button></div>{message && <p className={cn("mt-4 rounded border p-3 text-xs leading-5",ok ? "border-signal-emerald/30 bg-signal-emerald/5 text-signal-emerald" : "border-destructive/30 bg-destructive/5 text-destructive")}>{message}</p>}{assignment.status === "submitted" && <p className="mt-3 flex items-center gap-2 text-xs text-muted-foreground"><CheckCircle2 className="size-4 text-signal-emerald" />Submission saved locally on this device.</p>}</Panel></div></div>
  </div>;
}
