import { assemble8086, parseNum8086 } from "./assembler";
import type {
  AssembledProgram8086,
  DecodedInstruction8086,
  ExecutionEvent8086,
  Flags8086,
  HistorySnapshot8086,
  InterruptLog8086,
  OperandKind8086,
  Registers8086,
  SymbolEntry8086,
} from "./types";

export function hex4_86(n: number): string {
  return (n & 0xffff).toString(16).toUpperCase().padStart(4, "0");
}
export function hex5_86(n: number): string {
  return (n & 0xfffff).toString(16).toUpperCase().padStart(5, "0");
}
export function hex2_86(n: number): string {
  return (n & 0xff).toString(16).toUpperCase().padStart(2, "0");
}

function calcParity8(val: number): boolean {
  let v = val & 0xff;
  let ones = 0;
  while (v) {
    ones += v & 1;
    v >>= 1;
  }
  return ones % 2 === 0;
}

export function physicalAddress(segment: number, offset: number): number {
  return (((segment & 0xffff) << 4) + (offset & 0xffff)) & 0xfffff;
}

export class Cpu8086 {
  regs: Registers8086;
  flags: Flags8086;
  memory: Uint8Array;
  ioPorts: Uint8Array;
  instructions: Map<number, DecodedInstruction8086>;
  symbols: Record<string, SymbolEntry8086>;
  prefetchQueue: number[];
  terminalText: string;
  cursorRow: number;
  cursorCol: number;
  inputQueue: string[];
  waitingForInput: boolean;
  halted: boolean;
  totalInstructions: number;
  history: HistorySnapshot8086[];
  breakpoints: Set<number>;
  maxHistory = 400;

  constructor() {
    this.memory = new Uint8Array(1048576); // 1 MB real-mode address space
    this.ioPorts = new Uint8Array(65536);
    this.instructions = new Map();
    this.symbols = {};
    this.prefetchQueue = [];
    this.terminalText = "";
    this.cursorRow = 0;
    this.cursorCol = 0;
    this.inputQueue = [];
    this.waitingForInput = false;
    this.halted = false;
    this.totalInstructions = 0;
    this.history = [];
    this.breakpoints = new Set();
    this.regs = {
      AX: 0, BX: 0, CX: 0, DX: 0,
      SP: 0xfffe, BP: 0, SI: 0, DI: 0,
      CS: 0x1000, DS: 0x2000, SS: 0x3000, ES: 0x2000,
      IP: 0x0100,
    };
    this.flags = { CF: false, PF: false, AF: false, ZF: false, SF: false, TF: false, IF: true, DF: false, OF: false };
    this.initIvt();
  }

  private initIvt(): void {
    // Populate standard 8086 IVT (00000H–003FFH) with realistic vector entries
    for (let i = 0; i < 256; i++) {
      const addr = i * 4;
      const off = (i * 0x10) & 0xffff;
      const seg = i === 0x21 ? 0xf021 : i === 0x10 ? 0xf010 : 0xf000;
      this.memory[addr] = off & 0xff;
      this.memory[addr + 1] = (off >> 8) & 0xff;
      this.memory[addr + 2] = seg & 0xff;
      this.memory[addr + 3] = (seg >> 8) & 0xff;
    }
  }

  reset(clearMemory = false): void {
    if (clearMemory) {
      this.memory.fill(0);
      this.initIvt();
    }
    this.regs = {
      AX: 0, BX: 0, CX: 0, DX: 0,
      SP: 0xfffe, BP: 0, SI: 0, DI: 0,
      CS: 0x1000, DS: 0x2000, SS: 0x3000, ES: 0x2000,
      IP: 0x0100,
    };
    this.flags = { CF: false, PF: false, AF: false, ZF: false, SF: false, TF: false, IF: true, DF: false, OF: false };
    this.prefetchQueue = [];
    this.terminalText = "";
    this.cursorRow = 0;
    this.cursorCol = 0;
    this.waitingForInput = false;
    this.halted = false;
    this.totalInstructions = 0;
    this.history = [];
  }

  loadProgram(prog: AssembledProgram8086): void {
    this.reset(true);
    this.regs.CS = prog.codeSegment;
    this.regs.DS = prog.dataSegment;
    this.regs.ES = prog.dataSegment;
    this.regs.SS = prog.stackSegment;
    this.regs.IP = prog.entryIp;
    this.instructions = new Map(prog.instructions);
    this.symbols = { ...prog.symbols };

    // Write code bytes into CS:offset
    for (const instr of prog.instructionList) {
      let off = instr.address;
      for (const b of instr.bytes) {
        this.memory[physicalAddress(prog.codeSegment, off)] = b & 0xff;
        off = (off + 1) & 0xffff;
      }
    }
    // Write data bytes into DS:offset
    for (const [off, b] of prog.dataBytes.entries()) {
      this.memory[physicalAddress(prog.dataSegment, off)] = b & 0xff;
    }
    this.refillPrefetchQueue();
  }

