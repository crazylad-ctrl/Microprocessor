import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { BookOpen, Cpu, Info, Play, Power, RotateCcw, Volume2, VolumeX } from "lucide-react";
import { PageHeader, Panel, Tag } from "@/components/LabUi";
import { Button } from "@/components/ui/button";
import {
  cloneCpu,
  createInitialCpu,
  disassembleAt,
  DYNA85_SAMPLES,
  hex2,
  hex4,
  packFlags,
  run8085,
  step8085,
  unpackFlags,
  type Dyna85CpuState,
  type Dyna85Sample,
} from "@/lib/dyna85Cpu";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/dyna85")({
  head: () => ({
    meta: [
      { title: "DYNA-85 Hardware Trainer Kit · MicroLab" },
      {
        name: "description",
        content:
          "Interactive virtual DYNALOG DYNA-85 (Rev. 5.1) Intel 8085 microprocessor trainer kit with authentic 6-digit 7-segment display, 21-key hex keypad, PCB IC inspector, and real 8085 machine-code execution.",
      },
    ],
  }),
  component: Dyna85Page,
});

type MonitorMode =
  | "IDLE"
  | "SET_ADDR"
  | "SET_DATA"
  | "GO_ADDR"
  | "STEP_ADDR"
  | "STEP_RUN"
  | "REG_SELECT"
  | "REG_EDIT"
  | "HALTED"
  | "FLASH";

type RegKey = "A" | "B" | "C" | "D" | "E" | "F" | "H" | "L" | "SPH" | "SPL" | "PCH" | "PCL";
const REG_ORDER: RegKey[] = ["A", "B", "C", "D", "E", "F", "H", "L", "SPH", "SPL", "PCH", "PCL"];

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
  L: [0, 0, 0, 1, 1, 1, 0],
  N: [0, 0, 1, 0, 1, 0, 1],
  O: [0, 0, 1, 1, 1, 0, 1],
  P: [1, 1, 0, 0, 1, 1, 1],
  R: [0, 0, 0, 0, 1, 0, 1],
  S: [1, 0, 1, 1, 0, 1, 1],
  U: [0, 1, 1, 1, 1, 1, 0],
  "-": [0, 0, 0, 0, 0, 0, 1],
  " ": [0, 0, 0, 0, 0, 0, 0],
};

function SevenSegDigit({ char, dp, powerOn }: { char: string; dp?: boolean; powerOn: boolean }) {
  const segs = powerOn ? (SEG_MAP[char.toUpperCase()] ?? SEG_MAP[" "]!) : [0, 0, 0, 0, 0, 0, 0];
  const on = "#FF2233";
  const off = "#310E11";
  const glow = "drop-shadow(0 0 4px rgba(255,34,51,0.9))";
  return (
    <svg viewBox="0 0 36 56" className="h-[38px] w-[24px] xs:h-[44px] xs:w-[28px] sm:h-[52px] sm:w-[34px]" aria-hidden="true">
      <polygon points="7,4 27,4 24,8 10,8" fill={segs[0] ? on : off} style={segs[0] ? { filter: glow } : undefined} />
      <polygon points="28,5 30,7 28,25 25,27 23,24 25,9" fill={segs[1] ? on : off} style={segs[1] ? { filter: glow } : undefined} />
      <polygon points="25,29 28,31 26,49 24,51 21,47 23,32" fill={segs[2] ? on : off} style={segs[2] ? { filter: glow } : undefined} />
      <polygon points="5,52 23,52 20,48 8,48" fill={segs[3] ? on : off} style={segs[3] ? { filter: glow } : undefined} />
      <polygon points="5,31 8,29 10,32 8,47 4,51 3,49" fill={segs[4] ? on : off} style={segs[4] ? { filter: glow } : undefined} />
      <polygon points="7,5 10,9 8,24 6,27 4,25 6,7" fill={segs[5] ? on : off} style={segs[5] ? { filter: glow } : undefined} />
      <polygon points="9,26 24,26 26,28 24,30 9,30 7,28" fill={segs[6] ? on : off} style={segs[6] ? { filter: glow } : undefined} />
      <circle
        cx="31.5"
        cy="49.5"
        r="2.4"
        fill={powerOn && dp ? on : off}
        style={powerOn && dp ? { filter: glow } : undefined}
      />
    </svg>
  );
}

interface IcInfo {
  ref: string;
  part: string;
  pins: string;
  role: string;
  details: string;
}

const BOARD_ICS: Record<string, IcInfo> = {
  U4: {
    ref: "U4",
    part: "TOSHIBA TMP8085AP-2",
    pins: "40-Pin DIP",
    role: "Intel 8085A 8-Bit Microprocessor",
    details: "Clocked by 6.144 MHz crystal (Y1) → 3.072 MHz internal operating frequency. 16-bit address bus (AD0–AD7 multiplexed + A8–A15), 8-bit data bus.",
  },
  U_8155: {
    ref: "U6 (Left)",
    part: "NEC D8155HC-2",
    pins: "40-Pin DIP",
    role: "256-Byte RAM + 3 I/O Ports + 14-Bit Timer",
    details: "Provides scratchpad RAM for the DYNA-85 Monitor, 22 programmable I/O lines (Port A, B, C) routed to J2, and a 14-bit programmable timer.",
  },
  U_8255: {
    ref: "U_PPI",
    part: "OKI M82C55A-2",
    pins: "40-Pin DIP",
    role: "Programmable Peripheral Interface (PPI)",
    details: "Provides 24 user-programmable I/O pins (Ports A, B, C) wired to 26-pin IDC headers J3/J4 for stepper motor, ADC/DAC, and LED interfacing labs.",
  },
  U_8279: {
    ref: "U_KBD",
    part: "TOSHIBA TMP82C79P-2",
    pins: "40-Pin DIP",
    role: "Keyboard / Display Controller",
    details: "Continuously scans the 21-key hex keypad matrix and multiplexes the 6 common-cathode red 7-segment LEDs (DS0–DS5) without burdening the 8085 CPU.",
  },
  U17: {
    ref: "U17",
    part: "M5L8253P-5",
    pins: "24-Pin DIP",
    role: "Programmable Interval Timer (PIT)",
    details: "Three independent 16-bit down-counters (Counters 0, 1, 2) supporting Modes 0–5 for baud-rate generation, square waves, and hardware delays.",
  },
  U1: {
    ref: "U1",
    part: "DYNA-85 MONITOR (2764 EPROM)",
    pins: "28-Pin DIP",
    role: "8 KB Monitor Firmware (0000H–1FFFH)",
    details: "Stores the DYNALOG monitor OS that handles RESET, SET, INR, DCR, GO, STEP, REG, and cassette LOAD/SAVE routines.",
  },
  U2: {
    ref: "U2",
    part: "HY6264A LP-70",
    pins: "28-Pin DIP",
    role: "8 KB Static RAM (C000H–DFFFH)",
    details: "Low-power CMOS SRAM backed up by the 3.6V 60mAh NiCd battery (BATT1) so student hex programs survive power cycling.",
  },
  U3: {
    ref: "U3",
    part: "Empty 28-Pin Expansion Socket",
    pins: "28-Pin DIP Socket",
    role: "User EPROM / RAM Expansion",
    details: "Optional socket for adding an extra 8 KB RAM or custom user EPROM mapped into the middle address space.",
  },
  BATT1: {
    ref: "BATT1",
    part: "3.6V 60mAh NiCd Backup Cell",
    pins: "Battery",
    role: "Battery-Backed User RAM Retention",
    details: "Keeps HY6264A LP-70 SRAM powered when the PESS SMPS is switched off.",
  },
};

