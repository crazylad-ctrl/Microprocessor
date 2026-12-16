export type DynaKeyId =
  | "RES"
  | "VI"
  | "DCR"
  | "EXEC"
  | "INR"
  | "0"
  | "1"
  | "2"
  | "3"
  | "4"
  | "5"
  | "6"
  | "7"
  | "8"
  | "9"
  | "A"
  | "B"
  | "C"
  | "D"
  | "E"
  | "F";

export type MonitorMode =
  | "OFF"
  | "FRIEND"
  | "ERROR"
  | "SET_ADDR"
  | "SET_DATA"
  | "GO_ADDR"
  | "REG_SELECT"
  | "REG_DATA"
  | "STEP_ADDR"
  | "STEP_RUN";

export interface Cpu8085State {
  A: number;
  B: number;
  C: number;
  D: number;
  E: number;
  H: number;
  L: number;
  SP: number;
  PC: number;
  flags: {
    S: boolean;
    Z: boolean;
    AC: boolean;
    P: boolean;
    CY: boolean;
  };
  halted: boolean;
  mem: Uint8Array;
}

export interface DynaKitState {
  powered: boolean;
  mode: MonitorMode;
  display: [string, string, string, string, string, string];
  dpIndex: number | null;
  address: number;
  dataBuffer: number;
  dataEdited: boolean;
  regCursor: number;
  statusText: string;
  errorReason: string | null;
  lastKey: DynaKeyId | null;
  cpu: Cpu8085State;
}

export interface LabPreset {
  id: string;
  title: string;
  startAddr: number;
  summary: string;
  bytes: Array<{ addr: number; hex: string; asm: string }>;
  dataInit?: Array<{ addr: number; value: number; note: string }>;
  expectedNote: string;
}

export const REG_ORDER = ["A", "B", "C", "D", "E", "H", "L", "F", "SPH", "SPL", "PCH", "PCL"] as const;
export type RegName = (typeof REG_ORDER)[number];

export const ROM_END = 0x1fff;
export const CASSETTE_STORAGE_KEY = "dyna85_virtual_cassette_v1";

export const LAB_PRESETS: LabPreset[] = [
  {
    id: "add8",
    title: "8-Bit Addition (C050H + C051H → C052H)",
    startAddr: 0xc000,
    summary: "Adds two 8-bit numbers at C050H (25H) and C051H (17H) and stores 3CH at C052H.",
    bytes: [
      { addr: 0xc000, hex: "21 50 C0", asm: "LXI H, C050H" },
      { addr: 0xc003, hex: "7E", asm: "MOV A, M" },
      { addr: 0xc004, hex: "23", asm: "INX H" },
      { addr: 0xc005, hex: "86", asm: "ADD M" },
      { addr: 0xc006, hex: "23", asm: "INX H" },
      { addr: 0xc007, hex: "77", asm: "MOV M, A" },
      { addr: 0xc008, hex: "76", asm: "HLT" },
    ],
    dataInit: [
      { addr: 0xc050, value: 0x25, note: "Operand 1 (25H)" },
      { addr: 0xc051, value: 0x17, note: "Operand 2 (17H)" },
      { addr: 0xc052, value: 0x00, note: "Result target" },
    ],
    expectedNote: "Run GO → C000 → EXEC. Display shows FrIEnd; C052H = 3CH, A = 3CH.",
  },
  {
    id: "add16",
    title: "16-Bit Addition (HL + DE → C050H–C051H)",
    startAddr: 0xc000,
    summary: "Adds 1234H + 4321H using DAD D and stores 5555H at C050H (low) and C051H (high).",
    bytes: [
      { addr: 0xc000, hex: "21 34 12", asm: "LXI H, 1234H" },
      { addr: 0xc003, hex: "11 21 43", asm: "LXI D, 4321H" },
      { addr: 0xc006, hex: "19", asm: "DAD D" },
      { addr: 0xc007, hex: "22 50 C0", asm: "SHLD C050H" },
      { addr: 0xc00a, hex: "76", asm: "HLT" },
    ],
    expectedNote: "Run GO → C000 → EXEC. C050H = 55H, C051H = 55H, HL = 5555H.",
  },
  {
    id: "largest",
    title: "Largest Byte in Array (C050H Count)",
    startAddr: 0xc000,
    summary: "Finds the maximum among 4 bytes at C051H–C054H and stores it at C060H.",
    bytes: [
      { addr: 0xc000, hex: "21 50 C0", asm: "LXI H, C050H" },
      { addr: 0xc003, hex: "4E", asm: "MOV C, M" },
      { addr: 0xc004, hex: "23", asm: "INX H" },
      { addr: 0xc005, hex: "7E", asm: "MOV A, M" },
      { addr: 0xc006, hex: "0D", asm: "DCR C" },
      { addr: 0xc007, hex: "CA 12 C0", asm: "JZ C012H" },
      { addr: 0xc00a, hex: "23", asm: "INX H" },
      { addr: 0xc00b, hex: "BE", asm: "CMP M" },
      { addr: 0xc00c, hex: "D2 10 C0", asm: "JNC C010H" },
      { addr: 0xc00f, hex: "7E", asm: "MOV A, M" },
      { addr: 0xc010, hex: "0D", asm: "DCR C" },
      { addr: 0xc011, hex: "C2 0A C0", asm: "JNZ C00AH" },
      { addr: 0xc014, hex: "32 60 C0", asm: "STA C060H" },
      { addr: 0xc017, hex: "76", asm: "HLT" },
    ],
    dataInit: [
      { addr: 0xc050, value: 0x04, note: "Array count = 4" },
      { addr: 0xc051, value: 0x19, note: "Item 1" },
      { addr: 0xc052, value: 0x8a, note: "Item 2 (Max)" },
      { addr: 0xc053, value: 0x42, note: "Item 3" },
      { addr: 0xc054, value: 0x5f, note: "Item 4" },
      { addr: 0xc060, value: 0x00, note: "Output max" },
    ],
    expectedNote: "Run GO → C000 → EXEC. Display shows FrIEnd; C060H = 8AH.",
  },
  {
    id: "block",
    title: "Block Data Transfer (5 Bytes C050H → C060H)",
    startAddr: 0xc000,
    summary: "Copies 5 bytes from C050H–C054H to C060H–C064H.",
    bytes: [
      { addr: 0xc000, hex: "21 50 C0", asm: "LXI H, C050H" },
      { addr: 0xc003, hex: "11 60 C0", asm: "LXI D, C060H" },
      { addr: 0xc006, hex: "0E 05", asm: "MVI C, 05H" },
      { addr: 0xc008, hex: "7E", asm: "MOV A, M" },
      { addr: 0xc009, hex: "12", asm: "STAX D" },
      { addr: 0xc00a, hex: "23", asm: "INX H" },
      { addr: 0xc00b, hex: "13", asm: "INX D" },
      { addr: 0xc00c, hex: "0D", asm: "DCR C" },
      { addr: 0xc00d, hex: "C2 08 C0", asm: "JNZ C008H" },
      { addr: 0xc010, hex: "76", asm: "HLT" },
    ],
    dataInit: [
      { addr: 0xc050, value: 0x11, note: "Src 0" },
      { addr: 0xc051, value: 0x22, note: "Src 1" },
      { addr: 0xc052, value: 0x33, note: "Src 2" },
      { addr: 0xc053, value: 0x44, note: "Src 3" },
      { addr: 0xc054, value: 0x55, note: "Src 4" },
    ],
    expectedNote: "Run GO → C000 → EXEC. C060H–C064H will mirror 11, 22, 33, 44, 55.",
  },
];

