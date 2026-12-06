import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { Download, Pause, Play, RotateCcw, Save, StepBack, StepForward } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { CodeEditor } from "@/components/CodeEditor";
import { formatNumber, PageHeader, Panel, Tag } from "@/components/LabUi";
import { useMicroLabStore } from "@/store/microlabStore";
import { Cpu8086, EXAMPLES_8086, hex2_86, hex4_86, hex5_86, physicalAddress, type AssembledProgram8086, type ExecutionEvent8086 } from "@/emulators/cpu8086";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/simulator-8086")({
  head: () => ({ meta: [
    { title: "Intel 8086 Simulator · MicroLab" },
    { name: "description", content: "Execute MASM-style Intel 8086 code with live BIU/EU activity, segmented memory, DOS terminal and reverse debugging." },
    { property: "og:title", content: "Intel 8086 Visual Simulator · MicroLab" },
    { property: "og:description", content: "Explore 8086 execution, prefetching, segmentation and interrupt services." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" },
  ] }),
  component: Simulator8086,
});

function Simulator8086() {
  const { state, update, recordExecution } = useMicroLabStore();
  const cpuRef = useRef<Cpu8086 | null>(null);
  if (!cpuRef.current) cpuRef.current = new Cpu8086();
  const cpu = cpuRef.current;
  const [source, setSource] = useState(EXAMPLES_8086[0]!.code);
  const [program, setProgram] = useState<AssembledProgram8086 | null>(null);
  const [events, setEvents] = useState<ExecutionEvent8086[]>([]);
  const [revision, setRevision] = useState(0);
  const [running, setRunning] = useState(false);
  const [exampleId, setExampleId] = useState(EXAMPLES_8086[0]!.id);
  const [terminalInput, setTerminalInput] = useState("");
  const [breakpoint, setBreakpoint] = useState("");
  const current = events[0];
  const refresh = () => setRevision((n) => n + 1);

  const assemble = (code = source) => {
    setRunning(false);
    const result = cpu.assembleAndLoad(code);
    setProgram(result); setEvents([]); refresh();
    if (result.ok) toast.success(`MASM pipeline complete · ${result.instructionList.length} instructions`);
    else toast.error(`${result.errors.length} assembler error${result.errors.length === 1 ? "" : "s"}`);
    return result;
  };
  useEffect(() => { assemble(); /* initial verified example */ // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    if (state.activeEditor8086) {
      setSource(state.activeEditor8086); assemble(state.activeEditor8086);
      update((s) => ({ ...s, activeEditor8086: null }));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.activeEditor8086]);
  useEffect(() => {
    if (!running) return;
    const timer = window.setInterval(() => {
      if (cpu.halted || cpu.waitingForInput || (cpu.totalInstructions > 0 && cpu.breakpoints.has(cpu.regs.IP))) { setRunning(false); return; }
      const event = cpu.step();
      if (!event) { setRunning(false); return; }
      setEvents((prev) => [event, ...prev].slice(0, 100)); refresh();
    }, state.simSpeedMs);
    return () => window.clearInterval(timer);
  }, [running, state.simSpeedMs, cpu]);

  const start = () => {
    if (!program?.ok && !assemble().ok) return;
    if (cpu.halted) assemble();
    recordExecution("8086"); setRunning(true);
  };
  const step = () => {
    if (!program?.ok && !assemble().ok) return;
    const event = cpu.step();
    if (event) setEvents((prev) => [event, ...prev].slice(0, 100));
    refresh();
  };
  const back = () => { cpu.stepBack(); setEvents((prev) => prev.slice(1)); refresh(); };
  const save = () => {
    update((s) => ({ ...s, projects: [{ id: `proj-${Date.now()}`, name: `8086 Program ${s.projects.length + 1}`, folder: "My Programs", processor: "8086", code: source, updatedAt: new Date().toISOString().slice(0, 10) }, ...s.projects] }));
    toast.success("Program saved to My Projects");
  };
  const exportSource = () => {
    const url = URL.createObjectURL(new Blob([source], { type: "text/plain" }));
    const anchor = document.createElement("a"); anchor.href = url; anchor.download = "microlab-8086.asm"; anchor.click(); URL.revokeObjectURL(url);
  };
  const setBreak = () => {
    const n = Number.parseInt(breakpoint.replace(/H$/i, ""), 16);
    if (!Number.isFinite(n) || n < 0 || n > 0xffff) { toast.error("Enter a 16-bit IP offset in hexadecimal"); return; }
    cpu.breakpoints.add(n); toast.success(`Breakpoint set at CS:${hex4_86(n)}H`);
  };
  const provideInput = () => { cpu.provideInput(terminalInput); setTerminalInput(""); refresh(); if (running) return; setRunning(true); };
  const regs16 = ["AX","BX","CX","DX","SP","BP","SI","DI","CS","DS","SS","ES","IP"] as const;
  const flags = ["CF","PF","AF","ZF","SF","TF","IF","DF","OF"] as const;
  const dataBase = physicalAddress(cpu.regs.DS, 0);
  const stackBase = physicalAddress(cpu.regs.SS, cpu.regs.SP);

  return <div className="p-4 md:p-6">
    <PageHeader eyebrow="Intel 8086 · 16-bit x86" title="8086 Simulator" description="MASM/TASM-style assembly, a separate 1 MB segmented-memory engine, live prefetch queue, and emulated DOS/BIOS terminal services." actions={<><Button variant="outline" onClick={exportSource}><Download />Export</Button><Button variant="outline" onClick={save}><Save />Save project</Button></>} />
    <div className="mb-4 flex flex-wrap items-center gap-2 rounded-lg border bg-card p-2">
      <Button size="sm" onClick={() => assemble()}><RotateCcw />Assemble</Button><Button size="sm" onClick={running ? () => setRunning(false) : start}>{running ? <Pause /> : <Play />}{running ? "Pause" : "Run"}</Button><Button size="sm" variant="outline" onClick={step} disabled={running}><StepForward />Step</Button><Button size="sm" variant="outline" onClick={back} disabled={!events.length || running}><StepBack />Step back</Button><Button size="sm" variant="ghost" onClick={() => assemble()}>Reset</Button>
      <label className="ml-2 flex items-center gap-2 text-xs text-muted-foreground">Speed <input aria-label="Simulation speed" type="range" min="50" max="1000" step="50" value={1050 - state.simSpeedMs} onChange={(e) => update((s) => ({ ...s, simSpeedMs: 1050 - Number(e.target.value) }))} className="w-24 accent-primary" /></label>
      <div className="ml-auto flex gap-1"><Input aria-label="Breakpoint IP offset" value={breakpoint} onChange={(e) => setBreakpoint(e.target.value)} placeholder="IP offset" className="h-8 w-28 font-mono text-xs" /><Button size="sm" variant="secondary" onClick={setBreak}>Break</Button></div>
    </div>
    <div className="grid gap-4 xl:grid-cols-[minmax(280px,0.85fr)_minmax(400px,1.35fr)_minmax(280px,0.85fr)]">
      <div className="space-y-4">
        <Panel title="8086 assembly IDE" subtitle="MODEL · DATA · CODE · PROC" action={<Tag tone="cyan">MASM</Tag>}>
          <select aria-label="8086 example program" value={exampleId} onChange={(e) => { const ex = EXAMPLES_8086.find((x) => x.id === e.target.value); if (ex) { setExampleId(ex.id); setSource(ex.code); assemble(ex.code); } }} className="mb-3 h-9 w-full rounded-md border bg-background px-2 text-xs">{EXAMPLES_8086.map((e) => <option key={e.id} value={e.id}>{e.category} — {e.title}</option>)}</select>
          <CodeEditor value={source} onChange={setSource} errorLines={program?.errors.map((e) => e.line) ?? []} className="h-[430px]" />
          {program && !program.ok && <div className="mt-3 max-h-28 overflow-y-auto rounded border border-destructive/30 bg-destructive/5 p-2">{program.errors.map((e, i) => <p key={i} className="font-mono text-[10px] text-destructive">Line {e.line}: {e.message}</p>)}</div>}
        </Panel>
        <Panel title="Assembler & linker pipeline" subtitle="Pass 1 symbols → Pass 2 opcodes → segmented loader">
          <div className="mb-3 flex items-center justify-between gap-1">{["Source","Symbols","Object","Load","Execute"].map((s, i) => <div key={s} className="flex flex-1 items-center gap-1"><div className={cn("rounded border px-1.5 py-1 text-center font-mono text-[9px]", program?.ok && "border-primary/30 bg-primary/10 text-primary")}>{s}</div>{i < 4 && <span className="text-muted-foreground">›</span>}</div>)}</div>
          <div className="max-h-36 overflow-y-auto rounded border font-mono text-[10px]">{program && Object.entries(program.symbols).map(([name, symbol]) => <div key={name} className="grid grid-cols-3 border-b px-2 py-1.5"><span className="text-primary">{name}</span><span>{symbol.segment}</span><span>{hex4_86(symbol.offset)}H</span></div>)}</div>
        </Panel>
      </div>
      <div className="space-y-4">
        <Panel title="BIU / EU execution visualizer" subtitle={current ? `${current.mnemonic} · physical ${hex5_86(current.physicalAddress)}H` : "Waiting for instruction fetch"} action={<Tag tone={cpu.halted ? "amber" : running ? "green" : "default"}>{cpu.halted ? "Terminated" : running ? "Executing" : "Ready"}</Tag>}>
          <div className="rounded-md border lab-grid-bg bg-background p-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="rounded-lg border border-primary/30 bg-primary/5 p-3"><p className="mb-3 font-mono text-[10px] tracking-widest text-primary">BUS INTERFACE UNIT</p><div className="grid grid-cols-2 gap-1 font-mono text-[10px]">{(["CS","DS","SS","ES","IP"] as const).map((r) => <div key={r} className="flex justify-between rounded bg-card px-2 py-1"><span className="text-muted-foreground">{r}</span><span>{hex4_86(cpu.regs[r])}</span></div>)}</div><div className="mt-3 rounded border bg-card p-2 text-center"><p className="text-[9px] text-muted-foreground">20-BIT ADDRESS ADDER</p><p className="mt-1 font-mono text-xs text-primary">{hex4_86(cpu.regs.CS)} × 10H + {hex4_86(cpu.regs.IP)}</p></div></div>
              <div className="rounded-lg border p-3"><p className="mb-3 font-mono text-[10px] tracking-widest text-muted-foreground">EXECUTION UNIT</p><div className="grid grid-cols-2 gap-1 font-mono text-[10px]">{(["AX","BX","CX","DX"] as const).map((r) => <div key={r} className={cn("flex justify-between rounded bg-muted/50 px-2 py-1", current?.changedRegisters.includes(r) && "bg-primary/15 text-primary")}><span>{r}</span><span>{hex4_86(cpu.regs[r])}</span></div>)}</div><div className={cn("mt-3 rounded border p-3 text-center", current && "border-primary/40")}><p className="text-[9px] text-muted-foreground">16-BIT ALU · DECODER · FLAGS</p><p className="mt-1 truncate font-mono text-xs">{current?.mnemonic ?? "NO OPERATION"}</p></div></div>
            </div>
            <div className="my-4 flex items-center gap-2"><span className="h-px flex-1 bg-border" /><span className={cn("font-mono text-[9px]", current ? "text-primary animate-signal-pulse" : "text-muted-foreground")}>INTERNAL BUS · QUEUE → EU</span><span className="h-px flex-1 bg-border" /></div>
            <p className="mb-2 flex items-center justify-between font-mono text-[10px] text-muted-foreground"><span>6-BYTE FIFO PREFETCH QUEUE</span>{current?.queueFlushed && <span className="text-signal-amber">QUEUE FLUSHED BY BRANCH</span>}</p>
            <div className="grid grid-cols-6 gap-2">{Array.from({ length: 6 }, (_, i) => <div key={i} className={cn("rounded border py-3 text-center font-mono text-sm", i < cpu.prefetchQueue.length ? "border-primary/30 bg-primary/10 text-primary" : "text-muted-foreground")}>{i < cpu.prefetchQueue.length ? hex2_86(cpu.prefetchQueue[i] ?? 0) : "—"}</div>)}</div>
          </div>
          <p className="mt-3 rounded border bg-background p-3 text-xs leading-5 text-muted-foreground">{current?.explanation ?? "The BIU prefetches six bytes from CS:IP while the EU executes decoded instructions. Jump and call events flush and refill the queue."}</p>
          {current?.interruptLog && <div className="mt-2 rounded border border-signal-cyan/30 bg-signal-cyan/5 p-3 font-mono text-[10px]"><p className="text-signal-cyan">INT {hex2_86(current.interruptLog.intNum)}H · AH={hex2_86(current.interruptLog.ah)}H · {current.interruptLog.description}</p><p className="mt-1 text-muted-foreground">IN: {current.interruptLog.inputs} · OUT: {current.interruptLog.outputs}</p></div>}
        </Panel>
        <Panel title="DOS / BIOS virtual terminal" subtitle={cpu.waitingForInput ? "INT 21H is waiting for keyboard input" : `Cursor row ${cpu.cursorRow}, column ${cpu.cursorCol}`} action={<Tag>INT 21H · 10H</Tag>}>
          <pre className="min-h-28 whitespace-pre-wrap rounded-md border bg-background p-3 font-mono text-xs text-signal-emerald">{cpu.terminalText || "MicroLab DOS terminal ready.\nAssemble and run an INT 21H / INT 10H example."}<span className="animate-signal-pulse">_</span></pre>
          <div className="mt-2 flex gap-2"><Input value={terminalInput} onChange={(e) => setTerminalInput(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") provideInput(); }} placeholder={cpu.waitingForInput ? "CPU is waiting for input…" : "Keyboard buffer"} aria-label="DOS terminal input" /><Button onClick={provideInput} disabled={!terminalInput}>Send</Button></div>
        </Panel>
        <Panel title="Execution trace" subtitle={`${cpu.totalInstructions} instructions retired`} flush><div className="max-h-48 overflow-y-auto">{events.length ? events.slice(0, 18).map((e) => <div key={e.stepNumber} className="grid grid-cols-[45px_105px_1fr] gap-2 border-b px-3 py-2 font-mono text-[10px]"><span className="text-muted-foreground">#{e.stepNumber}</span><span className="text-primary">{hex4_86(e.cs)}:{hex4_86(e.ip)}</span><span>{e.mnemonic}</span></div>) : <p className="p-6 text-center text-xs text-muted-foreground">Execution trace is empty.</p>}</div></Panel>
      </div>
      <div className="space-y-4">
        <Panel title="8086 registers" subtitle="16-bit words · AX/BX/CX/DX split bytes" action={<select aria-label="Number format" value={state.numberFormat} onChange={(e) => update((s) => ({ ...s, numberFormat: e.target.value as typeof s.numberFormat }))} className="rounded border bg-background px-2 py-1 font-mono text-[10px]"><option value="hex">HEX</option><option value="dec">DEC</option><option value="bin">BIN</option></select>}>
          <div className="grid grid-cols-2 gap-2">{regs16.map((reg) => <div key={reg} className={cn("rounded border p-2", current?.changedRegisters.includes(reg) && "border-primary/50 bg-primary/5")}><p className="font-mono text-[10px] text-muted-foreground">{reg}</p><p className="mt-1 truncate font-mono text-sm">{formatNumber(cpu.regs[reg], 16, state.numberFormat)}</p>{["AX","BX","CX","DX"].includes(reg) && <p className="mt-1 font-mono text-[9px] text-muted-foreground">H {hex2_86(cpu.regs[reg] >> 8)} · L {hex2_86(cpu.regs[reg] & 0xff)}</p>}</div>)}</div>
          <div className="mt-4 grid grid-cols-3 gap-1">{flags.map((flag) => <div key={flag} className={cn("rounded border px-1 py-1.5 text-center font-mono text-[10px]", cpu.flags[flag] ? "border-primary/40 bg-primary/10 text-primary" : "text-muted-foreground", current?.changedFlags.includes(flag) && "ring-1 ring-signal-amber")}>{flag} {cpu.flags[flag] ? 1 : 0}</div>)}</div>
          <div className="mt-3 rounded border bg-muted/30 p-2 font-mono text-[10px]">FLAGS = {hex4_86(cpu.getFlagsWord())}H</div>
        </Panel>
        <Panel title="Segmented memory" subtitle={`DS:${hex4_86(0)} → physical ${hex5_86(dataBase)}H`}>
          <div className="grid grid-cols-9 gap-1 font-mono text-[9px]"><span className="col-span-1 text-muted-foreground">+00</span>{Array.from({ length: 8 }, (_, i) => <span key={i} className="text-center text-muted-foreground">0{i}</span>)}{Array.from({ length: 4 }, (_, row) => <div key={row} className="col-span-9 grid grid-cols-9 gap-1 border-t pt-1"><span className="text-primary">{hex4_86(row * 8)}</span>{Array.from({ length: 8 }, (_, col) => <span key={col} className="rounded bg-muted/50 py-1 text-center">{hex2_86(cpu.memory[dataBase + row * 8 + col] ?? 0)}</span>)}</div>)}</div>
          <p className="mt-3 text-[10px] leading-4 text-muted-foreground">Use the architecture calculator to inspect any segment:offset pair. Memory writes from executed instructions update this physical array.</p>
        </Panel>
        <Panel title="Stack inspection" subtitle={`SS:SP = ${hex4_86(cpu.regs.SS)}:${hex4_86(cpu.regs.SP)}`}><div className="rounded border bg-background p-3 font-mono text-xs"><p className="text-muted-foreground">Physical {hex5_86(stackBase)}H</p><p className="mt-2 text-primary">TOP {hex2_86(cpu.memory[stackBase] ?? 0)} {hex2_86(cpu.memory[stackBase + 1] ?? 0)}H</p><p className="mt-1">+02 {hex2_86(cpu.memory[stackBase + 2] ?? 0)} {hex2_86(cpu.memory[stackBase + 3] ?? 0)}H</p></div></Panel>
      </div>
    </div>
  </div>;
}
