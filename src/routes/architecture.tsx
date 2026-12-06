import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Cpu, GitCompare, MemoryStick } from "lucide-react";
import { PageHeader, Panel, Tag } from "@/components/LabUi";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { physicalAddress } from "@/emulators/cpu8086";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/architecture")({ head: () => ({ meta: [
  { title: "CPU Architecture Explorer · MicroLab" }, { name: "description", content: "Explore Intel 8085 and 8086 pins, segment:offset addressing and advanced processor architecture concepts." },
  { property: "og:title", content: "Interactive Microprocessor Architecture Explorer" }, { property: "og:description", content: "Click through processor pins and calculate real-mode physical addresses." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" },
] }), component: ArchitectureExplorer });

const PINS_8085 = ["X1","X2","RESET OUT","SOD","SID","TRAP","RST 7.5","RST 6.5","RST 5.5","INTR","INTA'","AD0","AD1","AD2","AD3","AD4","AD5","AD6","AD7","VSS","A8","A9","A10","A11","A12","A13","A14","A15","S0","ALE","WR'","RD'","S1","IO/M'","READY","RESET IN'","CLK OUT","HLDA","HOLD","VCC"];
const PINS_8086 = ["GND","AD14","AD13","AD12","AD11","AD10","AD9","AD8","AD7","AD6","AD5","AD4","AD3","AD2","AD1","AD0","NMI","INTR","CLK","GND","RESET","READY","TEST'","QS1 / INTA'","QS0 / ALE","S0' / DEN'","S1' / DT/R'","S2' / M/IO'","LOCK' / WR'","RQ/GT1' / HLDA","RQ/GT0' / HOLD","RD'","MN/MX'","BHE' / S7","A19 / S6","A18 / S5","A17 / S4","A16 / S3","AD15","VCC"];

function pinDetail(processor: "8085" | "8086", pin: number, name: string) {
  const direction = ["VCC","VSS","GND"].includes(name) ? "Power" : ["X1","X2","TRAP","RST 7.5","RST 6.5","RST 5.5","INTR","SID","READY","RESET IN'","HOLD","NMI","RESET","CLK","TEST'","MN/MX'"].includes(name) ? "Input" : name.startsWith("AD") ? "Bidirectional / multiplexed" : "Output / control";
  const descriptions: Record<string,string> = {
    "ALE":"Address Latch Enable is asserted during T1 so an external latch can demultiplex the low address byte from AD7–AD0.",
    "AD0":"Time-multiplexed address/data line: low address during T1, data during subsequent bus phases.",
    "IO/M'":"LOW selects memory and HIGH selects I/O for the current bus cycle.",
    "RD'":"Active-low read strobe. The addressed memory or I/O device drives the data bus while RD' is LOW.",
    "WR'":"Active-low write strobe used to latch data into the selected memory or I/O device.",
    "TRAP":"Highest-priority, non-maskable, vectored interrupt at 0024H; edge and level sensitive.",
    "RST 7.5":"Maskable, edge-triggered interrupt with vector 003CH; priority below TRAP.",
    "RST 6.5":"Maskable, level-triggered interrupt with vector 0034H.",
    "RST 5.5":"Maskable, level-triggered interrupt with vector 002CH.",
    "INTR":"General maskable interrupt request; external hardware supplies an opcode after INTA'.",
    "MN/MX'":"HIGH selects minimum mode; LOW selects maximum mode with an external 8288 bus controller.",
    "BHE' / S7":"Bus High Enable enables the upper data bank D15–D8; multiplexed with status S7.",
    "VCC":"Single +5 V DC supply for the processor.", "VSS":"Ground reference (0 V).", "GND":"Ground reference (0 V).",
  };
  return { direction, description: descriptions[name] ?? `${name} is pin ${pin} of the Intel ${processor}. Its direction and role follow the documented ${processor} pinout; pins 24–31 on 8086 change meaning with MN/MX' mode.` };
}