  assembleAndLoad(source: string): AssembledProgram8086 {
    const prog = assemble8086(source);
    if (prog.ok) this.loadProgram(prog);
    return prog;
  }

  provideInput(text: string): void {
    for (const ch of text) this.inputQueue.push(ch);
    this.waitingForInput = false;
  }

  private refillPrefetchQueue(): void {
    const base = physicalAddress(this.regs.CS, this.regs.IP);
    this.prefetchQueue = [];
    for (let i = 0; i < 6; i++) {
      this.prefetchQueue.push(this.memory[(base + i) & 0xfffff] ?? 0);
    }
  }

  getReg8(name: "AL" | "AH" | "BL" | "BH" | "CL" | "CH" | "DL" | "DH"): number {
    switch (name) {
      case "AL": return this.regs.AX & 0xff;
      case "AH": return (this.regs.AX >> 8) & 0xff;
      case "BL": return this.regs.BX & 0xff;
      case "BH": return (this.regs.BX >> 8) & 0xff;
      case "CL": return this.regs.CX & 0xff;
      case "CH": return (this.regs.CX >> 8) & 0xff;
      case "DL": return this.regs.DX & 0xff;
      case "DH": return (this.regs.DX >> 8) & 0xff;
    }
  }

  setReg8(name: "AL" | "AH" | "BL" | "BH" | "CL" | "CH" | "DL" | "DH", val: number): void {
    const v = val & 0xff;
    switch (name) {
      case "AL": this.regs.AX = (this.regs.AX & 0xff00) | v; break;
      case "AH": this.regs.AX = (this.regs.AX & 0x00ff) | (v << 8); break;
      case "BL": this.regs.BX = (this.regs.BX & 0xff00) | v; break;
      case "BH": this.regs.BX = (this.regs.BX & 0x00ff) | (v << 8); break;
      case "CL": this.regs.CX = (this.regs.CX & 0xff00) | v; break;
      case "CH": this.regs.CX = (this.regs.CX & 0x00ff) | (v << 8); break;
      case "DL": this.regs.DX = (this.regs.DX & 0xff00) | v; break;
      case "DH": this.regs.DX = (this.regs.DX & 0x00ff) | (v << 8); break;
    }
  }

  getFlagsWord(): number {
    return (
      (this.flags.CF ? 0x0001 : 0) |
      0x0002 |
      (this.flags.PF ? 0x0004 : 0) |
      (this.flags.AF ? 0x0010 : 0) |
      (this.flags.ZF ? 0x0040 : 0) |
      (this.flags.SF ? 0x0080 : 0) |
      (this.flags.TF ? 0x0100 : 0) |
      (this.flags.IF ? 0x0200 : 0) |
      (this.flags.DF ? 0x0400 : 0) |
      (this.flags.OF ? 0x0800 : 0)
    );
  }

  private resolveEffectiveAddress(expr: string): { segment: number; offset: number } {
    const cleaned = expr.replace(/\s+/g, "").toUpperCase();
    const tokens = cleaned.match(/[+-]?[^+-]+/g) ?? [];
    let offset = 0;
    let useSS = false;
    for (const tok of tokens) {
      const sign = tok.startsWith("-") ? -1 : 1;
      const body = tok.replace(/^[+-]/, "");
      if (body === "BX") offset += sign * this.regs.BX;
      else if (body === "BP") { offset += sign * this.regs.BP; useSS = true; }
      else if (body === "SI") offset += sign * this.regs.SI;
      else if (body === "DI") offset += sign * this.regs.DI;
      else if (this.symbols[body]) offset += sign * this.symbols[body]!.offset;
      else {
        const num = parseNum8086(body, this.symbols);
        if (num !== null) offset += sign * num;
      }
    }
    return { segment: useSS ? this.regs.SS : this.regs.DS, offset: offset & 0xffff };
  }

  stepBack(): ExecutionEvent8086 | null {
    const snap = this.history.pop();
    if (!snap) return null;
    this.regs = { ...snap.regs };
    this.flags = { ...snap.flags };
    this.halted = snap.halted;
    this.waitingForInput = snap.waitingForInput;
    this.terminalText = snap.terminalText;
    this.cursorRow = snap.cursorRow;
    this.cursorCol = snap.cursorCol;
    this.prefetchQueue = [...snap.prefetchQueue];
    this.totalInstructions = snap.totalInstructions;
    for (let i = snap.memoryDiffs.length - 1; i >= 0; i--) {
      const d = snap.memoryDiffs[i]!;
      this.memory[d.physAddr] = d.prev;
    }
    return snap.event;
  }

