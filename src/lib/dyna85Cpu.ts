export interface Dyna85Flags {
  S: boolean;
  Z: boolean;
  AC: boolean;
  P: boolean;
  CY: boolean;
}

export interface Dyna85CpuState {
  A: number;
  B: number;
  C: number;
  D: number;
  E: number;
  H: number;
  L: number;
  SP: number;
  PC: number;
  flags: Dyna85Flags;
  halted: boolean;
  ie: boolean;
  cycles: number;
  mem: Uint8Array;
}

export interface Dyna85Sample {
  id: string;
  title: string;
  startAddr: number;
  description: string;
  bytes: Record<number, number>;
  howToVerify: string;
}

export function hex2(n: number): string {
  return (n & 0xff).toString(16).toUpperCase().padStart(2, "0");
}

export function hex4(n: number): string {
  return (n & 0xffff).toString(16).toUpperCase().padStart(4, "0");
}

function parityEven(val: number): boolean {
  let v = val & 0xff;
  let ones = 0;
  while (v > 0) {
    ones += v & 1;
    v >>= 1;
  }
  return ones % 2 === 0;
}

export function packFlags(f: Dyna85Flags): number {
  return (
    (f.S ? 0x80 : 0) |
    (f.Z ? 0x40 : 0) |
    (f.AC ? 0x10 : 0) |
    (f.P ? 0x04 : 0) |
    (f.CY ? 0x01 : 0)
  );
}

export function unpackFlags(byte: number): Dyna85Flags {
  return {
    S: (byte & 0x80) !== 0,
    Z: (byte & 0x40) !== 0,
    AC: (byte & 0x10) !== 0,
    P: (byte & 0x04) !== 0,
    CY: (byte & 0x01) !== 0,
  };
}

export function createInitialCpu(): Dyna85CpuState {
  const mem = new Uint8Array(65536);
  // Preload a tiny default 8-bit addition demo at C000H so students can inspect immediately
  const demo = DYNA85_SAMPLES[0];
  if (demo) {
    for (const [addrStr, val] of Object.entries(demo.bytes)) {
      mem[Number(addrStr) & 0xffff] = val & 0xff;
    }
  }
  return {
    A: 0x00,
    B: 0x00,
    C: 0x00,
    D: 0x00,
    E: 0x00,
    H: 0x00,
    L: 0x00,
    SP: 0xdff0,
    PC: 0xc000,
    flags: { S: false, Z: false, AC: false, P: false, CY: false },
    halted: false,
    ie: false,
    cycles: 0,
    mem,
  };
}

export function cloneCpu(s: Dyna85CpuState): Dyna85CpuState {
  return {
    ...s,
    flags: { ...s.flags },
    mem: new Uint8Array(s.mem),
  };
}

function read8(s: Dyna85CpuState, addr: number): number {
  return s.mem[addr & 0xffff] ?? 0;
}

function write8(s: Dyna85CpuState, addr: number, val: number): void {
  const a = addr & 0xffff;
  if (a < 0x2000) return; // Protect DYNA-85 Monitor EPROM (0000H-1FFFH)
  s.mem[a] = val & 0xff;
}

function read16(s: Dyna85CpuState, addr: number): number {
  const lo = read8(s, addr);
  const hi = read8(s, addr + 1);
  return ((hi << 8) | lo) & 0xffff;
}

function getReg(s: Dyna85CpuState, code: number): number {
  switch (code & 7) {
    case 0: return s.B;
    case 1: return s.C;
    case 2: return s.D;
    case 3: return s.E;
    case 4: return s.H;
    case 5: return s.L;
    case 6: return read8(s, (s.H << 8) | s.L);
    default: return s.A;
  }
}