export function hex2(n: number): string {
  return (n & 0xff).toString(16).toUpperCase().padStart(2, "0");
}

export function hex4(n: number): string {
  return (n & 0xffff).toString(16).toUpperCase().padStart(4, "0");
}

export function isHexKey(k: DynaKeyId): boolean {
  return /^[0-9A-F]$/.test(k);
}

export const FRIEND_DISPLAY: [string, string, string, string, string, string] = [
  "F",
  "r",
  "I",
  "E",
  "n",
  "d",
];

export const ERROR_DISPLAY: [string, string, string, string, string, string] = [
  "E",
  "r",
  "r",
  "o",
  "r",
  " ",
];

export const BLANK_DISPLAY: [string, string, string, string, string, string] = [
  " ",
  " ",
  " ",
  " ",
  " ",
  " ",
];

function makeDisplay(addrText: string, dataText: string): [string, string, string, string, string, string] {
  const a = addrText.padStart(4, " ").slice(-4);
  const d = dataText.padStart(2, " ").slice(-2);
  return [
    a[0] ?? " ",
    a[1] ?? " ",
    a[2] ?? " ",
    a[3] ?? " ",
    d[0] ?? " ",
    d[1] ?? " ",
  ];
}

export function createInitialCpu(): Cpu8085State {
  return {
    A: 0,
    B: 0,
    C: 0,
    D: 0,
    E: 0,
    H: 0,
    L: 0,
    SP: 0xcfff,
    PC: 0x0000,
    flags: { S: false, Z: false, AC: false, P: false, CY: false },
    halted: false,
    mem: new Uint8Array(65536),
  };
}

export function createInitialKitState(): DynaKitState {
  return {
    powered: true,
    mode: "FRIEND",
    display: [...FRIEND_DISPLAY],
    dpIndex: null,
    address: 0x0000,
    dataBuffer: 0x00,
    dataEdited: false,
    regCursor: 0,
    statusText: "DYNA-85 Monitor Ready — FrIEnd. Press 0/SET, 8/GO, 3/REG, or 2/STEP.",
    errorReason: null,
    lastKey: null,
    cpu: createInitialCpu(),
  };
}

function parityEven(v: number): boolean {
  let x = v & 0xff;
  let ones = 0;
  while (x) {
    ones += x & 1;
    x >>= 1;
  }
  return ones % 2 === 0;
}

export function packFlags(f: Cpu8085State["flags"]): number {
  return (
    (f.S ? 0x80 : 0) |
    (f.Z ? 0x40 : 0) |
    (f.AC ? 0x10 : 0) |
    (f.P ? 0x04 : 0) |
    0x02 |
    (f.CY ? 0x01 : 0)
  );
}

function unpackFlags(byte: number): Cpu8085State["flags"] {
  return {
    S: Boolean(byte & 0x80),
    Z: Boolean(byte & 0x40),
    AC: Boolean(byte & 0x10),
    P: Boolean(byte & 0x04),
    CY: Boolean(byte & 0x01),
  };
}

export function getRegValue(cpu: Cpu8085State, name: RegName): number {
  switch (name) {
    case "A": return cpu.A;
    case "B": return cpu.B;
    case "C": return cpu.C;
    case "D": return cpu.D;
    case "E": return cpu.E;
    case "H": return cpu.H;
    case "L": return cpu.L;
    case "F": return packFlags(cpu.flags);
    case "SPH": return (cpu.SP >> 8) & 0xff;
    case "SPL": return cpu.SP & 0xff;
    case "PCH": return (cpu.PC >> 8) & 0xff;
    case "PCL": return cpu.PC & 0xff;
  }
}

export function setRegValue(cpu: Cpu8085State, name: RegName, val: number): Cpu8085State {
  const v = val & 0xff;
  const next: Cpu8085State = { ...cpu, flags: { ...cpu.flags } };
  switch (name) {
    case "A": next.A = v; break;
    case "B": next.B = v; break;
    case "C": next.C = v; break;
    case "D": next.D = v; break;
    case "E": next.E = v; break;
    case "H": next.H = v; break;
    case "L": next.L = v; break;
    case "F": next.flags = unpackFlags(v); break;
    case "SPH": next.SP = ((v << 8) | (next.SP & 0xff)) & 0xffff; break;
    case "SPL": next.SP = ((next.SP & 0xff00) | v) & 0xffff; break;
    case "PCH": next.PC = ((v << 8) | (next.PC & 0xff)) & 0xffff; break;
    case "PCL": next.PC = ((next.PC & 0xff00) | v) & 0xffff; break;
  }
  return next;
}

export interface StepResult {
  cpu: Cpu8085State;
  halted: boolean;
  error: string | null;
  opcode: number;
}