function readRegValue(cpu: Dyna85CpuState, reg: RegKey): number {
  switch (reg) {
    case "A": return cpu.A;
    case "B": return cpu.B;
    case "C": return cpu.C;
    case "D": return cpu.D;
    case "E": return cpu.E;
    case "F": return packFlags(cpu.flags);
    case "H": return cpu.H;
    case "L": return cpu.L;
    case "SPH": return (cpu.SP >> 8) & 0xff;
    case "SPL": return cpu.SP & 0xff;
    case "PCH": return (cpu.PC >> 8) & 0xff;
    case "PCL": return cpu.PC & 0xff;
  }
}

function writeRegValue(cpu: Dyna85CpuState, reg: RegKey, val: number): Dyna85CpuState {
  const next = cloneCpu(cpu);
  const v = val & 0xff;
  switch (reg) {
    case "A": next.A = v; break;
    case "B": next.B = v; break;
    case "C": next.C = v; break;
    case "D": next.D = v; break;
    case "E": next.E = v; break;
    case "F": next.flags = unpackFlags(v); break;
    case "H": next.H = v; break;
    case "L": next.L = v; break;
    case "SPH": next.SP = ((v << 8) | (next.SP & 0xff)) & 0xffff; break;
    case "SPL": next.SP = ((next.SP & 0xff00) | v) & 0xffff; break;
    case "PCH": next.PC = ((v << 8) | (next.PC & 0xff)) & 0xffff; break;
    case "PCL": next.PC = ((next.PC & 0xff00) | v) & 0xffff; break;
  }
  return next;
}

const HEX_KEYS: Array<{
  hex: string;
  sub: string;
  code: number;
  reg?: RegKey;
}> = [
  { hex: "C", sub: "U1", code: 0xc, reg: "C" },
  { hex: "D", sub: "U2", code: 0xd, reg: "D" },
  { hex: "E", sub: "U3", code: 0xe, reg: "E" },
  { hex: "F", sub: "U4", code: 0xf, reg: "F" },
  { hex: "8", sub: "GO/H", code: 0x8, reg: "H" },
  { hex: "9", sub: "L", code: 0x9, reg: "L" },
  { hex: "A", sub: "LOAD", code: 0xa, reg: "A" },
  { hex: "B", sub: "SAVE", code: 0xb, reg: "B" },
  { hex: "4", sub: "SPH", code: 0x4, reg: "SPH" },
  { hex: "5", sub: "SPL", code: 0x5, reg: "SPL" },
  { hex: "6", sub: "PCH", code: 0x6, reg: "PCH" },
  { hex: "7", sub: "PCL", code: 0x7, reg: "PCL" },
  { hex: "0", sub: "SET", code: 0x0 },
  { hex: "1", sub: "CODE", code: 0x1 },
  { hex: "2", sub: "STEP", code: 0x2 },
  { hex: "3", sub: "REG/I", code: 0x3 },
];

const TAPE_KEY = "dyna85_cassette_ram_v1";

