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
  const on = "#ff2b2b";
  const off = "#2b1214";
  const glow = powered ? "drop-shadow(0 0 4px rgba(255,43,43,0.85))" : "none";

  return (
    <svg viewBox="0 0 44 72" className="h-12 w-7 sm:h-16 sm:w-10" aria-hidden="true">
      {/* a */}
      <polygon points="8,4 32,4 28,9 12,9" fill={segs[0] ? on : off} style={{ filter: segs[0] ? glow : "none" }} />
      {/* b */}
      <polygon points="34,6 34,33 29,29 29,10" fill={segs[1] ? on : off} style={{ filter: segs[1] ? glow : "none" }} />
      {/* c */}
      <polygon points="34,39 34,66 29,62 29,43" fill={segs[2] ? on : off} style={{ filter: segs[2] ? glow : "none" }} />
      {/* d */}
      <polygon points="8,68 32,68 28,63 12,63" fill={segs[3] ? on : off} style={{ filter: segs[3] ? glow : "none" }} />
      {/* e */}
      <polygon points="6,39 11,43 11,62 6,66" fill={segs[4] ? on : off} style={{ filter: segs[4] ? glow : "none" }} />
      {/* f */}
      <polygon points="6,6 11,10 11,29 6,33" fill={segs[5] ? on : off} style={{ filter: segs[5] ? glow : "none" }} />
      {/* g */}
      <polygon points="8,36 12,33 28,33 32,36 28,39 12,39" fill={segs[6] ? on : off} style={{ filter: segs[6] ? glow : "none" }} />
      {/* dp */}
      <circle cx="39" cy="65" r="3.2" fill={powered && dp ? on : off} style={{ filter: powered && dp ? glow : "none" }} />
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
  variant: "cmd" | "res" | "exec" | "hex";
}

// 5 columns x 5 rows spatial map (col 0 = 5 command keys, cols 1-4 = 4x4 matrix)
const ALL_KEYS: KeyDef[] = [
  // Left command column (col 0)
  { id: "RES", primary: "RES", shortcut: "R", row: 0, col: 0, variant: "res" },
  { id: "VI", primary: "V.I", shortcut: "V", row: 1, col: 0, variant: "cmd" },
  { id: "DCR", primary: "DCR", shortcut: "J/-", row: 2, col: 0, variant: "cmd" },
  { id: "EXEC", primary: "EXEC", shortcut: "X", row: 3, col: 0, variant: "exec" },
  { id: "INR", primary: "INR", shortcut: "I/+", row: 4, col: 0, variant: "cmd" },

  // Right 4x4 matrix (cols 1..4, rows 0..3)
  { id: "C", primary: "C", secondary: "U1", shortcut: "C", row: 0, col: 1, variant: "hex" },
  { id: "D", primary: "D", secondary: "U2", shortcut: "D", row: 0, col: 2, variant: "hex" },
  { id: "E", primary: "E", secondary: "U3", shortcut: "E", row: 0, col: 3, variant: "hex" },
  { id: "F", primary: "F", secondary: "U4", shortcut: "F", row: 0, col: 4, variant: "hex" },

  { id: "8", primary: "8", secondary: "GO/H", shortcut: "8/G", row: 1, col: 1, variant: "hex" },
  { id: "9", primary: "9", secondary: "L", shortcut: "9", row: 1, col: 2, variant: "hex" },
  { id: "A", primary: "A", secondary: "LOAD", shortcut: "A/L", row: 1, col: 3, variant: "hex" },
  { id: "B", primary: "B", secondary: "SAVE", shortcut: "B/W", row: 1, col: 4, variant: "hex" },

  { id: "4", primary: "4", secondary: "SPH", shortcut: "4", row: 2, col: 1, variant: "hex" },
  { id: "5", primary: "5", secondary: "SPL", shortcut: "5", row: 2, col: 2, variant: "hex" },
  { id: "6", primary: "6", secondary: "PCH", shortcut: "6", row: 2, col: 3, variant: "hex" },
  { id: "7", primary: "7", secondary: "PCL", shortcut: "7", row: 2, col: 4, variant: "hex" },

  { id: "0", primary: "0", secondary: "SET", shortcut: "0/S", row: 3, col: 1, variant: "hex" },
  { id: "1", primary: "1", secondary: "CODE", shortcut: "1", row: 3, col: 2, variant: "hex" },
  { id: "2", primary: "2", secondary: "STEP", shortcut: "2/T", row: 3, col: 3, variant: "hex" },
  { id: "3", primary: "3", secondary: "REG/I", shortcut: "3/N", row: 3, col: 4, variant: "hex" },
];