function setReg(s: Dyna85CpuState, code: number, val: number): void {
  const v = val & 0xff;
  switch (code & 7) {
    case 0: s.B = v; break;
    case 1: s.C = v; break;
    case 2: s.D = v; break;
    case 3: s.E = v; break;
    case 4: s.H = v; break;
    case 5: s.L = v; break;
    case 6: write8(s, (s.H << 8) | s.L, v); break;
    default: s.A = v; break;
  }
}

function getRP(s: Dyna85CpuState, rp: number): number {
  switch (rp & 3) {
    case 0: return (s.B << 8) | s.C;
    case 1: return (s.D << 8) | s.E;
    case 2: return (s.H << 8) | s.L;
    default: return s.SP;
  }
}

function setRP(s: Dyna85CpuState, rp: number, val: number): void {
  const v = val & 0xffff;
  switch (rp & 3) {
    case 0: s.B = (v >> 8) & 0xff; s.C = v & 0xff; break;
    case 1: s.D = (v >> 8) & 0xff; s.E = v & 0xff; break;
    case 2: s.H = (v >> 8) & 0xff; s.L = v & 0xff; break;
    default: s.SP = v; break;
  }
}

function setSZP(f: Dyna85Flags, val: number): void {
  const v = val & 0xff;
  f.S = (v & 0x80) !== 0;
  f.Z = v === 0;
  f.P = parityEven(v);
}

function addToA(s: Dyna85CpuState, val: number, carry: number): void {
  const res = s.A + val + carry;
  s.flags.AC = ((s.A & 0x0f) + (val & 0x0f) + carry) > 0x0f;
  s.flags.CY = res > 0xff;
  s.A = res & 0xff;
  setSZP(s.flags, s.A);
}

function subFromA(s: Dyna85CpuState, val: number, borrow: number, store: boolean): void {
  const res = s.A - val - borrow;
  s.flags.AC = (s.A & 0x0f) >= ((val & 0x0f) + borrow);
  s.flags.CY = res < 0;
  const r8 = res & 0xff;
  if (store) s.A = r8;
  setSZP(s.flags, r8);
}

function checkCond(f: Dyna85Flags, cc: number): boolean {
  switch (cc & 7) {
    case 0: return !f.Z; // NZ
    case 1: return f.Z;  // Z
    case 2: return !f.CY; // NC
    case 3: return f.CY;  // C
    case 4: return !f.P; // PO
    case 5: return f.P;  // PE
    case 6: return !f.S; // P
    default: return f.S; // M
  }
}

function push16(s: Dyna85CpuState, val: number): void {
  s.SP = (s.SP - 1) & 0xffff;
  write8(s, s.SP, (val >> 8) & 0xff);
  s.SP = (s.SP - 1) & 0xffff;
  write8(s, s.SP, val & 0xff);
}

function pop16(s: Dyna85CpuState): number {
  const lo = read8(s, s.SP);
  s.SP = (s.SP + 1) & 0xffff;
  const hi = read8(s, s.SP);
  s.SP = (s.SP + 1) & 0xffff;
  return ((hi << 8) | lo) & 0xffff;
}