  step(): ExecutionEvent8086 | null {
    if (this.halted || this.waitingForInput) return null;
    const instr = this.instructions.get(this.regs.IP);
    if (!instr) {
      this.halted = true;
      return null;
    }

    const prevRegs = { ...this.regs };
    const prevFlags = { ...this.flags };
    const prevHalted = this.halted;
    const prevWaiting = this.waitingForInput;
    const prevTerminal = this.terminalText;
    const prevRow = this.cursorRow;
    const prevCol = this.cursorCol;
    const prevQueue = [...this.prefetchQueue];
    const prevTotal = this.totalInstructions;
    const memoryDiffs: Array<{ physAddr: number; prev: number }> = [];

    const writeBytePhys = (phys: number, val: number) => {
      const a = phys & 0xfffff;
      memoryDiffs.push({ physAddr: a, prev: this.memory[a] ?? 0 });
      this.memory[a] = val & 0xff;
    };

    const writeWordPhys = (seg: number, off: number, val: number) => {
      writeBytePhys(physicalAddress(seg, off), val & 0xff);
      writeBytePhys(physicalAddress(seg, (off + 1) & 0xffff), (val >> 8) & 0xff);
    };

    const readWordPhys = (seg: number, off: number): number => {
      const lo = this.memory[physicalAddress(seg, off)] ?? 0;
      const hi = this.memory[physicalAddress(seg, (off + 1) & 0xffff)] ?? 0;
      return ((hi << 8) | lo) & 0xffff;
    };

    const push16 = (val: number) => {
      this.regs.SP = (this.regs.SP - 2) & 0xffff;
      writeWordPhys(this.regs.SS, this.regs.SP, val);
    };

    const pop16 = (): number => {
      const val = readWordPhys(this.regs.SS, this.regs.SP);
      this.regs.SP = (this.regs.SP + 2) & 0xffff;
      return val;
    };

    const inferSize = (a?: OperandKind8086, b?: OperandKind8086): 8 | 16 => {
      if (a?.type === "reg8" || b?.type === "reg8") return 8;
      if (a?.type === "mem" && a.size) return a.size;
      if (b?.type === "mem" && b.size) return b.size;
      return 16;
    };

    const readOp = (opd: OperandKind8086, size: 8 | 16): number => {
      if (opd.type === "reg16") return this.regs[opd.name];
      if (opd.type === "reg8") return this.getReg8(opd.name);
      if (opd.type === "seg") return this.regs[opd.name];
      if (opd.type === "imm") return size === 8 ? opd.value & 0xff : opd.value & 0xffff;
      if (opd.type === "mem") {
        const ea = this.resolveEffectiveAddress(opd.expr);
        const seg = opd.segmentOverride ? this.regs[opd.segmentOverride] : ea.segment;
        return size === 8 ? (this.memory[physicalAddress(seg, ea.offset)] ?? 0) : readWordPhys(seg, ea.offset);
      }
      const sym = this.symbols[opd.name];
      return sym ? sym.offset : 0;
    };

    const writeOp = (opd: OperandKind8086, val: number, size: 8 | 16): void => {
      if (opd.type === "reg16") this.regs[opd.name] = val & 0xffff;
      else if (opd.type === "reg8") this.setReg8(opd.name, val & 0xff);
      else if (opd.type === "seg") this.regs[opd.name] = val & 0xffff;
      else if (opd.type === "mem") {
        const ea = this.resolveEffectiveAddress(opd.expr);
        const seg = opd.segmentOverride ? this.regs[opd.segmentOverride] : ea.segment;
        if (size === 8) writeBytePhys(physicalAddress(seg, ea.offset), val & 0xff);
        else writeWordPhys(seg, ea.offset, val & 0xffff);
      }
    };

    const setSZP = (val: number, size: 8 | 16) => {
      const mask = size === 8 ? 0xff : 0xffff;
      const signBit = size === 8 ? 0x80 : 0x8000;
      const v = val & mask;
      this.flags.ZF = v === 0;
      this.flags.SF = (v & signBit) !== 0;
      this.flags.PF = calcParity8(v & 0xff);
    };

    const doAdd = (a: number, b: number, cIn: number, size: 8 | 16): number => {
      const mask = size === 8 ? 0xff : 0xffff;
      const signBit = size === 8 ? 0x80 : 0x8000;
      const res = a + b + cIn;
      const masked = res & mask;
      this.flags.CF = res > mask;
      this.flags.AF = ((a & 0x0f) + (b & 0x0f) + cIn) > 0x0f;
      this.flags.OF = ((~(a ^ b) & (a ^ masked)) & signBit) !== 0;
      setSZP(masked, size);
      return masked;
    };

    const doSub = (a: number, b: number, bIn: number, size: 8 | 16): number => {
      const mask = size === 8 ? 0xff : 0xffff;
      const signBit = size === 8 ? 0x80 : 0x8000;
      const res = a - b - bIn;
      const masked = res & mask;
      this.flags.CF = res < 0;
      this.flags.AF = ((a & 0x0f) - (b & 0x0f) - bIn) < 0;
      this.flags.OF = (((a ^ b) & (a ^ masked)) & signBit) !== 0;
      setSZP(masked, size);
      return masked;
    };

    const startIp = this.regs.IP;
    const phys = physicalAddress(this.regs.CS, startIp);
    this.regs.IP = (this.regs.IP + instr.length) & 0xffff;

    let queueFlushed = false;
    let terminalOutput: string | undefined;
    let interruptLog: InterruptLog8086 | undefined;
    let explanation = `Executed ${instr.mnemonic}.`;

    const [op0, op1] = instr.operands;
    const size = inferSize(op0, op1);

    const jumpToLabel = (target?: OperandKind8086) => {
      if (!target) return;
      const dest = target.type === "label" ? (this.symbols[target.name]?.offset ?? this.regs.IP) : readOp(target, 16);
      this.regs.IP = dest & 0xffff;
      queueFlushed = true;
    };

    switch (instr.op) {
      case "NOP":
        explanation = "No operation — advanced IP.";
        break;
      case "HLT":
        this.halted = true;
        explanation = "Halted the 8086 processor.";
        break;
      case "MOV":
        if (op0 && op1) {
          const val = readOp(op1, size);
          writeOp(op0, val, size);
          explanation = `Moved ${size === 8 ? `${hex2_86(val)}H` : `${hex4_86(val)}H`} into destination operand.`;
        }
        break;
      case "XCHG":
        if (op0 && op1) {
          const a = readOp(op0, size);
          const b = readOp(op1, size);
          writeOp(op0, b, size);
          writeOp(op1, a, size);
          explanation = `Exchanged values (${hex4_86(a)}H ↔ ${hex4_86(b)}H).`;
        }
        break;
      case "LEA":
        if (op0 && op1) {
          const ea = op1.type === "mem" ? this.resolveEffectiveAddress(op1.expr).offset : readOp(op1, 16);
          writeOp(op0, ea, 16);
          explanation = `Loaded effective address ${hex4_86(ea)}H into register.`;
        }
        break;
      case "PUSH":
        if (op0) {
          const val = readOp(op0, 16);
          push16(val);
          explanation = `Pushed ${hex4_86(val)}H onto stack (SS:SP = ${hex4_86(this.regs.SS)}:${hex4_86(this.regs.SP)}).`;
        }
        break;
      case "POP":
        if (op0) {
          const val = pop16();
          writeOp(op0, val, 16);
          explanation = `Popped ${hex4_86(val)}H from stack.`;
        }
        break;
      case "ADD":
      case "ADC":
        if (op0 && op1) {
          const a = readOp(op0, size);
          const b = readOp(op1, size);
          const res = doAdd(a, b, instr.op === "ADC" && this.flags.CF ? 1 : 0, size);
          writeOp(op0, res, size);
          explanation = `${instr.op}: ${hex4_86(a)}H + ${hex4_86(b)}H = ${hex4_86(res)}H.`;
        }
        break;
      case "SUB":
      case "SBB":
        if (op0 && op1) {
          const a = readOp(op0, size);
          const b = readOp(op1, size);
          const res = doSub(a, b, instr.op === "SBB" && this.flags.CF ? 1 : 0, size);
          writeOp(op0, res, size);
          explanation = `${instr.op}: ${hex4_86(a)}H - ${hex4_86(b)}H = ${hex4_86(res)}H.`;
        }
        break;
      case "CMP":
        if (op0 && op1) {
          const a = readOp(op0, size);
          const b = readOp(op1, size);
          doSub(a, b, 0, size);
          explanation = `Compared ${hex4_86(a)}H with ${hex4_86(b)}H → ZF=${this.flags.ZF ? 1 : 0}, CF=${this.flags.CF ? 1 : 0}.`;
        }
        break;
      case "INC":
        if (op0) {
          const prevCF = this.flags.CF;
          const res = doAdd(readOp(op0, size), 1, 0, size);
          this.flags.CF = prevCF; // INC preserves CF
          writeOp(op0, res, size);
          explanation = `Incremented operand to ${hex4_86(res)}H (CF preserved).`;
        }
        break;
      case "DEC":
        if (op0) {
          const prevCF = this.flags.CF;
          const res = doSub(readOp(op0, size), 1, 0, size);
          this.flags.CF = prevCF; // DEC preserves CF
          writeOp(op0, res, size);
          explanation = `Decremented operand to ${hex4_86(res)}H (CF preserved).`;
        }
        break;
      case "NEG":
        if (op0) {
          const v = readOp(op0, size);
          const res = doSub(0, v, 0, size);
          this.flags.CF = v !== 0;
          writeOp(op0, res, size);
          explanation = `Two's complement negated operand → ${hex4_86(res)}H.`;
        }
        break;
      case "MUL":
        if (op0) {
          if (size === 8) {
            const prod = (this.regs.AX & 0xff) * readOp(op0, 8);
            this.regs.AX = prod & 0xffff;
            this.flags.CF = this.flags.OF = (prod & 0xff00) !== 0;
            explanation = `Unsigned 8-bit MUL → AX = ${hex4_86(this.regs.AX)}H.`;
          } else {
            const prod = this.regs.AX * readOp(op0, 16);
            this.regs.AX = prod & 0xffff;
            this.regs.DX = (prod >>> 16) & 0xffff;
            this.flags.CF = this.flags.OF = this.regs.DX !== 0;
            explanation = `Unsigned 16-bit MUL → DX:AX = ${hex4_86(this.regs.DX)}:${hex4_86(this.regs.AX)}H.`;
          }
        }
        break;
      case "DIV":
        if (op0) {
          const divisor = readOp(op0, size);
          if (divisor === 0) {
            this.halted = true;
            explanation = "Divide-by-zero exception (INT 00H) — halted.";
          } else if (size === 8) {
            const q = Math.floor(this.regs.AX / divisor) & 0xff;
            const r = (this.regs.AX % divisor) & 0xff;
            this.regs.AX = (r << 8) | q;
            explanation = `Unsigned 8-bit DIV → AL (quotient)=${hex2_86(q)}H, AH (rem)=${hex2_86(r)}H.`;
          } else {
            const dividend = (this.regs.DX * 65536) + this.regs.AX;
            this.regs.AX = Math.floor(dividend / divisor) & 0xffff;
            this.regs.DX = (dividend % divisor) & 0xffff;
            explanation = `Unsigned 16-bit DIV → AX=${hex4_86(this.regs.AX)}H, DX=${hex4_86(this.regs.DX)}H.`;
          }
        }
        break;
      case "AND":
      case "OR":
      case "XOR":
      case "TEST":
        if (op0 && op1) {
          const a = readOp(op0, size);
          const b = readOp(op1, size);
          const res = instr.op === "OR" ? a | b : instr.op === "XOR" ? a ^ b : a & b;
          if (instr.op !== "TEST") writeOp(op0, res, size);
          this.flags.CF = false;
          this.flags.OF = false;
          setSZP(res, size);
          explanation = `${instr.op} result = ${hex4_86(res)}H.`;
        }
        break;
      case "NOT":
        if (op0) {
          const res = ~readOp(op0, size);
          writeOp(op0, res, size);
          explanation = "Bitwise inverted operand.";
        }
        break;
      case "SHL":
      case "SAL":
      case "SHR":
      case "SAR":
      case "ROL":
      case "ROR":
        if (op0 && op1) {
          const mask = size === 8 ? 0xff : 0xffff;
          const bits = size;
          const count = readOp(op1, 8) & 0x1f;
          let v = readOp(op0, size);
          for (let c = 0; c < count; c++) {
            if (instr.op === "SHL" || instr.op === "SAL") {
              this.flags.CF = ((v >> (bits - 1)) & 1) === 1;
              v = (v << 1) & mask;
            } else if (instr.op === "SHR") {
              this.flags.CF = (v & 1) === 1;
              v = (v >>> 1) & mask;
            } else if (instr.op === "SAR") {
              const sign = v & (1 << (bits - 1));
              this.flags.CF = (v & 1) === 1;
              v = ((v >>> 1) | sign) & mask;
            } else if (instr.op === "ROL") {
              const msb = (v >> (bits - 1)) & 1;
              this.flags.CF = msb === 1;
              v = ((v << 1) | msb) & mask;
            } else {
              const lsb = v & 1;
              this.flags.CF = lsb === 1;
              v = ((v >>> 1) | (lsb << (bits - 1))) & mask;
            }
          }
          writeOp(op0, v, size);
          if (instr.op !== "ROL" && instr.op !== "ROR") setSZP(v, size);
          explanation = `${instr.op} by ${count} → ${hex4_86(v)}H.`;
        }
        break;
      case "JMP":
        jumpToLabel(op0);
        explanation = `Unconditional jump to CS:${hex4_86(this.regs.IP)} (prefetch queue flushed).`;
        break;
      case "JE": case "JZ":
      case "JNE": case "JNZ":
      case "JC": case "JB": case "JNAE":
      case "JNC": case "JAE": case "JNB":
      case "JA": case "JNBE":
      case "JBE": case "JNA":
      case "JL": case "JNGE":
      case "JLE": case "JNG":
      case "JG": case "JNLE":
      case "JGE": case "JNL":
      case "JS": case "JNS":
      case "JO": case "JNO":
      case "JP": case "JNP": {
        const condMap: Record<string, boolean> = {
          JE: this.flags.ZF, JZ: this.flags.ZF,
          JNE: !this.flags.ZF, JNZ: !this.flags.ZF,
          JC: this.flags.CF, JB: this.flags.CF, JNAE: this.flags.CF,
          JNC: !this.flags.CF, JAE: !this.flags.CF, JNB: !this.flags.CF,
          JA: !this.flags.CF && !this.flags.ZF, JNBE: !this.flags.CF && !this.flags.ZF,
          JBE: this.flags.CF || this.flags.ZF, JNA: this.flags.CF || this.flags.ZF,
          JL: this.flags.SF !== this.flags.OF, JNGE: this.flags.SF !== this.flags.OF,
          JLE: this.flags.ZF || this.flags.SF !== this.flags.OF, JNG: this.flags.ZF || this.flags.SF !== this.flags.OF,
          JG: !this.flags.ZF && this.flags.SF === this.flags.OF, JNLE: !this.flags.ZF && this.flags.SF === this.flags.OF,
          JGE: this.flags.SF === this.flags.OF, JNL: this.flags.SF === this.flags.OF,
          JS: this.flags.SF, JNS: !this.flags.SF,
          JO: this.flags.OF, JNO: !this.flags.OF,
          JP: this.flags.PF, JNP: !this.flags.PF,
        };
        if (condMap[instr.op]) {
          jumpToLabel(op0);
          explanation = `${instr.op} taken → CS:${hex4_86(this.regs.IP)} (prefetch queue flushed).`;
        } else {
          explanation = `${instr.op} not taken — continued sequentially.`;
        }
        break;
      }
      case "LOOP":
      case "LOOPE": case "LOOPZ":
      case "LOOPNE": case "LOOPNZ": {
        this.regs.CX = (this.regs.CX - 1) & 0xffff;
        const cond =
          instr.op === "LOOP"
            ? this.regs.CX !== 0
            : instr.op === "LOOPE" || instr.op === "LOOPZ"
              ? this.regs.CX !== 0 && this.flags.ZF
              : this.regs.CX !== 0 && !this.flags.ZF;
        if (cond) {
          jumpToLabel(op0);
          explanation = `${instr.op}: CX = ${this.regs.CX}, jumped back to loop target.`;
        } else {
          explanation = `${instr.op}: CX = ${this.regs.CX}, exited loop.`;
        }
        break;
      }
      case "CALL":
        push16(this.regs.IP);
        jumpToLabel(op0);
        explanation = `Called procedure at CS:${hex4_86(this.regs.IP)}, pushed return IP.`;
        break;
      case "RET":
        this.regs.IP = pop16();
        queueFlushed = true;
        explanation = `Returned from procedure to CS:${hex4_86(this.regs.IP)}.`;
        break;
      case "CLD": this.flags.DF = false; explanation = "Cleared Direction Flag (DF=0, forward string ops)."; break;
      case "STD": this.flags.DF = true; explanation = "Set Direction Flag (DF=1, backward string ops)."; break;
      case "CLC": this.flags.CF = false; explanation = "Cleared Carry Flag (CF=0)."; break;
      case "STC": this.flags.CF = true; explanation = "Set Carry Flag (CF=1)."; break;
      case "CMC": this.flags.CF = !this.flags.CF; explanation = `Toggled Carry Flag (CF=${this.flags.CF ? 1 : 0}).`; break;
      case "CLI": this.flags.IF = false; explanation = "Cleared Interrupt Flag (IF=0)."; break;
      case "STI": this.flags.IF = true; explanation = "Set Interrupt Flag (IF=1)."; break;
      case "MOVSB": {
        const delta = this.flags.DF ? -1 : 1;
        const count = instr.repPrefix ? this.regs.CX : 1;
        for (let k = 0; k < count; k++) {
          const b = this.memory[physicalAddress(this.regs.DS, this.regs.SI)] ?? 0;
          writeBytePhys(physicalAddress(this.regs.ES, this.regs.DI), b);
          this.regs.SI = (this.regs.SI + delta) & 0xffff;
          this.regs.DI = (this.regs.DI + delta) & 0xffff;
          if (instr.repPrefix) this.regs.CX = (this.regs.CX - 1) & 0xffff;
        }
        explanation = `Copied ${count} byte(s) from DS:SI to ES:DI.`;
        break;
      }
      case "STOSB": {
        const delta = this.flags.DF ? -1 : 1;
        const count = instr.repPrefix ? this.regs.CX : 1;
        const al = this.regs.AX & 0xff;
        for (let k = 0; k < count; k++) {
          writeBytePhys(physicalAddress(this.regs.ES, this.regs.DI), al);
          this.regs.DI = (this.regs.DI + delta) & 0xffff;
          if (instr.repPrefix) this.regs.CX = (this.regs.CX - 1) & 0xffff;
        }
        explanation = `Stored AL (${hex2_86(al)}H) ${count} time(s) at ES:DI.`;
        break;
      }
      case "LODSB": {
        const delta = this.flags.DF ? -1 : 1;
        const b = this.memory[physicalAddress(this.regs.DS, this.regs.SI)] ?? 0;
        this.setReg8("AL", b);
        this.regs.SI = (this.regs.SI + delta) & 0xffff;
        explanation = `Loaded byte ${hex2_86(b)}H from DS:SI into AL.`;
        break;
      }
      case "INT": {
        const intNum = op0 ? readOp(op0, 8) : 0;
        const ah = (this.regs.AX >> 8) & 0xff;
        queueFlushed = true;
        if (intNum === 0x21) {
          if (ah === 0x01) {
            const ch = this.inputQueue.shift();
            if (ch === undefined) {
              // Pause and wait for terminal input
              this.regs.IP = startIp;
              this.waitingForInput = true;
              return null;
            }
            const code = ch.charCodeAt(0) & 0xff;
            this.setReg8("AL", code);
            this.terminalText += ch;
            terminalOutput = ch;
            interruptLog = { intNum: 0x21, ah, description: "DOS Character Input with Echo", inputs: "AH=01H", outputs: `AL=${hex2_86(code)}H ('${ch}')` };
            explanation = `INT 21H (AH=01H): Read '${ch}' (${hex2_86(code)}H) into AL and echoed to terminal.`;
          } else if (ah === 0x02) {
            const ch = String.fromCharCode(this.regs.DX & 0xff);
            this.terminalText += ch;
            terminalOutput = ch;
            interruptLog = { intNum: 0x21, ah, description: "DOS Character Output", inputs: `AH=02H, DL=${hex2_86(this.regs.DX & 0xff)}H`, outputs: `Printed '${ch}'` };
            explanation = `INT 21H (AH=02H): Printed character '${ch}' to DOS terminal.`;
          } else if (ah === 0x09) {
            let off = this.regs.DX;
            let out = "";
            for (let guard = 0; guard < 512; guard++) {
              const b = this.memory[physicalAddress(this.regs.DS, off)] ?? 0x24;
              if (b === 0x24) break; // '$' terminator
              out += String.fromCharCode(b);
              off = (off + 1) & 0xffff;
            }
            this.terminalText += out;
            terminalOutput = out;
            interruptLog = { intNum: 0x21, ah, description: "DOS String Output ($-terminated)", inputs: `AH=09H, DS:DX=${hex4_86(this.regs.DS)}:${hex4_86(this.regs.DX)}`, outputs: `Printed "${out}"` };
            explanation = `INT 21H (AH=09H): Displayed string "${out}" from DS:${hex4_86(this.regs.DX)}.`;
          } else if (ah === 0x0a) {
            if (this.inputQueue.length === 0) {
              this.regs.IP = startIp;
              this.waitingForInput = true;
              return null;
            }
            const bufOff = this.regs.DX;
            const maxLen = this.memory[physicalAddress(this.regs.DS, bufOff)] ?? 32;
            let line = "";
            while (this.inputQueue.length > 0 && line.length < maxLen - 1) {
              const c = this.inputQueue.shift()!;
              if (c === "\n" || c === "\r") break;
              line += c;
            }
            writeBytePhys(physicalAddress(this.regs.DS, (bufOff + 1) & 0xffff), line.length);
            for (let k = 0; k < line.length; k++) {
              writeBytePhys(physicalAddress(this.regs.DS, (bufOff + 2 + k) & 0xffff), line.charCodeAt(k));
            }
            writeBytePhys(physicalAddress(this.regs.DS, (bufOff + 2 + line.length) & 0xffff), 0x0d);
            this.terminalText += line + "\n";
            terminalOutput = line + "\n";
            interruptLog = { intNum: 0x21, ah, description: "DOS Buffered Keyboard Input", inputs: `AH=0AH, DS:DX=${hex4_86(this.regs.DS)}:${hex4_86(bufOff)}`, outputs: `Read ${line.length} chars` };
            explanation = `INT 21H (AH=0AH): Read buffered line "${line}" into DS:${hex4_86(bufOff)}.`;
          } else if (ah === 0x4c) {
            this.halted = true;
            interruptLog = { intNum: 0x21, ah, description: "DOS Terminate Program", inputs: `AH=4CH, AL=${hex2_86(this.regs.AX & 0xff)}H`, outputs: "Halted" };
            explanation = `INT 21H (AH=4CH): Terminated program with exit code ${this.regs.AX & 0xff}.`;
          } else {
            interruptLog = { intNum: 0x21, ah, description: `Unsupported INT 21H service AH=${hex2_86(ah)}H`, inputs: `AH=${hex2_86(ah)}H`, outputs: "No-op" };
            explanation = `INT 21H service AH=${hex2_86(ah)}H is not implemented in this teaching simulator.`;
          }
        } else if (intNum === 0x10) {
          if (ah === 0x02) {
            this.cursorRow = (this.regs.DX >> 8) & 0xff;
            this.cursorCol = this.regs.DX & 0xff;
            interruptLog = { intNum: 0x10, ah, description: "BIOS Set Cursor Position", inputs: `DH=${this.cursorRow}, DL=${this.cursorCol}`, outputs: "Cursor moved" };
            explanation = `INT 10H (AH=02H): Moved cursor to row ${this.cursorRow}, col ${this.cursorCol}.`;
          } else if (ah === 0x06) {
            this.terminalText = "";
            this.cursorRow = 0;
            this.cursorCol = 0;
            interruptLog = { intNum: 0x10, ah, description: "BIOS Clear / Scroll Window", inputs: `AL=${this.regs.AX & 0xff}`, outputs: "Screen cleared" };
            explanation = "INT 10H (AH=06H): Cleared DOS virtual display.";
          } else if (ah === 0x09 || ah === 0x0a || ah === 0x0e) {
            const ch = String.fromCharCode(this.regs.AX & 0xff);
            const rep = ah === 0x0e ? 1 : Math.max(1, this.regs.CX & 0xff);
            const out = ch.repeat(rep);
            this.terminalText += out;
            terminalOutput = out;
            interruptLog = { intNum: 0x10, ah, description: "BIOS Video Character Output", inputs: `AL='${ch}', CX=${rep}`, outputs: `Printed "${out}"` };
            explanation = `INT 10H (AH=${hex2_86(ah)}H): Output "${out}" to display.`;
          } else {
            interruptLog = { intNum: 0x10, ah, description: `Unsupported INT 10H service AH=${hex2_86(ah)}H`, inputs: `AH=${hex2_86(ah)}H`, outputs: "No-op" };
            explanation = `INT 10H service AH=${hex2_86(ah)}H is not implemented.`;
          }
        } else {
          interruptLog = { intNum, ah, description: `Software Interrupt INT ${hex2_86(intNum)}H`, inputs: `AX=${hex4_86(this.regs.AX)}H`, outputs: "Vector inspected" };
          explanation = `Triggered INT ${hex2_86(intNum)}H (IVT entry at ${hex5_86(intNum * 4)}H).`;
        }
        break;
      }
      default:
        explanation = `Executed ${instr.mnemonic}.`;
        break;
    }

    this.refillPrefetchQueue();
    this.totalInstructions += 1;

    const changedRegisters = (Object.keys(this.regs) as Array<keyof Registers8086>).filter((k) => this.regs[k] !== prevRegs[k]);
    const changedFlags = (Object.keys(this.flags) as Array<keyof Flags8086>).filter((k) => this.flags[k] !== prevFlags[k]);

    const event: ExecutionEvent8086 = {
      stepNumber: this.totalInstructions,
      cs: prevRegs.CS,
      ip: startIp,
      physicalAddress: phys,
      mnemonic: instr.mnemonic,
      bytes: instr.bytes,
      sourceLine: instr.line,
      changedRegisters,
      changedFlags,
      prefetchQueue: [...this.prefetchQueue],
      queueFlushed,
      ...(terminalOutput !== undefined ? { terminalOutput } : {}),
      ...(interruptLog ? { interruptLog } : {}),
      explanation,
    };

    this.history.push({
      regs: prevRegs,
      flags: prevFlags,
      halted: prevHalted,
      waitingForInput: prevWaiting,
      terminalText: prevTerminal,
      cursorRow: prevRow,
      cursorCol: prevCol,
      prefetchQueue: prevQueue,
      totalInstructions: prevTotal,
      memoryDiffs,
      event,
    });
    if (this.history.length > this.maxHistory) this.history.shift();
    return event;
  }

  run(maxSteps = 10000): { steps: number; reason: "halted" | "breakpoint" | "input" | "limit"; lastEvent: ExecutionEvent8086 | null } {
    let steps = 0;
    let lastEvent: ExecutionEvent8086 | null = null;
    while (!this.halted && !this.waitingForInput && steps < maxSteps) {
      if (steps > 0 && this.breakpoints.has(this.regs.IP)) {
        return { steps, reason: "breakpoint", lastEvent };
      }
      const ev = this.step();
      if (!ev) break;
      lastEvent = ev;
      steps++;
    }
    const reason = this.waitingForInput ? "input" : this.halted ? "halted" : "limit";
    return { steps, reason, lastEvent };
  }
}