const LEFT_KEYS = ALL_KEYS.filter((k) => k.col === 0);
const MATRIX_KEYS = ALL_KEYS.filter((k) => k.col > 0);

interface Walkthrough {
  id: string;
  title: string;
  description: string;
  steps: Array<{ key: DynaKeyId; hint: string }>;
}

const WALKTHROUGHS: Walkthrough[] = [
  {
    id: "store-byte",
    title: "1. Store 3EH at C000H",
    description: "Learn real DYNA-85 SET mode starting from 0000.",
    steps: [
      { key: "RES", hint: "Reset monitor to FrIEnd (key R)." },
      { key: "0", hint: "Press 0/SET (key S) — display starts at 0000." },
      { key: "C", hint: "Type C → address shifts to 000C." },
      { key: "0", hint: "Type 0 → address shifts to 00C0." },
      { key: "0", hint: "Type 0 → address shifts to 0C00." },
      { key: "0", hint: "Type 0 → address is now C000." },
      { key: "INR", hint: "Press INR (key I) to open Data Entry at C000H." },
      { key: "3", hint: "Type 3 (first nibble of MVI A opcode 3EH)." },
      { key: "E", hint: "Type E → data byte is 3EH." },
      { key: "INR", hint: "Press INR (key I) to write 3EH and advance to C001H!" },
    ],
  },
  {
    id: "run-go",
    title: "2. Run Program (GO → EXEC)",
    description: "Load a lab preset first, then execute from C000H to see FrIEnd.",
    steps: [
      { key: "RES", hint: "Reset to FrIEnd (key R)." },
      { key: "8", hint: "Press 8/GO (key G) — starts at 0000." },
      { key: "C", hint: "Type C → 000C." },
      { key: "0", hint: "Type 0 → 00C0." },
      { key: "0", hint: "Type 0 → 0C00." },
      { key: "0", hint: "Type 0 → C000." },
      { key: "EXEC", hint: "Press EXEC (key X / Enter) to execute and display FrIEnd!" },
    ],
  },
  {
    id: "check-reg",
    title: "3. Inspect Registers (REG)",
    description: "Inspect Accumulator A and cycle through B, C, D, E.",
    steps: [
      { key: "RES", hint: "Reset to FrIEnd (key R)." },
      { key: "3", hint: "Press 3/REG (key N) to enter Register mode." },
      { key: "A", hint: "Press A to view Accumulator A." },
      { key: "INR", hint: "Press INR (key I) to step to Register B." },
      { key: "INR", hint: "Press INR (key I) to step to Register C." },
    ],
  },
  {
    id: "error-recover",
    title: "4. See Error & Recover",
    description: "See how DYNA-85 shows Error on an invalid command and recovers with RES.",
    steps: [
      { key: "RES", hint: "Start cleanly at FrIEnd." },
      { key: "EXEC", hint: "Press EXEC at FrIEnd — invalid here, so display shows Error!" },
      { key: "RES", hint: "Press RES (key R) to clear Error and return to FrIEnd." },
    ],
  },
];

interface ChipSpec {
  id: string;
  label: string;
  part: string;
  role: string;
}

const PCB_CHIPS: ChipSpec[] = [
  { id: "cpu", label: "U4 · 8085A CPU", part: "TOSHIBA TMP8085AP-2", role: "8-bit microprocessor clocked via Y1 crystal (6.144 MHz / 3.072 MHz internal)." },
  { id: "eprom", label: "U1 · MONITOR ROM", part: "2764 EPROM (DYNA-85)", role: "Holds the DYNA-85 monitor firmware (0000H–1FFFH, read-only) that drives FrIEnd & Error." },
  { id: "sram", label: "U2 · USER RAM", part: "HY6264A LP-70 (8KB)", role: "Battery-backed CMOS user SRAM (C000H–DFFFH) where your opcodes and data live." },
  { id: "8155", label: "U5 · RAM/IO/TMR", part: "NEC D8155HC-2", role: "256-byte static RAM, 22 I/O lines, and 14-bit timer/counter." },
  { id: "8255", label: "U6 · PPI", part: "OKI M82C55A-2", role: "Programmable Peripheral Interface routed to J3 26-pin header." },
  { id: "8279", label: "U7 · KBD/DISP", part: "TOSHIBA TMP82C79P-2", role: "Scans the 21-key tactile keypad and multiplexes the 6 red 7-segment LEDs." },
  { id: "8253", label: "U17 · PIT", part: "M5L8253P-5", role: "Three 16-bit programmable interval timers." },
];

