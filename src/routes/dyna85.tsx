import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  Cpu,
  GraduationCap,
  Keyboard,
  Play,
  Power,
  RotateCcw,
  Sparkles,
  Volume2,
  VolumeX,
} from "lucide-react";
import {
  BLANK_DISPLAY,
  createInitialKitState,
  FRIEND_DISPLAY,
  hex2,
  hex4,
  LAB_PRESETS,
  loadPresetIntoKit,
  packFlags,
  predictKeyOutcome,
  pressDynaKey,
  type DynaKeyId,
  type DynaKitState,
} from "../lib/dyna85Engine";

export const Route = createFileRoute("/dyna85")({
  component: Dyna85Page,
});

// 7-segment bitmask: [a, b, c, d, e, f, g]
const SEG_MAP: Record<string, [number, number, number, number, number, number, number]> = {
  "0": [1, 1, 1, 1, 1, 1, 0],
  "1": [0, 1, 1, 0, 0, 0, 0],
  "2": [1, 1, 0, 1, 1, 0, 1],
  "3": [1, 1, 1, 1, 0, 0, 1],
  "4": [0, 1, 1, 0, 0, 1, 1],
  "5": [1, 0, 1, 1, 0, 1, 1],
  "6": [1, 0, 1, 1, 1, 1, 1],
  "7": [1, 1, 1, 0, 0, 0, 0],
  "8": [1, 1, 1, 1, 1, 1, 1],
  "9": [1, 1, 1, 1, 0, 1, 1],
  A: [1, 1, 1, 0, 1, 1, 1],
  B: [0, 0, 1, 1, 1, 1, 1],
  C: [1, 0, 0, 1, 1, 1, 0],
  D: [0, 1, 1, 1, 1, 0, 1],
  E: [1, 0, 0, 1, 1, 1, 1],
  F: [1, 0, 0, 0, 1, 1, 1],
  G: [1, 0, 1, 1, 1, 1, 0],
  H: [0, 1, 1, 0, 1, 1, 1],
  I: [0, 0, 0, 0, 1, 1, 0],
  L: [0, 0, 0, 1, 1, 1, 0],
  P: [1, 1, 0, 0, 1, 1, 1],
  S: [1, 0, 1, 1, 0, 1, 1],
  r: [0, 0, 0, 0, 1, 0, 1],
  n: [0, 0, 1, 0, 1, 0, 1],
  d: [0, 1, 1, 1, 1, 0, 1],
  o: [0, 0, 1, 1, 1, 0, 1],
  "-": [0, 0, 0, 0, 0, 0, 1],
  " ": [0, 0, 0, 0, 0, 0, 0],
};

function SevenSegDigit({
  char,
  dp,
  powered,
}: {
  char: string;
  dp: boolean;
  powered: boolean;
}) {
  const segs = powered ? (SEG_MAP[char] ?? SEG_MAP[" "]!) : SEG_MAP[" "]!;
  const on = "#ff2626";
  const off = "#281113";
  const glow = powered ? "drop-shadow(0 0 5px rgba(255,38,38,0.9))" : "none";

  return (
    <svg viewBox="0 0 46 74" className="h-11 w-6 sm:h-14 sm:w-9" aria-hidden="true">
      <polygon points="10,5 34,5 30,10 14,10" fill={segs[0] ? on : off} style={{ filter: segs[0] ? glow : "none" }} />
      <polygon points="36,7 34,34 29,30 31,11" fill={segs[1] ? on : off} style={{ filter: segs[1] ? glow : "none" }} />
      <polygon points="33,40 31,67 26,63 28,44" fill={segs[2] ? on : off} style={{ filter: segs[2] ? glow : "none" }} />
      <polygon points="6,69 30,69 26,64 10,64" fill={segs[3] ? on : off} style={{ filter: segs[3] ? glow : "none" }} />
      <polygon points="5,40 10,44 8,63 3,67" fill={segs[4] ? on : off} style={{ filter: segs[4] ? glow : "none" }} />
      <polygon points="8,7 13,11 11,30 6,34" fill={segs[5] ? on : off} style={{ filter: segs[5] ? glow : "none" }} />
      <polygon points="8,37 13,34 29,34 33,37 28,40 12,40" fill={segs[6] ? on : off} style={{ filter: segs[6] ? glow : "none" }} />
      <circle cx="40" cy="66" r="3.4" fill={powered && dp ? on : off} style={{ filter: powered && dp ? glow : "none" }} />
    </svg>
  );
}

interface KeyDef {
  id: DynaKeyId;
  primary: string;
  secondary?: string;
  shortcut: string;
  row: number;
  col: number;
}

// Exact physical DYNA-85 6x4 keypad geometry
const PHYSICAL_KEYS: KeyDef[] = [
  // Row 0
  { id: "RES", primary: "RES", shortcut: "R", row: 0, col: 0 },
  { id: "VI", primary: "V.I", shortcut: "V", row: 0, col: 1 },
  { id: "C", primary: "C", secondary: "U1", shortcut: "C", row: 0, col: 2 },
  { id: "D", primary: "D", secondary: "U2", shortcut: "D", row: 0, col: 3 },
  { id: "E", primary: "E", secondary: "U3", shortcut: "E", row: 0, col: 4 },
  { id: "F", primary: "F", secondary: "U4", shortcut: "F", row: 0, col: 5 },
  // Row 1 (col 0 empty)
  { id: "DCR", primary: "DCR", shortcut: "J/-", row: 1, col: 1 },
  { id: "8", primary: "8", secondary: "GO/H", shortcut: "8/G", row: 1, col: 2 },
  { id: "9", primary: "9", secondary: "L", shortcut: "9", row: 1, col: 3 },
  { id: "A", primary: "A", secondary: "LOAD", shortcut: "A/L", row: 1, col: 4 },
  { id: "B", primary: "B", secondary: "SAVE", shortcut: "B/W", row: 1, col: 5 },
  // Row 2 (col 0 empty)
  { id: "EXEC", primary: "EXEC", shortcut: "X", row: 2, col: 1 },
  { id: "4", primary: "4", secondary: "SPH", shortcut: "4", row: 2, col: 2 },
  { id: "5", primary: "5", secondary: "SPL", shortcut: "5", row: 2, col: 3 },
  { id: "6", primary: "6", secondary: "PCH", shortcut: "6", row: 2, col: 4 },
  { id: "7", primary: "7", secondary: "PCL", shortcut: "7", row: 2, col: 5 },
  // Row 3 (col 0 empty)
  { id: "INR", primary: "INR", shortcut: "I/+", row: 3, col: 1 },
  { id: "0", primary: "0", secondary: "SET", shortcut: "0/S", row: 3, col: 2 },
  { id: "1", primary: "1", secondary: "CODE", shortcut: "1", row: 3, col: 3 },
  { id: "2", primary: "2", secondary: "STEP", shortcut: "2/T", row: 3, col: 4 },
  { id: "3", primary: "3", secondary: "REG/I", shortcut: "3/N", row: 3, col: 5 },
];