export function step8085(prev: Dyna85CpuState): Dyna85CpuState {
  const s = cloneCpu(prev);
  if (s.halted) return s;

  const op = read8(s, s.PC);
  s.PC = (s.PC + 1) & 0xffff;
  s.cycles += 1;

  // HLT or DYNA-85 Monitor Return (RST 1 = CFH, RST 5 = EFH)
  if (op === 0x76 || op === 0xcf || op === 0xef) {
    s.halted = true;
    return s;
  }

  // MOV r1, r2 (0x40 - 0x7F excluding 0x76)
  if (op >= 0x40 && op <= 0x7f) {
    const dst = (op >> 3) & 7;
    const src = op & 7;
    setReg(s, dst, getReg(s, src));
    return s;
  }

  // ALU register ops (0x80 - 0xBF)
  if (op >= 0x80 && op <= 0xbf) {
    const val = getReg(s, op & 7);
    const kind = (op >> 3) & 7;
    if (kind === 0) addToA(s, val, 0);
    else if (kind === 1) addToA(s, val, s.flags.CY ? 1 : 0);
    else if (kind === 2) subFromA(s, val, 0, true);
    else if (kind === 3) subFromA(s, val, s.flags.CY ? 1 : 0, true);
    else if (kind === 4) { s.A = (s.A & val) & 0xff; s.flags.CY = false; s.flags.AC = true; setSZP(s.flags, s.A); }
    else if (kind === 5) { s.A = (s.A ^ val) & 0xff; s.flags.CY = false; s.flags.AC = false; setSZP(s.flags, s.A); }
    else if (kind === 6) { s.A = (s.A | val) & 0xff; s.flags.CY = false; s.flags.AC = false; setSZP(s.flags, s.A); }
    else subFromA(s, val, 0, false); // CMP
    return s;
  }

  // MVI r, d8
  if ((op & 0xc7) === 0x06) {
    const d8 = read8(s, s.PC);
    s.PC = (s.PC + 1) & 0xffff;
    setReg(s, (op >> 3) & 7, d8);
    return s;
  }

  // INR r
  if ((op & 0xc7) === 0x04) {
    const r = (op >> 3) & 7;
    const old = getReg(s, r);
    const res = (old + 1) & 0xff;
    s.flags.AC = (old & 0x0f) === 0x0f;
    setSZP(s.flags, res);
    setReg(s, r, res);
    return s;
  }

  // DCR r
  if ((op & 0xc7) === 0x05) {
    const r = (op >> 3) & 7;
    const old = getReg(s, r);
    const res = (old - 1) & 0xff;
    s.flags.AC = (old & 0x0f) !== 0x00;
    setSZP(s.flags, res);
    setReg(s, r, res);
    return s;
  }

  // LXI rp, d16
  if ((op & 0xcf) === 0x01) {
    const d16 = read16(s, s.PC);
    s.PC = (s.PC + 2) & 0xffff;
    setRP(s, (op >> 4) & 3, d16);
    return s;
  }

  // INX rp
  if ((op & 0xcf) === 0x03) {
    const rp = (op >> 4) & 3;
    setRP(s, rp, (getRP(s, rp) + 1) & 0xffff);
    return s;
  }

  // DCX rp
  if ((op & 0xcf) === 0x0b) {
    const rp = (op >> 4) & 3;
    setRP(s, rp, (getRP(s, rp) - 1) & 0xffff);
    return s;
  }

  // DAD rp
  if ((op & 0xcf) === 0x09) {
    const hl = (s.H << 8) | s.L;
    const val = getRP(s, (op >> 4) & 3);
    const sum = hl + val;
    s.flags.CY = sum > 0xffff;
    s.H = (sum >> 8) & 0xff;
    s.L = sum & 0xff;
    return s;
  }

  // Conditional JMP / CALL / RET
  if ((op & 0xc7) === 0xc2) {
    const addr = read16(s, s.PC);
    s.PC = (s.PC + 2) & 0xffff;
    if (checkCond(s.flags, (op >> 3) & 7)) s.PC = addr;
    return s;
  }
  if ((op & 0xc7) === 0xc4) {
    const addr = read16(s, s.PC);
    s.PC = (s.PC + 2) & 0xffff;
    if (checkCond(s.flags, (op >> 3) & 7)) {
      push16(s, s.PC);
      s.PC = addr;
    }
    return s;
  }
  if ((op & 0xc7) === 0xc0) {
    if (checkCond(s.flags, (op >> 3) & 7)) s.PC = pop16(s);
    return s;
  }

  // PUSH / POP
  if ((op & 0xcf) === 0xc5) {
    const rp = (op >> 4) & 3;
    const val = rp === 3 ? ((s.A << 8) | packFlags(s.flags)) : getRP(s, rp);
    push16(s, val);
    return s;
  }
  if ((op & 0xcf) === 0xc1) {
    const rp = (op >> 4) & 3;
    const val = pop16(s);
    if (rp === 3) {
      s.A = (val >> 8) & 0xff;
      s.flags = unpackFlags(val & 0xff);
    } else {
      setRP(s, rp, val);
    }
    return s;
  }

  switch (op) {
    case 0x00: break; // NOP
    case 0x02: write8(s, (s.B << 8) | s.C, s.A); break; // STAX B
    case 0x0a: s.A = read8(s, (s.B << 8) | s.C); break; // LDAX B
    case 0x12: write8(s, (s.D << 8) | s.E, s.A); break; // STAX D
    case 0x1a: s.A = read8(s, (s.D << 8) | s.E); break; // LDAX D
    case 0x22: { const a = read16(s, s.PC); s.PC = (s.PC + 2) & 0xffff; write8(s, a, s.L); write8(s, a + 1, s.H); break; } // SHLD
    case 0x2a: { const a = read16(s, s.PC); s.PC = (s.PC + 2) & 0xffff; s.L = read8(s, a); s.H = read8(s, a + 1); break; } // LHLD
    case 0x32: { const a = read16(s, s.PC); s.PC = (s.PC + 2) & 0xffff; write8(s, a, s.A); break; } // STA
    case 0x3a: { const a = read16(s, s.PC); s.PC = (s.PC + 2) & 0xffff; s.A = read8(s, a); break; } // LDA
    case 0x07: { const b7 = (s.A >> 7) & 1; s.A = ((s.A << 1) | b7) & 0xff; s.flags.CY = b7 === 1; break; } // RLC
    case 0x0f: { const b0 = s.A & 1; s.A = ((s.A >> 1) | (b0 << 7)) & 0xff; s.flags.CY = b0 === 1; break; } // RRC
    case 0x17: { const b7 = (s.A >> 7) & 1; s.A = ((s.A << 1) | (s.flags.CY ? 1 : 0)) & 0xff; s.flags.CY = b7 === 1; break; } // RAL
    case 0x1f: { const b0 = s.A & 1; s.A = ((s.A >> 1) | (s.flags.CY ? 0x80 : 0)) & 0xff; s.flags.CY = b0 === 1; break; } // RAR
    case 0x27: { // DAA
      let adj = 0;
      let cy = s.flags.CY;
      if ((s.A & 0x0f) > 9 || s.flags.AC) adj += 0x06;
      if (((s.A + adj) >> 4) > 9 || s.flags.CY) { adj += 0x60; cy = true; }
      s.flags.AC = ((s.A & 0x0f) + (adj & 0x0f)) > 0x0f;
      s.A = (s.A + adj) & 0xff;
      s.flags.CY = cy;
      setSZP(s.flags, s.A);
      break;
    }
    case 0x2f: s.A = (~s.A) & 0xff; break; // CMA
    case 0x37: s.flags.CY = true; break; // STC
    case 0x3f: s.flags.CY = !s.flags.CY; break; // CMC
    case 0xc3: { const a = read16(s, s.PC); s.PC = a; break; } // JMP
    case 0xcd: { const a = read16(s, s.PC); s.PC = (s.PC + 2) & 0xffff; push16(s, s.PC); s.PC = a; break; } // CALL
    case 0xc9: s.PC = pop16(s); break; // RET
    case 0xc6: { const d = read8(s, s.PC); s.PC = (s.PC + 1) & 0xffff; addToA(s, d, 0); break; } // ADI
    case 0xce: { const d = read8(s, s.PC); s.PC = (s.PC + 1) & 0xffff; addToA(s, d, s.flags.CY ? 1 : 0); break; } // ACI
    case 0xd6: { const d = read8(s, s.PC); s.PC = (s.PC + 1) & 0xffff; subFromA(s, d, 0, true); break; } // SUI
    case 0xde: { const d = read8(s, s.PC); s.PC = (s.PC + 1) & 0xffff; subFromA(s, d, s.flags.CY ? 1 : 0, true); break; } // SBI
    case 0xe6: { const d = read8(s, s.PC); s.PC = (s.PC + 1) & 0xffff; s.A = (s.A & d) & 0xff; s.flags.CY = false; s.flags.AC = true; setSZP(s.flags, s.A); break; } // ANI
    case 0xee: { const d = read8(s, s.PC); s.PC = (s.PC + 1) & 0xffff; s.A = (s.A ^ d) & 0xff; s.flags.CY = false; s.flags.AC = false; setSZP(s.flags, s.A); break; } // XRI
    case 0xf6: { const d = read8(s, s.PC); s.PC = (s.PC + 1) & 0xffff; s.A = (s.A | d) & 0xff; s.flags.CY = false; s.flags.AC = false; setSZP(s.flags, s.A); break; } // ORI
    case 0xfe: { const d = read8(s, s.PC); s.PC = (s.PC + 1) & 0xffff; subFromA(s, d, 0, false); break; } // CPI
    case 0xeb: { const tH = s.H; const tL = s.L; s.H = s.D; s.L = s.E; s.D = tH; s.E = tL; break; } // XCHG
    case 0xe3: { const lo = read8(s, s.SP); const hi = read8(s, s.SP + 1); write8(s, s.SP, s.L); write8(s, s.SP + 1, s.H); s.L = lo; s.H = hi; break; } // XTHL
    case 0xe9: s.PC = (s.H << 8) | s.L; break; // PCHL
    case 0xf9: s.SP = (s.H << 8) | s.L; break; // SPHL
    case 0xf3: s.ie = false; break; // DI
    case 0xfb: s.ie = true; break; // EI
    case 0xd3: case 0xdb: s.PC = (s.PC + 1) & 0xffff; break; // OUT / IN port
    default: break;
  }

  return s;
}