export function step8085(cpuIn: Cpu8085State): StepResult {
  const cpu: Cpu8085State = {
    ...cpuIn,
    flags: { ...cpuIn.flags },
    mem: new Uint8Array(cpuIn.mem),
  };

  const read8 = (addr: number): number => cpu.mem[addr & 0xffff] ?? 0;
  const write8 = (addr: number, val: number): boolean => {
    const a = addr & 0xffff;
    if (a <= ROM_END) return false;
    cpu.mem[a] = val & 0xff;
    return true;
  };
  const fetch8 = (): number => {
    const b = read8(cpu.PC);
    cpu.PC = (cpu.PC + 1) & 0xffff;
    return b;
  };
  const fetch16 = (): number => {
    const lo = fetch8();
    const hi = fetch8();
    return ((hi << 8) | lo) & 0xffff;
  };

  const getHL = () => ((cpu.H << 8) | cpu.L) & 0xffff;
  const setHL = (v: number) => {
    cpu.H = (v >> 8) & 0xff;
    cpu.L = v & 0xff;
  };
  const getBC = () => ((cpu.B << 8) | cpu.C) & 0xffff;
  const setBC = (v: number) => {
    cpu.B = (v >> 8) & 0xff;
    cpu.C = v & 0xff;
  };
  const getDE = () => ((cpu.D << 8) | cpu.E) & 0xffff;
  const setDE = (v: number) => {
    cpu.D = (v >> 8) & 0xff;
    cpu.E = v & 0xff;
  };

  const getR = (idx: number): number => {
    switch (idx & 7) {
      case 0: return cpu.B;
      case 1: return cpu.C;
      case 2: return cpu.D;
      case 3: return cpu.E;
      case 4: return cpu.H;
      case 5: return cpu.L;
      case 6: return read8(getHL());
      default: return cpu.A;
    }
  };
  const setR = (idx: number, v: number): boolean => {
    const byte = v & 0xff;
    switch (idx & 7) {
      case 0: cpu.B = byte; return true;
      case 1: cpu.C = byte; return true;
      case 2: cpu.D = byte; return true;
      case 3: cpu.E = byte; return true;
      case 4: cpu.H = byte; return true;
      case 5: cpu.L = byte; return true;
      case 6: return write8(getHL(), byte);
      default: cpu.A = byte; return true;
    }
  };

  const setSZP = (v: number) => {
    const b = v & 0xff;
    cpu.flags.S = Boolean(b & 0x80);
    cpu.flags.Z = b === 0;
    cpu.flags.P = parityEven(b);
  };

  const add8 = (a: number, b: number, carryIn: number): number => {
    const res = a + b + carryIn;
    cpu.flags.AC = ((a & 0x0f) + (b & 0x0f) + carryIn) > 0x0f;
    cpu.flags.CY = res > 0xff;
    const out = res & 0xff;
    setSZP(out);
    return out;
  };

  const sub8 = (a: number, b: number, borrowIn: number): number => {
    const res = a - b - borrowIn;
    cpu.flags.AC = ((a & 0x0f) - (b & 0x0f) - borrowIn) < 0;
    cpu.flags.CY = res < 0;
    const out = res & 0xff;
    setSZP(out);
    return out;
  };

  const push16 = (val: number): boolean => {
    cpu.SP = (cpu.SP - 1) & 0xffff;
    if (!write8(cpu.SP, (val >> 8) & 0xff)) return false;
    cpu.SP = (cpu.SP - 1) & 0xffff;
    return write8(cpu.SP, val & 0xff);
  };
  const pop16 = (): number => {
    const lo = read8(cpu.SP);
    cpu.SP = (cpu.SP + 1) & 0xffff;
    const hi = read8(cpu.SP);
    cpu.SP = (cpu.SP + 1) & 0xffff;
    return ((hi << 8) | lo) & 0xffff;
  };

  const condTrue = (code: number): boolean => {
    switch (code & 7) {
      case 0: return !cpu.flags.Z; // NZ
      case 1: return cpu.flags.Z;  // Z
      case 2: return !cpu.flags.CY; // NC
      case 3: return cpu.flags.CY;  // C
      case 4: return !cpu.flags.P;  // PO
      case 5: return cpu.flags.P;   // PE
      case 6: return !cpu.flags.S;  // P
      default: return cpu.flags.S;  // M
    }
  };

  const op = fetch8();

  // HLT
  if (op === 0x76) {
    cpu.halted = true;
    return { cpu, halted: true, error: null, opcode: op };
  }

  // MOV dst, src (0x40..0x7F except 0x76)
  if (op >= 0x40 && op <= 0x7f) {
    const dst = (op >> 3) & 7;
    const src = op & 7;
    if (!setR(dst, getR(src))) {
      return { cpu, halted: true, error: `Write to protected ROM at ${hex4(getHL())}H`, opcode: op };
    }
    return { cpu, halted: false, error: null, opcode: op };
  }

  // ALU r (0x80..0xBF)
  if (op >= 0x80 && op <= 0xbf) {
    const val = getR(op & 7);
    const kind = (op >> 3) & 7;
    switch (kind) {
      case 0: cpu.A = add8(cpu.A, val, 0); break;
      case 1: cpu.A = add8(cpu.A, val, cpu.flags.CY ? 1 : 0); break;
      case 2: cpu.A = sub8(cpu.A, val, 0); break;
      case 3: cpu.A = sub8(cpu.A, val, cpu.flags.CY ? 1 : 0); break;
      case 4: cpu.A &= val; cpu.flags.CY = false; cpu.flags.AC = true; setSZP(cpu.A); break;
      case 5: cpu.A ^= val; cpu.flags.CY = false; cpu.flags.AC = false; setSZP(cpu.A); break;
      case 6: cpu.A |= val; cpu.flags.CY = false; cpu.flags.AC = false; setSZP(cpu.A); break;
      case 7: sub8(cpu.A, val, 0); break;
    }
    return { cpu, halted: false, error: null, opcode: op };
  }

  switch (op) {
    case 0x00: break; // NOP
    case 0x01: setBC(fetch16()); break;
    case 0x11: setDE(fetch16()); break;
    case 0x21: setHL(fetch16()); break;
    case 0x31: cpu.SP = fetch16(); break;

    case 0x02:
      if (!write8(getBC(), cpu.A)) return { cpu, halted: true, error: `ROM write at ${hex4(getBC())}H`, opcode: op };
      break;
    case 0x12:
      if (!write8(getDE(), cpu.A)) return { cpu, halted: true, error: `ROM write at ${hex4(getDE())}H`, opcode: op };
      break;
    case 0x0a: cpu.A = read8(getBC()); break;
    case 0x1a: cpu.A = read8(getDE()); break;

    case 0x22: {
      const a = fetch16();
      if (!write8(a, cpu.L) || !write8((a + 1) & 0xffff, cpu.H)) {
        return { cpu, halted: true, error: `ROM write at ${hex4(a)}H`, opcode: op };
      }
      break;
    }
    case 0x2a: {
      const a = fetch16();
      cpu.L = read8(a);
      cpu.H = read8((a + 1) & 0xffff);
      break;
    }
    case 0x32: {
      const a = fetch16();
      if (!write8(a, cpu.A)) return { cpu, halted: true, error: `ROM write at ${hex4(a)}H`, opcode: op };
      break;
    }
    case 0x3a: cpu.A = read8(fetch16()); break;

    case 0x03: setBC((getBC() + 1) & 0xffff); break;
    case 0x13: setDE((getDE() + 1) & 0xffff); break;
    case 0x23: setHL((getHL() + 1) & 0xffff); break;
    case 0x33: cpu.SP = (cpu.SP + 1) & 0xffff; break;

    case 0x0b: setBC((getBC() - 1) & 0xffff); break;
    case 0x1b: setDE((getDE() - 1) & 0xffff); break;
    case 0x2b: setHL((getHL() - 1) & 0xffff); break;
    case 0x3b: cpu.SP = (cpu.SP - 1) & 0xffff; break;

    case 0x09: { const r = getHL() + getBC(); cpu.flags.CY = r > 0xffff; setHL(r & 0xffff); break; }
    case 0x19: { const r = getHL() + getDE(); cpu.flags.CY = r > 0xffff; setHL(r & 0xffff); break; }
    case 0x29: { const r = getHL() + getHL(); cpu.flags.CY = r > 0xffff; setHL(r & 0xffff); break; }
    case 0x39: { const r = getHL() + cpu.SP; cpu.flags.CY = r > 0xffff; setHL(r & 0xffff); break; }

    // INR r
    case 0x04: case 0x0c: case 0x14: case 0x1c: case 0x24: case 0x2c: case 0x34: case 0x3c: {
      const idx = (op >> 3) & 7;
      const old = getR(idx);
      const next = (old + 1) & 0xff;
      cpu.flags.AC = (old & 0x0f) === 0x0f;
      setSZP(next);
      if (!setR(idx, next)) return { cpu, halted: true, error: `ROM write at ${hex4(getHL())}H`, opcode: op };
      break;
    }
    // DCR r
    case 0x05: case 0x0d: case 0x15: case 0x1d: case 0x25: case 0x2d: case 0x35: case 0x3d: {
      const idx = (op >> 3) & 7;
      const old = getR(idx);
      const next = (old - 1) & 0xff;
      cpu.flags.AC = (old & 0x0f) === 0x00;
      setSZP(next);
      if (!setR(idx, next)) return { cpu, halted: true, error: `ROM write at ${hex4(getHL())}H`, opcode: op };
      break;
    }
    // MVI r, d8
    case 0x06: case 0x0e: case 0x16: case 0x1e: case 0x26: case 0x2e: case 0x36: case 0x3e: {
      const idx = (op >> 3) & 7;
      if (!setR(idx, fetch8())) return { cpu, halted: true, error: `ROM write at ${hex4(getHL())}H`, opcode: op };
      break;
    }

    // Rotate & special
    case 0x07: { const b7 = (cpu.A >> 7) & 1; cpu.A = ((cpu.A << 1) | b7) & 0xff; cpu.flags.CY = Boolean(b7); break; }
    case 0x0f: { const b0 = cpu.A & 1; cpu.A = ((cpu.A >> 1) | (b0 << 7)) & 0xff; cpu.flags.CY = Boolean(b0); break; }
    case 0x17: { const b7 = (cpu.A >> 7) & 1; cpu.A = ((cpu.A << 1) | (cpu.flags.CY ? 1 : 0)) & 0xff; cpu.flags.CY = Boolean(b7); break; }
    case 0x1f: { const b0 = cpu.A & 1; cpu.A = ((cpu.A >> 1) | ((cpu.flags.CY ? 1 : 0) << 7)) & 0xff; cpu.flags.CY = Boolean(b0); break; }
    case 0x27: {
      let adj = 0;
      if ((cpu.A & 0x0f) > 9 || cpu.flags.AC) adj += 0x06;
      if ((cpu.A >> 4) > 9 || cpu.flags.CY || ((cpu.A & 0x0f) > 9 && (cpu.A >> 4) >= 9)) {
        adj += 0x60;
        cpu.flags.CY = true;
      }
      const r = cpu.A + adj;
      cpu.A = r & 0xff;
      setSZP(cpu.A);
      break;
    }
    case 0x2f: cpu.A = (~cpu.A) & 0xff; break;
    case 0x37: cpu.flags.CY = true; break;
    case 0x3f: cpu.flags.CY = !cpu.flags.CY; break;

    // Immediate ALU
    case 0xc6: cpu.A = add8(cpu.A, fetch8(), 0); break;
    case 0xce: cpu.A = add8(cpu.A, fetch8(), cpu.flags.CY ? 1 : 0); break;
    case 0xd6: cpu.A = sub8(cpu.A, fetch8(), 0); break;
    case 0xde: cpu.A = sub8(cpu.A, fetch8(), cpu.flags.CY ? 1 : 0); break;
    case 0xe6: cpu.A &= fetch8(); cpu.flags.CY = false; cpu.flags.AC = true; setSZP(cpu.A); break;
    case 0xee: cpu.A ^= fetch8(); cpu.flags.CY = false; cpu.flags.AC = false; setSZP(cpu.A); break;
    case 0xf6: cpu.A |= fetch8(); cpu.flags.CY = false; cpu.flags.AC = false; setSZP(cpu.A); break;
    case 0xfe: sub8(cpu.A, fetch8(), 0); break;

    // Jumps
    case 0xc3: cpu.PC = fetch16(); break;
    case 0xc2: case 0xca: case 0xd2: case 0xda: case 0xe2: case 0xea: case 0xf2: case 0xfa: {
      const a = fetch16();
      if (condTrue((op >> 3) & 7)) cpu.PC = a;
      break;
    }

    // Calls
    case 0xcd: {
      const a = fetch16();
      if (!push16(cpu.PC)) return { cpu, halted: true, error: `Stack write to ROM at ${hex4(cpu.SP)}H`, opcode: op };
      cpu.PC = a;
      break;
    }
    case 0xc4: case 0xcc: case 0xd4: case 0xdc: case 0xe4: case 0xec: case 0xf4: case 0xfc: {
      const a = fetch16();
      if (condTrue((op >> 3) & 7)) {
        if (!push16(cpu.PC)) return { cpu, halted: true, error: `Stack write to ROM at ${hex4(cpu.SP)}H`, opcode: op };
        cpu.PC = a;
      }
      break;
    }

    // Returns
    case 0xc9: cpu.PC = pop16(); break;
    case 0xc0: case 0xc8: case 0xd0: case 0xd8: case 0xe0: case 0xe8: case 0xf0: case 0xf8: {
      if (condTrue((op >> 3) & 7)) cpu.PC = pop16();
      break;
    }

    // Stack
    case 0xc5: if (!push16(getBC())) return { cpu, halted: true, error: "Stack overflow into ROM", opcode: op }; break;
    case 0xd5: if (!push16(getDE())) return { cpu, halted: true, error: "Stack overflow into ROM", opcode: op }; break;
    case 0xe5: if (!push16(getHL())) return { cpu, halted: true, error: "Stack overflow into ROM", opcode: op }; break;
    case 0xf5: if (!push16((cpu.A << 8) | packFlags(cpu.flags))) return { cpu, halted: true, error: "Stack overflow into ROM", opcode: op }; break;

    case 0xc1: setBC(pop16()); break;
    case 0xd1: setDE(pop16()); break;
    case 0xe1: setHL(pop16()); break;
    case 0xf1: {
      const v = pop16();
      cpu.A = (v >> 8) & 0xff;
      cpu.flags = unpackFlags(v & 0xff);
      break;
    }

    // Misc
    case 0xeb: { const tH = cpu.H; const tL = cpu.L; cpu.H = cpu.D; cpu.L = cpu.E; cpu.D = tH; cpu.E = tL; break; }
    case 0xe9: cpu.PC = getHL(); break;
    case 0xf9: cpu.SP = getHL(); break;
    case 0xe3: {
      const lo = read8(cpu.SP);
      const hi = read8((cpu.SP + 1) & 0xffff);
      if (!write8(cpu.SP, cpu.L) || !write8((cpu.SP + 1) & 0xffff, cpu.H)) {
        return { cpu, halted: true, error: "XTHL write to ROM", opcode: op };
      }
      cpu.L = lo;
      cpu.H = hi;
      break;
    }
    case 0xd3: case 0xdb: fetch8(); break; // OUT / IN
    case 0xf3: case 0xfb: break; // DI / EI
    case 0xcf: // RST 1 (Monitor return on DYNA-85)
      cpu.halted = true;
      return { cpu, halted: true, error: null, opcode: op };

    default:
      return {
        cpu,
        halted: true,
        error: `Invalid/unimplemented opcode ${hex2(op)}H at ${hex4((cpu.PC - 1) & 0xffff)}H`,
        opcode: op,
      };
  }

  return { cpu, halted: false, error: null, opcode: op };
}