function findPhysicalKey(row: number, col: number): KeyDef | undefined {
  return PHYSICAL_KEYS.find((k) => k.row === row && k.col === col);
}

interface Walkthrough {
  id: string;
  title: string;
  steps: Array<{ key: DynaKeyId; hint: string }>;
}

const WALKTHROUGHS: Walkthrough[] = [
  {
    id: "store-byte",
    title: "1. Store 3EH at C000H",
    steps: [
      { key: "RES", hint: "Reset monitor to FrIEnd (key R)." },
      { key: "0", hint: "Press 0/SET (key S) — display starts cleanly at 0000." },
      { key: "C", hint: "Press C → shifts to 000C." },
      { key: "0", hint: "Press 0 → shifts to 00C0." },
      { key: "0", hint: "Press 0 → shifts to 0C00." },
      { key: "0", hint: "Press 0 → address is now C000." },
      { key: "INR", hint: "Press INR (key I) to switch to Data Entry at C000H." },
      { key: "3", hint: "Press 3 (high nibble of MVI A opcode 3EH)." },
      { key: "E", hint: "Press E → byte staged as 3EH." },
      { key: "INR", hint: "Press INR (key I) to write 3EH and advance to C001H." },
    ],
  },
  {
    id: "run-go",
    title: "2. Run Program (GO → EXEC)",
    steps: [
      { key: "RES", hint: "Reset to FrIEnd (key R). Make sure a Lab Preset is loaded." },
      { key: "8", hint: "Press 8/GO (key G) — starts at 0000." },
      { key: "C", hint: "Press C → 000C." },
      { key: "0", hint: "Press 0 → 00C0." },
      { key: "0", hint: "Press 0 → 0C00." },
      { key: "0", hint: "Press 0 → C000." },
      { key: "EXEC", hint: "Press EXEC (key X / Enter) to run and show FrIEnd!" },
    ],
  },
  {
    id: "check-reg",
    title: "3. Inspect Registers (REG)",
    steps: [
      { key: "RES", hint: "Reset to FrIEnd (key R)." },
      { key: "3", hint: "Press 3/REG (key N) to open Register Inspector." },
      { key: "A", hint: "Press A to view Accumulator A." },
      { key: "INR", hint: "Press INR (key I) to step to Register B." },
      { key: "INR", hint: "Press INR (key I) to step to Register C." },
    ],
  },
  {
    id: "error-recover",
    title: "4. Error & Recovery",
    steps: [
      { key: "RES", hint: "Start at FrIEnd." },
      { key: "EXEC", hint: "Press EXEC at FrIEnd — invalid here, so display shows Error!" },
      { key: "RES", hint: "Press RES (key R) to clear Error back to FrIEnd." },
    ],
  },
];

interface ChipSpec {
  id: string;
  maker: string;
  part: string;
  sub: string;
  role: string;
}

const MAIN_CHIPS: ChipSpec[] = [
  { id: "8155", maker: "NEC JAPAN", part: "D8155HC-2", sub: "RAM / I/O", role: "256-byte static RAM, 22 programmable I/O lines (J2), and 14-bit timer/counter." },
  { id: "8085", maker: "TOSHIBA", part: "TMP8085AP-2", sub: "CPU · 3MHz", role: "Intel 8085A-compatible 8-bit CPU clocked at 3.072 MHz via Y1 crystal." },
  { id: "8255", maker: "OKI", part: "M82C55A-2", sub: "8255 PPI", role: "Programmable Peripheral Interface with Ports A, B, C routed to J3 & J4." },
  { id: "8279", maker: "TOSHIBA", part: "TMP82C79P-2", sub: "KBD / DISP", role: "Hardware keyboard/display controller scanning the 21 keys and 6-digit LED." },
];

const EXTRA_CHIPS: Record<string, ChipSpec> = {
  "8253": { id: "8253", maker: "MITSUBISHI", part: "M5L8253P", sub: "U17 PIT", role: "Three independent 16-bit programmable interval timers/counters." },
  "373": { id: "373", maker: "TI", part: "74LS373", sub: "LATCH", role: "Octal D-type transparent latch demultiplexing AD0–AD7 via ALE." },
  "138": { id: "138", maker: "HITACHI", part: "74LS138", sub: "DECODER", role: "3-to-8 address decoder selecting ROM, RAM, and peripheral chip-selects." },
  "08": { id: "08", maker: "HITACHI", part: "74LS08", sub: "AND GATE", role: "Quad 2-input AND gate for control bus gating." },
  eprom: { id: "eprom", maker: "U1 · EPROM", part: "DYNA-85 MONITOR", sub: "2764 (0000H–1FFFH)", role: "Read-only 8KB Monitor ROM driving FrIEnd, Error, SET, GO, REG, and STEP." },
  ram: { id: "ram", maker: "U2 · SRAM", part: "HY6264A LP-70", sub: "8KB CMOS RAM", role: "Battery-backed user RAM (C000H–DFFFH) storing opcodes and data." },
  batt: { id: "batt", maker: "BATT1", part: "3.6V 60mAh NiCd", sub: "BACKUP", role: "Retains user RAM contents in HY6264A when SMPS power is switched off." },
};

