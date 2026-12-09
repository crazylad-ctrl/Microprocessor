import { useEffect, useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import {
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Cpu,
  Eye,
  EyeOff,
  Layers,
  Lightbulb,
  Pause,
  Play,
  RotateCcw,
  Shuffle,
  Sparkles,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Panel, Tag } from "@/components/LabUi";
import type { SyllabusTopic } from "@/data/curriculum";
import { cn } from "@/lib/utils";

type LabMode = "minilab" | "flashcards" | "walkthrough" | "recall";

interface FlashcardItem {
  id: string;
  tag: string;
  front: string;
  back: string;
}

const FDE_STEPS = [
  {
    stage: "T1 · Address Fetch",
    pc: "2000H",
    mar: "2000H",
    mdr: "—",
    ir: "—",
    acc: "14H",
    bus: "Address Bus ← 2000H · Control: RD̅ = 0",
    detail: "Program Counter (PC) places the next instruction address onto the Address Bus via MAR and asserts Memory Read.",
  },
  {
    stage: "T2 · Opcode Fetch",
    pc: "2001H",
    mar: "2000H",
    mdr: "80H",
    ir: "80H",
    acc: "14H",
    bus: "Data Bus ← 80H (ADD B) · PC increments",
    detail: "Memory returns opcode 80H over the Data Bus into MDR and then IR while PC automatically increments to 2001H.",
  },
  {
    stage: "T3 · Decode",
    pc: "2001H",
    mar: "2000H",
    mdr: "80H",
    ir: "80H (ADD B)",
    acc: "14H",
    bus: "Control Unit decodes IR → select ALU ADD",
    detail: "Instruction Decoder identifies opcode 80H as ADD B and activates internal register and ALU control signals.",
  },
  {
    stage: "T4 · Execute",
    pc: "2001H",
    mar: "2000H",
    mdr: "80H",
    ir: "80H (ADD B)",
    acc: "36H",
    bus: "ALU: A (14H) + B (22H) → A (36H) · Flags updated",
    detail: "ALU adds register B to Accumulator A, stores 36H back in A, and updates S, Z, AC, P, and CY flags.",
  },
];

function formatBytes(bits: number): string {
  const bytes = 1n << BigInt(bits);
  if (bytes >= 1n << 30n) return `${(bytes / (1n << 30n)).toString()} GB`;
  if (bytes >= 1n << 20n) return `${(bytes / (1n << 20n)).toString()} MB`;
  if (bytes >= 1n << 10n) return `${(bytes / (1n << 10n)).toString()} KB`;
  return `${bytes.toString()} B`;
}

function toHex(val: number, digits: number): string {
  return (val >>> 0).toString(16).toUpperCase().padStart(digits, "0");
}

function toBin8(val: number): string {
  return (val & 0xff).toString(2).padStart(8, "0");
}

function Chapter1MiniLab() {
  const [step, setStep] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [addrBits, setAddrBits] = useState(16);
  const [dataBits, setDataBits] = useState(8);

  useEffect(() => {
    if (!playing) return;
    const id = window.setInterval(() => {
      setStep((s) => (s + 1) % FDE_STEPS.length);
    }, 1600);
    return () => window.clearInterval(id);
  }, [playing]);

  const cur = FDE_STEPS[step] ?? FDE_STEPS[0]!;
  const maxHex = ((1n << BigInt(addrBits)) - 1n).toString(16).toUpperCase().padStart(Math.ceil(addrBits / 4), "0");
  const cpuMatch =
    addrBits === 12
      ? "Intel 4004"
      : addrBits === 16 && dataBits === 8
        ? "Intel 8085"
        : addrBits === 20 && dataBits === 16
          ? "Intel 8086"
          : addrBits === 24
            ? "Intel 80286"
            : addrBits === 32
              ? "Intel 80386 / 80486"
              : "Custom Architecture";

  return (
    <div className="space-y-5">
      <div>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs font-medium">Interactive Fetch → Decode → Execute Cycle</p>
          <div className="flex items-center gap-1.5">
            <Button size="sm" variant="outline" onClick={() => setPlaying((p) => !p)}>
              {playing ? <Pause className="size-3.5" /> : <Play className="size-3.5" />}
              {playing ? "Pause" : "Auto-step"}
            </Button>
            <Button size="sm" variant="outline" onClick={() => setStep((s) => (s + 1) % FDE_STEPS.length)}>
              Next
            </Button>
            <Button size="sm" variant="ghost" onClick={() => { setPlaying(false); setStep(0); }}>
              <RotateCcw className="size-3.5" />
            </Button>
          </div>
        </div>
        <div className="grid gap-2 sm:grid-cols-4">
          {FDE_STEPS.map((item, idx) => (
            <button
              key={item.stage}
              onClick={() => { setPlaying(false); setStep(idx); }}
              className={cn(
                "rounded-md border p-3 text-left transition-colors",
                step === idx ? "border-primary bg-primary/5" : "hover:bg-accent/60",
              )}
            >
              <span className="font-mono text-[10px] text-primary">0{idx + 1}</span>
              <p className="mt-0.5 text-xs font-medium">{item.stage.split("·")[1]?.trim() ?? item.stage}</p>
            </button>
          ))}
        </div>
        <div className="mt-3 rounded-md border bg-background p-3.5">
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
            {[
              ["PC", cur.pc],
              ["MAR", cur.mar],
              ["MDR", cur.mdr],
              ["IR", cur.ir],
              ["ACC (A)", cur.acc],
            ].map(([label, value]) => (
              <div key={label} className="rounded border bg-card px-2.5 py-2">
                <p className="font-mono text-[10px] text-muted-foreground">{label}</p>
                <p className="mt-0.5 font-mono text-xs font-semibold text-primary tabular-nums">{value}</p>
              </div>
            ))}
          </div>
          <p className="mt-3 font-mono text-[11px] text-foreground">{cur.bus}</p>
          <p className="mt-1.5 text-xs leading-5 text-muted-foreground">{cur.detail}</p>
        </div>
      </div>

      <div className="rounded-md border bg-background p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs font-medium">Bus Width & Addressable Memory Calculator</p>
          <Tag tone="cyan">{cpuMatch}</Tag>
        </div>
        <div className="mt-3 grid gap-4 sm:grid-cols-2">
          <div>
            <p className="mb-1.5 text-[11px] text-muted-foreground">Address Bus Width (n lines)</p>
            <div className="flex flex-wrap gap-1.5">
              {[8, 12, 16, 20, 24, 32].map((b) => (
                <button
                  key={b}
                  onClick={() => setAddrBits(b)}
                  className={cn(
                    "rounded border px-2.5 py-1 font-mono text-xs tabular-nums",
                    addrBits === b ? "border-primary bg-primary/10 text-primary" : "hover:bg-accent",
                  )}
                >
                  {b}-bit
                </button>
              ))}
            </div>
          </div>
          <div>
            <p className="mb-1.5 text-[11px] text-muted-foreground">Data Bus Width</p>
            <div className="flex flex-wrap gap-1.5">
              {[4, 8, 16, 32].map((b) => (
                <button
                  key={b}
                  onClick={() => setDataBits(b)}
                  className={cn(
                    "rounded border px-2.5 py-1 font-mono text-xs tabular-nums",
                    dataBits === b ? "border-primary bg-primary/10 text-primary" : "hover:bg-accent",
                  )}
                >
                  {b}-bit
                </button>
              ))}
            </div>
          </div>
        </div>
        <div className="mt-3 grid gap-2 sm:grid-cols-3">
          <div className="rounded border bg-card p-2.5">
            <p className="text-[10px] text-muted-foreground">Max Addressable Memory (2ⁿ)</p>
            <p className="mt-0.5 font-mono text-sm font-semibold text-primary tabular-nums">{formatBytes(addrBits)}</p>
          </div>
          <div className="rounded border bg-card p-2.5">
            <p className="text-[10px] text-muted-foreground">Address Range</p>
            <p className="mt-0.5 font-mono text-xs font-semibold tabular-nums">
              {"0".repeat(Math.ceil(addrBits / 4))}H – {maxHex}H
            </p>
          </div>
          <div className="rounded border bg-card p-2.5">
            <p className="text-[10px] text-muted-foreground">Transfer per Cycle</p>
            <p className="mt-0.5 font-mono text-sm font-semibold tabular-nums">{dataBits / 8} byte{dataBits === 8 ? "" : "s"}</p>
          </div>
        </div>
      </div>
    </div>
  );
}

type Op8085 = "ADD B" | "SUB B" | "ANA B" | "ORA B" | "XRA B" | "CMP B" | "INR A" | "CMA";

function Chapter2MiniLab() {
  const [hexA, setHexA] = useState("4F");
  const [hexB, setHexB] = useState("B2");
  const [op, setOp] = useState<Op8085>("ADD B");

  const a = Number.isNaN(parseInt(hexA, 16)) ? 0 : parseInt(hexA, 16) & 0xff;
  const b = Number.isNaN(parseInt(hexB, 16)) ? 0 : parseInt(hexB, 16) & 0xff;

  const evalResult = useMemo(() => {
    let raw = a;
    let ac = false;
    let cy: boolean | "unchanged" = false;
    let flagsUnaffected = false;
    let note = "";

    switch (op) {
      case "ADD B":
        raw = (a + b) & 0xff;
        ac = (a & 0x0f) + (b & 0x0f) > 0x0f;
        cy = a + b > 0xff;
        note = `A ← ${toHex(a, 2)}H + ${toHex(b, 2)}H = ${toHex(raw, 2)}H. All 5 flags updated.`;
        break;
      case "SUB B":
        raw = (a - b) & 0xff;
        ac = (a & 0x0f) >= (b & 0x0f);
        cy = a < b;
        note = `A ← ${toHex(a, 2)}H − ${toHex(b, 2)}H = ${toHex(raw, 2)}H. CY = 1 indicates borrow (A < B).`;
        break;
      case "ANA B":
        raw = a & b;
        ac = true;
        cy = false;
        note = `Bitwise AND: ${toHex(raw, 2)}H. On 8085, ANA always sets AC = 1 and clears CY = 0.`;
        break;
      case "ORA B":
        raw = a | b;
        ac = false;
        cy = false;
        note = `Bitwise OR: ${toHex(raw, 2)}H. Clears both AC = 0 and CY = 0.`;
        break;
      case "XRA B":
        raw = a ^ b;
        ac = false;
        cy = false;
        note = `Bitwise XOR: ${toHex(raw, 2)}H. XRA A is the fastest way to clear A and CY.`;
        break;
      case "CMP B":
        raw = (a - b) & 0xff;
        ac = (a & 0x0f) >= (b & 0x0f);
        cy = a < b;
        note = `A stays ${toHex(a, 2)}H! Flags reflect A − B: ${a === b ? "Z = 1 (A = B)" : a < b ? "CY = 1 (A < B)" : "CY = 0, Z = 0 (A > B)"}.`;
        break;
      case "INR A":
        raw = (a + 1) & 0xff;
        ac = (a & 0x0f) + 1 > 0x0f;
        cy = "unchanged";
        note = `A ← ${toHex(raw, 2)}H. Classic IOE exam trap: INR/DCR never modify the CY flag!`;
        break;
      case "CMA":
        raw = ~a & 0xff;
        flagsUnaffected = true;
        cy = "unchanged";
        note = `1's complement of A = ${toHex(raw, 2)}H. CMA affects NO flags at all.`;
        break;
    }

    const popcount = toBin8(raw).split("").filter((bit) => bit === "1").length;
    const s = (raw & 0x80) !== 0;
    const z = raw === 0;
    const p = popcount % 2 === 0;
    return { raw, s, z, ac, p, cy, flagsUnaffected, note, displayedA: op === "CMP B" ? a : raw };
  }, [a, b, op]);

  const ops: Op8085[] = ["ADD B", "SUB B", "ANA B", "ORA B", "XRA B", "CMP B", "INR A", "CMA"];

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-md border bg-background p-3">
          <label className="block text-[11px] text-muted-foreground">Accumulator A (Hex 00–FF)</label>
          <div className="mt-1.5 flex items-center gap-2">
            <input
              value={hexA}
              onChange={(e) => setHexA(e.target.value.replace(/[^0-9a-fA-F]/g, "").slice(0, 2).toUpperCase())}
              className="w-20 rounded border bg-card px-2.5 py-1.5 font-mono text-sm uppercase"
              aria-label="Accumulator A hex"
            />
            <span className="font-mono text-xs text-muted-foreground tabular-nums">{toBin8(a)}₂ ({a}₁₀)</span>
          </div>
        </div>
        <div className="rounded-md border bg-background p-3">
          <label className="block text-[11px] text-muted-foreground">Register B (Hex 00–FF)</label>
          <div className="mt-1.5 flex items-center gap-2">
            <input
              value={hexB}
              onChange={(e) => setHexB(e.target.value.replace(/[^0-9a-fA-F]/g, "").slice(0, 2).toUpperCase())}
              className="w-20 rounded border bg-card px-2.5 py-1.5 font-mono text-sm uppercase"
              aria-label="Register B hex"
            />
            <span className="font-mono text-xs text-muted-foreground tabular-nums">{toBin8(b)}₂ ({b}₁₀)</span>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {ops.map((item) => (
          <button
            key={item}
            onClick={() => setOp(item)}
            className={cn(
              "rounded border px-2.5 py-1 font-mono text-xs",
              op === item ? "border-primary bg-primary/10 text-primary" : "hover:bg-accent",
            )}
          >
            {item}
          </button>
        ))}
      </div>

      <div className="rounded-md border bg-background p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-[11px] text-muted-foreground">Result in A after {op}</p>
            <p className="mt-0.5 font-mono text-lg font-semibold text-primary tabular-nums">
              {toHex(evalResult.displayedA, 2)}H <span className="text-xs font-normal text-muted-foreground">({toBin8(evalResult.displayedA)}₂)</span>
            </p>
          </div>
          <div className="flex gap-1.5">
            {[
              { name: "S", val: evalResult.flagsUnaffected ? "—" : evalResult.s ? "1" : "0" },
              { name: "Z", val: evalResult.flagsUnaffected ? "—" : evalResult.z ? "1" : "0" },
              { name: "AC", val: evalResult.flagsUnaffected ? "—" : evalResult.ac ? "1" : "0" },
              { name: "P", val: evalResult.flagsUnaffected ? "—" : evalResult.p ? "1" : "0" },
              { name: "CY", val: evalResult.cy === "unchanged" ? "—" : evalResult.cy ? "1" : "0" },
            ].map((flag) => (
              <div
                key={flag.name}
                className={cn(
                  "flex w-11 flex-col items-center rounded border py-1.5 font-mono text-xs",
                  flag.val === "1" ? "border-signal-emerald/50 bg-signal-emerald/10 text-signal-emerald" : "bg-card text-muted-foreground",
                )}
              >
                <span className="text-[10px]">{flag.name}</span>
                <span className="font-semibold">{flag.val}</span>
              </div>
            ))}
          </div>
        </div>
        <p className="mt-3 text-xs leading-5 text-muted-foreground">{evalResult.note}</p>
      </div>
    </div>
  );
}