export function run8085(startState: Dyna85CpuState, startPC: number, maxSteps = 10000): { state: Dyna85CpuState; steps: number; timedOut: boolean } {
  let s = cloneCpu(startState);
  s.PC = startPC & 0xffff;
  s.halted = false;
  let steps = 0;
  while (!s.halted && steps < maxSteps) {
    s = step8085(s);
    steps += 1;
  }
  return { state: s, steps, timedOut: !s.halted && steps >= maxSteps };
}

const REG_NAMES = ["B", "C", "D", "E", "H", "L", "M", "A"] as const;
const RP_NAMES = ["B", "D", "H", "SP"] as const;
const CC_NAMES = ["NZ", "Z", "NC", "C", "PO", "PE", "P", "M"] as const;

export function disassembleAt(mem: Uint8Array, addr: number): { text: string; length: number } {
  const op = mem[addr & 0xffff] ?? 0;
  const b1 = mem[(addr + 1) & 0xffff] ?? 0;
  const b2 = mem[(addr + 2) & 0xffff] ?? 0;
  const d16 = hex4((b2 << 8) | b1);
  const d8 = hex2(b1);

  if (op === 0x76) return { text: "HLT", length: 1 };
  if (op === 0x00) return { text: "NOP", length: 1 };
  if (op === 0xcf) return { text: "RST 1 (Monitor)", length: 1 };
  if (op === 0xef) return { text: "RST 5 (Monitor)", length: 1 };
  if (op >= 0x40 && op <= 0x7f) return { text: `MOV ${REG_NAMES[(op >> 3) & 7]}, ${REG_NAMES[op & 7]}`, length: 1 };
  if (op >= 0x80 && op <= 0xbf) {
    const mn = ["ADD", "ADC", "SUB", "SBB", "ANA", "XRA", "ORA", "CMP"][(op >> 3) & 7] ?? "ALU";
    return { text: `${mn} ${REG_NAMES[op & 7]}`, length: 1 };
  }
  if ((op & 0xc7) === 0x06) return { text: `MVI ${REG_NAMES[(op >> 3) & 7]}, ${d8}H`, length: 2 };
  if ((op & 0xc7) === 0x04) return { text: `INR ${REG_NAMES[(op >> 3) & 7]}`, length: 1 };
  if ((op & 0xc7) === 0x05) return { text: `DCR ${REG_NAMES[(op >> 3) & 7]}`, length: 1 };
  if ((op & 0xcf) === 0x01) return { text: `LXI ${RP_NAMES[(op >> 4) & 3]}, ${d16}H`, length: 3 };
  if ((op & 0xcf) === 0x03) return { text: `INX ${RP_NAMES[(op >> 4) & 3]}`, length: 1 };
  if ((op & 0xcf) === 0x0b) return { text: `DCX ${RP_NAMES[(op >> 4) & 3]}`, length: 1 };
  if ((op & 0xcf) === 0x09) return { text: `DAD ${RP_NAMES[(op >> 4) & 3]}`, length: 1 };
  if ((op & 0xc7) === 0xc2) return { text: `J${CC_NAMES[(op >> 3) & 7]} ${d16}H`, length: 3 };
  if ((op & 0xc7) === 0xc4) return { text: `C${CC_NAMES[(op >> 3) & 7]} ${d16}H`, length: 3 };
  if ((op & 0xc7) === 0xc0) return { text: `R${CC_NAMES[(op >> 3) & 7]}`, length: 1 };

  switch (op) {
    case 0x3a: return { text: `LDA ${d16}H`, length: 3 };
    case 0x32: return { text: `STA ${d16}H`, length: 3 };
    case 0x2a: return { text: `LHLD ${d16}H`, length: 3 };
    case 0x22: return { text: `SHLD ${d16}H`, length: 3 };
    case 0x02: return { text: "STAX B", length: 1 };
    case 0x0a: return { text: "LDAX B", length: 1 };
    case 0x12: return { text: "STAX D", length: 1 };
    case 0x1a: return { text: "LDAX D", length: 1 };
    case 0xc3: return { text: `JMP ${d16}H`, length: 3 };
    case 0xcd: return { text: `CALL ${d16}H`, length: 3 };
    case 0xc9: return { text: "RET", length: 1 };
    case 0xc6: return { text: `ADI ${d8}H`, length: 2 };
    case 0xd6: return { text: `SUI ${d8}H`, length: 2 };
    case 0xfe: return { text: `CPI ${d8}H`, length: 2 };
    case 0xeb: return { text: "XCHG", length: 1 };
    case 0x27: return { text: "DAA", length: 1 };
    case 0x2f: return { text: "CMA", length: 1 };
    case 0x07: return { text: "RLC", length: 1 };
    case 0x0f: return { text: "RRC", length: 1 };
    default: return { text: `DB ${hex2(op)}H`, length: 1 };
  }
}