function ArchitectureExplorer() {
  const [processor, setProcessor] = useState<"8085" | "8086">("8085");
  const [selectedPin, setSelectedPin] = useState(30);
  const [segment, setSegment] = useState("2000");
  const [offset, setOffset] = useState("0450");
  const [concept, setConcept] = useState("memory");
  const pins = processor === "8085" ? PINS_8085 : PINS_8086;
  const pinName = pins[selectedPin - 1] ?? pins[0]!;
  const detail = pinDetail(processor, selectedPin, pinName);
  const seg = Number.parseInt(segment, 16); const off = Number.parseInt(offset, 16);
  const valid = Number.isFinite(seg) && seg >= 0 && seg <= 0xffff && Number.isFinite(off) && off >= 0 && off <= 0xffff;
  const pa = valid ? physicalAddress(seg, off) : 0;
  const comparisons = {
    memory: { title: "Von Neumann vs Harvard", rows: [["Instruction & data memory","One shared memory","Separate memories"],["Buses","Shared system bus","Independent instruction/data buses"],["Simultaneous fetch & data access","No","Yes"],["Example","Intel 8085 / 8086","DSPs, many microcontrollers"]] },
    control: { title: "Hardwired vs Microprogrammed control", rows: [["Implementation","Logic gates & flip-flops","Microinstructions in control ROM"],["Speed","Fastest","Additional microinstruction sequencing"],["Flexibility","Difficult to modify","Easier to extend or correct"],["Typical use","RISC","Complex CISC instruction sets"]] },
    isa: { title: "RISC vs CISC", rows: [["Instructions","Simple, usually fixed length","Rich, variable length"],["Memory operands","Load/store only","ALU may access memory"],["Registers","Many general registers","Historically fewer registers"],["Example","ARM / RISC-V","Intel 8086 / x86"]] },
    dsp: { title: "General CPU vs DSP", rows: [["Critical operation","General integer/control","Multiply–accumulate (MAC)"],["Memory","Often Von Neumann","Harvard / multi-bus"],["Addressing","Linear general addressing","Circular and bit-reversed support"],["Workload","Desktop / control","Filters, FFT, audio, radar"]] },
  };
  const compare = comparisons[concept as keyof typeof comparisons];
  return <div className="p-4 md:p-6 lg:p-8"><PageHeader eyebrow="Architecture Explorer" title="From silicon pins to physical addresses" description="Inspect documented DIP pin functions, derive 20-bit addresses, and compare the computer architectures in ENEX 201." />
    <div className="grid gap-6 xl:grid-cols-[1.25fr_0.75fr]">
      <Panel title={`${processor} 40-pin DIP package`} subtitle="Select a pin to inspect its electrical role" action={<div className="flex rounded-md border p-0.5"><Button size="sm" variant={processor === "8085" ? "default" : "ghost"} onClick={() => { setProcessor("8085"); setSelectedPin(30); }}>8085</Button><Button size="sm" variant={processor === "8086" ? "default" : "ghost"} onClick={() => { setProcessor("8086"); setSelectedPin(33); }}>8086</Button></div>}>
        <div className="mx-auto max-w-xl rounded-[2rem] border-4 border-muted bg-surface-elevated px-6 py-8 shadow-inner"><div className="mb-5 flex items-center justify-between border-b pb-4"><span className="font-mono text-lg font-semibold">INTEL {processor}</span><span className="size-5 rounded-full border-4 border-muted" /><span className="font-mono text-[10px] text-muted-foreground">40-PIN DIP</span></div><div className="grid grid-cols-2 gap-x-12">{Array.from({ length: 20 }, (_, i) => { const left = i + 1; const right = 40 - i; return <div key={i} className="col-span-2 grid grid-cols-2 gap-12">{[left,right].map((pin, index) => <button key={pin} onClick={() => setSelectedPin(pin)} className={cn("flex h-7 items-center gap-2 border-b text-xs hover:text-primary", index === 1 && "flex-row-reverse text-right", selectedPin === pin && "border-primary text-primary")}><span className="font-mono text-[9px] text-muted-foreground">{pin}</span><span className="h-px w-3 bg-muted-foreground" /><span className="flex-1 truncate font-mono text-[10px]">{pins[pin - 1]}</span></button>)}</div>; })}</div></div>
      </Panel>
      <div className="space-y-6"><Panel title={`Pin ${selectedPin} · ${pinName}`} subtitle={`${processor} · ${detail.direction}`}><div className="mb-4 flex gap-2"><Tag tone="cyan">PIN {selectedPin}</Tag><Tag>{detail.direction}</Tag></div><p className="text-sm leading-6 text-muted-foreground">{detail.description}</p>{processor === "8085" && <p className="mt-4 rounded border bg-muted/30 p-3 text-xs leading-5">AD0–AD7 require an external latch controlled by ALE. A15–A8 remain dedicated address outputs.</p>}</Panel>
        <Panel title="8086 segment:offset calculator" subtitle="Physical Address = Segment × 10H + Offset" action={<MemoryStick className="size-4 text-primary" />}>
          <div className="grid grid-cols-2 gap-3"><label className="text-xs text-muted-foreground">Segment (hex)<Input value={segment} onChange={(e) => setSegment(e.target.value)} className="mt-1 font-mono" /></label><label className="text-xs text-muted-foreground">Offset (hex)<Input value={offset} onChange={(e) => setOffset(e.target.value)} className="mt-1 font-mono" /></label></div>
          {valid ? <div className="mt-4 rounded-lg border border-primary/30 bg-primary/5 p-4 text-center"><p className="font-mono text-xs text-muted-foreground">{seg.toString(16).toUpperCase().padStart(4,"0")}000H + {off.toString(16).toUpperCase().padStart(4,"0")}H</p><p className="my-2 font-mono text-2xl text-primary">= {pa.toString(16).toUpperCase().padStart(5,"0")}H</p><p className="text-[10px] text-muted-foreground">20-bit physical location · {pa.toLocaleString()} decimal</p><div className="mt-3 h-2 rounded-full bg-muted"><div className="h-full rounded-full bg-primary" style={{ width: `${pa / 0xfffff * 100}%` }} /></div><p className="mt-1 text-left font-mono text-[9px] text-muted-foreground">00000H <span className="float-right">FFFFFH · 1 MB</span></p></div> : <p className="mt-4 text-xs text-destructive">Enter values from 0000H to FFFFH.</p>}
          <div className="mt-4 grid grid-cols-2 gap-2 font-mono text-[10px] text-muted-foreground"><span>CS:IP → instruction</span><span>DS:SI → source data</span><span>ES:DI → string destination</span><span>SS:SP / BP → stack</span></div>
        </Panel></div>
    </div>
    <Panel title="Advanced architecture comparators" subtitle="Chapter 6 interactive concept tables" className="mt-6" action={<GitCompare className="size-4 text-primary" />}>
      <div className="mb-4 flex flex-wrap gap-2">{Object.entries(comparisons).map(([key, value]) => <Button key={key} size="sm" variant={concept === key ? "default" : "outline"} onClick={() => setConcept(key)}>{value.title}</Button>)}</div>
      <h3 className="mb-3 flex items-center gap-2 text-sm font-medium"><Cpu className="size-4 text-primary" />{compare.title}</h3><div className="overflow-x-auto"><table className="w-full text-left text-xs"><thead><tr className="border-b text-muted-foreground"><th className="p-3">Characteristic</th><th className="p-3">Architecture A</th><th className="p-3">Architecture B</th></tr></thead><tbody>{compare.rows.map((row) => <tr key={row[0]} className="border-b"><td className="p-3 font-medium">{row[0]}</td><td className="p-3 text-muted-foreground">{row[1]}</td><td className="p-3 text-muted-foreground">{row[2]}</td></tr>)}</tbody></table></div>
    </Panel>
  </div>;
}
