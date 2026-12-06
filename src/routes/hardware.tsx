import { createFileRoute } from "@tanstack/react-router";
import { useRef, useState } from "react";
import { Cpu, Lightbulb, Play, RotateCcw, StepForward } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CodeEditor } from "@/components/CodeEditor";
import { BitRow, PageHeader, Panel, Tag } from "@/components/LabUi";
import { Cpu8085, hex2, type ExecutionEvent8085 } from "@/emulators/cpu8085";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/hardware")({ head: () => ({ meta: [
  { title: "Virtual Hardware Laboratory · MicroLab" }, { name: "description", content: "Connect an actual 8085 program to LEDs, seven-segment displays, switches, LCD output and a buzzer." },
  { property: "og:title", content: "CPU-connected Virtual Hardware Laboratory" }, { property: "og:description", content: "Virtual peripherals respond to actual IN and OUT instruction execution." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" },
] }), component: HardwareLab });

const HARDWARE_PROGRAM = `; Port map: 00H switches (IN), 01H LEDs/7-seg (OUT), 02H LCD (OUT), 03H buzzer (OUT)
ORG 2000H
IN 00H
MOV B, A
OUT 01H
OUT 02H
ANI 01H
OUT 03H
MOV A, B
HLT`;

function HardwareLab() {
  const cpuRef = useRef<Cpu8085 | null>(null); if (!cpuRef.current) cpuRef.current = new Cpu8085();
  const cpu = cpuRef.current;
  const [source, setSource] = useState(HARDWARE_PROGRAM);
  const [events, setEvents] = useState<ExecutionEvent8085[]>([]);
  const [revision, setRevision] = useState(0);
  const [error, setError] = useState("");
  const [components, setComponents] = useState({ led: true, seven: true, switches: true, lcd: true, buzzer: true });
  const refresh = () => setRevision((n) => n + 1);
  const assemble = () => { const result = cpu.assembleAndLoad(source, 0x2000, true); setEvents([]); setError(result.ok ? "" : result.errors.map((e) => `Line ${e.line}: ${e.message}`).join("\n")); refresh(); return result.ok; };
  const run = () => { if (!assemble()) return; const result = cpu.run(); const evs: ExecutionEvent8085[] = []; for (const snap of cpu.history) evs.push(snap.event); setEvents(evs.reverse().slice(0, 30)); refresh(); };
  const step = () => { const ev = cpu.step(); if (ev) setEvents((prev) => [ev, ...prev].slice(0, 30)); refresh(); };
  const output = cpu.ioPorts[1] ?? 0;
  const switches = cpu.ioPorts[0] ?? 0;
  const lcd = cpu.ioPorts[2] ?? 0;
  const buzzer = cpu.ioPorts[3] ?? 0;

  return <div className="p-4 md:p-6 lg:p-8"><PageHeader eyebrow="CPU-connected virtual bench" title="Virtual Hardware Laboratory" description="Every output below comes from a real OUT instruction; the switch bank supplies the byte read by IN 00H. Configure the port map, then execute." actions={<><Button variant="outline" onClick={assemble}><RotateCcw />Reset circuit</Button><Button variant="outline" onClick={step}><StepForward />Step</Button><Button onClick={run}><Play />Run program</Button></>} />
    <div className="grid gap-6 xl:grid-cols-[380px_1fr]">
      <div className="space-y-4"><Panel title="Hardware program" subtitle="Port 00H IN · 01H LEDs · 02H LCD · 03H buzzer"><CodeEditor value={source} onChange={setSource} className="h-80" />{error && <pre className="mt-2 whitespace-pre-wrap text-[10px] text-destructive">{error}</pre>}<div className="mt-3 flex gap-2"><Tag tone="cyan">8085 CPU</Tag><Tag>64 KB RAM</Tag><Tag>4 I/O ports</Tag></div></Panel><Panel title="Component configuration" subtitle="Toggle modules on the fixed teaching backplane"><div className="grid grid-cols-2 gap-2">{Object.entries(components).map(([key, on]) => <button key={key} onClick={() => setComponents((c) => ({ ...c, [key]: !on }))} className={cn("rounded border px-3 py-2 text-left text-xs capitalize", on ? "border-primary/40 bg-primary/10 text-primary" : "text-muted-foreground")}>{key === "seven" ? "7-segment" : key} {on ? "· connected" : "· removed"}</button>)}</div><p className="mt-3 text-[10px] leading-4 text-muted-foreground">This fixed-backplane laboratory uses selectable modules and documented port mappings rather than free-form pin routing. Removed modules retain the CPU port value but are disconnected from the display.</p></Panel><Panel title="Bus monitor" flush><div className="max-h-48 overflow-y-auto">{events.length ? events.map((ev) => <div key={ev.stepNumber} className="border-b p-3 font-mono text-[10px]"><p className="text-primary">{hex2(ev.opcode)}H · {ev.mnemonic}</p>{ev.ioWrites.map((w) => <p key={w.port} className="mt-1 text-signal-emerald">OUT {hex2(w.port)}H ← {hex2(w.value)}H</p>)}{ev.ioReads.map((r) => <p key={r.port} className="mt-1 text-signal-cyan">IN {hex2(r.port)}H → {hex2(r.value)}H</p>)}</div>) : <p className="p-4 text-xs text-muted-foreground">No bus activity yet.</p>}</div></Panel></div>
      <Panel title="Microprocessor training backplane" subtitle="Live values read directly from CPU I/O ports" action={<Tag tone="green">CPU linked</Tag>}>
        <div className="rounded-xl border lab-grid-bg bg-background p-4 md:p-6">
          <div className="mb-6 flex items-center justify-between rounded-lg border bg-card p-4"><div className="flex items-center gap-3"><span className="grid size-12 place-items-center rounded bg-primary/10 text-primary"><Cpu className="size-6" /></span><div><p className="font-mono text-sm">INTEL 8085A</p><p className="font-mono text-[10px] text-muted-foreground">PC {cpu.regs.PC.toString(16).toUpperCase().padStart(4,"0")}H · {cpu.halted ? "HALT" : "READY"}</p></div></div><div className="text-right font-mono text-[10px] text-muted-foreground"><p>DATA BUS D7–D0</p><p className="mt-1 text-primary">{output.toString(2).padStart(8,"0")}</p></div></div>
          <div className="grid gap-5 md:grid-cols-2">
            <div className={cn("rounded-lg border bg-card p-4", !components.led && "opacity-30")}><div className="mb-4 flex justify-between"><p className="text-xs">LED bank · Port 01H</p><Lightbulb className="size-4 text-signal-amber" /></div><div className="grid grid-cols-8 gap-2">{Array.from({ length: 8 }, (_, i) => 7 - i).map((bit) => <div key={bit} className="text-center"><div className={cn("mx-auto aspect-square rounded-full border-4", components.led && output & (1 << bit) ? "border-signal-emerald bg-signal-emerald shadow-[0_0_16px_var(--signal-emerald)]" : "border-muted bg-muted")} /><p className="mt-1 font-mono text-[8px] text-muted-foreground">D{bit}</p></div>)}</div><p className="mt-4 text-center font-mono text-lg">{hex2(output)}H</p></div>
            <div className={cn("rounded-lg border bg-card p-4", !components.switches && "opacity-30")}><p className="mb-4 text-xs">DIP switches · Port 00H input</p><div className="grid grid-cols-8 gap-2">{Array.from({ length: 8 }, (_, i) => 7 - i).map((bit) => <button key={bit} disabled={!components.switches} onClick={() => { cpu.ioPorts[0] = switches ^ (1 << bit); refresh(); }} className="text-center"><div className={cn("relative h-12 rounded border bg-muted", components.switches && switches & (1 << bit) && "border-primary")}><span className={cn("absolute left-1 right-1 h-5 rounded bg-secondary-foreground transition-all", switches & (1 << bit) ? "top-1" : "bottom-1")} /></div><p className="mt-1 font-mono text-[8px] text-muted-foreground">D{bit}</p></button>)}</div><p className="mt-4 text-center font-mono text-lg">{hex2(switches)}H</p></div>
            <div className={cn("rounded-lg border bg-card p-4", !components.seven && "opacity-30")}><p className="mb-2 text-xs">Hexadecimal display · Port 01H low nibble</p><div className="grid h-28 place-items-center rounded bg-background"><span className="font-mono text-7xl font-semibold text-signal-rose">{components.seven ? (output & 0x0f).toString(16).toUpperCase() : "—"}</span></div><p className="mt-2 text-center font-mono text-[10px] text-muted-foreground">HEX DECODER · {hex2(output)}H</p></div>
            <div className={cn("rounded-lg border bg-card p-4", !components.lcd && "opacity-30")}><p className="mb-2 text-xs">Character LCD · Port 02H</p><div className="grid h-28 place-items-center rounded border border-signal-emerald/30 bg-signal-emerald/5"><div className="text-center"><p className="font-mono text-4xl text-signal-emerald">{components.lcd && lcd >= 32 && lcd < 127 ? String.fromCharCode(lcd) : `0x${hex2(lcd)}`}</p><p className="mt-2 font-mono text-[9px] text-signal-emerald">LCD1602 TEACHING DISPLAY</p></div></div></div>
          </div>
          <div className={cn("mt-5 flex items-center justify-between rounded-lg border bg-card p-4", !components.buzzer && "opacity-30")}><div><p className="text-xs">Piezo buzzer · Port 03H bit 0</p><p className="mt-1 text-[10px] text-muted-foreground">ANI 01H isolates the control bit before OUT</p></div><div className={cn("grid size-12 place-items-center rounded-full border font-mono text-xs", components.buzzer && buzzer & 1 ? "border-signal-amber bg-signal-amber/15 text-signal-amber animate-signal-pulse" : "text-muted-foreground")}>{components.buzzer && buzzer & 1 ? "ON" : "OFF"}</div></div>
        </div>
      </Panel>
    </div>
  </div>;
}