function Chapter3MiniLab() {
  const [segHex, setSegHex] = useState("2000");
  const [offHex, setOffHex] = useState("1234");

  const seg = Number.isNaN(parseInt(segHex, 16)) ? 0 : parseInt(segHex, 16) & 0xffff;
  const off = Number.isNaN(parseInt(offHex, 16)) ? 0 : parseInt(offHex, 16) & 0xffff;
  const segShifted = seg << 4;
  const rawSum = segShifted + off;
  const phys = rawSum & 0xfffff;
  const wrapped = rawSum > 0xfffff;

  const presets = [
    { label: "CS:IP Code", s: "2000", o: "1234" },
    { label: "DS:SI Data", s: "3000", o: "0450" },
    { label: "SS:SP Stack", s: "4000", o: "FFFE" },
    { label: "20-bit Wrap", s: "FFFF", o: "0020" },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-1.5">
        {presets.map((p) => (
          <button
            key={p.label}
            onClick={() => { setSegHex(p.s); setOffHex(p.o); }}
            className="rounded border px-2.5 py-1 text-xs hover:bg-accent"
          >
            {p.label} ({p.s}:{p.o})
          </button>
        ))}
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-md border bg-background p-3">
          <label className="block text-[11px] text-muted-foreground">16-bit Segment Register (CS / DS / SS / ES)</label>
          <input
            value={segHex}
            onChange={(e) => setSegHex(e.target.value.replace(/[^0-9a-fA-F]/g, "").slice(0, 4).toUpperCase())}
            className="mt-1.5 w-32 rounded border bg-card px-2.5 py-1.5 font-mono text-sm uppercase"
            aria-label="8086 segment hex"
          />
        </div>
        <div className="rounded-md border bg-background p-3">
          <label className="block text-[11px] text-muted-foreground">16-bit Offset (IP / SI / DI / BX / SP)</label>
          <input
            value={offHex}
            onChange={(e) => setOffHex(e.target.value.replace(/[^0-9a-fA-F]/g, "").slice(0, 4).toUpperCase())}
            className="mt-1.5 w-32 rounded border bg-card px-2.5 py-1.5 font-mono text-sm uppercase"
            aria-label="8086 offset hex"
          />
        </div>
      </div>

      <div className="rounded-md border bg-background p-4 font-mono text-xs">
        <div className="grid gap-2 sm:grid-cols-3">
          <div className="rounded border bg-card p-3">
            <p className="text-[10px] text-muted-foreground">1. Segment × 10H</p>
            <p className="mt-1 text-sm font-semibold tabular-nums">{toHex(segShifted, 5)}H</p>
          </div>
          <div className="rounded border bg-card p-3">
            <p className="text-[10px] text-muted-foreground">2. + 16-bit Offset</p>
            <p className="mt-1 text-sm font-semibold tabular-nums">0{toHex(off, 4)}H</p>
          </div>
          <div className="rounded border border-primary/40 bg-primary/5 p-3">
            <p className="text-[10px] text-primary">3. 20-bit Physical Address</p>
            <p className="mt-1 text-base font-semibold text-primary tabular-nums">{toHex(phys, 5)}H</p>
          </div>
        </div>
        <p className="mt-3 font-sans text-xs text-muted-foreground">
          Segment window (64 KB): <span className="font-mono text-foreground">{toHex(segShifted, 5)}H</span> to{" "}
          <span className="font-mono text-foreground">{toHex((segShifted + 0xffff) & 0xfffff, 5)}H</span>.
          {wrapped && " Exceeded FFFFFH — wrapped around to low memory in 8086 20-bit addressing."}
        </p>
      </div>
    </div>
  );
}