function Dyna85Page() {
  const [powerOn, setPowerOn] = useState(true);
  const [soundOn, setSoundOn] = useState(true);
  const [cpu, setCpu] = useState<Dyna85CpuState>(() => createInitialCpu());
  const [mode, setMode] = useState<MonitorMode>("IDLE");
  const [addrBuf, setAddrBuf] = useState<number>(0xc000);
  const [dataBuf, setDataBuf] = useState<number>(0x00);
  const [addrDirty, setAddrDirty] = useState(false);
  const [dataDirty, setDataDirty] = useState(false);
  const [activeReg, setActiveReg] = useState<RegKey>("A");
  const [flashText, setFlashText] = useState<[string, string]>(["0000", "  "]);
  const [statusNote, setStatusNote] = useState<string>(
    "Ready · Press 0 (SET) to enter hex opcodes at C000H, or 8 (GO/H) → C000 → EXEC to run the preloaded 8-bit addition."
  );
  const [selectedIc, setSelectedIc] = useState<IcInfo>(BOARD_ICS["U4"]!);
  const [ledPulse, setLedPulse] = useState(false);
  const audioCtxRef = useRef<AudioContext | null>(null);

  const playClick = useCallback(
    (freq = 640) => {
      if (!soundOn || typeof window === "undefined") return;
      try {
        const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!audioCtxRef.current) audioCtxRef.current = new Ctx();
        const ctx = audioCtxRef.current;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "triangle";
        osc.frequency.setValueAtTime(freq, ctx.currentTime);
        gain.gain.setValueAtTime(0.05, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.032);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start();
        osc.stop(ctx.currentTime + 0.035);
      } catch {
        // ignore WebAudio autoplay restrictions
      }
    },
    [soundOn]
  );

  const pulseLed = useCallback(() => {
    setLedPulse(true);
    window.setTimeout(() => setLedPulse(false), 260);
  }, []);

  const flashBanner = useCallback((addr4: string, data2: string, note: string) => {
    setFlashText([addr4.padEnd(4, " ").slice(0, 4), data2.padEnd(2, " ").slice(0, 2)]);
    setMode("FLASH");
    setStatusNote(note);
  }, []);

  const handleReset = useCallback(() => {
    if (!powerOn) return;
    playClick(420);
    pulseLed();
    setMode("IDLE");
    setAddrDirty(false);
    setDataDirty(false);
    setStatusNote("RESET · Monitor ready (0000.). Choose SET (0), STEP (2), REG/I (3), or GO/H (8).");
  }, [powerOn, playClick, pulseLed]);

  const handleCommand = useCallback(
    (cmd: "RES" | "VI" | "DCR" | "EXEC" | "INR") => {
      if (!powerOn) return;
      if (cmd === "RES") {
        handleReset();
        return;
      }
      playClick(520);

      if (cmd === "VI") {
        pulseLed();
        setCpu((prev) => {
          const next = cloneCpu(prev);
          next.halted = false;
          next.PC = 0x003c; // RST 7.5 vector
          return next;
        });
        flashBanner("003C", "75", "V.I (Vector Interrupt) triggered RST 7.5 → 003CH.");
        return;
      }

      if (cmd === "INR") {
        if (mode === "SET_ADDR") {
          const b = cpu.mem[addrBuf & 0xffff] ?? 0;
          setDataBuf(b);
          setDataDirty(false);
          setMode("SET_DATA");
          setStatusNote(`Examining ${hex4(addrBuf)}H = ${hex2(b)}H · Type 2 hex digits to modify, INR for next address.`);
          return;
        }
        if (mode === "SET_DATA") {
          const nextAddr = (addrBuf + 1) & 0xffff;
          const b = cpu.mem[nextAddr] ?? 0;
          setAddrBuf(nextAddr);
          setDataBuf(b);
          setDataDirty(false);
          setStatusNote(`Examining ${hex4(nextAddr)}H = ${hex2(b)}H (${disassembleAt(cpu.mem, nextAddr).text}).`);
          return;
        }
        if (mode === "STEP_ADDR" || mode === "STEP_RUN") {
          const base = mode === "STEP_ADDR" ? (() => { const c = cloneCpu(cpu); c.PC = addrBuf; c.halted = false; return c; })() : cpu;
          const next = step8085(base);
          setCpu(next);
          setAddrBuf(next.PC);
          setMode(next.halted ? "HALTED" : "STEP_RUN");
          pulseLed();
          setStatusNote(
            next.halted
              ? `Single-step reached HLT at ${hex4((next.PC - 1) & 0xffff)}H. Inspect registers (3) or RAM (0).`
              : `Stepped → PC=${hex4(next.PC)}H · Next: ${disassembleAt(next.mem, next.PC).text} · A=${hex2(next.A)}H`
          );
          return;
        }
        if (mode === "REG_EDIT") {
          const idx = REG_ORDER.indexOf(activeReg);
          const nextReg = REG_ORDER[(idx + 1) % REG_ORDER.length] ?? "A";
          setActiveReg(nextReg);
          setDataBuf(readRegValue(cpu, nextReg));
          setDataDirty(false);
          setStatusNote(`Register ${nextReg} = ${hex2(readRegValue(cpu, nextReg))}H · Type hex to edit, INR/DCR to cycle.`);
          return;
        }
      }

      if (cmd === "DCR") {
        if (mode === "SET_DATA") {
          const prevAddr = (addrBuf - 1) & 0xffff;
          const b = cpu.mem[prevAddr] ?? 0;
          setAddrBuf(prevAddr);
          setDataBuf(b);
          setDataDirty(false);
          setStatusNote(`Examining ${hex4(prevAddr)}H = ${hex2(b)}H.`);
          return;
        }
        if (mode === "REG_EDIT") {
          const idx = REG_ORDER.indexOf(activeReg);
          const prevReg = REG_ORDER[(idx - 1 + REG_ORDER.length) % REG_ORDER.length] ?? "A";
          setActiveReg(prevReg);
          setDataBuf(readRegValue(cpu, prevReg));
          setDataDirty(false);
          setStatusNote(`Register ${prevReg} = ${hex2(readRegValue(cpu, prevReg))}H.`);
          return;
        }
      }

      if (cmd === "EXEC") {
        if (mode === "GO_ADDR") {
          pulseLed();
          const result = run8085(cpu, addrBuf);
          setCpu(result.state);
          setAddrBuf(result.state.PC);
          setMode("HALTED");
          setStatusNote(
            result.timedOut
              ? `Execution paused after ${result.steps} instructions (loop guard). PC=${hex4(result.state.PC)}H.`
              : `Executed ${result.steps} instruction${result.steps === 1 ? "" : "s"} from ${hex4(addrBuf)}H → HLT. A=${hex2(result.state.A)}H. Press RES then SET (0) or REG/I (3) to check results.`
          );
          return;
        }
        if (mode === "STEP_ADDR") {
          const c = cloneCpu(cpu);
          c.PC = addrBuf;
          c.halted = false;
          const next = step8085(c);
          setCpu(next);
          setAddrBuf(next.PC);
          setMode(next.halted ? "HALTED" : "STEP_RUN");
          pulseLed();
          setStatusNote(`Stepped from ${hex4(addrBuf)}H → PC=${hex4(next.PC)}H. Press INR to step again.`);
          return;
        }
        setMode("IDLE");
        setStatusNote("Committed & returned to Monitor IDLE (0000.).");
      }
    },
    [powerOn, playClick, handleReset, pulseLed, flashBanner, mode, cpu, addrBuf, activeReg]
  );

  const handleHexKey = useCallback(
    (code: number, reg?: RegKey) => {
      if (!powerOn) return;
      playClick(680 + code * 14);

      // In IDLE or HALTED or FLASH, keys act as DYNA-85 Monitor Commands!
      if (mode === "IDLE" || mode === "HALTED" || mode === "FLASH") {
        if (code === 0x0) {
          // SET (Examine / Modify Memory)
          setMode("SET_ADDR");
          setAddrBuf(0xc000);
          setAddrDirty(false);
          setStatusNote("SET Memory · Type 4-digit hex address (default C000H), then press INR.");
          return;
        }
        if (code === 0x8) {
          // GO/H
          setMode("GO_ADDR");
          setAddrBuf(0xc000);
          setAddrDirty(false);
          setStatusNote("GO Execute · Type 4-digit start address (default C000H), then press EXEC.");
          return;
        }
        if (code === 0x2) {
          // STEP
          setMode("STEP_ADDR");
          setAddrBuf(0xc000);
          setAddrDirty(false);
          setStatusNote("STEP Single-Step · Type start address (default C000H), then press INR repeatedly.");
          return;
        }
        if (code === 0x3) {
          // REG/I
          setMode("REG_SELECT");
          setStatusNote("REG/I · Press a register key (A, B, C, D, E, F, 8=H, 9=L, 4=SPH, 5=SPL, 6=PCH, 7=PCL).");
          return;
        }
        if (code === 0xb) {
          // SAVE to virtual cassette tape
          try {
            const slice = Array.from(cpu.mem.slice(0xc000, 0xc300));
            window.localStorage.setItem(TAPE_KEY, JSON.stringify(slice));
            pulseLed();
            flashBanner("SAVE", "00", "Cassette SAVE · Saved C000H–C2FFH user RAM to virtual tape (MIC jack).");
          } catch {
            flashBanner("Err ", "01", "Could not save to localStorage.");
          }
          return;
        }
        if (code === 0xa) {
          // LOAD from virtual cassette tape
          try {
            const raw = window.localStorage.getItem(TAPE_KEY);
            if (!raw) {
              flashBanner("LOAd", "EE", "No saved cassette tape found yet. Press B (SAVE) first.");
              return;
            }
            const arr = JSON.parse(raw) as number[];
            setCpu((prev) => {
              const next = cloneCpu(prev);
              for (let i = 0; i < arr.length && 0xc000 + i < 65536; i += 1) {
                next.mem[0xc000 + i] = (arr[i] ?? 0) & 0xff;
              }
              return next;
            });
            pulseLed();
            flashBanner("LOAd", "00", "Cassette LOAD · Restored C000H–C2FFH user RAM from virtual tape (EAR jack).");
          } catch {
            flashBanner("Err ", "02", "Failed to load virtual tape.");
          }
          return;
        }
        if (code === 0x1) {
          setMode("REG_EDIT");
          setActiveReg("F");
          setDataBuf(packFlags(cpu.flags));
          setDataDirty(false);
          setStatusNote(`CODE / Flag Register = ${hex2(packFlags(cpu.flags))}H (S Z AC P CY).`);
          return;
        }
        return;
      }

      if (mode === "SET_ADDR" || mode === "GO_ADDR" || mode === "STEP_ADDR") {
        const nextAddr = addrDirty ? ((addrBuf << 4) | code) & 0xffff : code & 0xffff;
        setAddrBuf(nextAddr);
        setAddrDirty(true);
        setStatusNote(`Address = ${hex4(nextAddr)}H · Press ${mode === "GO_ADDR" ? "EXEC to run" : "INR to continue"}.`);
        return;
      }

      if (mode === "SET_DATA") {
        const nextVal = dataDirty ? ((dataBuf << 4) | code) & 0xff : code & 0xff;
        setDataBuf(nextVal);
        setDataDirty(true);
        setCpu((prev) => {
          const next = cloneCpu(prev);
          if (addrBuf >= 0x2000) next.mem[addrBuf & 0xffff] = nextVal;
          return next;
        });
        setStatusNote(`Wrote [${hex4(addrBuf)}H] ← ${hex2(nextVal)}H · Press INR for next byte or EXEC to finish.`);
        return;
      }

      if (mode === "REG_SELECT") {
        if (reg) {
          setActiveReg(reg);
          setDataBuf(readRegValue(cpu, reg));
          setDataDirty(false);
          setMode("REG_EDIT");
          setStatusNote(`Register ${reg} = ${hex2(readRegValue(cpu, reg))}H · Type 2 hex digits to edit, INR/DCR to cycle.`);
        }
        return;
      }

      if (mode === "REG_EDIT") {
        const nextVal = dataDirty ? ((dataBuf << 4) | code) & 0xff : code & 0xff;
        setDataBuf(nextVal);
        setDataDirty(true);
        setCpu((prev) => writeRegValue(prev, activeReg, nextVal));
        setStatusNote(`Updated Register ${activeReg} ← ${hex2(nextVal)}H · Press INR for next register or EXEC to exit.`);
      }
    },
    [powerOn, playClick, mode, addrBuf, addrDirty, dataBuf, dataDirty, cpu, activeReg, pulseLed, flashBanner]
  );

  // Physical keyboard support
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      const k = e.key.toUpperCase();
      if (/^[0-9A-F]$/.test(k)) {
        const item = HEX_KEYS.find((h) => h.hex === k);
        if (item) {
          e.preventDefault();
          handleHexKey(item.code, item.reg);
        }
      } else if (e.key === "Enter") {
        e.preventDefault();
        handleCommand("EXEC");
      } else if (e.key === "Escape") {
        e.preventDefault();
        handleCommand("RES");
      } else if (e.key === "ArrowUp" || e.key === "+") {
        e.preventDefault();
        handleCommand("INR");
      } else if (e.key === "ArrowDown" || e.key === "-") {
        e.preventDefault();
        handleCommand("DCR");
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [handleHexKey, handleCommand]);

  const loadSample = (sample: Dyna85Sample) => {
    const fresh = createInitialCpu();
    fresh.mem.fill(0);
    for (const [addrStr, val] of Object.entries(sample.bytes)) {
      fresh.mem[Number(addrStr) & 0xffff] = val & 0xff;
    }
    fresh.PC = sample.startAddr;
    setCpu(fresh);
    setAddrBuf(sample.startAddr);
    setMode("IDLE");
    pulseLed();
    playClick(760);
    setStatusNote(`Loaded "${sample.title}" into RAM. ${sample.howToVerify}`);
  };

  // Compute the 6 7-segment display digits (DS0..DS3 = Address, DS4..DS5 = Data)
  const display = useMemo<{ addr: string; data: string; dp3: boolean; dp5: boolean }>(() => {
    switch (mode) {
      case "IDLE":
        return { addr: "0000", data: "  ", dp3: true, dp5: false };
      case "SET_ADDR":
      case "GO_ADDR":
      case "STEP_ADDR":
        return { addr: hex4(addrBuf), data: "  ", dp3: true, dp5: false };
      case "SET_DATA":
        return { addr: hex4(addrBuf), data: hex2(dataBuf), dp3: true, dp5: true };
      case "STEP_RUN":
        return { addr: hex4(cpu.PC), data: hex2(cpu.mem[cpu.PC] ?? 0), dp3: true, dp5: false };
      case "REG_SELECT":
        return { addr: "rEG ", data: "  ", dp3: true, dp5: false };
      case "REG_EDIT":
        return { addr: activeReg.padEnd(4, " ").slice(0, 4), data: hex2(dataBuf), dp3: false, dp5: true };
      case "HALTED":
        return { addr: "End ", data: hex2(cpu.A), dp3: true, dp5: false };
      case "FLASH":
        return { addr: flashText[0], data: flashText[1], dp3: true, dp5: false };
    }
  }, [mode, addrBuf, dataBuf, cpu, activeReg, flashText]);

  // Live disassembly of C000H..C018H for the companion tape
  const disassemblyRows = useMemo(() => {
    const rows: Array<{ addr: number; bytes: string; asm: string }> = [];
    let a = 0xc000;
    while (a < 0xc01a && rows.length < 14) {
      const d = disassembleAt(cpu.mem, a);
      const raw: string[] = [];
      for (let i = 0; i < d.length; i += 1) raw.push(hex2(cpu.mem[(a + i) & 0xffff] ?? 0));
      rows.push({ addr: a, bytes: raw.join(" "), asm: d.text });
      a += d.length;
    }
    return rows;
  }, [cpu.mem]);

  return (
    <div className="p-4 md:p-6 lg:p-8">
      <PageHeader
        eyebrow="Hardware Replica · DYNALOG (INDIA) LIMITED · P/N: DYNA-85 · S/N: #13158"
        title="DYNA-85 Microprocessor Trainer Kit"
        description="Interactive virtual replica of the IOE lab DYNA-85 (Rev. 5.1) board. Program in raw 8085 hex opcodes using the exact 21-key keypad and 6-digit red 7-segment display."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setSoundOn((v) => !v)}
              title="Toggle mechanical keypad click sound"
            >
              {soundOn ? <Volume2 className="size-4" /> : <VolumeX className="size-4" />}
              {soundOn ? "Click Audio On" : "Muted"}
            </Button>
            <Button
              variant={powerOn ? "default" : "outline"}
              size="sm"
              onClick={() => {
                setPowerOn((p) => !p);
                setMode("IDLE");
              }}
            >
              <Power className="size-4" />
              {powerOn ? "SMPS 5V ON" : "SMPS OFF"}
            </Button>
          </div>
        }
      />

      {/* Top SMPS Power Supply Bar (PESS TR-PSU-SMPS01) */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-sm border bg-card px-4 py-2.5">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setPowerOn((p) => !p)}
            className={cn(
              "flex items-center gap-2 rounded-sm border px-2.5 py-1 font-mono text-[11px] font-semibold tracking-wider transition-colors",
              powerOn
                ? "border-[#1E4D32] bg-[#1E4D32]/15 text-[#1E4D32] dark:text-emerald-400"
                : "border-destructive/50 bg-destructive/10 text-destructive"
            )}
          >
            <span className={cn("size-2 rounded-full", powerOn ? "bg-emerald-500 shadow-[0_0_6px_#10b981]" : "bg-zinc-500")} />
            PESS SMPS · TR-PSU-SMPS01
          </button>
          <span className="hidden font-mono text-[11px] text-muted-foreground sm:inline">
            230VAC 50Hz → +5VDC@1.5A · +12VDC@1A · -12VDC@500mA
          </span>
        </div>
        <div className="font-mono text-xs text-primary">{statusNote}</div>
      </div>

      {/* Main Split: Authentic Wooden-Box DYNA-85 Board + Lab Companion */}
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.45fr)_minmax(320px,0.85fr)]">
        {/* === WOODEN BOX + GREEN PCB REPLICA === */}
        <div className="overflow-x-auto">
          <div
            className="w-full rounded-[6px] border-2 border-[#9B7344] p-2 sm:p-3.5 shadow-[0_18px_40px_rgba(15,29,44,0.28)]"
            style={{
              background:
                "repeating-linear-gradient(92deg, #D9B88C 0px, #D2AE7F 18px, #DEC096 36px, #CCA575 54px)",
            }}
          >
            {/* Top Wooden Lip & Green Felt Lid Strip */}
            <div className="mb-2 flex flex-wrap items-center justify-between gap-1.5 rounded-[3px] border border-[#8E693D] bg-[#1D4E31] px-2.5 py-1.5 sm:mb-2.5 sm:px-3 shadow-inner">
              <span className="font-mono text-xs font-bold tracking-[0.25em] text-[#E6DEC8]/90">
                DIGITAL
              </span>
              <span className="rounded-[2px] border border-blue-900/60 bg-white/95 px-2 py-0.5 font-mono text-[10px] font-bold tracking-wider text-blue-900">
                DYNALOG (INDIA) LTD · P/N: DYNA-85 · S/N: #13158
              </span>
            </div>

            {/* === GREEN SOLDER-MASK PCB (DYNA 85 REV. 5.1) === */}
            <div
              className="relative rounded-[4px] border-2 border-[#0E361E] p-2.5 sm:p-3.5 text-white shadow-inner"
              style={{
                background:
                  "radial-gradient(circle at 25% 20%, #247242 0%, #195630 55%, #124224 100%)",
              }}
            >
              {/* Corner Mounting Screws */}
              <div className="pointer-events-none absolute left-2 top-2 size-3 rounded-full border border-zinc-500 bg-gradient-to-br from-zinc-200 to-zinc-500 shadow" />
              <div className="pointer-events-none absolute right-2 top-2 size-3 rounded-full border border-zinc-500 bg-gradient-to-br from-zinc-200 to-zinc-500 shadow" />
              <div className="pointer-events-none absolute bottom-2 left-2 size-3 rounded-full border border-zinc-500 bg-gradient-to-br from-zinc-200 to-zinc-500 shadow" />
              <div className="pointer-events-none absolute bottom-2 right-2 size-3 rounded-full border border-zinc-500 bg-gradient-to-br from-zinc-200 to-zinc-500 shadow" />

              {/* TOP EDGE: Power Harness + J2 / J3 / J4 IDC Headers */}
              <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 px-2 sm:mb-3 sm:px-4">
                <button
                  type="button"
                  onClick={() => setPowerOn((p) => !p)}
                  title="J5 Power Connector (+5V / +12V / -12V / GND) — Click to toggle power"
                  className="flex h-8 w-12 flex-col items-center justify-center rounded-[2px] border border-zinc-300 bg-[#F3EFE6] text-[9px] font-bold text-zinc-800 shadow hover:brightness-95"
                >
                  <span>J5</span>
                  <span className="text-[7px] text-emerald-700">{powerOn ? "+5V" : "OFF"}</span>
                </button>
                {(["J2 · 8155 I/O", "J3 · 8255 PPI", "J4 · 8255 PPI"] as const).map((hdr) => (
                  <div
                    key={hdr}
                    className="hidden h-6 flex-1 items-center justify-center rounded-[2px] border border-zinc-700 bg-[#181A1C] font-mono text-[9px] tracking-widest text-zinc-400 shadow-inner md:flex"
                  >
                    {hdr}
                  </div>
                ))}
                <div className="rounded-full bg-[#7BE348] px-2.5 py-0.5 font-sans text-[9px] font-black leading-tight text-[#14360E] shadow">
                  OK TESTED
                </div>
              </div>

              {/* MAIN PCB BODY: Left Bus J1 + Center ICs + Right Display & Keypad */}
              <div className="grid grid-cols-1 gap-2.5 md:grid-cols-[26px_1fr]">
                {/* J1 50-pin Left Expansion Bus */}
                <div className="hidden flex-col items-center justify-between py-2 md:flex">
                  <div className="flex h-56 w-5 flex-col items-center justify-center rounded-[2px] border border-zinc-700 bg-[#181A1C] shadow-inner">
                    <span className="-rotate-90 whitespace-nowrap font-mono text-[9px] tracking-widest text-zinc-400">
                      J1 · SYSTEM BUS
                    </span>
                  </div>
                  <div className="mt-2 rounded-[2px] bg-white px-0.5 py-2 text-center shadow">
                    <span className="block [writing-mode:vertical-rl] rotate-180 font-sans text-[10px] font-black tracking-tight text-black">
                      DYNA-85 <span className="text-red-600">#13158</span>
                    </span>
                  </div>
                </div>

                {/* PCB Core Area */}
                <div className="flex flex-col gap-3">
                  {/* UPPER IC BANK: 40-Pin DIP Chips + Audio/LEDs */}
                  <div className="order-2 grid grid-cols-2 gap-2 sm:grid-cols-4 md:order-1 md:grid-cols-[repeat(4,minmax(0,1fr))_96px] md:gap-2.5">
                    {[
                      { id: "U_8155", top: "NEC JAPAN", main: "D8155HC-2", sub: "RAM / I/O" },
                      { id: "U4", top: "TOSHIBA", main: "TMP8085AP-2", sub: "CPU · 3MHz" },
                      { id: "U_8255", top: "OKI", main: "M82C55A-2", sub: "8255 PPI" },
                      { id: "U_8279", top: "TOSHIBA", main: "TMP82C79P-2", sub: "KBD / DISP" },
                    ].map((chip) => {
                      const info = BOARD_ICS[chip.id]!;
                      const isSel = selectedIc.part === info.part;
                      return (
                        <button
                          key={chip.id}
                          type="button"
                          onClick={() => setSelectedIc(info)}
                          className={cn(
                            "group relative flex h-[106px] flex-col items-center justify-center rounded-[3px] border-x-[4px] border-y border-x-zinc-300/80 border-y-zinc-700 bg-[#1B1D20] px-1 text-center shadow-md transition-transform hover:-translate-y-0.5",
                            isSel && "ring-2 ring-amber-300/90"
                          )}
                        >
                          <div className="absolute top-0 h-1.5 w-3 rounded-b-full bg-zinc-700" />
                          <span className="font-mono text-[8px] text-zinc-400">{chip.top}</span>
                          <span className="mt-0.5 font-mono text-[10px] font-bold tracking-tight text-zinc-100">
                            {chip.main}
                          </span>
                          <span className="mt-1 rounded bg-white/5 px-1 font-mono text-[8px] text-emerald-300/90">
                            {chip.sub}
                          </span>
                        </button>
                      );
                    })}

                    {/* Right Utility Strip: L1/L2 LEDs + EAR / MIC Cassette Jacks */}
                    <div className="flex flex-col justify-between rounded-[3px] border border-emerald-200/20 bg-black/15 p-2">
                      <div className="flex items-center justify-between">
                        <span className="font-mono text-[8px] text-emerald-100/80">L1 PWR</span>
                        <span
                          className={cn(
                            "size-3 rounded-full border border-red-900",
                            powerOn
                              ? "bg-[#FF2A2A] shadow-[0_0_8px_#FF2A2A]"
                              : "bg-[#4A1414]"
                          )}
                        />
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="font-mono text-[8px] text-emerald-100/80">L2 RUN</span>
                        <span
                          className={cn(
                            "size-3 rounded-full border border-red-900 transition-all",
                            powerOn && (ledPulse || mode === "STEP_RUN")
                              ? "bg-[#FF2A2A] shadow-[0_0_8px_#FF2A2A]"
                              : "bg-[#4A1414]"
                          )}
                        />
                      </div>
                      <div className="mt-1 flex items-center justify-between">
                        <span className="font-mono text-[8px] text-emerald-100/80">EAR</span>
                        <span className="size-4 rounded-full border-2 border-zinc-300 bg-zinc-900 shadow-inner" />
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="font-mono text-[8px] text-emerald-100/80">MIC</span>
                        <span className="size-4 rounded-full border-2 border-zinc-300 bg-zinc-900 shadow-inner" />
                      </div>
                    </div>
                  </div>

                  {/* LOWER HALF: Left (8253 + Monitor EPROM + SRAM + Battery) | Right (7-Segment + 21-Key Keypad) */}
                  <div className="order-1 grid grid-cols-1 gap-3 md:order-2 md:grid-cols-[1.05fr_1.45fr]">
                    {/* Left Lower PCB */}
                    <div className="order-2 flex flex-col justify-between gap-2.5 md:order-1">
                      {/* Middle Glue Logic Row */}
                      <div className="grid grid-cols-[1.2fr_1fr_1fr_1fr] gap-1.5">
                        <button
                          type="button"
                          onClick={() => setSelectedIc(BOARD_ICS["U17"]!)}
                          className={cn(
                            "flex h-16 flex-col items-center justify-center rounded-[2px] border-x-[3px] border-x-zinc-300/80 bg-[#1B1D20] px-1 text-center shadow",
                            selectedIc.ref === "U17" && "ring-2 ring-amber-300"
                          )}
                        >
                          <span className="font-mono text-[8px] font-bold text-zinc-200">M5L8253P</span>
                          <span className="font-mono text-[7px] text-emerald-300/80">U17 PIT</span>
                        </button>
                        {["74LS373", "74LS138", "74LS08"].map((g) => (
                          <div
                            key={g}
                            className="flex h-16 flex-col items-center justify-center rounded-[2px] border-x-[2px] border-x-zinc-300/70 bg-[#1B1D20] text-center shadow"
                          >
                            <span className="-rotate-90 whitespace-nowrap font-mono text-[8px] text-zinc-300">
                              {g}
                            </span>
                          </div>
                        ))}
                      </div>

                      {/* Bottom Memory + Battery Row (U1 Monitor, U3 Empty Socket, U2 HY6264A, BATT1 3.6V) */}
                      <div className="grid grid-cols-[1fr_0.9fr_1fr_0.75fr] items-end gap-2">
                        <button
                          type="button"
                          onClick={() => setSelectedIc(BOARD_ICS["U1"]!)}
                          className={cn(
                            "flex h-28 flex-col items-center justify-center rounded-[2px] border-x-[3px] border-x-zinc-300/80 bg-[#1B1D20] p-1 shadow",
                            selectedIc.ref === "U1" && "ring-2 ring-amber-300"
                          )}
                        >
                          <div className="flex h-20 w-full items-center justify-center rounded-[2px] border-2 border-blue-700 bg-white px-0.5 text-center">
                            <span className="[writing-mode:vertical-rl] font-sans text-[9px] font-black leading-tight text-zinc-900">
                              DYNA-85 MONITOR
                            </span>
                          </div>
                          <span className="mt-1 font-mono text-[7px] text-emerald-200">U1</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => setSelectedIc(BOARD_ICS["U3"]!)}
                          className={cn(
                            "flex h-28 flex-col items-center justify-center rounded-[2px] border-2 border-dashed border-zinc-400/70 bg-[#13291B] p-1 text-center",
                            selectedIc.ref === "U3" && "ring-2 ring-amber-300"
                          )}
                        >
                          <span className="[writing-mode:vertical-rl] font-mono text-[8px] text-zinc-400">
                            EMPTY SOCKET
                          </span>
                          <span className="mt-1 font-mono text-[7px] text-emerald-200">U3</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => setSelectedIc(BOARD_ICS["U2"]!)}
                          className={cn(
                            "flex h-28 flex-col items-center justify-center rounded-[2px] border-x-[3px] border-x-zinc-300/80 bg-[#1B1D20] p-1 text-center shadow",
                            selectedIc.ref === "U2" && "ring-2 ring-amber-300"
                          )}
                        >
                          <span className="[writing-mode:vertical-rl] font-mono text-[9px] font-bold text-zinc-200">
                            HY6264A LP-70
                          </span>
                          <span className="mt-1 font-mono text-[7px] text-emerald-200">U2 RAM</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => setSelectedIc(BOARD_ICS["BATT1"]!)}
                          className={cn(
                            "flex h-20 flex-col items-center justify-center rounded-[6px] border border-sky-300/60 bg-gradient-to-b from-[#2B82C9] via-[#1E68A8] to-[#174F80] p-1 text-center shadow-md",
                            selectedIc.ref === "BATT1" && "ring-2 ring-amber-300"
                          )}
                        >
                          <span className="font-mono text-[8px] font-bold leading-tight text-white">3.6V</span>
                          <span className="font-mono text-[7px] text-sky-100">60mAh</span>
                          <span className="mt-0.5 font-mono text-[7px] text-emerald-200">BATT1</span>
                        </button>
                      </div>
                    </div>

                    {/* Right Lower PCB: 6-Digit 7-Segment LED + 21-Key DYNA-85 Keypad */}
                    <div className="order-1 flex flex-col gap-2.5 sm:gap-3 md:order-2">
                      {/* 6-Digit Red 7-Segment Display Module (DS0-DS3 | DS4-DS5) */}
                      <div>
                        <div className="flex items-center justify-between rounded-[3px] border-2 border-[#0E0707] bg-[#160708] px-2.5 py-2 shadow-[inset_0_2px_10px_rgba(0,0,0,0.9)]">
                          <div className="flex items-center gap-0.5">
                            {[0, 1, 2, 3].map((i) => (
                              <SevenSegDigit
                                key={`a-${i}`}
                                char={display.addr[i] ?? " "}
                                dp={i === 3 && display.dp3}
                                powerOn={powerOn}
                              />
                            ))}
                          </div>
                          <div className="h-10 w-[2px] bg-[#2D1214]" />
                          <div className="flex items-center gap-0.5">
                            {[0, 1].map((i) => (
                              <SevenSegDigit
                                key={`d-${i}`}
                                char={display.data[i] ?? " "}
                                dp={i === 1 && display.dp5}
                                powerOn={powerOn}
                              />
                            ))}
                          </div>
                        </div>
                        <div className="mt-0.5 flex justify-between px-3 font-mono text-[8px] tracking-widest text-emerald-100/75">
                          <span>DS0 · DS1 · DS2 · DS3 (ADDR)</span>
                          <span>DS4 · DS5 (DATA)</span>
                        </div>
                      </div>

                      {/* Exact 21-Key DYNA-85 Tactile Keypad */}
                      <div className="grid grid-cols-[minmax(88px,0.34fr)_1fr] gap-1.5 sm:grid-cols-[118px_1fr] sm:gap-2.5">
                        {/* Left Command Keys: RES, V.I, DCR, EXEC, INR */}
                        <div className="grid grid-cols-2 grid-rows-4 gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleCommand("RES")}
                            className="flex h-11 touch-manipulation select-none flex-col items-center justify-center rounded-[3px] border border-zinc-600 bg-gradient-to-b from-[#2E3136] to-[#1A1C1F] font-mono text-[11px] font-bold tracking-wider text-zinc-100 shadow-[0_3px_0_#0A0B0D] active:translate-y-[2px] active:shadow-none sm:h-12 sm:text-xs"
                          >
                            RES
                          </button>
                          <button
                            type="button"
                            onClick={() => handleCommand("VI")}
                            className="flex h-11 touch-manipulation select-none flex-col items-center justify-center rounded-[3px] border border-zinc-600 bg-gradient-to-b from-[#2E3136] to-[#1A1C1F] font-mono text-[11px] font-bold tracking-wider text-zinc-100 shadow-[0_3px_0_#0A0B0D] active:translate-y-[2px] active:shadow-none sm:h-12 sm:text-xs"
                          >
                            V.I
                          </button>
                          <div />
                          <button
                            type="button"
                            onClick={() => handleCommand("DCR")}
                            className="flex h-11 touch-manipulation select-none flex-col items-center justify-center rounded-[3px] border border-zinc-600 bg-gradient-to-b from-[#2E3136] to-[#1A1C1F] font-mono text-[11px] font-bold tracking-wider text-zinc-100 shadow-[0_3px_0_#0A0B0D] active:translate-y-[2px] active:shadow-none sm:h-12 sm:text-xs"
                          >
                            DCR
                          </button>
                          <div />
                          <button
                            type="button"
                            onClick={() => handleCommand("EXEC")}
                            className="flex h-11 touch-manipulation select-none flex-col items-center justify-center rounded-[3px] border border-zinc-600 bg-gradient-to-b from-[#2E3136] to-[#1A1C1F] font-mono text-[11px] font-bold tracking-wider text-zinc-100 shadow-[0_3px_0_#0A0B0D] active:translate-y-[2px] active:shadow-none sm:h-12 sm:text-xs"
                          >
                            EXEC
                          </button>
                          <div />
                          <button
                            type="button"
                            onClick={() => handleCommand("INR")}
                            className="flex h-11 touch-manipulation select-none flex-col items-center justify-center rounded-[3px] border border-zinc-600 bg-gradient-to-b from-[#2E3136] to-[#1A1C1F] font-mono text-[11px] font-bold tracking-wider text-zinc-100 shadow-[0_3px_0_#0A0B0D] active:translate-y-[2px] active:shadow-none sm:h-12 sm:text-xs"
                          >
                            INR
                          </button>
                        </div>

                        {/* Right 4x4 Hex + Dual-Function Matrix */}
                        <div className="grid grid-cols-4 grid-rows-4 gap-1.5">
                          {HEX_KEYS.map((k) => (
                            <button
                              key={k.hex}
                              type="button"
                              onClick={() => handleHexKey(k.code, k.reg)}
                              className="flex h-11 touch-manipulation select-none flex-col items-center justify-center rounded-[3px] border border-zinc-600 bg-gradient-to-b from-[#2E3136] to-[#1A1C1F] px-0.5 text-zinc-100 shadow-[0_3px_0_#0A0B0D] transition-colors hover:border-amber-400/70 active:translate-y-[2px] active:shadow-none sm:h-12"
                            >
                              <span className="font-mono text-sm font-bold leading-none">{k.hex}</span>
                              <span className="mt-1 font-mono text-[9px] font-semibold tracking-tight text-zinc-300">
                                {k.sub}
                              </span>
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Bottom Silkscreen */}
              <div className="mt-2.5 flex flex-wrap items-center justify-between gap-1 px-2 font-mono text-[8px] tracking-[0.14em] text-emerald-100/70 sm:px-4 sm:text-[9px] sm:tracking-[0.2em]">
                <span>USER RAM: C000H–DFFFH · MONITOR ROM: 0000H–1FFFH</span>
                <span>DYNA 85 REV. 5.1</span>
              </div>
            </div>
          </div>
        </div>

        {/* === RIGHT COMPANION PANEL: Live Registers, Quick Lab Loaders & IC Inspector === */}
        <div className="flex flex-col gap-4">
          {/* Quick Load IOE Lab Hex Programs */}
          <Panel
            title="IOE Lab Quick-Load Programs"
            subtitle="Load classic ENEX 201 lab opcodes into C000H, then run them on the keypad"
          >
            <div className="grid gap-2">
              {DYNA85_SAMPLES.map((s) => (
                <div
                  key={s.id}
                  className="flex items-start justify-between gap-2 rounded-sm border bg-background p-2.5"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-foreground">{s.title}</p>
                    <p className="mt-0.5 text-[11px] leading-4 text-muted-foreground">{s.description}</p>
                  </div>
                  <Button size="sm" variant="outline" className="shrink-0" onClick={() => loadSample(s)}>
                    <Play className="size-3.5" />
                    Load
                  </Button>
                </div>
              ))}
            </div>
          </Panel>

          {/* Live 8085 Register & Flag State */}
          <Panel
            title="Live TMP8085AP-2 State"
            subtitle="Mirrors internal CPU registers & flags in real time"
            action={
              <Button
                size="sm"
                variant="ghost"
                onClick={() => {
                  setCpu(createInitialCpu());
                  setMode("IDLE");
                  setStatusNote("CPU & RAM restored to initial state.");
                }}
              >
                <RotateCcw className="size-3.5" />
                Clear
              </Button>
            }
          >
            <div className="grid grid-cols-4 gap-1.5 font-mono text-xs">
              {(
                [
                  ["A", hex2(cpu.A)],
                  ["B", hex2(cpu.B)],
                  ["C", hex2(cpu.C)],
                  ["D", hex2(cpu.D)],
                  ["E", hex2(cpu.E)],
                  ["H", hex2(cpu.H)],
                  ["L", hex2(cpu.L)],
                  ["F", hex2(packFlags(cpu.flags))],
                ] as const
              ).map(([label, val]) => (
                <div key={label} className="rounded-sm border bg-background px-2 py-1.5 text-center">
                  <span className="block text-[10px] text-muted-foreground">{label}</span>
                  <span className="font-semibold text-primary">{val}H</span>
                </div>
              ))}
            </div>
            <div className="mt-2 grid grid-cols-2 gap-1.5 font-mono text-xs">
              <div className="flex items-center justify-between rounded-sm border bg-background px-2.5 py-1.5">
                <span className="text-[10px] text-muted-foreground">PC</span>
                <span className="font-semibold text-foreground">{hex4(cpu.PC)}H</span>
              </div>
              <div className="flex items-center justify-between rounded-sm border bg-background px-2.5 py-1.5">
                <span className="text-[10px] text-muted-foreground">SP</span>
                <span className="font-semibold text-foreground">{hex4(cpu.SP)}H</span>
              </div>
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              {(["S", "Z", "AC", "P", "CY"] as const).map((fl) => (
                <Tag key={fl} tone={cpu.flags[fl] ? "green" : "default"}>
                  {fl}={cpu.flags[fl] ? "1" : "0"}
                </Tag>
              ))}
            </div>
          </Panel>

          {/* Clicked PCB IC Inspector */}
          <Panel
            title="PCB IC Inspector"
            subtitle="Click any chip on the green PCB to inspect its hardware role"
            action={<Info className="size-4 text-primary" />}
          >
            <div className="rounded-sm border bg-background p-3">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-xs font-bold text-primary">{selectedIc.part}</span>
                <Tag>{selectedIc.pins}</Tag>
              </div>
              <p className="mt-1 text-xs font-medium text-foreground">{selectedIc.role}</p>
              <p className="mt-1 text-[11px] leading-5 text-muted-foreground">{selectedIc.details}</p>
            </div>
          </Panel>
        </div>
      </div>

      {/* Bottom Row: Live RAM Disassembly Tape + Lab Operating Procedure */}
      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Panel
          title="User RAM Tape (C000H+)"
          subtitle="Live 8085 disassembly of bytes currently stored in HY6264A SRAM"
          action={<Cpu className="size-4 text-primary" />}
        >
          <div className="max-h-64 overflow-y-auto rounded-sm border bg-background font-mono text-xs">
            {disassemblyRows.map((r) => (
              <div
                key={r.addr}
                className={cn(
                  "flex items-center justify-between border-b px-3 py-1.5 last:border-b-0",
                  r.addr === cpu.PC && "bg-primary/10 font-semibold text-primary"
                )}
              >
                <span>{hex4(r.addr)}H</span>
                <span className="text-muted-foreground">{r.bytes.padEnd(8, " ")}</span>
                <span>{r.asm}</span>
              </div>
            ))}
          </div>
        </Panel>

        <Panel
          title="DYNA-85 Operating Procedure (Lab Manual)"
          subtitle="Exact keystroke sequence used in IOE Microprocessor Practicals"
          action={<BookOpen className="size-4 text-primary" />}
        >
          <ol className="space-y-2 text-xs leading-5 text-muted-foreground">
            <li>
              <strong className="text-foreground">1. Enter a Hex Program:</strong> Press{" "}
              <code className="rounded bg-muted px-1 py-0.5 font-mono text-foreground">RES</code> →{" "}
              <code className="rounded bg-muted px-1 py-0.5 font-mono text-foreground">0 (SET)</code> → type{" "}
              <code className="rounded bg-muted px-1 py-0.5 font-mono text-foreground">C 0 0 0</code> →{" "}
              <code className="rounded bg-muted px-1 py-0.5 font-mono text-foreground">INR</code> → enter each 2-digit opcode followed by{" "}
              <code className="rounded bg-muted px-1 py-0.5 font-mono text-foreground">INR</code> → finish with{" "}
              <code className="rounded bg-muted px-1 py-0.5 font-mono text-foreground">76</code> (<code className="font-mono">HLT</code>) and{" "}
              <code className="rounded bg-muted px-1 py-0.5 font-mono text-foreground">EXEC</code>.
            </li>
            <li>
              <strong className="text-foreground">2. Run Program:</strong> Press{" "}
              <code className="rounded bg-muted px-1 py-0.5 font-mono text-foreground">RES</code> →{" "}
              <code className="rounded bg-muted px-1 py-0.5 font-mono text-foreground">8 (GO/H)</code> →{" "}
              <code className="rounded bg-muted px-1 py-0.5 font-mono text-foreground">C 0 0 0</code> →{" "}
              <code className="rounded bg-muted px-1 py-0.5 font-mono text-foreground">EXEC</code>. Display shows <code className="font-mono">End.</code> + Accumulator value.
            </li>
            <li>
              <strong className="text-foreground">3. Single-Step Debug:</strong> Press{" "}
              <code className="rounded bg-muted px-1 py-0.5 font-mono text-foreground">RES</code> →{" "}
              <code className="rounded bg-muted px-1 py-0.5 font-mono text-foreground">2 (STEP)</code> →{" "}
              <code className="rounded bg-muted px-1 py-0.5 font-mono text-foreground">C 0 0 0</code> → tap{" "}
              <code className="rounded bg-muted px-1 py-0.5 font-mono text-foreground">INR</code> to execute one opcode at a time.
            </li>
            <li>
              <strong className="text-foreground">4. Check Registers / Memory:</strong> Press{" "}
              <code className="rounded bg-muted px-1 py-0.5 font-mono text-foreground">RES</code> →{" "}
              <code className="rounded bg-muted px-1 py-0.5 font-mono text-foreground">3 (REG/I)</code> → press{" "}
              <code className="rounded bg-muted px-1 py-0.5 font-mono text-foreground">A</code> / <code className="font-mono">B</code> / <code className="font-mono">8 (H)</code> / <code className="font-mono">9 (L)</code>, then <code className="font-mono">INR</code>/<code className="font-mono">DCR</code> to cycle.
            </li>
          </ol>
        </Panel>
      </div>
    </div>
  );
}
