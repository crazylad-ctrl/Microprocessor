import { createFileRoute } from "@tanstack/react-router";
import { useRef, useState } from "react";
import { ArrowDown, RotateCcw, Zap } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PageHeader, Panel, Tag } from "@/components/LabUi";
import { Cpu8085, hex2, hex4, type ExecutionEvent8085 } from "@/emulators/cpu8085";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/interrupts")({ head: () => ({ meta: [
  { title: "Interrupt Laboratory · MicroLab" }, { name: "description", content: "Trigger real 8085 interrupts, inspect the 8086 interrupt vector table and model 8259A PIC priority." },
  { property: "og:title", content: "Microprocessor Interrupt Laboratory" }, { property: "og:description", content: "Interactive interrupt priorities, vector addressing, stack preservation and ISR flow." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" },
] }), component: InterruptLab });

const ISR_PROGRAM = `ORG 2000H
LXI SP, 27FFH
MVI A, 08H
SIM
EI
MAIN: INR D
JMP MAIN
ORG 0024H
PUSH PSW
MVI A, 01H
STA 2600H
POP PSW
EI
RET
ORG 003CH
PUSH PSW
MVI A, 75H
STA 2601H
POP PSW
EI
RET
ORG 0034H
PUSH PSW
MVI A, 65H
STA 2602H
POP PSW
EI
RET
ORG 002CH
PUSH PSW
MVI A, 55H
STA 2603H
POP PSW
EI
RET`;
const INTERRUPTS = [{ id: "TRAP", name: "TRAP", vector: "0024H", priority: 1 },{ id: "RST7.5", name: "RST 7.5", vector: "003CH", priority: 2 },{ id: "RST6.5", name: "RST 6.5", vector: "0034H", priority: 3 },{ id: "RST5.5", name: "RST 5.5", vector: "002CH", priority: 4 },{ id: "INTR", name: "INTR (RST 7)", vector: "0038H", priority: 5 }] as const;