export const DYNA85_SAMPLES: Dyna85Sample[] = [
  {
    id: "add-8bit",
    title: "8-Bit Addition (C000H)",
    startAddr: 0xc000,
    description: "Adds [C100H] (25H) + [C101H] (14H) and stores sum (39H) at [C102H].",
    bytes: {
      0xc000: 0x3a, 0xc001: 0x00, 0xc002: 0xc1, // LDA C100H
      0xc003: 0x47,                             // MOV B, A
      0xc004: 0x3a, 0xc005: 0x01, 0xc006: 0xc1, // LDA C101H
      0xc007: 0x80,                             // ADD B
      0xc008: 0x32, 0xc009: 0x02, 0xc00a: 0xc1, // STA C102H
      0xc00b: 0x76,                             // HLT
      0xc100: 0x25, 0xc101: 0x14, 0xc102: 0x00,
    },
    howToVerify: "Press RES → 8 (GO/H) → C 0 0 0 → EXEC. Then press RES → 0 (SET) → C 1 0 2 → INR to see 39H.",
  },
  {
    id: "add-16bit",
    title: "16-Bit Addition (C000H)",
    startAddr: 0xc000,
    description: "Adds 16-bit numbers at [C100H..C101H] (1234H) + [C102H..C103H] (2345H) → [C104H..C105H] (3579H).",
    bytes: {
      0xc000: 0x2a, 0xc001: 0x00, 0xc002: 0xc1, // LHLD C100H
      0xc003: 0xeb,                             // XCHG
      0xc004: 0x2a, 0xc005: 0x02, 0xc006: 0xc1, // LHLD C102H
      0xc007: 0x19,                             // DAD D
      0xc008: 0x22, 0xc009: 0x04, 0xc00a: 0xc1, // SHLD C104H
      0xc00b: 0x76,                             // HLT
      0xc100: 0x34, 0xc101: 0x12,
      0xc102: 0x45, 0xc103: 0x23,
      0xc104: 0x00, 0xc105: 0x00,
    },
    howToVerify: "Run from C000H, then inspect C104H (79H) and C105H (35H).",
  },
  {
    id: "largest-array",
    title: "Largest in Array (C000H)",
    startAddr: 0xc000,
    description: "Finds the maximum byte in a 5-element array at C201H..C205H (count at C200H) and stores it at C210H.",
    bytes: {
      0xc000: 0x21, 0xc001: 0x00, 0xc002: 0xc2, // LXI H, C200H
      0xc003: 0x4e,                             // MOV C, M
      0xc004: 0x23,                             // INX H
      0xc005: 0x7e,                             // MOV A, M
      0xc006: 0x0d,                             // DCR C
      0xc007: 0x23,                             // LOOP: INX H
      0xc008: 0xbe,                             // CMP M
      0xc009: 0xd2, 0xc00a: 0x0d, 0xc00b: 0xc0, // JNC SKIP
      0xc00c: 0x7e,                             // MOV A, M
      0xc00d: 0x0d,                             // SKIP: DCR C
      0xc00e: 0xc2, 0xc00f: 0x07, 0xc010: 0xc0, // JNZ LOOP
      0xc011: 0x32, 0xc012: 0x10, 0xc013: 0xc2, // STA C210H
      0xc014: 0x76,                             // HLT
      0xc200: 0x05, 0xc201: 0x19, 0xc202: 0x4b, 0xc203: 0x7e, 0xc204: 0x2a, 0xc205: 0x63,
      0xc210: 0x00,
    },
    howToVerify: "Run from C000H, then inspect C210H (or Reg A via 3/REG → A) to see 7EH.",
  },
  {
    id: "block-transfer",
    title: "Block Transfer (C000H)",
    startAddr: 0xc000,
    description: "Copies 4 bytes from C100H..C103H (11H, 22H, 33H, 44H) to C150H..C153H.",
    bytes: {
      0xc000: 0x21, 0xc001: 0x00, 0xc002: 0xc1, // LXI H, C100H
      0xc003: 0x11, 0xc004: 0x50, 0xc005: 0xc1, // LXI D, C150H
      0xc006: 0x0e, 0xc007: 0x04,               // MVI C, 04H
      0xc008: 0x7e,                             // LOOP: MOV A, M
      0xc009: 0x12,                             // STAX D
      0xc00a: 0x23,                             // INX H
      0xc00b: 0x13,                             // INX D
      0xc00c: 0x0d,                             // DCR C
      0xc00d: 0xc2, 0xc00e: 0x08, 0xc00f: 0xc0, // JNZ LOOP
      0xc010: 0x76,                             // HLT
      0xc100: 0x11, 0xc101: 0x22, 0xc102: 0x33, 0xc103: 0x44,
    },
    howToVerify: "Run from C000H, then inspect C150H..C153H with SET + INR.",
  },
];