export function runProgram(cpuIn: Cpu8085State, startAddr: number, maxSteps = 5000): {
  cpu: Cpu8085State;
  ok: boolean;
  steps: number;
  error: string | null;
} {
  let cpu: Cpu8085State = { ...cpuIn, PC: startAddr & 0xffff, halted: false };
  let consecutiveNops = 0;

  for (let i = 0; i < maxSteps; i++) {
    const res = step8085(cpu);
    cpu = res.cpu;
    if (res.error) {
      return { cpu, ok: false, steps: i + 1, error: res.error };
    }
    if (res.halted) {
      return { cpu, ok: true, steps: i + 1, error: null };
    }
    if (res.opcode === 0x00) {
      consecutiveNops += 1;
      if (consecutiveNops >= 64) {
        return {
          cpu,
          ok: false,
          steps: i + 1,
          error: `No program or missing HLT (76H) at ${hex4(startAddr)}H (hit 64+ empty 00H NOP bytes).`,
        };
      }
    } else {
      consecutiveNops = 0;
    }
  }

  return {
    cpu,
    ok: false,
    steps: maxSteps,
    error: `Execution timeout (${maxSteps} steps) — check for an infinite loop or missing HLT (76H).`,
  };
}

export function loadPresetIntoKit(state: DynaKitState, preset: LabPreset): DynaKitState {
  const mem = new Uint8Array(state.cpu.mem);
  for (const row of preset.bytes) {
    const parts = row.hex.trim().split(/\s+/);
    parts.forEach((h, idx) => {
      mem[(row.addr + idx) & 0xffff] = parseInt(h, 16) & 0xff;
    });
  }
  if (preset.dataInit) {
    for (const d of preset.dataInit) {
      mem[d.addr & 0xffff] = d.value & 0xff;
    }
  }
  return {
    ...state,
    powered: true,
    mode: "FRIEND",
    display: [...FRIEND_DISPLAY],
    dpIndex: null,
    address: 0x0000,
    errorReason: null,
    statusText: `Loaded "${preset.title}" at ${hex4(preset.startAddr)}H. Press 8/GO → ${hex4(preset.startAddr)} → EXEC.`,
    cpu: { ...state.cpu, mem, halted: false },
  };
}

