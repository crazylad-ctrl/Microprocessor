import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { Download, Pause, Play, RotateCcw, Save, StepBack, StepForward, StopCircle, Upload } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { CodeEditor } from "@/components/CodeEditor";
import { BitRow, formatNumber, PageHeader, Panel, Tag } from "@/components/LabUi";
import { useMicroLabStore } from "@/store/microlabStore";
import { Cpu8085, EXAMPLES_8085, hex2, hex4, type AssembledProgram8085, type ExecutionEvent8085 } from "@/emulators/cpu8085";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/simulator-8085")({
  head: () => ({ meta: [
    { title: "Intel 8085 Simulator · MicroLab" },
    { name: "description", content: "Assemble and execute Intel 8085 programs with live CPU data flow, machine cycles, memory and reverse debugging." },
    { property: "og:title", content: "Intel 8085 Visual Simulator · MicroLab" },
    { property: "og:description", content: "Watch every real instruction change the 8085 CPU state." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" },
  ] }),
  component: Simulator8085,
});

function Simulator8085() {
  const { state, update, recordExecution } = useMicroLabStore();
  const cpuRef = useRef<Cpu8085 | null>(null);
  if (!cpuRef.current) cpuRef.current = new Cpu8085();
  const cpu = cpuRef.current;
  const [source, setSource] = useState(EXAMPLES_8085[0]!.code);
  const [assembled, setAssembled] = useState<AssembledProgram8085 | null>(null);
  const [events, setEvents] = useState<ExecutionEvent8085[]>([]);
  const [revision, setRevision] = useState(0);
  const [running, setRunning] = useState(false);
  const [memoryAddress, setMemoryAddress] = useState("2500");
  const [breakpoint, setBreakpoint] = useState("");
  const [exampleId, setExampleId] = useState(EXAMPLES_8085[0]!.id);
  const fileRef = useRef<HTMLInputElement>(null);
  const current = events[0];
  const refresh = () => setRevision((n) => n + 1);

  const assemble = (code = source) => {
    setRunning(false);
    const result = cpu.assembleAndLoad(code, 0x2000, true);
    setAssembled(result);
    setEvents([]);
    refresh();
    if (result.ok) {
      const example = EXAMPLES_8085.find((e) => e.code === code);
      if (example?.preloadMemory) for (const [a, v] of Object.entries(example.preloadMemory)) cpu.memory[Number(a)] = v;
      toast.success(`Assembled ${result.bytes.size} bytes at ${hex4(result.origin)}H`);
    } else toast.error(`${result.errors.length} assembler error${result.errors.length === 1 ? "" : "s"}`);
    return result;
  };

  useEffect(() => { assemble(); /* initial verified example */ // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (state.activeEditor8085) {
      setSource(state.activeEditor8085);
      assemble(state.activeEditor8085);
      update((s) => ({ ...s, activeEditor8085: null }));
    }
    // Load only when a project or lab hands code to this workspace.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.activeEditor8085]);

  useEffect(() => {
    if (!running) return;
    const timer = window.setInterval(() => {
      if (cpu.halted || (cpu.totalInstructions > 0 && cpu.breakpoints.has(cpu.regs.PC))) { setRunning(false); return; }
      const event = cpu.step();
      if (!event) { setRunning(false); return; }
      setEvents((prev) => [event, ...prev].slice(0, 100));
      refresh();
    }, state.simSpeedMs);
    return () => window.clearInterval(timer);
  }, [running, state.simSpeedMs, cpu]);

  const start = () => {
    if (!assembled?.ok) { const result = assemble(); if (!result.ok) return; }
    if (cpu.halted) assemble();
    recordExecution("8085");
    setRunning(true);
  };
  const step = () => {
    if (!assembled?.ok && !assemble().ok) return;
    const event = cpu.step();
    if (event) setEvents((prev) => [event, ...prev].slice(0, 100));
    refresh();
  };
  const back = () => {
    cpu.stepBack();
    setEvents((prev) => prev.slice(1));
    refresh();
  };
  const reset = () => { setRunning(false); assemble(); };
  const applyBreakpoint = () => {
    const address = Number.parseInt(breakpoint.replace(/H$/i, ""), 16);
    if (!Number.isFinite(address) || address < 0 || address > 0xffff) { toast.error("Enter a 16-bit hexadecimal address"); return; }
    cpu.breakpoints.add(address);
    toast.success(`Breakpoint set at ${hex4(address)}H`);
  };
  const saveProject = () => {
    update((s) => ({ ...s, projects: [{ id: `proj-${Date.now()}`, name: `8085 Program ${s.projects.length + 1}`, folder: "My Programs", processor: "8085", code: source, updatedAt: new Date().toISOString().slice(0, 10) }, ...s.projects] }));
    toast.success("Program saved to My Projects");
  };
  const exportSource = () => {
    const url = URL.createObjectURL(new Blob([source], { type: "text/plain" }));
    const anchor = document.createElement("a"); anchor.href = url; anchor.download = "microlab-8085.asm"; anchor.click(); URL.revokeObjectURL(url);
  };
  const importSource = async (file?: File) => {
    if (!file) return;
    const text = await file.text(); setSource(text); assemble(text);
  };
  const memoryStart = Number.parseInt(memoryAddress.replace(/H$/i, ""), 16);
  const safeStart = Number.isFinite(memoryStart) ? Math.max(0, Math.min(0xfff0, memoryStart & 0xfff0)) : 0x2500;
  const changedAddresses = new Set(current?.memoryWrites.map((w) => w.address) ?? []);
  const selectedExample = EXAMPLES_8085.find((e) => e.id === exampleId);

  return <div className="p-4 md:p-6">
    <PageHeader eyebrow="Intel 8085 · 8-bit NMOS" title="8085 Simulator" description="A real instruction engine with a two-pass assembler, 64 KB memory, precise flags, machine cycles and reverse debugging." actions={<><input ref={fileRef} type="file" accept=".asm,.txt" className="hidden" onChange={(e) => importSource(e.target.files?.[0])} /><Button variant="outline" onClick={() => fileRef.current?.click()}><Upload />Import</Button><Button variant="outline" onClick={exportSource}><Download />Export</Button><Button variant="outline" onClick={saveProject}><Save />Save</Button></>} />
    <div className="mb-4 flex flex-wrap items-center gap-2 rounded-lg border bg-card p-2">
      <Button size="sm" onClick={() => assemble()}><RotateCcw />Assemble</Button>
      <Button size="sm" onClick={running ? () => setRunning(false) : start}>{running ? <Pause /> : <Play />}{running ? "Pause" : "Run"}</Button>
      <Button size="sm" variant="outline" onClick={step} disabled={running}><StepForward />Step</Button>
      <Button size="sm" variant="outline" onClick={back} disabled={!events.length || running}><StepBack />Step back</Button>
      <Button size="sm" variant="outline" onClick={() => setRunning(false)} disabled={!running}><StopCircle />Stop</Button>
      <Button size="sm" variant="ghost" onClick={reset}>Reset</Button>
      <span className="mx-1 h-5 w-px bg-border" />
      <label className="flex items-center gap-2 text-xs text-muted-foreground">Speed <input aria-label="Simulation speed" type="range" min="50" max="1000" step="50" value={1050 - state.simSpeedMs} onChange={(e) => update((s) => ({ ...s, simSpeedMs: 1050 - Number(e.target.value) }))} className="w-24 accent-primary" /></label>
      <div className="ml-auto flex items-center gap-1"><Input value={breakpoint} onChange={(e) => setBreakpoint(e.target.value)} placeholder="Break at 200AH" aria-label="Breakpoint address" className="h-8 w-32 font-mono text-xs" /><Button size="sm" variant="secondary" onClick={applyBreakpoint}>Set</Button></div>
    </div>

    <div className="grid gap-4 xl:grid-cols-[minmax(280px,0.85fr)_minmax(400px,1.35fr)_minmax(280px,0.85fr)]">
      <div className="space-y-4">
        <Panel title="Assembly editor" subtitle="Intel 8085 syntax · ORG supported" action={<Tag tone="cyan">2-pass</Tag>}>
          <select aria-label="Example program" value={exampleId} onChange={(e) => { const ex = EXAMPLES_8085.find((x) => x.id === e.target.value); if (ex) { setExampleId(ex.id); setSource(ex.code); assemble(ex.code); } }} className="mb-3 h-9 w-full rounded-md border bg-background px-2 text-xs">{EXAMPLES_8085.map((e) => <option key={e.id} value={e.id}>{e.category} — {e.title}</option>)}</select>
          <CodeEditor value={source} onChange={setSource} errorLines={assembled?.errors.map((e) => e.line) ?? []} className="h-[390px]" />
          {assembled && !assembled.ok && <div className="mt-3 max-h-28 space-y-1 overflow-y-auto rounded-md border border-destructive/30 bg-destructive/5 p-2">{assembled.errors.map((e, i) => <p key={i} className="font-mono text-[10px] text-destructive">Line {e.line}: {e.message}</p>)}</div>}
          {selectedExample && <p className="mt-3 text-[11px] leading-5 text-muted-foreground">{selectedExample.description}</p>}
        </Panel>
        <Panel title="Assembler map" subtitle={assembled?.ok ? `${assembled.lines.length} instructions · origin ${hex4(assembled.origin)}H` : "Assemble to generate machine code"} flush>
          <div className="max-h-48 overflow-y-auto font-mono text-[10px]">{assembled?.lines.map((line) => <div key={`${line.line}-${line.address}`} className={cn("grid grid-cols-[58px_1fr] gap-2 border-b px-3 py-1.5", current?.pc === line.address && "bg-primary/10 text-primary")}><span>{hex4(line.address)} <span className="text-muted-foreground">{line.bytes.map(hex2).join(" ")}</span></span><span className="truncate">{line.mnemonic}</span></div>)}</div>
        </Panel>
      </div>

      <div className="space-y-4">
        <Panel title="Watch the CPU think" subtitle={current ? `${current.mnemonic} · ${current.tStates} T-states` : "Assembled state · ready to fetch"} action={<Tag tone={cpu.halted ? "amber" : running ? "green" : "default"}>{cpu.halted ? "Halted" : running ? "Executing" : "Ready"}</Tag>}>
          <div className="relative overflow-hidden rounded-md lab-grid-bg bg-background p-3">
            <svg viewBox="0 0 600 290" className="h-auto w-full" role="img" aria-label="Live Intel 8085 architecture and data flow">
              <path d="M40 42 H560 M40 246 H560 M110 42 V246 M490 42 V246 M300 42 V246" fill="none" stroke="var(--border)" strokeWidth="2" />
              <path d="M110 110 H205 M395 110 H490 M300 75 V105 M300 145 V195" fill="none" stroke={current ? "var(--primary)" : "var(--border)"} strokeWidth={current ? 3 : 2} className={current ? "animate-signal-pulse" : ""} />
              <g><rect x="205" y="65" width="190" height="90" rx="8" fill="var(--card)" stroke={current?.dataFlow.some((f) => f.viaAlu || f.aluOp) ? "var(--primary)" : "var(--border)"} /><text x="300" y="99" textAnchor="middle" fill="var(--foreground)" fontSize="17" fontWeight="600">8-bit ALU</text><text x="300" y="123" textAnchor="middle" fill="var(--muted-foreground)" fontSize="11">{current?.dataFlow.find((f) => f.aluOp)?.aluOp ?? "Arithmetic · Logic · Flags"}</text></g>
              <g><rect x="25" y="65" width="85" height="90" rx="6" fill="var(--card)" stroke={current?.changedRegisters.includes("A") ? "var(--primary)" : "var(--border)"} /><text x="67" y="96" textAnchor="middle" fill="var(--muted-foreground)" fontSize="11">ACCUMULATOR</text><text x="67" y="125" textAnchor="middle" fill="var(--foreground)" fontSize="22" fontFamily="monospace">{hex2(cpu.regs.A)}H</text></g>
              <g><rect x="490" y="65" width="85" height="90" rx="6" fill="var(--card)" stroke={current?.changedRegisters.some((r) => ["B","C","D","E","H","L"].includes(r)) ? "var(--primary)" : "var(--border)"} /><text x="532" y="96" textAnchor="middle" fill="var(--muted-foreground)" fontSize="11">REGISTER ARRAY</text><text x="532" y="120" textAnchor="middle" fill="var(--foreground)" fontSize="13" fontFamily="monospace">B C D E</text><text x="532" y="140" textAnchor="middle" fill="var(--foreground)" fontSize="13" fontFamily="monospace">H L · W Z</text></g>
              <g><rect x="25" y="185" width="150" height="60" rx="6" fill="var(--card)" stroke="var(--border)" /><text x="100" y="208" textAnchor="middle" fill="var(--muted-foreground)" fontSize="10">INSTRUCTION REGISTER</text><text x="100" y="231" textAnchor="middle" fill="var(--primary)" fontSize="16" fontFamily="monospace">{current ? `${hex2(current.opcode)}H` : "—"}</text></g>
              <g><rect x="225" y="195" width="150" height="50" rx="6" fill="var(--card)" stroke="var(--border)" /><text x="300" y="216" textAnchor="middle" fill="var(--muted-foreground)" fontSize="10">TIMING & CONTROL</text><text x="300" y="234" textAnchor="middle" fill="var(--foreground)" fontSize="11" fontFamily="monospace">{cpu.totalTStates} T-states</text></g>
              <g><rect x="425" y="185" width="150" height="60" rx="6" fill="var(--card)" stroke="var(--border)" /><text x="500" y="208" textAnchor="middle" fill="var(--muted-foreground)" fontSize="10">ADDRESS / DATA BUFFER</text><text x="500" y="231" textAnchor="middle" fill="var(--primary)" fontSize="14" fontFamily="monospace">{hex4(cpu.regs.PC)}H</text></g>
              <text x="300" y="28" textAnchor="middle" fill="var(--muted-foreground)" fontSize="10" letterSpacing="2">INTERNAL 8-BIT DATA BUS</text>
            </svg>
          </div>
          <div className="mt-3 rounded-md border bg-background p-3"><p className="text-xs leading-5 text-muted-foreground">{current?.explanation ?? "Press Step to fetch the opcode at PC. Data paths and values below are generated by the execution engine, not decorative animation."}</p>{current?.dataFlow.length ? <div className="mt-2 flex flex-wrap gap-2">{current.dataFlow.map((f, i) => <Tag key={i} tone="cyan">{f.from} → {f.to}: {f.value}{f.aluOp ? ` (${f.aluOp})` : ""}</Tag>)}</div> : null}</div>
        </Panel>
        <Panel title="Machine cycles & execution trace" subtitle={`${cpu.totalInstructions} instructions retired · ${cpu.totalTStates} total T-states`} flush>
          <div className="max-h-64 overflow-y-auto">{current?.machineCycles && <div className="flex flex-wrap gap-2 border-b bg-muted/30 p-3">{current.machineCycles.map((cycle, i) => <div key={i} className="rounded border bg-card px-2 py-1 font-mono text-[10px]"><span className="text-primary">{cycle.type}</span> · {cycle.tStates}T · {hex4(cycle.address)}H · {hex2(cycle.data)}H</div>)}</div>}
            {events.length ? events.slice(0, 16).map((event) => <div key={event.stepNumber} className="grid grid-cols-[45px_60px_1fr] gap-2 border-b px-3 py-2 font-mono text-[10px]"><span className="text-muted-foreground">#{event.stepNumber}</span><span className="text-primary">{hex4(event.pc)}H</span><span>{event.mnemonic}</span></div>) : <p className="p-6 text-center text-xs text-muted-foreground">Execution trace is empty. Run or step the program.</p>}</div>
        </Panel>
      </div>

      <div className="space-y-4">
        <Panel title="Registers & flags" subtitle={`Number format: ${state.numberFormat}`} action={<select aria-label="Number format" value={state.numberFormat} onChange={(e) => update((s) => ({ ...s, numberFormat: e.target.value as typeof s.numberFormat }))} className="rounded border bg-background px-2 py-1 font-mono text-[10px]"><option value="hex">HEX</option><option value="dec">DEC</option><option value="bin">BIN</option></select>}>
          <div className="grid grid-cols-2 gap-2">{(["A","B","C","D","E","H","L","SP","PC"] as const).map((reg) => <label key={reg} className={cn("rounded-md border p-2", current?.changedRegisters.includes(reg) && "border-primary/50 bg-primary/5")}><span className="mb-1 flex justify-between font-mono text-[10px] text-muted-foreground"><span>{reg}</span>{["SP","PC"].includes(reg) && <span>16-bit</span>}</span><input aria-label={`Register ${reg}`} key={`${reg}-${revision}`} defaultValue={formatNumber(cpu.regs[reg], reg === "SP" || reg === "PC" ? 16 : 8, state.numberFormat).replace(/[HB]$/, "")} onBlur={(e) => { const n = Number.parseInt(e.target.value, state.numberFormat === "dec" ? 10 : state.numberFormat === "bin" ? 2 : 16); if (Number.isFinite(n)) { cpu.regs[reg] = n & (reg === "SP" || reg === "PC" ? 0xffff : 0xff); refresh(); } }} className="w-full bg-transparent font-mono text-lg text-foreground outline-none" /></label>)}</div>
          <div className="mt-3 grid grid-cols-3 gap-2 rounded-md border p-2 text-center font-mono text-[10px]"><span>BC {hex4(cpu.getBC())}H</span><span>DE {hex4(cpu.getDE())}H</span><span>HL {hex4(cpu.getHL())}H</span></div>
          <div className="mt-4 grid grid-cols-5 gap-1">{(["S","Z","AC","P","CY"] as const).map((flag) => <div key={flag} className={cn("rounded border py-2 text-center", cpu.flags[flag] ? "border-primary/40 bg-primary/10 text-primary" : "text-muted-foreground", current?.changedFlags.includes(flag) && "ring-1 ring-signal-amber")}><p className="font-mono text-[10px]">{flag}</p><p className="mt-1 font-mono text-sm">{cpu.flags[flag] ? 1 : 0}</p></div>)}</div>
          <div className="mt-3"><p className="mb-1 font-mono text-[10px] text-muted-foreground">ACCUMULATOR BITS</p><BitRow value={cpu.regs.A} /></div>
        </Panel>
        <Panel title="64 KB memory" subtitle="Editable bytes · click outside to commit" action={<Input aria-label="Memory start address" value={memoryAddress} onChange={(e) => setMemoryAddress(e.target.value)} className="h-7 w-20 font-mono text-[10px]" />}>
          <div className="overflow-x-auto"><table className="w-full font-mono text-[10px]"><thead><tr className="text-muted-foreground"><th className="pb-2 text-left">ADDR</th>{Array.from({ length: 8 }, (_, i) => <th key={i} className="pb-2">+{i}</th>)}<th className="pb-2 text-right">ASCII</th></tr></thead><tbody>{Array.from({ length: 12 }, (_, row) => { const base = safeStart + row * 8; return <tr key={base} className="border-t"><td className="py-1 text-primary">{hex4(base)}</td>{Array.from({ length: 8 }, (_, col) => { const a = base + col; return <td key={a}><input aria-label={`Memory ${hex4(a)}`} key={`${a}-${revision}`} defaultValue={hex2(cpu.memory[a] ?? 0)} onBlur={(e) => { const v = Number.parseInt(e.target.value, 16); if (Number.isFinite(v)) { cpu.memory[a] = v & 0xff; refresh(); } }} className={cn("w-7 rounded bg-transparent text-center outline-none focus:bg-accent", changedAddresses.has(a) && "bg-signal-amber/15 text-signal-amber")} /></td>; })}<td className="text-right text-muted-foreground">{Array.from({ length: 8 }, (_, col) => { const v = cpu.memory[base + col] ?? 0; return v >= 32 && v < 127 ? String.fromCharCode(v) : "."; }).join("")}</td></tr>; })}</tbody></table></div>
        </Panel>
        <Panel title="I/O & stack" subtitle="256 input/output ports · stack grows downward"><div className="grid grid-cols-2 gap-3 text-xs"><div className="rounded border p-3"><p className="mb-2 text-muted-foreground">Port 01H</p><p className="font-mono text-xl">{hex2(cpu.ioPorts[1] ?? 0)}H</p><BitRow value={cpu.ioPorts[1] ?? 0} /></div><div className="rounded border p-3"><p className="mb-2 text-muted-foreground">Stack top · SP {hex4(cpu.regs.SP)}H</p><p className="font-mono text-sm">{hex2(cpu.memory[cpu.regs.SP] ?? 0)} {hex2(cpu.memory[(cpu.regs.SP + 1) & 0xffff] ?? 0)}</p><p className="mt-2 text-[10px] text-muted-foreground">IE={cpu.interrupts.IE ? 1 : 0} · SOD={cpu.interrupts.sod ? 1 : 0} · SID={cpu.interrupts.sid ? 1 : 0}</p></div></div></Panel>
      </div>
    </div>
  </div>;
}