function Chapter4MiniLab() {
  const [subTab, setSubTab] = useState<"decoder" | "ppi">("decoder");
  const [chipKb, setChipKb] = useState<2 | 4 | 8 | 16>(4);
  const [baseBlock, setBaseBlock] = useState(2);

  // 8255 state
  const [paMode, setPaMode] = useState<0 | 1 | 2>(0);
  const [paIn, setPaIn] = useState(true);
  const [pcuIn, setPcuIn] = useState(false);
  const [pbMode, setPbMode] = useState<0 | 1>(0);
  const [pbIn, setPbIn] = useState(false);
  const [pclIn, setPclIn] = useState(true);

  const internalLines = chipKb === 2 ? 11 : chipKb === 4 ? 12 : chipKb === 8 ? 13 : 14;
  const decoderLines = 16 - internalLines;
  const maxBlocks = 1 << decoderLines;
  const safeBlock = baseBlock % maxBlocks;
  const startAddr = safeBlock << internalLines;
  const endAddr = startAddr + (1 << internalLines) - 1;

  const cwr =
    0x80 |
    (paMode << 5) |
    (paIn ? 0x10 : 0) |
    (pcuIn ? 0x08 : 0) |
    (pbMode << 2) |
    (pbIn ? 0x02 : 0) |
    (pclIn ? 0x01 : 0);

  return (
    <div className="space-y-4">
      <div className="flex gap-2">
        <button
          onClick={() => setSubTab("decoder")}
          className={cn("rounded border px-3 py-1.5 text-xs font-medium", subTab === "decoder" ? "border-primary bg-primary/10 text-primary" : "hover:bg-accent")}
        >
          Memory Address Decoder
        </button>
        <button
          onClick={() => setSubTab("ppi")}
          className={cn("rounded border px-3 py-1.5 text-xs font-medium", subTab === "ppi" ? "border-primary bg-primary/10 text-primary" : "hover:bg-accent")}
        >
          8255 PPI Control Word
        </button>
      </div>

      {subTab === "decoder" ? (
        <div className="space-y-3 rounded-md border bg-background p-4">
          <div className="flex flex-wrap items-center gap-3">
            <div>
              <p className="mb-1 text-[11px] text-muted-foreground">Memory Chip Size</p>
              <div className="flex gap-1.5">
                {([2, 4, 8, 16] as const).map((kb) => (
                  <button
                    key={kb}
                    onClick={() => { setChipKb(kb); setBaseBlock(0); }}
                    className={cn("rounded border px-2.5 py-1 font-mono text-xs", chipKb === kb ? "border-primary bg-primary/10 text-primary" : "hover:bg-accent")}
                  >
                    {kb} KB
                  </button>
                ))}
              </div>
            </div>
            <div>
              <p className="mb-1 text-[11px] text-muted-foreground">Starting Block</p>
              <div className="flex flex-wrap gap-1">
                {Array.from({ length: Math.min(maxBlocks, 8) }, (_, idx) => (
                  <button
                    key={idx}
                    onClick={() => setBaseBlock(idx)}
                    className={cn("rounded border px-2 py-1 font-mono text-[11px]", safeBlock === idx ? "border-primary bg-primary/10 text-primary" : "hover:bg-accent")}
                  >
                    {toHex(idx << internalLines, 4)}H
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-8 gap-1 sm:grid-cols-16">
            {Array.from({ length: 16 }, (_, idx) => {
              const bit = 15 - idx;
              const isDecoder = bit >= internalLines;
              const level = (startAddr >> bit) & 1;
              return (
                <div
                  key={bit}
                  className={cn(
                    "rounded border p-1.5 text-center font-mono text-[10px]",
                    isDecoder ? "border-primary/40 bg-primary/10 text-primary" : "bg-card text-muted-foreground",
                  )}
                >
                  <div>A{bit}</div>
                  <div className="mt-0.5 font-semibold">{isDecoder ? level : "X"}</div>
                </div>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
            <span>
              <strong className="text-primary">{decoderLines} decoder lines</strong> (A15–A{internalLines}) → CS̅ ·{" "}
              <strong className="text-foreground">{internalLines} chip lines</strong> (A{internalLines - 1}–A0)
            </span>
            <span className="font-mono font-semibold text-foreground">
              Range: {toHex(startAddr, 4)}H – {toHex(endAddr, 4)}H
            </span>
          </div>
        </div>
      ) : (
        <div className="space-y-3 rounded-md border bg-background p-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-2 rounded border bg-card p-3 text-xs">
              <p className="font-medium">Group A (Port A & Port C Upper)</p>
              <div className="flex gap-1.5">
                {([0, 1, 2] as const).map((m) => (
                  <button
                    key={m}
                    onClick={() => setPaMode(m)}
                    className={cn("rounded border px-2 py-1 font-mono text-[11px]", paMode === m ? "border-primary bg-primary/10 text-primary" : "hover:bg-accent")}
                  >
                    Mode {m}
                  </button>
                ))}
              </div>
              <div className="flex gap-2">
                <button onClick={() => setPaIn((v) => !v)} className="rounded border px-2 py-1 text-[11px] hover:bg-accent">
                  Port A: <strong>{paIn ? "Input (1)" : "Output (0)"}</strong>
                </button>
                <button onClick={() => setPcuIn((v) => !v)} className="rounded border px-2 py-1 text-[11px] hover:bg-accent">
                  PC7–4: <strong>{pcuIn ? "Input (1)" : "Output (0)"}</strong>
                </button>
              </div>
            </div>
            <div className="space-y-2 rounded border bg-card p-3 text-xs">
              <p className="font-medium">Group B (Port B & Port C Lower)</p>
              <div className="flex gap-1.5">
                {([0, 1] as const).map((m) => (
                  <button
                    key={m}
                    onClick={() => setPbMode(m)}
                    className={cn("rounded border px-2 py-1 font-mono text-[11px]", pbMode === m ? "border-primary bg-primary/10 text-primary" : "hover:bg-accent")}
                  >
                    Mode {m}
                  </button>
                ))}
              </div>
              <div className="flex gap-2">
                <button onClick={() => setPbIn((v) => !v)} className="rounded border px-2 py-1 text-[11px] hover:bg-accent">
                  Port B: <strong>{pbIn ? "Input (1)" : "Output (0)"}</strong>
                </button>
                <button onClick={() => setPclIn((v) => !v)} className="rounded border px-2 py-1 text-[11px] hover:bg-accent">
                  PC3–0: <strong>{pclIn ? "Input (1)" : "Output (0)"}</strong>
                </button>
              </div>
            </div>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 rounded border bg-card p-3 font-mono text-xs">
            <span>Binary (D7–D0): <strong className="text-primary">{toBin8(cwr)}₂</strong></span>
            <span>Control Word: <strong className="text-primary">{toHex(cwr, 2)}H</strong></span>
            <span className="text-muted-foreground">MVI A, {toHex(cwr, 2)}H · OUT CWR</span>
          </div>
        </div>
      )}
    </div>
  );
}

const INTERRUPTS_8085 = [
  { name: "TRAP", priority: "1 (Highest)", vector: "0024H", maskable: "Non-maskable", trigger: "Edge + Level", note: "Used for power failure or emergency shutdown; cannot be disabled by DI or SIM." },
  { name: "RST 7.5", priority: "2", vector: "003CH", maskable: "Maskable", trigger: "Positive Edge", note: "Latched internally by a flip-flop; can be cleared via SIM bit D4 (R7.5)." },
  { name: "RST 6.5", priority: "3", vector: "0034H", maskable: "Maskable", trigger: "High Level", note: "Enabled by EI and cleared mask bit M6.5 = 0 via SIM." },
  { name: "RST 5.5", priority: "4", vector: "002CH", maskable: "Maskable", trigger: "High Level", note: "Enabled by EI and cleared mask bit M5.5 = 0 via SIM." },
  { name: "INTR", priority: "5 (Lowest)", vector: "External (RST n / CALL)", maskable: "Maskable", trigger: "High Level", note: "Non-vectored; external hardware supplies opcode during INTA̅ cycle." },
];

function Chapter5MiniLab() {
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [m75, setM75] = useState(false);
  const [m65, setM65] = useState(false);
  const [m55, setM55] = useState(true);
  const [intType, setIntType] = useState(33);

  const cur = INTERRUPTS_8085[selectedIdx] ?? INTERRUPTS_8085[0]!;
  const simVal = 0x08 | (m75 ? 4 : 0) | (m65 ? 2 : 0) | (m55 ? 1 : 0);
  const ivtBase = intType * 4;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-1.5">
        {INTERRUPTS_8085.map((item, idx) => (
          <button
            key={item.name}
            onClick={() => setSelectedIdx(idx)}
            className={cn(
              "rounded border px-3 py-1.5 font-mono text-xs",
              selectedIdx === idx ? "border-primary bg-primary/10 text-primary" : "hover:bg-accent",
            )}
          >
            {item.name}
          </button>
        ))}
      </div>

      <div className="rounded-md border bg-background p-4">
        <div className="grid gap-2 sm:grid-cols-4">
          <div className="rounded border bg-card p-2.5"><p className="text-[10px] text-muted-foreground">Priority</p><p className="mt-0.5 text-xs font-semibold">{cur.priority}</p></div>
          <div className="rounded border bg-card p-2.5"><p className="text-[10px] text-muted-foreground">Vector Address</p><p className="mt-0.5 font-mono text-xs font-semibold text-primary">{cur.vector}</p></div>
          <div className="rounded border bg-card p-2.5"><p className="text-[10px] text-muted-foreground">Maskability</p><p className="mt-0.5 text-xs font-semibold">{cur.maskable}</p></div>
          <div className="rounded border bg-card p-2.5"><p className="text-[10px] text-muted-foreground">Trigger</p><p className="mt-0.5 text-xs font-semibold">{cur.trigger}</p></div>
        </div>
        <p className="mt-3 text-xs leading-5 text-muted-foreground">{cur.note}</p>
      </div>

      <div className="grid gap-3 lg:grid-cols-2">
        <div className="rounded-md border bg-background p-3.5 text-xs">
          <p className="font-medium">8085 SIM Mask Builder (MSE = 1)</p>
          <div className="mt-2.5 flex flex-wrap gap-2">
            {[
              { label: "RST 7.5", masked: m75, toggle: () => setM75((v) => !v) },
              { label: "RST 6.5", masked: m65, toggle: () => setM65((v) => !v) },
              { label: "RST 5.5", masked: m55, toggle: () => setM55((v) => !v) },
            ].map((r) => (
              <button
                key={r.label}
                onClick={r.toggle}
                className={cn(
                  "rounded border px-2.5 py-1 font-mono text-[11px]",
                  r.masked ? "border-signal-rose/40 bg-signal-rose/10 text-signal-rose" : "border-signal-emerald/40 bg-signal-emerald/10 text-signal-emerald",
                )}
              >
                {r.label}: {r.masked ? "Masked (1)" : "Enabled (0)"}
              </button>
            ))}
          </div>
          <p className="mt-2.5 font-mono text-[11px] text-muted-foreground">
            MVI A, <strong className="text-primary">{toHex(simVal, 2)}H</strong> ({toBin8(simVal)}₂) → SIM
          </p>
        </div>

        <div className="rounded-md border bg-background p-3.5 text-xs">
          <div className="flex items-center justify-between">
            <p className="font-medium">8086 IVT Vector Calculator</p>
            <span className="font-mono text-primary">INT {toHex(intType, 2)}H ({intType})</span>
          </div>
          <input
            type="range"
            min={0}
            max={255}
            value={intType}
            onChange={(e) => setIntType(Number(e.target.value))}
            className="mt-2 w-full accent-primary"
            aria-label="8086 interrupt type"
          />
          <p className="mt-2 font-mono text-[11px] text-muted-foreground">
            IP at <strong className="text-foreground">{toHex(ivtBase, 5)}H–{toHex(ivtBase + 1, 5)}H</strong> · CS at{" "}
            <strong className="text-foreground">{toHex(ivtBase + 2, 5)}H–{toHex(ivtBase + 3, 5)}H</strong>
          </p>
        </div>
      </div>
    </div>
  );
}

function Chapter6MiniLab() {
  const [pipelined, setPipelined] = useState(true);
  const [hazard, setHazard] = useState(false);
  const stages = ["IF", "ID", "EX", "WB"];
  const instructions = ["I1: MOV AX, BX", "I2: ADD AX, CX", "I3: SUB DX, AX", "I4: MOV [SI], DX"];

  const getStage = (instIdx: number, cycle: number): string => {
    if (!pipelined) {
      const start = instIdx * 4;
      const offset = cycle - start;
      return offset >= 0 && offset < 4 ? (stages[offset] ?? "") : "";
    }
    const extraStall = hazard && instIdx >= 2 ? 1 : 0;
    if (hazard && instIdx === 2 && cycle === 3) return "STALL";
    const offset = cycle - instIdx - extraStall;
    return offset >= 0 && offset < 4 ? (stages[offset] ?? "") : "";
  };

  const totalCycles = pipelined ? (hazard ? 8 : 7) : 16;
  const speedup = (16 / totalCycles).toFixed(2);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex gap-2">
          <button
            onClick={() => setPipelined(true)}
            className={cn("rounded border px-3 py-1 text-xs", pipelined ? "border-primary bg-primary/10 text-primary" : "hover:bg-accent")}
          >
            4-Stage Pipelined
          </button>
          <button
            onClick={() => setPipelined(false)}
            className={cn("rounded border px-3 py-1 text-xs", !pipelined ? "border-primary bg-primary/10 text-primary" : "hover:bg-accent")}
          >
            Non-Pipelined (Sequential)
          </button>
          {pipelined && (
            <button
              onClick={() => setHazard((h) => !h)}
              className={cn("rounded border px-3 py-1 text-xs", hazard ? "border-signal-amber/50 bg-signal-amber/10 text-signal-amber" : "hover:bg-accent")}
            >
              {hazard ? "Data Hazard: ON (+1 stall)" : "Inject Data Hazard"}
            </button>
          )}
        </div>
        <Tag tone="cyan">{totalCycles} cycles · {speedup}× speedup</Tag>
      </div>

      <div className="overflow-x-auto rounded-md border bg-background p-3">
        <table className="w-full border-collapse font-mono text-[11px]">
          <thead>
            <tr>
              <th className="py-1.5 pr-3 text-left text-muted-foreground">Instruction</th>
              {Array.from({ length: totalCycles }, (_, c) => (
                <th key={c} className="px-1.5 py-1.5 text-center text-muted-foreground">T{c + 1}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {instructions.map((inst, rIdx) => (
              <tr key={inst} className="border-t">
                <td className="whitespace-nowrap py-1.5 pr-3 text-foreground">{inst}</td>
                {Array.from({ length: totalCycles }, (_, c) => {
                  const cell = getStage(rIdx, c);
                  return (
                    <td key={c} className="p-1 text-center">
                      {cell ? (
                        <span
                          className={cn(
                            "inline-block min-w-8 rounded px-1.5 py-0.5 font-semibold",
                            cell === "STALL"
                              ? "bg-signal-amber/15 text-signal-amber"
                              : "bg-primary/10 text-primary",
                          )}
                        >
                          {cell}
                        </span>
                      ) : (
                        <span className="text-muted-foreground/30">·</span>
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function InteractiveTopicLab({
  chapterNumber,
  topic,
}: {
  chapterNumber: number;
  topic: SyllabusTopic;
}) {
  const [mode, setMode] = useState<LabMode>("minilab");

  // Flashcards state
  const baseCards = useMemo<FlashcardItem[]>(() => {
    const defCards = topic.definitions.map((d, idx) => ({
      id: `def-${idx}`,
      tag: "Definition",
      front: d.term,
      back: d.meaning,
    }));
    const revCards = topic.revisionNotes.map((note, idx) => ({
      id: `rev-${idx}`,
      tag: "Exam Point",
      front: `Key takeaway #${idx + 1} for ${topic.code} ${topic.title}`,
      back: note,
    }));
    return [...defCards, ...revCards];
  }, [topic]);

  const [cardOrder, setCardOrder] = useState<number[]>(() => baseCards.map((_, i) => i));
  const [cardPos, setCardPos] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [mastered, setMastered] = useState<string[]>([]);

  // Walkthrough state
  const [checkedNotes, setCheckedNotes] = useState<number[]>([]);
  const [revealedTraps, setRevealedTraps] = useState<number[]>([]);

  // Active Recall state
  const [recallChoice, setRecallChoice] = useState<Record<number, number>>({});
  const [selfNote, setSelfNote] = useState("");
  const [showModel, setShowModel] = useState(false);

  const activeCardIdx = cardOrder[cardPos] ?? 0;
  const currentCard = baseCards[activeCardIdx] ?? baseCards[0];

  const shuffleCards = () => {
    const next = [...cardOrder];
    for (let i = next.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = next[i]!;
      next[i] = next[j]!;
      next[j] = tmp;
    }
    setCardOrder(next);
    setCardPos(0);
    setFlipped(false);
  };

  const toggleMastered = (id: string) => {
    setMastered((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const tabs: Array<{ id: LabMode; label: string; icon: typeof Cpu }> = [
    { id: "minilab", label: "Interactive Lab", icon: Cpu },
    { id: "flashcards", label: `Flashcards (${baseCards.length})`, icon: Layers },
    { id: "walkthrough", label: "Guided Traps & Checklist", icon: Lightbulb },
    { id: "recall", label: "Active Recall", icon: Sparkles },
  ];

  const labTitle =
    chapterNumber === 1
      ? "Ch 1 · Cycle & Bus Lab"
      : chapterNumber === 2
        ? "Ch 2 · 8085 ALU & Flags Lab"
        : chapterNumber === 3
          ? "Ch 3 · 8086 Segment Lab"
          : chapterNumber === 4
            ? "Ch 4 · Interfacing & 8255 Lab"
            : chapterNumber === 5
              ? "Ch 5 · Interrupts & IVT Lab"
              : "Ch 6 · Pipeline Lab";

  return (
    <Panel
      title={`Interactive topic studio · ${topic.code}`}
      subtitle={`Hands-on practice for ${topic.title} (${labTitle})`}
      action={
        topic.simulatorLink ? (
          <Link to={topic.simulatorLink} className="inline-flex items-center gap-1 text-xs text-primary hover:underline">
            Full simulator <ChevronRight className="size-3.5" />
          </Link>
        ) : undefined
      }
    >
      <div className="mb-4 flex flex-wrap gap-1.5 border-b pb-3">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              onClick={() => setMode(tab.id)}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-medium transition-colors",
                mode === tab.id ? "border-primary bg-primary/10 text-primary" : "border-transparent hover:bg-accent",
              )}
            >
              <Icon className="size-3.5" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {mode === "minilab" && (
        <>
          {chapterNumber === 1 && <Chapter1MiniLab />}
          {chapterNumber === 2 && <Chapter2MiniLab />}
          {chapterNumber === 3 && <Chapter3MiniLab />}
          {chapterNumber === 4 && <Chapter4MiniLab />}
          {chapterNumber === 5 && <Chapter5MiniLab />}
          {chapterNumber >= 6 && <Chapter6MiniLab />}
        </>
      )}

      {mode === "flashcards" && currentCard && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
            <span>
              Card <strong className="font-mono text-foreground">{cardPos + 1}/{baseCards.length}</strong> · Mastered{" "}
              <strong className="font-mono text-signal-emerald">{mastered.length}/{baseCards.length}</strong>
            </span>
            <Button size="sm" variant="outline" onClick={shuffleCards}>
              <Shuffle className="size-3.5" /> Shuffle
            </Button>
          </div>

          <button
            onClick={() => setFlipped((f) => !f)}
            className="flex min-h-44 w-full flex-col items-center justify-center rounded-lg border bg-background p-6 text-center transition-colors hover:border-primary/40"
          >
            <Tag tone={flipped ? "green" : "cyan"}>{flipped ? "Answer" : currentCard.tag}</Tag>
            <p className={cn("mt-3 max-w-xl leading-relaxed", flipped ? "text-xs text-muted-foreground" : "text-base font-semibold text-foreground")}>
              {flipped ? currentCard.back : currentCard.front}
            </p>
            <span className="mt-4 text-[11px] text-muted-foreground">Click card to flip</span>
          </button>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex gap-2">
              <Button
                size="sm"
                variant="outline"
                onClick={() => { setCardPos((p) => (p - 1 + baseCards.length) % baseCards.length); setFlipped(false); }}
              >
                <ChevronLeft className="size-3.5" /> Prev
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() => { setCardPos((p) => (p + 1) % baseCards.length); setFlipped(false); }}
              >
                Next <ChevronRight className="size-3.5" />
              </Button>
            </div>
            <Button
              size="sm"
              variant={mastered.includes(currentCard.id) ? "default" : "outline"}
              onClick={() => toggleMastered(currentCard.id)}
            >
              <Check className="size-3.5" />
              {mastered.includes(currentCard.id) ? "Mastered" : "Mark mastered"}
            </Button>
          </div>
        </div>
      )}

      {mode === "walkthrough" && (
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="rounded-md border bg-background p-4">
            <p className="text-xs font-medium">Spot the Exam Trap (click to reveal)</p>
            <div className="mt-3 space-y-2">
              {topic.commonMistakes.map((mistake, idx) => {
                const open = revealedTraps.includes(idx);
                return (
                  <button
                    key={mistake}
                    onClick={() => setRevealedTraps((prev) => (prev.includes(idx) ? prev.filter((x) => x !== idx) : [...prev, idx]))}
                    className="w-full rounded border bg-card p-3 text-left text-xs transition-colors hover:border-primary/40"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[11px] text-signal-rose">Trap #{idx + 1}</span>
                      {open ? <EyeOff className="size-3.5 text-muted-foreground" /> : <Eye className="size-3.5 text-muted-foreground" />}
                    </div>
                    {open ? (
                      <p className="mt-2 leading-5 text-muted-foreground">{mistake}</p>
                    ) : (
                      <p className="mt-1.5 text-[11px] text-muted-foreground">Tap to inspect this common IOE exam mistake…</p>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="rounded-md border bg-background p-4">
            <div className="flex items-center justify-between">
              <p className="text-xs font-medium">Revision Mastery Checklist</p>
              <span className="font-mono text-[11px] text-primary">
                {checkedNotes.length}/{topic.revisionNotes.length}
              </span>
            </div>
            <div className="mt-3 space-y-2">
              {topic.revisionNotes.map((note, idx) => {
                const done = checkedNotes.includes(idx);
                return (
                  <button
                    key={note}
                    onClick={() => setCheckedNotes((prev) => (prev.includes(idx) ? prev.filter((x) => x !== idx) : [...prev, idx]))}
                    className={cn(
                      "flex w-full items-start gap-2.5 rounded border p-3 text-left text-xs transition-colors",
                      done ? "border-signal-emerald/40 bg-signal-emerald/5" : "bg-card hover:bg-accent/50",
                    )}
                  >
                    <CheckCircle2 className={cn("mt-0.5 size-4 shrink-0", done ? "text-signal-emerald" : "text-muted-foreground/40")} />
                    <span className={cn("leading-5", done ? "text-foreground" : "text-muted-foreground")}>{note}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {mode === "recall" && (
        <div className="space-y-5">
          {topic.definitions.length >= 2 && (
            <div className="rounded-md border bg-background p-4">
              <p className="text-xs font-medium">Quick Term-to-Concept Match</p>
              <div className="mt-3 space-y-3">
                {topic.definitions.slice(0, 3).map((def, idx) => {
                  const chosen = recallChoice[idx];
                  const isCorrect = chosen === idx;
                  return (
                    <div key={def.term} className="rounded border bg-card p-3">
                      <p className="text-xs leading-5 text-muted-foreground">“{def.meaning}”</p>
                      <div className="mt-2.5 flex flex-wrap gap-1.5">
                        {topic.definitions.map((opt, optIdx) => (
                          <button
                            key={opt.term}
                            onClick={() => setRecallChoice((prev) => ({ ...prev, [idx]: optIdx }))}
                            className={cn(
                              "rounded border px-2.5 py-1 font-mono text-[11px]",
                              chosen === optIdx
                                ? optIdx === idx
                                  ? "border-signal-emerald bg-signal-emerald/10 text-signal-emerald"
                                  : "border-destructive bg-destructive/10 text-destructive"
                                : "hover:bg-accent",
                            )}
                          >
                            {opt.term}
                          </button>
                        ))}
                      </div>
                      {chosen !== undefined && (
                        <p className={cn("mt-2 text-[11px]", isCorrect ? "text-signal-emerald" : "text-signal-amber")}>
                          {isCorrect ? "Spot on!" : `Correct term: ${def.term}`}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          <div className="rounded-md border bg-background p-4">
            <p className="text-xs font-medium">IOE Exam Self-Test Prompt</p>
            <p className="mt-1 text-xs text-muted-foreground">
              In your own words, summarize <strong>{topic.code} {topic.title}</strong> and write one concrete example you could use in an ENEX 201 short answer.
            </p>
            <textarea
              value={selfNote}
              onChange={(e) => setSelfNote(e.target.value)}
              rows={3}
              placeholder="Draft your 2–3 bullet answer here before checking the model points…"
              className="mt-2.5 w-full rounded-md border bg-card p-3 text-xs leading-5 focus:outline-none focus:ring-1 focus:ring-primary"
            />
            <div className="mt-2.5 flex items-center justify-between">
              <Button size="sm" variant="outline" onClick={() => setShowModel((v) => !v)}>
                {showModel ? <EyeOff className="size-3.5" /> : <Eye className="size-3.5" />}
                {showModel ? "Hide model points" : "Compare with model points"}
              </Button>
              {selfNote.trim().length > 0 && (
                <span className="text-[11px] text-muted-foreground">{selfNote.trim().split(/\s+/).length} words drafted</span>
              )}
            </div>
            {showModel && (
              <div className="mt-3 rounded border bg-card p-3 text-xs leading-5 text-muted-foreground">
                <p className="font-medium text-foreground">Key Summary</p>
                <p className="mt-1">{topic.summary}</p>
                <p className="mt-2.5 font-medium text-foreground">Worked Example</p>
                <p className="mt-1 font-mono text-[11px]">{topic.workedExample}</p>
              </div>
            )}
          </div>
        </div>
      )}
    </Panel>
  );
}