function showError(state: DynaKitState, key: DynaKeyId, reason: string): DynaKitState {
  return {
    ...state,
    mode: "ERROR",
    display: [...ERROR_DISPLAY],
    dpIndex: null,
    lastKey: key,
    errorReason: reason,
    statusText: `Error — ${reason}`,
  };
}

export function pressDynaKey(state: DynaKitState, key: DynaKeyId): DynaKitState {
  if (!state.powered) {
    return {
      ...state,
      lastKey: key,
      statusText: "SMPS Power is OFF. Flip the PESS TR-PSU-SMPS01 switch (or press P) to power on.",
    };
  }

  // RES always resets monitor to FrIEnd and clears address to 0000
  if (key === "RES") {
    return {
      ...state,
      mode: "FRIEND",
      display: [...FRIEND_DISPLAY],
      dpIndex: null,
      address: 0x0000,
      dataBuffer: 0x00,
      dataEdited: false,
      errorReason: null,
      lastKey: key,
      statusText: "Monitor Reset — FrIEnd. Address reset to 0000. Press 0/SET, 8/GO, 3/REG, or 2/STEP.",
      cpu: { ...state.cpu, halted: false },
    };
  }

  // From ERROR state, require RES to clear cleanly (authentic DYNA-85 behavior)
  if (state.mode === "ERROR") {
    return showError(state, key, "Kit is in Error state. Press RES (or R) to reset back to FrIEnd.");
  }

  // From FRIEND (ready prompt): only valid command keys accepted
  if (state.mode === "FRIEND") {
    if (key === "0") {
      // 0 / SET — starts cleanly at 0000 just like real hardware!
      const b = state.cpu.mem[0x0000] ?? 0;
      return {
        ...state,
        mode: "SET_ADDR",
        address: 0x0000,
        dataBuffer: b,
        dataEdited: false,
        display: makeDisplay("0000", hex2(b)),
        dpIndex: 3,
        errorReason: null,
        lastKey: key,
        statusText: "SET Mode (0000) — Type 4 hex digits for address (e.g. C000), then press INR to edit data.",
      };
    }
    if (key === "8") {
      // 8 / GO — starts cleanly at 0000
      return {
        ...state,
        mode: "GO_ADDR",
        address: 0x0000,
        display: makeDisplay("0000", "  "),
        dpIndex: 3,
        errorReason: null,
        lastKey: key,
        statusText: "GO Mode (0000) — Type starting address (e.g. C000), then press EXEC to run.",
      };
    }
    if (key === "3") {
      // 3 / REG
      return {
        ...state,
        mode: "REG_SELECT",
        display: makeDisplay("rEG ", "  "),
        dpIndex: 3,
        errorReason: null,
        lastKey: key,
        statusText: "REG Mode — Press A, B, C, D, E, 8(H), 9(L), F, or 4–7 (SP/PC) to inspect/edit a register.",
      };
    }
    if (key === "2") {
      // 2 / STEP — starts cleanly at 0000
      return {
        ...state,
        mode: "STEP_ADDR",
        address: 0x0000,
        display: makeDisplay("0000", "  "),
        dpIndex: 3,
        errorReason: null,
        lastKey: key,
        statusText: "STEP Mode (0000) — Enter start address (e.g. C000), then press INR/EXEC to single-step.",
      };
    }
    if (key === "B") {
      // B / SAVE to virtual cassette
      try {
        const slice = Array.from(state.cpu.mem.slice(0xc000, 0xc100));
        if (typeof window !== "undefined") {
          window.localStorage.setItem(CASSETTE_STORAGE_KEY, JSON.stringify(slice));
        }
        return {
          ...state,
          mode: "FRIEND",
          display: [...FRIEND_DISPLAY],
          dpIndex: null,
          lastKey: key,
          statusText: "SAVE complete — Saved RAM C000H–C0FFH to virtual cassette. Display: FrIEnd.",
        };
      } catch {
        return showError(state, key, "Virtual cassette SAVE failed (storage unavailable).");
      }
    }
    if (key === "A") {
      // A / LOAD from virtual cassette
      try {
        const raw = typeof window !== "undefined" ? window.localStorage.getItem(CASSETTE_STORAGE_KEY) : null;
        if (!raw) {
          return showError(state, key, "No cassette recording found. Save RAM first with B/SAVE.");
        }
        const arr = JSON.parse(raw) as number[];
        const mem = new Uint8Array(state.cpu.mem);
        arr.forEach((v, i) => {
          if (i < 256) mem[0xc000 + i] = v & 0xff;
        });
        return {
          ...state,
          mode: "FRIEND",
          display: [...FRIEND_DISPLAY],
          dpIndex: null,
          lastKey: key,
          cpu: { ...state.cpu, mem },
          statusText: "LOAD complete — Restored RAM C000H–C0FFH from virtual cassette. Display: FrIEnd.",
        };
      } catch {
        return showError(state, key, "Virtual cassette LOAD failed (corrupted data).");
      }
    }
    if (key === "VI") {
      return {
        ...state,
        mode: "FRIEND",
        display: [...FRIEND_DISPLAY],
        dpIndex: null,
        lastKey: key,
        statusText: "V.I (Vectored Interrupt RST 7.5) triggered — Monitor returned to FrIEnd.",
      };
    }
    return showError(
      state,
      key,
      `Key "${key}" is not a valid command at the FrIEnd prompt. Press RES, then 0/SET, 8/GO, 3/REG, or 2/STEP.`
    );
  }

  // SET_ADDR: typing 4-digit address (shifts right-to-left from 0000)
  if (state.mode === "SET_ADDR") {
    if (isHexKey(key)) {
      const nextAddr = ((state.address << 4) | parseInt(key, 16)) & 0xffff;
      const b = state.cpu.mem[nextAddr] ?? 0;
      return {
        ...state,
        address: nextAddr,
        dataBuffer: b,
        dataEdited: false,
        display: makeDisplay(hex4(nextAddr), hex2(b)),
        dpIndex: 3,
        lastKey: key,
        statusText: `SET Address: ${hex4(nextAddr)}H (current byte: ${hex2(b)}H). Press INR to edit data.`,
      };
    }
    if (key === "INR") {
      const b = state.cpu.mem[state.address] ?? 0;
      return {
        ...state,
        mode: "SET_DATA",
        dataBuffer: b,
        dataEdited: false,
        display: makeDisplay(hex4(state.address), hex2(b)),
        dpIndex: 5,
        lastKey: key,
        statusText: `Editing Data at ${hex4(state.address)}H (${hex2(b)}H). Type 2 hex digits, then INR to store & advance.`,
      };
    }
    return showError(
      state,
      key,
      `Key "${key}" invalid in SET Address mode. Enter hex 0–F or press INR to inspect/edit data.`
    );
  }

  // SET_DATA: editing byte at current address
  if (state.mode === "SET_DATA") {
    if (isHexKey(key)) {
      const nextByte = state.dataEdited
        ? ((state.dataBuffer << 4) | parseInt(key, 16)) & 0xff
        : parseInt(key, 16) & 0xff;
      return {
        ...state,
        dataBuffer: nextByte,
        dataEdited: true,
        display: makeDisplay(hex4(state.address), hex2(nextByte)),
        dpIndex: 5,
        lastKey: key,
        statusText: `Byte ${hex2(nextByte)}H staged for ${hex4(state.address)}H. Press INR to write & go to ${hex4((state.address + 1) & 0xffff)}H.`,
      };
    }
    if (key === "INR" || key === "DCR") {
      const mem = new Uint8Array(state.cpu.mem);
      if (state.dataEdited) {
        if (state.address <= ROM_END) {
          return showError(
            state,
            key,
            `Cannot write to Monitor ROM (${hex4(state.address)}H). User RAM starts at C000H. Press RES.`
          );
        }
        mem[state.address] = state.dataBuffer & 0xff;
      }
      const nextAddr = (key === "INR" ? state.address + 1 : state.address - 1) & 0xffff;
      const nextByte = mem[nextAddr] ?? 0;
      return {
        ...state,
        address: nextAddr,
        dataBuffer: nextByte,
        dataEdited: false,
        display: makeDisplay(hex4(nextAddr), hex2(nextByte)),
        dpIndex: 5,
        lastKey: key,
        cpu: { ...state.cpu, mem },
        statusText: `${state.dataEdited ? `Stored ${hex2(state.dataBuffer)}H at ${hex4(state.address)}H → ` : ""}Now at ${hex4(nextAddr)}H (${hex2(nextByte)}H).`,
      };
    }
    return showError(
      state,
      key,
      `Key "${key}" invalid in Data Entry mode. Type hex 0–F, press INR/DCR, or press RES when done.`
    );
  }

  // GO_ADDR: enter start address and press EXEC
  if (state.mode === "GO_ADDR") {
    if (isHexKey(key)) {
      const nextAddr = ((state.address << 4) | parseInt(key, 16)) & 0xffff;
      return {
        ...state,
        address: nextAddr,
        display: makeDisplay(hex4(nextAddr), "  "),
        dpIndex: 3,
        lastKey: key,
        statusText: `GO Address: ${hex4(nextAddr)}H. Press EXEC (or X / Enter) to execute.`,
      };
    }
    if (key === "EXEC") {
      const result = runProgram(state.cpu, state.address);
      if (!result.ok) {
        return {
          ...showError(state, key, result.error ?? "Program execution error."),
          cpu: result.cpu,
        };
      }
      return {
        ...state,
        mode: "FRIEND",
        display: [...FRIEND_DISPLAY],
        dpIndex: null,
        errorReason: null,
        lastKey: key,
        cpu: result.cpu,
        statusText: `Program halted cleanly in ${result.steps} steps — FrIEnd! Check Registers or RAM.`,
      };
    }
    return showError(
      state,
      key,
      `Key "${key}" invalid in GO mode. Type start address (0–F) and press EXEC.`
    );
  }

  // REG_SELECT: pick register
  if (state.mode === "REG_SELECT") {
    const regMap: Record<string, number> = {
      A: 0, B: 1, C: 2, D: 3, E: 4, "8": 5, "9": 6, F: 7, "4": 8, "5": 9, "6": 10, "7": 11,
    };
    const idx = regMap[key];
    if (idx !== undefined) {
      const name = REG_ORDER[idx] ?? "A";
      const val = getRegValue(state.cpu, name);
      return {
        ...state,
        mode: "REG_DATA",
        regCursor: idx,
        dataBuffer: val,
        dataEdited: false,
        display: makeDisplay(name.padEnd(4, " "), hex2(val)),
        dpIndex: 5,
        lastKey: key,
        statusText: `Register ${name} = ${hex2(val)}H. Type hex to modify, INR/DCR for next/prev register, or RES.`,
      };
    }
    return showError(
      state,
      key,
      `Key "${key}" is not a register selector. Press A–F, 8(H), 9(L), or 4–7 (SP/PC).`
    );
  }

  // REG_DATA: view/edit register
  if (state.mode === "REG_DATA") {
    const name = REG_ORDER[state.regCursor] ?? "A";
    if (isHexKey(key)) {
      const nextVal = state.dataEdited
        ? ((state.dataBuffer << 4) | parseInt(key, 16)) & 0xff
        : parseInt(key, 16) & 0xff;
      return {
        ...state,
        dataBuffer: nextVal,
        dataEdited: true,
        display: makeDisplay(name.padEnd(4, " "), hex2(nextVal)),
        dpIndex: 5,
        lastKey: key,
        statusText: `Register ${name} staged as ${hex2(nextVal)}H. Press INR/DCR to commit & step.`,
      };
    }
    if (key === "INR" || key === "DCR") {
      const cpu = state.dataEdited ? setRegValue(state.cpu, name, state.dataBuffer) : state.cpu;
      const nextCursor = (state.regCursor + (key === "INR" ? 1 : -1) + REG_ORDER.length) % REG_ORDER.length;
      const nextName = REG_ORDER[nextCursor] ?? "A";
      const nextVal = getRegValue(cpu, nextName);
      return {
        ...state,
        regCursor: nextCursor,
        dataBuffer: nextVal,
        dataEdited: false,
        display: makeDisplay(nextName.padEnd(4, " "), hex2(nextVal)),
        dpIndex: 5,
        lastKey: key,
        cpu,
        statusText: `Register ${nextName} = ${hex2(nextVal)}H.`,
      };
    }
    return showError(state, key, `Key "${key}" invalid in REG mode. Use 0–F, INR, DCR, or RES.`);
  }

  // STEP_ADDR
  if (state.mode === "STEP_ADDR") {
    if (isHexKey(key)) {
      const nextAddr = ((state.address << 4) | parseInt(key, 16)) & 0xffff;
      return {
        ...state,
        address: nextAddr,
        display: makeDisplay(hex4(nextAddr), hex2(state.cpu.mem[nextAddr] ?? 0)),
        dpIndex: 3,
        lastKey: key,
        statusText: `STEP Address: ${hex4(nextAddr)}H. Press INR or EXEC to execute one instruction.`,
      };
    }
    if (key === "INR" || key === "EXEC") {
      const seeded: Cpu8085State = { ...state.cpu, PC: state.address, halted: false };
      const res = step8085(seeded);
      if (res.error) {
        return { ...showError(state, key, res.error), cpu: res.cpu };
      }
      if (res.halted) {
        return {
          ...state,
          mode: "FRIEND",
          display: [...FRIEND_DISPLAY],
          dpIndex: null,
          lastKey: key,
          cpu: res.cpu,
          statusText: "Single-step hit HLT — Program complete (FrIEnd).",
        };
      }
      const nextOp = res.cpu.mem[res.cpu.PC] ?? 0;
      return {
        ...state,
        mode: "STEP_RUN",
        address: res.cpu.PC,
        display: makeDisplay(hex4(res.cpu.PC), hex2(nextOp)),
        dpIndex: 5,
        lastKey: key,
        cpu: res.cpu,
        statusText: `Stepped opcode ${hex2(res.opcode)}H → Next PC = ${hex4(res.cpu.PC)}H (${hex2(nextOp)}H). Press INR/EXEC for next step.`,
      };
    }
    return showError(state, key, `Key "${key}" invalid in STEP mode. Enter address 0–F, then INR or EXEC.`);
  }

  // STEP_RUN
  if (state.mode === "STEP_RUN") {
    if (key === "INR" || key === "EXEC") {
      const res = step8085(state.cpu);
      if (res.error) {
        return { ...showError(state, key, res.error), cpu: res.cpu };
      }
      if (res.halted) {
        return {
          ...state,
          mode: "FRIEND",
          display: [...FRIEND_DISPLAY],
          dpIndex: null,
          lastKey: key,
          cpu: res.cpu,
          statusText: "Single-step hit HLT — Program complete (FrIEnd).",
        };
      }
      const nextOp = res.cpu.mem[res.cpu.PC] ?? 0;
      return {
        ...state,
        address: res.cpu.PC,
        display: makeDisplay(hex4(res.cpu.PC), hex2(nextOp)),
        dpIndex: 5,
        lastKey: key,
        cpu: res.cpu,
        statusText: `Stepped opcode ${hex2(res.opcode)}H → Next PC = ${hex4(res.cpu.PC)}H (${hex2(nextOp)}H).`,
      };
    }
    return showError(state, key, `Press INR or EXEC to step next instruction, or RES to exit STEP mode.`);
  }

  return state;
}