function InterruptLab() {
  const cpuRef = useRef<Cpu8085 | null>(null); if (!cpuRef.current) cpuRef.current = new Cpu8085();
  const cpu = cpuRef.current;
  const [events, setEvents] = useState<ExecutionEvent8085[]>([]);
  const [revision, setRevision] = useState(0);
  const [intType, setIntType] = useState("21");
  const [mask, setMask] = useState(0);
  const [requests, setRequests] = useState(0);
  const [inService, setInService] = useState<number | null>(null);
  const reset = () => { const result = cpu.assembleAndLoad(ISR_PROGRAM, 0x2000, true); if (result.ok) { for (let i = 0; i < 5; i++) { const ev = cpu.step(); if (ev) setEvents((prev) => [ev, ...prev].slice(0, 30)); } } setEvents([]); setRevision((n) => n + 1); };
  const step = () => { const ev = cpu.step(); if (ev) setEvents((prev) => [ev, ...prev].slice(0, 30)); setRevision((n) => n + 1); };
  const trigger = (id: typeof INTERRUPTS[number]["id"]) => { cpu.triggerInterrupt(id); const ev = cpu.step(); if (ev) setEvents((prev) => [ev, ...prev].slice(0, 30)); setRevision((n) => n + 1); };
  const type = Math.max(0, Math.min(255, Number.parseInt(intType, 16) || 0));
  const vectorAddress = type * 4;
  const ip = (cpu.memory[vectorAddress] ?? 0) | ((cpu.memory[vectorAddress + 1] ?? 0) << 8);
  const cs = (cpu.memory[vectorAddress + 2] ?? 0) | ((cpu.memory[vectorAddress + 3] ?? 0) << 8);
  const activeRequest = Array.from({ length: 8 }, (_, i) => i).find((i) => (requests & (1 << i)) && !(mask & (1 << i)));
  const pollCpu = 96;

  return <div className="p-4 md:p-6 lg:p-8"><PageHeader eyebrow="Chapter 5 · Interrupt operations" title="Interrupt Laboratory" description="Trigger hardware requests on the real 8085 engine, derive 8086 vector entries, and explore 8259A request masking and priority." actions={<Button variant="outline" onClick={reset}><RotateCcw />Reset experiment</Button>} />
    <div className="grid gap-6 xl:grid-cols-2">
      <Panel title="8085 hardware interrupt bench" subtitle="Program enables interrupts and unmasks RST 7.5/6.5/5.5 using SIM" action={<Tag tone="green">Live CPU</Tag>}>
        <div className="grid grid-cols-5 gap-2">{INTERRUPTS.map((int) => <Button key={int.id} variant="outline" onClick={() => trigger(int.id)} className="flex-col h-auto py-3"><Zap className="text-signal-amber" /><span className="font-mono text-[10px]">{int.name}</span><span className="text-[9px] text-muted-foreground">{int.vector}</span></Button>)}</div>
        <div className="my-4 flex items-center justify-center gap-2 font-mono text-[10px] text-muted-foreground"><span>MAIN LOOP</span><ArrowDown className="size-4 text-primary" /><span>SAVE PC</span><ArrowDown className="size-4 text-primary" /><span>ISR</span><ArrowDown className="size-4 text-primary" /><span>RET</span></div>
        <div className="grid grid-cols-4 gap-2 text-center"><div className="rounded border p-2"><p className="text-[9px] text-muted-foreground">PC</p><p className="font-mono text-sm text-primary">{hex4(cpu.regs.PC)}H</p></div><div className="rounded border p-2"><p className="text-[9px] text-muted-foreground">SP</p><p className="font-mono text-sm">{hex4(cpu.regs.SP)}H</p></div><div className="rounded border p-2"><p className="text-[9px] text-muted-foreground">IE</p><p className="font-mono text-sm">{cpu.interrupts.IE ? 1 : 0}</p></div><div className="rounded border p-2"><p className="text-[9px] text-muted-foreground">ISR MARKERS</p><p className="font-mono text-[10px]">{[0x2600,0x2601,0x2602,0x2603].map((a) => hex2(cpu.memory[a] ?? 0)).join(" ")}</p></div></div>
        <Button size="sm" className="mt-3" onClick={step}>Execute next instruction</Button>
        <div className="mt-3 max-h-36 overflow-y-auto rounded border font-mono text-[10px]">{events.map((ev) => <div key={ev.stepNumber} className="border-b px-3 py-2"><span className="text-primary">{hex4(ev.pc)}H · {ev.mnemonic}</span><p className="mt-1 text-muted-foreground">{ev.explanation}</p></div>)}</div>
        <p className="mt-3 text-[10px] leading-4 text-muted-foreground">Reset loads the ISR program; use Execute next until EI has run before triggering maskable RST inputs. TRAP is always accepted.</p>
      </Panel>
      <Panel title="8086 Interrupt Vector Table" subtitle="256 entries × 4 bytes · IP low/high then CS low/high">
        <label className="text-xs text-muted-foreground">Interrupt type (hex)<Input value={intType} onChange={(e) => setIntType(e.target.value)} className="mt-1 w-32 font-mono" /></label>
        <div className="my-4 rounded-lg border border-primary/30 bg-primary/5 p-4 text-center"><p className="font-mono text-xs text-muted-foreground">TYPE {type.toString(16).toUpperCase().padStart(2,"0")}H × 4</p><p className="mt-2 font-mono text-2xl text-primary">IVT {vectorAddress.toString(16).toUpperCase().padStart(5,"0")}H</p><p className="mt-2 font-mono text-xs">Entry → {cs.toString(16).toUpperCase().padStart(4,"0")}:{ip.toString(16).toUpperCase().padStart(4,"0")}</p></div>
        <div className="grid grid-cols-4 gap-2">{["IP low","IP high","CS low","CS high"].map((label, i) => <div key={label} className="rounded border p-3 text-center"><p className="text-[9px] text-muted-foreground">{label}</p><p className="mt-1 font-mono text-sm">{hex2(cpu.memory[vectorAddress + i] ?? 0)}H</p><p className="font-mono text-[9px] text-primary">{(vectorAddress + i).toString(16).toUpperCase().padStart(5,"0")}</p></div>)}</div>
        <p className="mt-4 text-xs leading-5 text-muted-foreground">On an 8086 interrupt the CPU pushes FLAGS, clears IF/TF, pushes CS and IP, then loads CS:IP from this entry. IRET restores IP, CS and FLAGS.</p>
      </Panel>
      <Panel title="Intel 8259A PIC priority model" subtitle="Fixed priority IR0 highest → IR7 lowest; IMR bit 1 masks a request">
        <div className="grid grid-cols-8 gap-1">{Array.from({ length: 8 }, (_, i) => <button key={i} onClick={() => { setRequests((r) => r ^ (1 << i)); setInService(null); }} className={cn("rounded border py-3 font-mono text-[10px]", requests & (1 << i) ? "border-signal-amber/50 bg-signal-amber/10 text-signal-amber" : "text-muted-foreground", mask & (1 << i) && "opacity-40")}>IR{i}<span className="mt-1 block text-[8px]">{requests & (1 << i) ? "PENDING" : "IDLE"}</span></button>)}</div>
        <p className="mb-2 mt-4 text-xs text-muted-foreground">Interrupt Mask Register (IMR)</p><div className="grid grid-cols-8 gap-1">{Array.from({ length: 8 }, (_, i) => <button key={i} onClick={() => { setMask((m) => m ^ (1 << i)); setInService(null); }} className={cn("rounded border py-2 font-mono text-[10px]", mask & (1 << i) ? "bg-destructive/10 text-destructive" : "text-muted-foreground")}>M{i}={mask & (1 << i) ? 1 : 0}</button>)}</div>
        <div className="mt-4 flex items-center gap-3"><Button onClick={() => { if (activeRequest !== undefined) { setInService(activeRequest); setRequests((r) => r & ~(1 << activeRequest)); } }} disabled={activeRequest === undefined}>Acknowledge highest priority</Button><Tag tone={inService !== null ? "green" : "default"}>{inService !== null ? `ISR: IR${inService}` : "ISR: IDLE"}</Tag></div>
        <p className="mt-3 text-[10px] text-muted-foreground">This is a fixed-priority teaching model of IRR, IMR and ISR; cascading and rotating-priority modes are not emulated.</p>
      </Panel>
      <Panel title="Polling versus interrupt-driven I/O" subtitle="Conceptual comparison for a slow keyboard device">
        <div className="grid grid-cols-2 gap-4"><div className="rounded border p-4"><p className="text-sm font-medium">Polling loop</p><p className="my-3 font-mono text-4xl text-signal-amber">{pollCpu}%</p><p className="text-xs text-muted-foreground">CPU cycles spent querying status</p><div className="mt-3 h-2 rounded bg-muted"><div className="h-full w-[96%] rounded bg-signal-amber" /></div><p className="mt-3 font-mono text-[10px]">READ STATUS → TEST → JMP</p></div><div className="rounded border p-4"><p className="text-sm font-medium">Interrupt driven</p><p className="my-3 font-mono text-4xl text-signal-emerald">4%</p><p className="text-xs text-muted-foreground">Illustrative ISR service overhead</p><div className="mt-3 h-2 rounded bg-muted"><div className="h-full w-[4%] rounded bg-signal-emerald" /></div><p className="mt-3 font-mono text-[10px]">MAIN TASK → IRQ → ISR → RET</p></div></div><p className="mt-4 text-[10px] text-muted-foreground">Percentages are illustrative teaching values, not measurements from a physical device.</p>
      </Panel>
    </div>
  </div>;
}