function findKeyAt(row: number, col: number): KeyDef | undefined {
  return ALL_KEYS.find((k) => k.row === row && k.col === col);
}

export function Dyna85Page() {
  const [kit, setKit] = useState<DynaKitState>(() => createInitialKitState());
  const [soundOn, setSoundOn] = useState(true);
  const [tutorialOn, setTutorialOn] = useState(true);
  const [showKeyHints, setShowKeyHints] = useState(true);
  const [focusedKey, setFocusedKey] = useState<DynaKeyId>("0");
  const [hoveredKey, setHoveredKey] = useState<DynaKeyId | null>(null);
  const [flashingKey, setFlashingKey] = useState<DynaKeyId | null>(null);
  const [activeWalkthroughId, setActiveWalkthroughId] = useState<string | null>("store-byte");
  const [walkStep, setWalkStep] = useState(0);
  const [selectedChip, setSelectedChip] = useState<ChipSpec>(PCB_CHIPS[0]!);
  const [memBase, setMemBase] = useState(0xc000);
  const audioCtxRef = useRef<AudioContext | null>(null);

  const playClick = useCallback(
    (isError = false) => {
      if (!soundOn || typeof window === "undefined") return;
      try {
        const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!audioCtxRef.current) audioCtxRef.current = new Ctx();
        const ctx = audioCtxRef.current;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = isError ? "sawtooth" : "triangle";
        osc.frequency.setValueAtTime(isError ? 220 : 920, ctx.currentTime);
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
    const step = activeWalkthrough.steps[walkStep];
    return step ? step.key : null;
  }, [tutorialOn, activeWalkthrough, walkStep]);

  const handlePress = useCallback(
    (key: DynaKeyId) => {
      setFocusedKey(key);
      setFlashingKey(key);
      window.setTimeout(() => setFlashingKey((cur) => (cur === key ? null : cur)), 140);

      setKit((prev) => {
        const next = pressDynaKey(prev, key);
        playClick(next.mode === "ERROR");
        return next;
      });

      if (tutorialOn && activeWalkthrough) {
        const currentStep = activeWalkthrough.steps[walkStep];
        if (currentStep && currentStep.key === key) {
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
          statusText: "SMPS Power OFF. Flip the PESS TR-PSU-SMPS01 switch (or press P) to power on.",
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

  // Arrow-key 2D navigation + Space select + direct shortcuts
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

      // Arrow key navigation across all 21 keys
      if (
        e.key === "ArrowUp" ||
        e.key === "ArrowDown" ||
        e.key === "ArrowLeft" ||
        e.key === "ArrowRight"
      ) {
        e.preventDefault();
        const cur = ALL_KEYS.find((k) => k.id === focusedKey) ?? ALL_KEYS[0]!;
        let next: KeyDef | undefined;

        if (e.key === "ArrowUp") {
          const maxRow = cur.col === 0 ? 4 : 3;
          next = findKeyAt((cur.row - 1 + (maxRow + 1)) % (maxRow + 1), cur.col);
        } else if (e.key === "ArrowDown") {
          const maxRow = cur.col === 0 ? 4 : 3;
          next = findKeyAt((cur.row + 1) % (maxRow + 1), cur.col);
        } else if (e.key === "ArrowRight") {
          if (cur.row === 4 && cur.col === 0) {
            next = findKeyAt(3, 1); // INR -> 0/SET
          } else {
            next = findKeyAt(cur.row, (cur.col + 1) % 5);
          }
        } else if (e.key === "ArrowLeft") {
          if (cur.row === 4 && cur.col === 0) {
            next = findKeyAt(3, 4); // INR -> 3/REG
          } else {
            next = findKeyAt(cur.row, (cur.col + 4) % 5);
          }
        }
        if (next) {
          setFocusedKey(next.id);
          setHoveredKey(null);
        }
        return;
      }

      // Space selects/presses currently focused key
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

      // Direct hex 0-9, A-F
      if (/^[0-9a-f]$/.test(lower)) {
        e.preventDefault();
        handlePress(lower.toUpperCase() as DynaKeyId);
        return;
      }

      // Command shortcuts (non-colliding with 0-9 and A-F)
      const shortcutMap: Record<string, DynaKeyId> = {
        r: "RES",
        escape: "RES",
        s: "0", // SET
        i: "INR",
        "+": "INR",
        "=": "INR",
        j: "DCR",
        "-": "DCR",
        backspace: "DCR",
        x: "EXEC",
        enter: "EXEC",
        v: "VI",
        g: "8", // GO
        t: "2", // STEP
        n: "3", // REG
        l: "A", // LOAD
        w: "B", // SAVE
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

  const renderKeyButton = (k: KeyDef) => {
    const isFocused = focusedKey === k.id;
    const isFlashing = flashingKey === k.id;
    const isWalkTarget = expectedWalkKey === k.id;

    const baseColors =
      k.variant === "res"
        ? "bg-[#8F341A] text-[#FDFBF7] border-[#5f200e]"
        : k.variant === "exec"
          ? "bg-[#1E4D32] text-[#FDFBF7] border-[#133321]"
          : k.variant === "cmd"
            ? "bg-[#1c2836] text-[#F6F2EB] border-[#0f1720]"
            : "bg-[#23262d] text-[#F6F2EB] border-[#111318]";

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
        className={`relative flex min-h-[52px] sm:min-h-[58px] touch-manipulation select-none flex-col items-center justify-center rounded border-b-4 px-1 py-1.5 font-mono transition-all active:translate-y-[2px] active:border-b-2 ${baseColors} ${
          isFlashing ? "translate-y-[2px] brightness-125" : "hover:brightness-110"
        } ${
          isFocused
            ? "ring-2 ring-amber-400 ring-offset-2 ring-offset-[#1b2b1e]"
            : ""
        } ${
          isWalkTarget
            ? "animate-pulse ring-2 ring-emerald-400 ring-offset-2 ring-offset-[#1b2b1e]"
            : ""
        }`}
        aria-label={`${k.primary}${k.secondary ? ` ${k.secondary}` : ""} (shortcut ${k.shortcut})`}
      >
        {showKeyHints && (
          <span className="absolute right-1 top-0.5 rounded bg-black/45 px-1 text-[9px] leading-tight text-amber-300">
            {k.shortcut}
          </span>
        )}
        <span className="text-sm font-bold leading-none sm:text-base">{k.primary}</span>
        {k.secondary && (
          <span className="mt-1 text-[9px] font-medium tracking-tight text-amber-200/90 sm:text-[10px]">
            {k.secondary}
          </span>
        )}
      </button>
    );
  };

  return (
    <div className="mx-auto max-w-7xl space-y-5 px-3 py-4 sm:px-6 sm:py-6">
      {/* Header */}
      <div className="flex flex-col gap-3 border-b pb-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-primary">
            DYNALOG (INDIA) LIMITED · REV. 5.1 · S/N #13158
          </p>
          <h1 className="mt-1 font-serif text-2xl font-semibold tracking-tight sm:text-3xl">
            DYNA-85 Microprocessor Trainer Kit
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Authentic monitor ROM (<span className="font-mono">FrIEnd</span> / <span className="font-mono">Error</span> / <span className="font-mono">0000</span> reset) with Arrow + Space navigation and interactive Key Coach.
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
            onClick={() => setSoundOn((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-md border bg-card px-3 py-1.5 text-xs font-medium hover:bg-accent"
          >
            {soundOn ? <Volume2 className="size-3.5" /> : <VolumeX className="size-3.5" />}
            {soundOn ? "Click Audio" : "Muted"}
          </button>

          <button
            type="button"
            onClick={() => setKit(createInitialKitState())}
            className="inline-flex items-center gap-1.5 rounded-md border bg-card px-3 py-1.5 text-xs font-medium hover:bg-accent"
          >
            <RotateCcw className="size-3.5" />
            Hard Reset
          </button>
        </div>
      </div>

      {/* Main Trainer + Key Coach Grid */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Physical Wooden DYNA-85 Board */}
        <div className="lg:col-span-7">
          <div className="rounded-lg border-[6px] border-[#8b5e34] bg-[#183322] p-3 shadow-xl sm:p-5">
            {/* Top Brass / Felt Strip & PESS SMPS Switch */}
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded border border-[#2d573c] bg-[#112418] px-3 py-2 text-[#e8e3d8]">
              <div>
                <div className="font-mono text-[10px] tracking-widest text-amber-300/90">
                  DYNA 85 REV. 5.1 · PESS TR-PSU-SMPS01 (+5V / ±12V)
                </div>
                <div className="text-xs text-emerald-200/80">
                  Mode: <span className="font-mono font-semibold text-white">{kit.mode}</span> · Focus:{" "}
                  <span className="font-mono font-semibold text-amber-300">{focusedKey}</span>
                </div>
              </div>

              <button
                type="button"
                onClick={togglePower}
                className={`inline-flex items-center gap-2 rounded border px-3 py-1.5 font-mono text-xs font-bold transition-colors ${
                  kit.powered
                    ? "border-emerald-500/60 bg-emerald-700/80 text-white"
                    : "border-rose-500/60 bg-rose-900/80 text-rose-100"
                }`}
              >
                <Power className="size-3.5" />
                SMPS {kit.powered ? "ON" : "OFF"} (P)
              </button>
            </div>

            {/* 6-Digit 7-Segment LED Display (DS0-DS5) */}
            <div className="mb-4 rounded-md border-2 border-[#3b1b1e] bg-[#120708] p-3 shadow-inner">
              <div className="mb-1.5 flex items-center justify-between font-mono text-[10px] text-rose-200/60">
                <span>ADDRESS FIELD (DS0–DS3)</span>
                <span>DATA (DS4–DS5)</span>
              </div>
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
                <div className="mx-1 h-10 w-[2px] bg-rose-950 sm:mx-2" />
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

            {/* Live Status / Error Strip */}
            <div
              className={`mb-4 flex items-start gap-2 rounded border px-3 py-2 text-xs ${
                kit.mode === "ERROR"
                  ? "border-rose-500/60 bg-rose-950/80 text-rose-100"
                  : kit.mode === "FRIEND" && kit.powered
                    ? "border-emerald-500/50 bg-emerald-950/60 text-emerald-100"
                    : "border-[#2d573c] bg-[#0e1f14] text-slate-200"
              }`}
            >
              {kit.mode === "ERROR" ? (
                <AlertTriangle className="mt-0.5 size-4 shrink-0 text-rose-400" />
              ) : (
                <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-400" />
              )}
              <span>{kit.statusText}</span>
            </div>

            {/* 21-Key Tactile Keypad */}
            <div className="rounded-md border border-[#2d573c] bg-[#14261a] p-2.5 sm:p-3.5">
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2 font-mono text-[10px] text-emerald-200/75">
                <span>USE ↑ ↓ ← → TO NAVIGATE · SPACE TO PRESS · R=RES S=SET I=INR J=DCR X=EXEC</span>
              </div>
              <div className="grid grid-cols-5 gap-1.5 sm:gap-2">
                {/* Col 0: 5 command keys */}
                <div className="flex flex-col gap-1.5 sm:gap-2">
                  {LEFT_KEYS.map((k) => renderKeyButton(k))}
                </div>
                {/* Cols 1-4: 4x4 hex/function matrix */}
                <div className="col-span-4 grid grid-cols-4 gap-1.5 sm:gap-2">
                  {MATRIX_KEYS.map((k) => renderKeyButton(k))}
                </div>
              </div>
            </div>

            {/* PCB DIP IC Inspector */}
            <div className="mt-4 rounded-md border border-[#2d573c] bg-[#102116] p-3">
              <div className="mb-2 flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-emerald-300/80">
                <Cpu className="size-3.5" />
                PCB DIP IC Inspector (Tap an IC)
              </div>
              <div className="flex flex-wrap gap-1.5">
                {PCB_CHIPS.map((chip) => (
                  <button
                    key={chip.id}
                    type="button"
                    onClick={() => setSelectedChip(chip)}
                    className={`rounded border px-2 py-1 font-mono text-[10px] transition-colors ${
                      selectedChip.id === chip.id
                        ? "border-amber-400 bg-[#2b2a25] text-amber-200"
                        : "border-emerald-900 bg-[#1a1d21] text-slate-300 hover:border-emerald-600"
                    }`}
                  >
                    {chip.label}
                  </button>
                ))}
              </div>
              <div className="mt-2 rounded bg-black/35 p-2 text-xs text-slate-200">
                <span className="font-mono font-semibold text-amber-300">{selectedChip.part}</span>
                <span className="mx-1.5 text-slate-500">·</span>
                <span>{selectedChip.role}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Right Column: Interactive Key Coach + Presets + Registers */}
        <div className="space-y-4 lg:col-span-5">
          {/* Interactive Key Coach / Tutorial Card */}
          {tutorialOn && (
            <div className="rounded-lg border bg-card p-4 shadow-sm">
              <div className="mb-3 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <GraduationCap className="size-4 text-primary" />
                  <h2 className="font-serif text-base font-semibold">Interactive Key Coach</h2>
                </div>
                <span className="rounded bg-accent px-2 py-0.5 font-mono text-[10px] text-muted-foreground">
                  Inspecting: {inspectedKey}
                </span>
              </div>

              {/* Live Prediction Box */}
              <div className="rounded-md border bg-background p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono text-sm font-bold text-foreground">
                    {coachPrediction.title}
                  </span>
                  <span className="rounded border bg-card px-1.5 py-0.5 font-mono text-[10px] text-primary">
                    Key: {coachPrediction.shortcut}
                  </span>
                </div>

                <div
                  className={`mt-2 rounded border px-2.5 py-2 text-xs ${
                    coachPrediction.willError
                      ? "border-rose-500/40 bg-rose-500/10 text-rose-700 dark:text-rose-300"
                      : "border-emerald-500/40 bg-emerald-500/10 text-emerald-800 dark:text-emerald-300"
                  }`}
                >
                  <span className="font-semibold">
                    {coachPrediction.willError ? "If you press now → Error: " : "If you press now → "}
                  </span>
                  {coachPrediction.nowEffect}
                </div>

                <p className="mt-2 text-xs text-muted-foreground">{coachPrediction.generalRole}</p>
                <p className="mt-1.5 font-mono text-[11px] text-foreground/80">
                  Tip: {coachPrediction.example}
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
                      Restart lesson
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
                  <div className="mt-2.5 rounded-md border bg-background p-2.5 text-xs">
                    {walkStep >= activeWalkthrough.steps.length ? (
                      <div className="flex items-center gap-2 font-medium text-emerald-700 dark:text-emerald-400">
                        <CheckCircle2 className="size-4 shrink-0" />
                        Walkthrough complete! Try another lesson or test your own opcodes.
                      </div>
                    ) : (
                      <div>
                        <div className="flex items-center justify-between font-mono text-[10px] text-muted-foreground">
                          <span>
                            STEP {walkStep + 1} OF {activeWalkthrough.steps.length}
                          </span>
                          <span className="font-bold text-emerald-600 dark:text-emerald-400">
                            NEXT KEY: {activeWalkthrough.steps[walkStep]?.key}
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
            <h2 className="mb-2.5 font-serif text-base font-semibold">8085A Internal Registers & Flags</h2>
            <div className="grid grid-cols-4 gap-1.5 font-mono text-xs sm:grid-cols-5">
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
                <div key={label} className="rounded border bg-background px-2 py-1.5 text-center">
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

      {/* User RAM Inspector (C000H-C07FH) */}
      <div className="rounded-lg border bg-card p-4 shadow-sm">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-serif text-base font-semibold">User SRAM Inspector (HY6264A)</h2>
            <p className="text-xs text-muted-foreground">
              Monitor ROM is 0000H–1FFFH (read-only). User programs & data live in C000H–DFFFH.
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5 font-mono text-xs">
            {[0xc000, 0xc050, 0xc060].map((base) => (
              <button
                key={base}
                type="button"
                onClick={() => setMemBase(base)}
                className={`rounded border px-2.5 py-1 ${
                  memBase === base ? "border-primary bg-primary text-primary-foreground" : "bg-background hover:bg-accent"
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