export interface KeyCoachPrediction {
  title: string;
  shortcut: string;
  willError: boolean;
  nowEffect: string;
  generalRole: string;
  example: string;
}

const KEY_BASE_INFO: Record<DynaKeyId, { title: string; shortcut: string; role: string; example: string }> = {
  RES: {
    title: "RES (System Reset)",
    shortcut: "R or Esc",
    role: "Resets the 8085 monitor, clears any Error state, resets the address cursor to 0000, and displays FrIEnd.",
    example: "Always press RES first before starting a new command (SET, GO, REG, or STEP).",
  },
  VI: {
    title: "V.I (Vectored Interrupt)",
    shortcut: "V",
    role: "Triggers the hardware RST 7.5 vectored interrupt on the 8085A CPU.",
    example: "Used in interrupt lab experiments or to return control to the monitor.",
  },
  DCR: {
    title: "DCR (Decrement)",
    shortcut: "J, -, or Backspace",
    role: "Stores the edited byte/register and steps backward to the previous memory address or register.",
    example: "In SET Data mode at C001H, pressing DCR saves and steps back to C000H.",
  },
  EXEC: {
    title: "EXEC (Execute)",
    shortcut: "X or Enter",
    role: "Runs the 8085 program from the address entered in GO mode (or executes 1 instruction in STEP mode).",
    example: "RES → 8/GO → C 0 0 0 → EXEC. Shows FrIEnd on clean HLT, or Error on fault.",
  },
  INR: {
    title: "INR (Increment / Next)",
    shortcut: "I or +",
    role: "Locks in the 4-digit address in SET mode, or writes the current byte and advances to address + 1.",
    example: "RES → 0/SET → C000 → INR → 3E → INR stores 3EH at C000H and moves to C001H.",
  },
  "0": {
    title: "0 / SET (Examine & Modify RAM)",
    shortcut: "0 or S",
    role: "At FrIEnd: enters SET Memory mode starting at 0000. During entry: inputs hex digit 0.",
    example: "Press S (or 0) at FrIEnd → display shows 0000 → type C000 → press INR.",
  },
  "1": {
    title: "1 / CODE",
    shortcut: "1",
    role: "Inputs hex digit 1 when entering an address or data byte.",
    example: "Used for opcodes like 11 (LXI D) or 19 (DAD D).",
  },
  "2": {
    title: "2 / STEP (Single-Step Debug)",
    shortcut: "2 or T",
    role: "At FrIEnd: enters Single-Step mode starting at 0000. During entry: inputs hex digit 2.",
    example: "RES → 2/STEP → C000 → press INR repeatedly to trace one opcode at a time.",
  },
  "3": {
    title: "3 / REG (Examine Registers)",
    shortcut: "3 or N",
    role: "At FrIEnd: opens Register Inspector (A, B, C, D, E, H, L, F, SP, PC). During entry: inputs hex digit 3.",
    example: "RES → 3/REG → A shows Accumulator A; press INR to cycle B, C, D, E, H, L.",
  },
  "4": {
    title: "4 / SPH",
    shortcut: "4",
    role: "Inputs hex digit 4, or selects Stack Pointer High (SPH) in REG mode.",
    example: "RES → 3/REG → 4 inspects SPH.",
  },
  "5": {
    title: "5 / SPL",
    shortcut: "5",
    role: "Inputs hex digit 5, or selects Stack Pointer Low (SPL) in REG mode.",
    example: "RES → 3/REG → 5 inspects SPL.",
  },
  "6": {
    title: "6 / PCH",
    shortcut: "6",
    role: "Inputs hex digit 6, or selects Program Counter High (PCH) in REG mode.",
    example: "RES → 3/REG → 6 inspects PCH.",
  },
  "7": {
    title: "7 / PCL",
    shortcut: "7",
    role: "Inputs hex digit 7, or selects Program Counter Low (PCL) in REG mode.",
    example: "Used in opcode 76 (HLT) or 7E (MOV A, M).",
  },
  "8": {
    title: "8 / GO / H",
    shortcut: "8 or G",
    role: "At FrIEnd: enters GO Execute mode starting at 0000. In REG: selects H. During entry: inputs hex digit 8.",
    example: "RES → 8/GO → C000 → EXEC runs your program.",
  },
  "9": {
    title: "9 / L",
    shortcut: "9",
    role: "Inputs hex digit 9, or selects Register L in REG mode.",
    example: "RES → 3/REG → 9 inspects Register L.",
  },
  A: {
    title: "A / LOAD",
    shortcut: "A or L",
    role: "At FrIEnd: loads RAM C000H–C0FFH from virtual cassette. In REG: selects Accumulator A. Otherwise hex A.",
    example: "RES → 3/REG → A checks your final Accumulator result.",
  },
  B: {
    title: "B / SAVE",
    shortcut: "B or W",
    role: "At FrIEnd: saves RAM C000H–C0FFH to virtual cassette. In REG: selects Register B. Otherwise hex B.",
    example: "RES → B/SAVE backs up your typed opcodes.",
  },
  C: {
    title: "C / U1",
    shortcut: "C",
    role: "Inputs hex digit C (user RAM starts at C000H), or selects Register C in REG mode.",
    example: "Start typing C 0 0 0 in SET or GO mode to target user RAM.",
  },
  D: {
    title: "D / U2",
    shortcut: "D",
    role: "Inputs hex digit D, or selects Register D in REG mode.",
    example: "Used in opcodes like D2 (JNC) or DCR C (0D).",
  },
  E: {
    title: "E / U3",
    shortcut: "E",
    role: "Inputs hex digit E, or selects Register E in REG mode.",
    example: "Used in opcodes like 3E (MVI A) or 7E (MOV A, M).",
  },
  F: {
    title: "F / U4",
    shortcut: "F",
    role: "Inputs hex digit F, or selects Flags register (F) in REG mode.",
    example: "RES → 3/REG → F shows the packed 8085 Flag byte (S Z AC P CY).",
  },
};

export function predictKeyOutcome(state: DynaKitState, key: DynaKeyId): KeyCoachPrediction {
  const base = KEY_BASE_INFO[key];
  if (!state.powered) {
    return {
      title: base.title,
      shortcut: base.shortcut,
      willError: false,
      nowEffect: "Nothing yet — the PESS SMPS power switch is OFF. Flip Power ON (or press P) first.",
      generalRole: base.role,
      example: base.example,
    };
  }
  const simulated = pressDynaKey(state, key);
  const willError = simulated.mode === "ERROR";
  return {
    title: base.title,
    shortcut: base.shortcut,
    willError,
    nowEffect: simulated.statusText,
    generalRole: base.role,
    example: base.example,
  };
}