export function Dyna85Page() {
  const [kit, setKit] = useState<DynaKitState>(() => createInitialKitState());
  const [soundOn, setSoundOn] = useState(true);
  const [tutorialOn, setTutorialOn] = useState(true);
  const [showKeyHints, setShowKeyHints] = useState(false);
  const [focusedKey, setFocusedKey] = useState<DynaKeyId>("0");
  const [hoveredKey, setHoveredKey] = useState<DynaKeyId | null>(null);
  const [flashingKey, setFlashingKey] = useState<DynaKeyId | null>(null);
  const [activeWalkthroughId, setActiveWalkthroughId] = useState<string | null>("store-byte");
  const [walkStep, setWalkStep] = useState(0);
  const [selectedChip, setSelectedChip] = useState<ChipSpec>(MAIN_CHIPS[1]!);
  const [memBase, setMemBase] = useState(0xc000);
  const audioCtxRef = useRef<AudioContext | null>(null);

  const playClick = useCallback(
    (isError = false) => {
      if (!soundOn || typeof window === "undefined") return;
      try {
        const Ctx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!audioCtxRef.current) audioCtxRef.current = new Ctx();
        const ctx = audioCtxRef.current;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = isError ? "sawtooth" : "triangle";
        osc.frequency.setValueAtTime(isError ? 210 : 940, ctx.currentTime);
        gain.gain.setValueAtTime(isError ? 0.08 : 0.04, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + (isError ? 0.16 : 0.045));
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start();
        osc.stop(ctx.currentTime + (isError ? 0.17 : 0.05));
      } catch {
        // ignore audio errors
      }
    },
    [soundOn]
  );

  const activeWalkthrough = useMemo(
    () => WALKTHROUGHS.find((w) => w.id === activeWalkthroughId) ?? null,
    [activeWalkthroughId]
  );

  const expectedWalkKey: DynaKeyId | null = useMemo(() => {
    if (!tutorialOn || !activeWalkthrough) return null;
    return activeWalkthrough.steps[walkStep]?.key ?? null;
  }, [tutorialOn, activeWalkthrough, walkStep]);

  const handlePress = useCallback(
    (key: DynaKeyId) => {
      setFocusedKey(key);
      setFlashingKey(key);
      window.setTimeout(() => setFlashingKey((cur) => (cur === key ? null : cur)), 130);

      setKit((prev) => {
        const next = pressDynaKey(prev, key);
        playClick(next.mode === "ERROR");
        return next;
      });

      if (tutorialOn && activeWalkthrough) {
        const step = activeWalkthrough.steps[walkStep];
        if (step && step.key === key) {
          setWalkStep((s) => s + 1);
        }
      }
    },
    [playClick, tutorialOn, activeWalkthrough, walkStep]
  );

  const togglePower = useCallback(() => {
    playClick(false);
    setKit((prev) => {
      if (prev.powered) {
        return {
          ...prev,
          powered: false,
          mode: "OFF",
          display: [...BLANK_DISPLAY],
          dpIndex: null,
          errorReason: null,
          statusText: "SMPS Power OFF. Flip Power ON (or press P) to boot monitor.",
        };
      }
      return {
        ...prev,
        powered: true,
        mode: "FRIEND",
        display: [...FRIEND_DISPLAY],
        dpIndex: null,
        address: 0x0000,
        errorReason: null,
        statusText: "Power ON — DYNA-85 Monitor Ready (FrIEnd).",
      };
    });
  }, [playClick]);

  // Arrow-key navigation on exact 6x4 physical keypad + Space select + direct shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable)
      ) {
        return;
      }
      if (e.metaKey || e.ctrlKey || e.altKey) return;

      if (
        e.key === "ArrowUp" ||
        e.key === "ArrowDown" ||
        e.key === "ArrowLeft" ||
        e.key === "ArrowRight"
      ) {
        e.preventDefault();
        const cur = PHYSICAL_KEYS.find((k) => k.id === focusedKey) ?? PHYSICAL_KEYS[0]!;
        let next: KeyDef | undefined;

        if (e.key === "ArrowUp") {
          if (cur.col === 0) {
            next = findPhysicalKey(3, 1); // RES -> INR
          } else {
            next = findPhysicalKey((cur.row + 3) % 4, cur.col);
          }
        } else if (e.key === "ArrowDown") {
          if (cur.col === 0) {
            next = findPhysicalKey(1, 1); // RES -> DCR
          } else {
            next = findPhysicalKey((cur.row + 1) % 4, cur.col);
          }
        } else if (e.key === "ArrowRight") {
          const minCol = cur.row === 0 ? 0 : 1;
          const nextCol = cur.col >= 5 ? minCol : cur.col + 1;
          next = findPhysicalKey(cur.row, nextCol);
        } else if (e.key === "ArrowLeft") {
          const minCol = cur.row === 0 ? 0 : 1;
          const nextCol = cur.col <= minCol ? 5 : cur.col - 1;
          next = findPhysicalKey(cur.row, nextCol);
        }

        if (next) {
          setFocusedKey(next.id);
          setHoveredKey(null);
        }
        return;
      }

      if (e.key === " " || e.code === "Space") {
        e.preventDefault();
        handlePress(focusedKey);
        return;
      }

      const lower = e.key.toLowerCase();
      if (lower === "p") {
        e.preventDefault();
        togglePower();
        return;
      }
      if (e.key === "?" || e.key === "/") {
        e.preventDefault();
        setTutorialOn((v) => !v);
        return;
      }

      if (/^[0-9a-f]$/.test(lower)) {
        e.preventDefault();
        handlePress(lower.toUpperCase() as DynaKeyId);
        return;
      }

      const shortcutMap: Record<string, DynaKeyId> = {
        r: "RES",
        escape: "RES",
        s: "0",
        i: "INR",
        "+": "INR",
        "=": "INR",
        j: "DCR",
        "-": "DCR",
        backspace: "DCR",
        x: "EXEC",
        enter: "EXEC",
        v: "VI",
        g: "8",
        t: "2",
        n: "3",
        l: "A",
        w: "B",
      };

      const mapped = shortcutMap[lower];
      if (mapped) {
        e.preventDefault();
        handlePress(mapped);
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [focusedKey, handlePress, togglePower]);

  const inspectedKey: DynaKeyId = hoveredKey ?? focusedKey;
  const coachPrediction = useMemo(
    () => predictKeyOutcome(kit, inspectedKey),
    [kit, inspectedKey]
  );

  const memRows = useMemo(() => {
    const rows: Array<{ addr: number; bytes: number[] }> = [];
    for (let offset = 0; offset < 0x80; offset += 8) {
      const base = (memBase + offset) & 0xffff;
      const bytes: number[] = [];
      for (let i = 0; i < 8; i++) {
        bytes.push(kit.cpu.mem[(base + i) & 0xffff] ?? 0);
      }
      rows.push({ addr: base, bytes });
    }
    return rows;
  }, [kit.cpu.mem, memBase]);

  const renderPhysicalKey = (k: KeyDef) => {
    const isFocused = focusedKey === k.id;
    const isFlashing = flashingKey === k.id;
    const isWalkTarget = expectedWalkKey === k.id;

    return (
      <button
        key={k.id}
        type="button"
        onClick={() => handlePress(k.id)}
        onMouseEnter={() => {
          setHoveredKey(k.id);
          setFocusedKey(k.id);
        }}
        onMouseLeave={() => setHoveredKey(null)}
        className={`relative flex h-12 sm:h-14 touch-manipulation select-none flex-col items-center justify-center rounded-[5px] border bg-gradient-to-b from-[#2f3339] to-[#1e2126] font-mono text-[#f4f1ea] shadow-[0_3px_0_#0d1115,inset_0_1px_0_rgba(255,255,255,0.12)] transition-all active:translate-y-[2px] active:shadow-[0_1px_0_#0d1115] ${
          isFlashing ? "translate-y-[2px] brightness-125" : "hover:brightness-110"
        } ${
          isWalkTarget
            ? "animate-pulse border-emerald-400 ring-2 ring-emerald-400/90"
            : isFocused
              ? "border-[#e0a82e] ring-2 ring-[#e0a82e]/90"
              : "border-[#454a52]"
        }`}
        aria-label={`${k.primary}${k.secondary ? ` ${k.secondary}` : ""} (shortcut ${k.shortcut})`}
      >
        {showKeyHints && (
          <span className="absolute right-1 top-0.5 rounded bg-black/55 px-1 text-[8px] leading-tight text-[#f0c05a]">
            {k.shortcut}
          </span>
        )}
        <span className="text-sm font-semibold leading-none sm:text-[15px]">{k.primary}</span>
        {k.secondary && (
          <span className="mt-1 text-[9px] tracking-tight text-slate-300/85 sm:text-[10px]">
            {k.secondary}
          </span>
        )}
      </button>
    );
  };

  return (
    <div className="mx-auto max-w-7xl space-y-5 px-3 py-4 sm:px-6 sm:py-6">
      {/* Compact Editorial Toolbar */}
      <div className="flex flex-col gap-3 border-b pb-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-primary">
            DYNALOG (INDIA) LTD · P/N: DYNA-85 · S/N: #13158
          </p>
          <h1 className="mt-1 font-serif text-2xl font-semibold tracking-tight sm:text-3xl">
            DYNA-85 Trainer Kit
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Use <span className="font-mono">↑ ↓ ← →</span> + <span className="font-mono">Space</span> or direct keys (<span className="font-mono">R</span>, <span className="font-mono">S</span>, <span className="font-mono">I</span>, <span className="font-mono">J</span>, <span className="font-mono">X</span>, <span className="font-mono">G</span>, <span className="font-mono">T</span>, <span className="font-mono">N</span>). Authentic <span className="font-mono">0000</span> reset, <span className="font-mono">FrIEnd</span> &amp; <span className="font-mono">Error</span> monitor.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setTutorialOn((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-medium transition-colors ${
              tutorialOn
                ? "border-primary bg-primary text-primary-foreground"
                : "bg-card text-foreground hover:bg-accent"
            }`}
          >
            <GraduationCap className="size-3.5" />
            Key Coach {tutorialOn ? "ON" : "OFF"}
          </button>

          <button
            type="button"
            onClick={() => setShowKeyHints((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-md border bg-card px-3 py-1.5 text-xs font-medium hover:bg-accent"
          >
            <Keyboard className="size-3.5" />
            Key Hints {showKeyHints ? "ON" : "OFF"}
          </button>

          <button
            type="button"
            onClick={togglePower}
            className={`inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 font-mono text-xs font-semibold ${
              kit.powered
                ? "border-emerald-700/40 bg-emerald-700/10 text-emerald-800 dark:text-emerald-300"
                : "border-rose-700/40 bg-rose-700/10 text-rose-800 dark:text-rose-300"
            }`}
          >
            <Power className="size-3.5" />
            SMPS {kit.powered ? "ON" : "OFF"}
          </button>

          <button
            type="button"
            onClick={() => setSoundOn((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-md border bg-card px-2.5 py-1.5 text-xs hover:bg-accent"
            aria-label="Toggle click audio"
          >
            {soundOn ? <Volume2 className="size-3.5" /> : <VolumeX className="size-3.5" />}
          </button>

          <button
            type="button"
            onClick={() => setKit(createInitialKitState())}
            className="inline-flex items-center gap-1.5 rounded-md border bg-card px-2.5 py-1.5 text-xs hover:bg-accent"
            aria-label="Hard reset"
          >
            <RotateCcw className="size-3.5" />
          </button>
        </div>
      </div>

      {/* Main Split: Photorealistic Wooden DYNA-85 Board + Interactive Key Coach & Lab Panel */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Photorealistic Wooden Hinged Box + PCB */}
        <div className="xl:col-span-8">
          <div
            className="rounded-md border-[3px] border-[#9c7852] p-2.5 shadow-[0_14px_34px_rgba(15,29,44,0.22)] sm:p-4"
            style={{
              background:
                "repeating-linear-gradient(90deg, #d7b892 0px, #cfa97e 14px, #d8ba95 28px, #c89f72 44px)",
            }}
          >
            {/* Top Green Felt Lid Strip */}
            <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 rounded-sm bg-[#1f4f3c] px-3 py-2 shadow-inner">
              <span className="font-mono text-xs tracking-[0.32em] text-[#d9e5dc]">DIGITAL</span>
              <span className="rounded-[2px] bg-[#f8f9fa] px-2.5 py-0.5 font-mono text-[10px] font-semibold tracking-wider text-[#13293d] shadow-sm sm:text-[11px]">
                DYNALOG (INDIA) LTD · P/N: DYNA-85 · S/N: #13158
              </span>
            </div>

            {/* Deep Green PCB */}
            <div className="relative rounded-sm border-2 border-[#0e3a24] bg-[#165937] p-3 shadow-inner sm:p-4">
              {/* 4 Corner Mounting Screws */}
              <span className="pointer-events-none absolute left-2 top-2 size-2.5 rounded-full border border-slate-600 bg-gradient-to-br from-slate-200 to-slate-500" />
              <span className="pointer-events-none absolute right-2 top-2 size-2.5 rounded-full border border-slate-600 bg-gradient-to-br from-slate-200 to-slate-500" />
              <span className="pointer-events-none absolute bottom-2 left-2 size-2.5 rounded-full border border-slate-600 bg-gradient-to-br from-slate-200 to-slate-500" />
              <span className="pointer-events-none absolute bottom-2 right-2 size-2.5 rounded-full border border-slate-600 bg-gradient-to-br from-slate-200 to-slate-500" />

              {/* Row 1: J5 +5V, J2, J3, J4 Headers & OK TESTED */}
              <div className="mb-3 hidden items-center gap-2 px-3 sm:flex">
                <button
                  type="button"
                  onClick={togglePower}
                  title="Toggle PESS SMPS Power (P)"
                  className="rounded-[3px] border border-slate-300 bg-[#f1f3f5] px-2.5 py-1 text-center font-mono text-[10px] font-bold leading-tight text-slate-900 shadow hover:bg-white"
                >
                  <div>J5</div>
                  <div className="text-[9px] text-emerald-700">+5V</div>
                </button>
                <div className="flex-1 rounded-[2px] border border-[#0f171c] bg-[#181f24] py-1.5 text-center font-mono text-[10px] tracking-wider text-slate-300">
                  J2 · 8155 I/O
                </div>
                <div className="flex-1 rounded-[2px] border border-[#0f171c] bg-[#181f24] py-1.5 text-center font-mono text-[10px] tracking-wider text-slate-300">
                  J3 · 8255 PPI
                </div>
                <div className="flex-1 rounded-[2px] border border-[#0f171c] bg-[#181f24] py-1.5 text-center font-mono text-[10px] tracking-wider text-slate-300">
                  J4 · 8255 PPI
                </div>
                <span className="rounded-full bg-[#8cf062] px-3 py-1 font-mono text-[10px] font-extrabold tracking-wider text-[#123514] shadow-sm">
                  OK TESTED
                </span>
              </div>

              {/* Row 2: J1 Bus + 4 Large 40-pin DIP ICs + L1/L2 LEDs & EAR/MIC */}
              <div className="mb-3 hidden grid-cols-12 gap-2.5 px-2 sm:grid">
                {/* J1 System Bus Vertical Strip */}
                <div className="col-span-1 flex items-center justify-center rounded-[2px] bg-[#141a1f] py-2">
                  <span className="font-mono text-[9px] tracking-[0.22em] text-slate-400 [writing-mode:vertical-rl] rotate-180">
                    J1 · SYSTEM BUS
                  </span>
                </div>

                {/* 4 Main 40-Pin DIP ICs */}
                <div className="col-span-9 grid grid-cols-4 gap-2">
                  {MAIN_CHIPS.map((chip) => {
                    const active = selectedChip.id === chip.id;
                    return (
                      <button
                        key={chip.id}
                        type="button"
                        onClick={() => setSelectedChip(chip)}
                        className={`flex flex-col items-center justify-center rounded-[3px] border-2 bg-[#1c2126] px-1.5 py-4 text-center font-mono transition-colors ${
                          active
                            ? "border-[#e0a82e] shadow-[0_0_0_1px_rgba(224,168,46,0.45)]"
                            : "border-l-slate-300/60 border-r-slate-300/60 border-t-[#111518] border-b-[#111518] hover:border-slate-400"
                        }`}
                      >
                        <span className="text-[9px] tracking-wider text-slate-400">{chip.maker}</span>
                        <span className="mt-1 text-[11px] font-bold text-slate-100">{chip.part}</span>
                        <span className="mt-1 text-[9px] text-emerald-300/75">{chip.sub}</span>
                      </button>
                    );
                  })}
                </div>

                {/* L1 PWR, L2 RUN, EAR, MIC */}
                <div className="col-span-2 flex flex-col justify-between rounded-[3px] bg-[#114229] px-2 py-2 font-mono text-[10px] text-emerald-100/80">
                  <div className="flex items-center justify-between">
                    <span>L1 PWR</span>
                    <span
                      className={`size-3 rounded-full border border-black/50 ${
                        kit.powered
                          ? "bg-[#ff2b2b] shadow-[0_0_8px_#ff2b2b]"
                          : "bg-[#4a1818]"
                      }`}
                    />
                  </div>
                  <div className="flex items-center justify-between">
                    <span>L2 RUN</span>
                    <span
                      className={`size-3 rounded-full border border-black/50 ${
                        kit.powered && (kit.mode === "GO_ADDR" || kit.mode === "STEP_RUN")
                          ? "bg-[#ff2b2b] shadow-[0_0_8px_#ff2b2b]"
                          : "bg-[#4a1818]"
                      }`}
                    />
                  </div>
                  <div className="flex items-center justify-between">
                    <span>EAR</span>
                    <span className="size-3.5 rounded-full border-2 border-slate-300 bg-[#14171a]" />
                  </div>
                  <div className="flex items-center justify-between">
                    <span>MIC</span>
                    <span className="size-3.5 rounded-full border-2 border-slate-300 bg-[#14171a]" />
                  </div>
                </div>
              </div>

              {/* Row 3: Middle Small ICs (left) + 6-Digit 7-Segment LED Display (right) */}
              <div className="mb-3 grid grid-cols-1 items-center gap-3 sm:grid-cols-12 sm:px-2">
                {/* Small TTL / PIT ICs on desktop */}
                <div className="hidden grid-cols-4 gap-1.5 sm:col-span-5 sm:grid">
                  <button
                    type="button"
                    onClick={() => setSelectedChip(EXTRA_CHIPS["8253"]!)}
                    className={`rounded-[2px] border bg-[#1c2126] px-1 py-4 text-center font-mono ${
                      selectedChip.id === "8253" ? "border-[#e0a82e]" : "border-slate-500/40"
                    }`}
                  >
                    <div className="text-[10px] font-bold text-slate-100">M5L8253P</div>
                    <div className="mt-0.5 text-[8px] text-emerald-300/75">U17 PIT</div>
                  </button>
                  {(["373", "138", "08"] as const).map((k) => {
                    const chip = EXTRA_CHIPS[k]!;
                    return (
                      <button
                        key={k}
                        type="button"
                        onClick={() => setSelectedChip(chip)}
                        className={`flex items-center justify-center rounded-[2px] border bg-[#1c2126] py-3 font-mono text-[10px] text-slate-200 ${
                          selectedChip.id === chip.id ? "border-[#e0a82e]" : "border-slate-500/40"
                        }`}
                      >
                        <span className="[writing-mode:vertical-rl] rotate-180">{chip.part}</span>
                      </button>
                    );
                  })}
                </div>

                {/* 6-Digit Red 7-Segment Display Window */}
                <div className="sm:col-span-7">
                  <div className="rounded-[4px] border-2 border-[#2a1214] bg-[#140708] px-3 py-2.5 shadow-inner">
                    <div className="flex items-center justify-center gap-1.5 sm:gap-3">
                      <div className="flex items-center gap-1 sm:gap-1.5">
                        {[0, 1, 2, 3].map((idx) => (
                          <SevenSegDigit
                            key={idx}
                            char={kit.display[idx] ?? " "}
                            dp={kit.dpIndex === idx}
                            powered={kit.powered}
                          />
                        ))}
                      </div>
                      <div className="mx-1 h-10 w-[2px] bg-[#2f1517] sm:mx-2" />
                      <div className="flex items-center gap-1 sm:gap-1.5">
                        {[4, 5].map((idx) => (
                          <SevenSegDigit
                            key={idx}
                            char={kit.display[idx] ?? " "}
                            dp={kit.dpIndex === idx}
                            powered={kit.powered}
                          />
                        ))}
                      </div>
                    </div>
                  </div>
                  <div className="mt-1 flex items-center justify-between px-1 font-mono text-[9px] tracking-wider text-emerald-200/75">
                    <span>DS0 · DS1 · DS2 · DS3 (ADDR)</span>
                    <span>DS4 · DS5 (DATA)</span>
                  </div>
                </div>
              </div>

              {/* Row 4: Lower Left Memory & Battery (desktop) + Exact 6x4 Physical 21-Key Keypad */}
              <div className="grid grid-cols-1 items-end gap-3 sm:grid-cols-12 sm:px-2">
                {/* U1 EPROM, U3 Empty Socket, U2 SRAM, BATT1 (desktop) */}
                <div className="hidden items-end gap-2 sm:col-span-5 sm:flex">
                  <div className="flex h-28 items-center justify-center rounded-[2px] bg-[#f8f9fa] px-1">
                    <span className="font-mono text-[9px] font-extrabold tracking-widest text-rose-700 [writing-mode:vertical-rl] rotate-180">
                      DYNA-85 #13158
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => setSelectedChip(EXTRA_CHIPS["eprom"]!)}
                    className={`flex h-32 flex-1 flex-col items-center justify-between rounded-[2px] border bg-[#1c2126] p-1.5 font-mono ${
                      selectedChip.id === "eprom" ? "border-[#e0a82e]" : "border-slate-500/40"
                    }`}
                  >
                    <div className="flex flex-1 items-center justify-center rounded-[1px] border-2 border-blue-500 bg-white px-1 py-1 text-center text-[9px] font-bold leading-tight text-slate-900">
                      <span className="[writing-mode:vertical-rl]">DYNA-85 MONITOR</span>
                    </div>
                    <span className="mt-1 text-[8px] text-slate-300">U1</span>
                  </button>

                  <div className="flex h-32 flex-1 flex-col items-center justify-between rounded-[2px] border border-dashed border-emerald-300/40 bg-[#124229] p-1.5 font-mono text-emerald-200/60">
                    <span className="my-auto text-[8px] tracking-wider [writing-mode:vertical-rl]">
                      EMPTY SOCKET
                    </span>
                    <span className="text-[8px]">U3</span>
                  </div>

                  <button
                    type="button"
                    onClick={() => setSelectedChip(EXTRA_CHIPS["ram"]!)}
                    className={`flex h-32 flex-1 flex-col items-center justify-between rounded-[2px] border bg-[#1c2126] p-1.5 font-mono text-slate-200 ${
                      selectedChip.id === "ram" ? "border-[#e0a82e]" : "border-slate-500/40"
                    }`}
                  >
                    <span className="my-auto text-[9px] [writing-mode:vertical-rl]">
                      HY6264A LP-70
                    </span>
                    <span className="text-[8px] text-emerald-300/75">U2 RAM</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setSelectedChip(EXTRA_CHIPS["batt"]!)}
                    className={`flex h-24 w-12 flex-col items-center justify-center rounded-md border bg-gradient-to-b from-[#2b7cd3] to-[#1a5296] px-1 text-center font-mono text-white shadow ${
                      selectedChip.id === "batt" ? "border-[#e0a82e]" : "border-blue-300/60"
                    }`}
                  >
                    <span className="text-[9px] font-bold">3.6V</span>
                    <span className="text-[7px] opacity-90">60mAh</span>
                    <span className="mt-1 text-[7px] opacity-80">BATT1</span>
                  </button>
                </div>

                {/* Exact 6-column x 4-row Physical Keypad */}
                <div className="sm:col-span-7">
                  <div className="grid grid-cols-6 gap-1.5 sm:gap-2">
                    {[0, 1, 2, 3].map((row) =>
                      [0, 1, 2, 3, 4, 5].map((col) => {
                        const k = findPhysicalKey(row, col);
                        if (!k) {
                          return <div key={`empty-${row}-${col}`} aria-hidden="true" />;
                        }
                        return renderPhysicalKey(k);
                      })
                    )}
                  </div>
                </div>
              </div>

              {/* Bottom PCB Silkscreen */}
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 px-4 pt-1 font-mono text-[9px] tracking-widest text-emerald-200/75">
                <span>USER RAM: C000H-DFFFH · MONITOR ROM: 0000H-1FFFH</span>
                <span>DYNA 85 REV. 5.1</span>
              </div>
            </div>
          </div>

          {/* Clean Status & Selected IC Readout Strip right below the wooden box */}
          <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div
              className={`flex items-start gap-2 rounded-md border px-3 py-2.5 text-xs ${
                kit.mode === "ERROR"
                  ? "border-rose-500/50 bg-rose-500/10 text-rose-800 dark:text-rose-200"
                  : kit.mode === "FRIEND" && kit.powered
                    ? "border-emerald-600/40 bg-emerald-600/10 text-emerald-900 dark:text-emerald-200"
                    : "bg-card text-foreground"
              }`}
            >
              {kit.mode === "ERROR" ? (
                <AlertTriangle className="mt-0.5 size-4 shrink-0 text-rose-600 dark:text-rose-400" />
              ) : (
                <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
              )}
              <span>{kit.statusText}</span>
            </div>

            <div className="flex items-start gap-2 rounded-md border bg-card px-3 py-2.5 text-xs">
              <Cpu className="mt-0.5 size-4 shrink-0 text-primary" />
              <div>
                <span className="font-mono font-semibold text-foreground">{selectedChip.part}</span>
                <span className="mx-1.5 text-muted-foreground">·</span>
                <span className="text-muted-foreground">{selectedChip.role}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Right Side: Interactive Key Coach + Presets + Registers */}
        <div className="space-y-4 xl:col-span-4">
          {tutorialOn && (
            <div className="rounded-lg border bg-card p-4 shadow-sm">
              <div className="mb-2.5 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <GraduationCap className="size-4 text-primary" />
                  <h2 className="font-serif text-base font-semibold">Interactive Key Coach</h2>
                </div>
                <span className="rounded bg-accent px-2 py-0.5 font-mono text-[10px] text-muted-foreground">
                  Key: {inspectedKey}
                </span>
              </div>

              <div className="rounded-md border bg-background p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono text-xs font-bold text-foreground">
                    {coachPrediction.title}
                  </span>
                  <span className="rounded border bg-card px-1.5 py-0.5 font-mono text-[10px] text-primary">
                    {coachPrediction.shortcut}
                  </span>
                </div>

                <div
                  className={`mt-2 rounded border px-2.5 py-2 text-xs ${
                    coachPrediction.willError
                      ? "border-rose-500/40 bg-rose-500/10 text-rose-700 dark:text-rose-300"
                      : "border-emerald-600/35 bg-emerald-600/10 text-emerald-900 dark:text-emerald-300"
                  }`}
                >
                  <span className="font-semibold">
                    {coachPrediction.willError ? "Pressing now → Error: " : "Pressing now → "}
                  </span>
                  {coachPrediction.nowEffect}
                </div>

                <p className="mt-2 text-xs text-muted-foreground">{coachPrediction.generalRole}</p>
                <p className="mt-1 font-mono text-[10px] text-foreground/80">
                  Example: {coachPrediction.example}
                </p>
              </div>

              {/* Guided Walkthroughs */}
              <div className="mt-3 border-t pt-3">
                <div className="mb-2 flex items-center justify-between">
                  <span className="flex items-center gap-1.5 text-xs font-semibold">
                    <Sparkles className="size-3.5 text-primary" />
                    Guided Walkthroughs
                  </span>
                  {activeWalkthrough && (
                    <button
                      type="button"
                      onClick={() => setWalkStep(0)}
                      className="font-mono text-[10px] text-primary hover:underline"
                    >
                      Restart
                    </button>
                  )}
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {WALKTHROUGHS.map((w) => (
                    <button
                      key={w.id}
                      type="button"
                      onClick={() => {
                        setActiveWalkthroughId(w.id);
                        setWalkStep(0);
                      }}
                      className={`rounded border px-2 py-1 text-[11px] font-medium transition-colors ${
                        activeWalkthroughId === w.id
                          ? "border-primary bg-primary text-primary-foreground"
                          : "bg-background hover:bg-accent"
                      }`}
                    >
                      {w.title}
                    </button>
                  ))}
                </div>

                {activeWalkthrough && (
                  <div className="mt-2 rounded-md border bg-background p-2.5 text-xs">
                    {walkStep >= activeWalkthrough.steps.length ? (
                      <div className="flex items-center gap-2 font-medium text-emerald-700 dark:text-emerald-400">
                        <CheckCircle2 className="size-4 shrink-0" />
                        Lesson complete!
                      </div>
                    ) : (
                      <div>
                        <div className="flex items-center justify-between font-mono text-[10px] text-muted-foreground">
                          <span>
                            STEP {walkStep + 1} / {activeWalkthrough.steps.length}
                          </span>
                          <span className="font-bold text-emerald-600 dark:text-emerald-400">
                            PRESS: {activeWalkthrough.steps[walkStep]?.key}
                          </span>
                        </div>
                        <p className="mt-1 text-foreground">
                          {activeWalkthrough.steps[walkStep]?.hint}
                        </p>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* IOE Lab Presets */}
          <div className="rounded-lg border bg-card p-4 shadow-sm">
            <div className="mb-2.5 flex items-center gap-2">
              <BookOpen className="size-4 text-primary" />
              <h2 className="font-serif text-base font-semibold">IOE ENEX 201 Lab Presets</h2>
            </div>
            <div className="space-y-2">
              {LAB_PRESETS.map((preset) => (
                <div
                  key={preset.id}
                  className="flex items-start justify-between gap-2 rounded-md border bg-background p-2.5"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-semibold">{preset.title}</div>
                    <p className="mt-0.5 text-[11px] text-muted-foreground">{preset.summary}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setKit((prev) => loadPresetIntoKit(prev, preset));
                      setMemBase(0xc000);
                    }}
                    className="inline-flex shrink-0 items-center gap-1 rounded border border-primary/40 bg-primary/10 px-2.5 py-1 font-mono text-[11px] font-semibold text-primary hover:bg-primary hover:text-primary-foreground"
                  >
                    <Play className="size-3" />
                    Load
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Live 8085 Registers & Flags */}
          <div className="rounded-lg border bg-card p-4 shadow-sm">
            <h2 className="mb-2.5 font-serif text-base font-semibold">8085A Registers &amp; Flags</h2>
            <div className="grid grid-cols-5 gap-1.5 font-mono text-xs">
              {(
                [
                  ["A", hex2(kit.cpu.A)],
                  ["F", hex2(packFlags(kit.cpu.flags))],
                  ["B", hex2(kit.cpu.B)],
                  ["C", hex2(kit.cpu.C)],
                  ["D", hex2(kit.cpu.D)],
                  ["E", hex2(kit.cpu.E)],
                  ["H", hex2(kit.cpu.H)],
                  ["L", hex2(kit.cpu.L)],
                  ["PC", hex4(kit.cpu.PC)],
                  ["SP", hex4(kit.cpu.SP)],
                ] as const
              ).map(([label, val]) => (
                <div key={label} className="rounded border bg-background px-1.5 py-1.5 text-center">
                  <div className="text-[10px] text-muted-foreground">{label}</div>
                  <div className="font-bold text-foreground">{val}</div>
                </div>
              ))}
            </div>

            <div className="mt-2.5 flex flex-wrap gap-1.5 font-mono text-[11px]">
              {(
                [
                  ["S", kit.cpu.flags.S],
                  ["Z", kit.cpu.flags.Z],
                  ["AC", kit.cpu.flags.AC],
                  ["P", kit.cpu.flags.P],
                  ["CY", kit.cpu.flags.CY],
                ] as const
              ).map(([flag, on]) => (
                <span
                  key={flag}
                  className={`rounded border px-2 py-0.5 ${
                    on
                      ? "border-primary bg-primary text-primary-foreground"
                      : "bg-background text-muted-foreground"
                  }`}
                >
                  {flag}={on ? "1" : "0"}
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* User SRAM Inspector */}
      <div className="rounded-lg border bg-card p-4 shadow-sm">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-serif text-base font-semibold">User SRAM Inspector (HY6264A)</h2>
            <p className="text-xs text-muted-foreground">
              Monitor ROM is 0000H–1FFFH (read-only). User programs &amp; data live in C000H–DFFFH.
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5 font-mono text-xs">
            {[0xc000, 0xc050, 0xc060].map((base) => (
              <button
                key={base}
                type="button"
                onClick={() => setMemBase(base)}
                className={`rounded border px-2.5 py-1 ${
                  memBase === base
                    ? "border-primary bg-primary text-primary-foreground"
                    : "bg-background hover:bg-accent"
                }`}
              >
                {hex4(base)}H
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse font-mono text-xs">
            <thead>
              <tr className="border-b text-left text-muted-foreground">
                <th className="py-1.5 pr-3">ADDR</th>
                {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
                  <th key={i} className="px-2 py-1.5 text-center">
                    +{i}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {memRows.map((row) => (
                <tr key={row.addr} className="border-b border-border/50 last:border-0">
                  <td className="py-1.5 pr-3 font-semibold text-primary">{hex4(row.addr)}</td>
                  {row.bytes.map((b, idx) => {
                    const cellAddr = (row.addr + idx) & 0xffff;
                    const active = cellAddr === kit.address && kit.powered;
                    return (
                      <td
                        key={idx}
                        className={`px-2 py-1.5 text-center ${
                          active
                            ? "rounded bg-primary font-bold text-primary-foreground"
                            : b !== 0
                              ? "font-semibold text-foreground"
                              : "text-muted-foreground/60"
                        }`}
                      >
                        {hex2(b)}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
