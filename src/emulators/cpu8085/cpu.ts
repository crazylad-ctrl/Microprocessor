import { assemble8085 } from "./assembler";
import type {
  AssembledProgram8085,
  DataFlowStep,
  ExecutionEvent8085,
  Flags8085,
  HistorySnapshot8085,
  InterruptState8085,
  MachineCycle8085,
  Registers8085,
} from "./types";

const REG_NAMES = ["B", "C", "D", "E", "H", "L", "M", "A"] as const;
const RP_NAMES = ["BC", "DE", "HL", "SP"] as const;
const RP_PSW_NAMES = ["BC", "DE", "HL", "PSW"] as const;

export function hex2(n: number): string {
  return (n & 0xff).toString(16).toUpperCase().padStart(2, "0");
}

export function hex4(n: number): string {
  return (n & 0xffff).toString(16).toUpperCase().padStart(4, "0");
}

function calcParity(val: number): boolean {
  let v = val & 0xff;
  let ones = 0;
  while (v) {
    ones += v & 1;
    v >>= 1;
  }
  return ones % 2 === 0;
}

export interface IoHandlers8085 {
  onPortWrite?: (port: number, value: number) => void;
  onPortRead?: (port: number) => number | undefined;
}

export class Cpu8085 {
  regs: Registers8085;
  flags: Flags8085;
  memory: Uint8Array;
  ioPorts: Uint8Array;
  interrupts: InterruptState8085;
  halted: boolean;
  totalTStates: number;
  totalInstructions: number;
  history: HistorySnapshot8085[];
  breakpoints: Set<number>;
  addressToLine: Map<number, number>;
  ioHandlers: IoHandlers8085;
  maxHistory = 500;

  constructor(ioHandlers: IoHandlers8085 = {}) {
    this.memory = new Uint8Array(65536);
    this.ioPorts = new Uint8Array(256);
    this.breakpoints = new Set<number>();
    this.addressToLine = new Map<number, number>();
    this.ioHandlers = ioHandlers;
    this.regs = { A: 0, B: 0, C: 0, D: 0, E: 0, H: 0, L: 0, SP: 0xffff, PC: 0x2000 };
    this.flags = { S: false, Z: false, AC: false, P: false, CY: false };
    this.interrupts = {
      IE: false,
      IM75: true,
      IM65: true,
      IM55: true,
      pendingTRAP: false,
      pendingRST75: false,
      pendingRST65: false,
      pendingRST55: false,
      pendingINTR: false,
      intrVector: 0xff,
      sod: false,
      sid: false,
    };
    this.halted = false;
    this.totalTStates = 0;
    this.totalInstructions = 0;
    this.history = [];
  }

  reset(clearMemory = false, startPc = 0x2000): void {
    if (clearMemory) {
      this.memory.fill(0);
      this.ioPorts.fill(0);
    }
    this.regs = { A: 0, B: 0, C: 0, D: 0, E: 0, H: 0, L: 0, SP: 0xffff, PC: startPc & 0xffff };
    this.flags = { S: false, Z: false, AC: false, P: false, CY: false };
    this.interrupts = {
      IE: false,
      IM75: true,
      IM65: true,
      IM55: true,
      pendingTRAP: false,
      pendingRST75: false,
      pendingRST65: false,
      pendingRST55: false,
      pendingINTR: false,
      intrVector: 0xff,
      sod: false,
      sid: false,
    };
    this.halted = false;
    this.totalTStates = 0;
    this.totalInstructions = 0;
    this.history = [];
  }

  loadProgram(assembled: AssembledProgram8085, clearMemory = false): void {
    this.reset(clearMemory, assembled.origin);
    for (const [addr, byte] of assembled.bytes.entries()) {
      this.memory[addr & 0xffff] = byte & 0xff;
    }
    this.addressToLine = new Map(assembled.addressToLine);
  }

  assembleAndLoad(source: string, defaultOrigin = 0x2000, clearMemory = false): AssembledProgram8085 {
    const res = assemble8085(source, defaultOrigin);
    if (res.ok) this.loadProgram(res, clearMemory);
    return res;
  }

  getFlagByte(): number {
    return (
      (this.flags.S ? 0x80 : 0) |
      (this.flags.Z ? 0x40 : 0) |
      (this.flags.AC ? 0x10 : 0) |
      (this.flags.P ? 0x04 : 0) |
      0x02 |
      (this.flags.CY ? 0x01 : 0)
    );
  }

  setFlagByte(val: number): void {
    this.flags.S = (val & 0x80) !== 0;
    this.flags.Z = (val & 0x40) !== 0;
    this.flags.AC = (val & 0x10) !== 0;
    this.flags.P = (val & 0x04) !== 0;
    this.flags.CY = (val & 0x01) !== 0;
  }

  getHL(): number {
    return ((this.regs.H << 8) | this.regs.L) & 0xffff;
  }
  getBC(): number {
    return ((this.regs.B << 8) | this.regs.C) & 0xffff;
  }
  getDE(): number {
    return ((this.regs.D << 8) | this.regs.E) & 0xffff;
  }

  private getRegPair(rp: number): number {
    if (rp === 0) return this.getBC();
    if (rp === 1) return this.getDE();
    if (rp === 2) return this.getHL();
    return this.regs.SP;
  }

  private setRegPair(rp: number, val: number): void {
    const v = val & 0xffff;
    if (rp === 0) {
      this.regs.B = (v >> 8) & 0xff;
      this.regs.C = v & 0xff;
    } else if (rp === 1) {
      this.regs.D = (v >> 8) & 0xff;
      this.regs.E = v & 0xff;
    } else if (rp === 2) {
      this.regs.H = (v >> 8) & 0xff;
      this.regs.L = v & 0xff;
    } else {
      this.regs.SP = v;
    }
  }

  private setSZP(val: number): void {
    const v = val & 0xff;
    this.flags.S = (v & 0x80) !== 0;
    this.flags.Z = v === 0;
    this.flags.P = calcParity(v);
  }

  triggerInterrupt(type: "TRAP" | "RST7.5" | "RST6.5" | "RST5.5" | "INTR"): void {
    if (type === "TRAP") this.interrupts.pendingTRAP = true;
    else if (type === "RST7.5") this.interrupts.pendingRST75 = true;
    else if (type === "RST6.5") this.interrupts.pendingRST65 = true;
    else if (type === "RST5.5") this.interrupts.pendingRST55 = true;
    else this.interrupts.pendingINTR = true;
  }

  private checkInterrupt(): { name: string; vector: number } | null {
    if (this.interrupts.pendingTRAP) {
      this.interrupts.pendingTRAP = false;
      this.interrupts.IE = false;
      return { name: "TRAP", vector: 0x0024 };
    }
    if (!this.interrupts.IE) return null;
    if (this.interrupts.pendingRST75 && !this.interrupts.IM75) {
      this.interrupts.pendingRST75 = false;
      this.interrupts.IE = false;
      return { name: "RST 7.5", vector: 0x003c };
    }
    if (this.interrupts.pendingRST65 && !this.interrupts.IM65) {
      this.interrupts.pendingRST65 = false;
      this.interrupts.IE = false;
      return { name: "RST 6.5", vector: 0x0034 };
    }
    if (this.interrupts.pendingRST55 && !this.interrupts.IM55) {
      this.interrupts.pendingRST55 = false;
      this.interrupts.IE = false;
      return { name: "RST 5.5", vector: 0x002c };
    }
    if (this.interrupts.pendingINTR) {
      this.interrupts.pendingINTR = false;
      this.interrupts.IE = false;
      const n = (this.interrupts.intrVector >> 3) & 0x07;
      return { name: `INTR (RST ${n})`, vector: n * 8 };
    }
    return null;
  }

  stepBack(): ExecutionEvent8085 | null {
    const snap = this.history.pop();
    if (!snap) return null;
    this.regs = { ...snap.regs };
    this.flags = { ...snap.flags };
    this.interrupts = { ...snap.interrupts };
    this.halted = snap.halted;
    this.totalTStates = snap.totalTStates;
    this.totalInstructions = snap.totalInstructions;
    for (let i = snap.memoryDiffs.length - 1; i >= 0; i--) {
      const d = snap.memoryDiffs[i]!;
      this.memory[d.address] = d.prev;
    }
    for (let i = snap.ioDiffs.length - 1; i >= 0; i--) {
      const d = snap.ioDiffs[i]!;
      this.ioPorts[d.port] = d.prev;
    }
    return snap.event;
  }

  step(): ExecutionEvent8085 | null {
    const prevRegs = { ...this.regs };
    const prevFlags = { ...this.flags };
    const prevInterrupts = { ...this.interrupts };
    const prevHalted = this.halted;
    const prevTStates = this.totalTStates;
    const prevInstructions = this.totalInstructions;

    const memoryDiffs: Array<{ address: number; prev: number }> = [];
    const ioDiffs: Array<{ port: number; prev: number }> = [];
    const memoryWrites: Array<{ address: number; prev: number; next: number }> = [];
    const memoryReads: Array<{ address: number; value: number }> = [];
    const ioWrites: Array<{ port: number; value: number }> = [];
    const ioReads: Array<{ port: number; value: number }> = [];
    const machineCycles: MachineCycle8085[] = [];
    const dataFlow: DataFlowStep[] = [];

    const readMem = (addr: number, cycleLabel = "Memory Read", recordCycle = true): number => {
      const a = addr & 0xffff;
      const val = this.memory[a] ?? 0;
      memoryReads.push({ address: a, value: val });
      if (recordCycle) machineCycles.push({ type: "MR", tStates: 3, address: a, data: val, label: cycleLabel });
      return val;
    };

    const writeMem = (addr: number, val: number, cycleLabel = "Memory Write"): void => {
      const a = addr & 0xffff;
      const v = val & 0xff;
      const prev = this.memory[a] ?? 0;
      memoryDiffs.push({ address: a, prev });
      memoryWrites.push({ address: a, prev, next: v });
      this.memory[a] = v;
      machineCycles.push({ type: "MW", tStates: 3, address: a, data: v, label: cycleLabel });
    };

    const push16 = (val: number): void => {
      this.regs.SP = (this.regs.SP - 1) & 0xffff;
      writeMem(this.regs.SP, (val >> 8) & 0xff, "Stack Write (High)");
      this.regs.SP = (this.regs.SP - 1) & 0xffff;
      writeMem(this.regs.SP, val & 0xff, "Stack Write (Low)");
    };

    const pop16 = (): number => {
      const lo = readMem(this.regs.SP, "Stack Read (Low)");
      this.regs.SP = (this.regs.SP + 1) & 0xffff;
      const hi = readMem(this.regs.SP, "Stack Read (High)");
      this.regs.SP = (this.regs.SP + 1) & 0xffff;
      return ((hi << 8) | lo) & 0xffff;
    };

    // Check hardware interrupts before instruction fetch (wakes HLT too)
    const activeInt = this.checkInterrupt();
    if (activeInt) {
      this.halted = false;
      const savedPc = this.regs.PC;
      machineCycles.push({ type: "INA", tStates: 6, address: savedPc, data: 0, label: `Interrupt Ack (${activeInt.name})` });
      push16(savedPc);
      this.regs.PC = activeInt.vector;
      dataFlow.push({ from: "PC", to: "STACK", value: `${hex4(savedPc)}H` });
      dataFlow.push({ from: "INT", to: "PC", value: `${hex4(activeInt.vector)}H` });
      return this.finalizeStep(
        savedPc,
        0,
        [],
        `INT ${activeInt.name}`,
        `Hardware interrupt ${activeInt.name} accepted: pushed PC (${hex4(savedPc)}H) to stack and jumped to ISR at ${hex4(activeInt.vector)}H.`,
        prevRegs,
        prevFlags,
        prevInterrupts,
        prevHalted,
        prevTStates,
        prevInstructions,
        memoryDiffs,
        ioDiffs,
        memoryWrites,
        memoryReads,
        ioWrites,
        ioReads,
        machineCycles,
        dataFlow,
      );
    }

    if (this.halted) return null;

    const pc = this.regs.PC;
    const opcode = this.memory[pc] ?? 0;
    const instrBytes = [opcode];
    this.regs.PC = (this.regs.PC + 1) & 0xffff;

    const ofCycle: MachineCycle8085 = { type: "OF", tStates: 4, address: pc, data: opcode, label: "Opcode Fetch" };
    machineCycles.push(ofCycle);

    const fetchImm8 = (): number => {
      const a = this.regs.PC;
      const v = readMem(a, "Immediate Read");
      instrBytes.push(v);
      this.regs.PC = (this.regs.PC + 1) & 0xffff;
      return v;
    };

    const fetchImm16 = (): number => {
      const lo = fetchImm8();
      const hi = fetchImm8();
      return ((hi << 8) | lo) & 0xffff;
    };

    const readReg = (idx: number): number => {
      switch (idx) {
        case 0: return this.regs.B;
        case 1: return this.regs.C;
        case 2: return this.regs.D;
        case 3: return this.regs.E;
        case 4: return this.regs.H;
        case 5: return this.regs.L;
        case 6: return readMem(this.getHL(), "Memory Read (M)");
        default: return this.regs.A;
      }
    };

    const writeReg = (idx: number, val: number): void => {
      const v = val & 0xff;
      switch (idx) {
        case 0: this.regs.B = v; break;
        case 1: this.regs.C = v; break;
        case 2: this.regs.D = v; break;
        case 3: this.regs.E = v; break;
        case 4: this.regs.H = v; break;
        case 5: this.regs.L = v; break;
        case 6: writeMem(this.getHL(), v, "Memory Write (M)"); break;
        default: this.regs.A = v; break;
      }
    };

    const add8 = (a: number, b: number, carryIn: number): number => {
      const res = a + b + carryIn;
      this.flags.AC = ((a & 0x0f) + (b & 0x0f) + carryIn) > 0x0f;
      this.flags.CY = res > 0xff;
      const masked = res & 0xff;
      this.setSZP(masked);
      return masked;
    };

    const sub8 = (a: number, b: number, borrowIn: number): number => {
      const res = a - b - borrowIn;
      this.flags.AC = ((a & 0x0f) - (b & 0x0f) - borrowIn) >= 0;
      this.flags.CY = res < 0;
      const masked = res & 0xff;
      this.setSZP(masked);
      return masked;
    };

    const checkCond = (cc: number): { taken: boolean; name: string } => {
      switch (cc) {
        case 0: return { taken: !this.flags.Z, name: "NZ" };
        case 1: return { taken: this.flags.Z, name: "Z" };
        case 2: return { taken: !this.flags.CY, name: "NC" };
        case 3: return { taken: this.flags.CY, name: "C" };
        case 4: return { taken: !this.flags.P, name: "PO" };
        case 5: return { taken: this.flags.P, name: "PE" };
        case 6: return { taken: !this.flags.S, name: "P" };
        default: return { taken: this.flags.S, name: "M" };
      }
    };

    let mnemonic = `DB ${hex2(opcode)}H`;
    let explanation = `Executed opcode ${hex2(opcode)}H.`;

    // HLT
    if (opcode === 0x76) {
      this.halted = true;
      ofCycle.tStates = 5;
      mnemonic = "HLT";
      explanation = "Halted the 8085 processor. Execution stops until reset or an unmasked interrupt occurs.";
      dataFlow.push({ from: "IR", to: "CTRL", value: "HALT" });
    }
    // MOV dst, src (0x40..0x7F excluding 0x76)
    else if (opcode >= 0x40 && opcode <= 0x7f) {
      const dst = (opcode >> 3) & 0x07;
      const src = opcode & 0x07;
      const val = readReg(src);
      writeReg(dst, val);
      const dstName = REG_NAMES[dst]!;
      const srcName = REG_NAMES[src]!;
      mnemonic = `MOV ${dstName}, ${srcName}`;
      explanation = `Copied ${hex2(val)}H from ${srcName === "M" ? `memory [${hex4(this.getHL())}H]` : `register ${srcName}`} into ${dstName === "M" ? `memory [${hex4(this.getHL())}H]` : `register ${dstName}`}.`;
      dataFlow.push({ from: srcName, to: dstName, value: `${hex2(val)}H` });
    }
    // ALU reg (0x80..0xBF)
    else if (opcode >= 0x80 && opcode <= 0xbf) {
      const aluOp = (opcode >> 3) & 0x07;
      const src = opcode & 0x07;
      const srcName = REG_NAMES[src]!;
      const val = readReg(src);
      const prevA = this.regs.A;
      switch (aluOp) {
        case 0: // ADD
          this.regs.A = add8(prevA, val, 0);
          mnemonic = `ADD ${srcName}`;
          explanation = `Added ${srcName} (${hex2(val)}H) to A (${hex2(prevA)}H) → A = ${hex2(this.regs.A)}H.`;
          dataFlow.push({ from: srcName, to: "A", value: `${hex2(this.regs.A)}H`, viaAlu: true, aluOp: "ADD" });
          break;
        case 1: // ADC
          this.regs.A = add8(prevA, val, this.flags.CY ? 1 : 0);
          mnemonic = `ADC ${srcName}`;
          explanation = `Added ${srcName} (${hex2(val)}H) + CY (${prevFlags.CY ? 1 : 0}) to A (${hex2(prevA)}H) → A = ${hex2(this.regs.A)}H.`;
          dataFlow.push({ from: srcName, to: "A", value: `${hex2(this.regs.A)}H`, viaAlu: true, aluOp: "ADC" });
          break;
        case 2: // SUB
          this.regs.A = sub8(prevA, val, 0);
          mnemonic = `SUB ${srcName}`;
          explanation = `Subtracted ${srcName} (${hex2(val)}H) from A (${hex2(prevA)}H) → A = ${hex2(this.regs.A)}H.`;
          dataFlow.push({ from: srcName, to: "A", value: `${hex2(this.regs.A)}H`, viaAlu: true, aluOp: "SUB" });
          break;
        case 3: // SBB
          this.regs.A = sub8(prevA, val, this.flags.CY ? 1 : 0);
          mnemonic = `SBB ${srcName}`;
          explanation = `Subtracted ${srcName} (${hex2(val)}H) and borrow (${prevFlags.CY ? 1 : 0}) from A (${hex2(prevA)}H) → A = ${hex2(this.regs.A)}H.`;
          dataFlow.push({ from: srcName, to: "A", value: `${hex2(this.regs.A)}H`, viaAlu: true, aluOp: "SBB" });
          break;
        case 4: // ANA
          this.regs.A = (prevA & val) & 0xff;
          this.flags.CY = false;
          this.flags.AC = true;
          this.setSZP(this.regs.A);
          mnemonic = `ANA ${srcName}`;
          explanation = `Bitwise AND: A (${hex2(prevA)}H) & ${srcName} (${hex2(val)}H) → A = ${hex2(this.regs.A)}H (CY=0, AC=1).`;
          dataFlow.push({ from: srcName, to: "A", value: `${hex2(this.regs.A)}H`, viaAlu: true, aluOp: "AND" });
          break;
        case 5: // XRA
          this.regs.A = (prevA ^ val) & 0xff;
          this.flags.CY = false;
          this.flags.AC = false;
          this.setSZP(this.regs.A);
          mnemonic = `XRA ${srcName}`;
          explanation = `Bitwise XOR: A (${hex2(prevA)}H) ^ ${srcName} (${hex2(val)}H) → A = ${hex2(this.regs.A)}H.`;
          dataFlow.push({ from: srcName, to: "A", value: `${hex2(this.regs.A)}H`, viaAlu: true, aluOp: "XOR" });
          break;
        case 6: // ORA
          this.regs.A = (prevA | val) & 0xff;
          this.flags.CY = false;
          this.flags.AC = false;
          this.setSZP(this.regs.A);
          mnemonic = `ORA ${srcName}`;
          explanation = `Bitwise OR: A (${hex2(prevA)}H) | ${srcName} (${hex2(val)}H) → A = ${hex2(this.regs.A)}H.`;
          dataFlow.push({ from: srcName, to: "A", value: `${hex2(this.regs.A)}H`, viaAlu: true, aluOp: "OR" });
          break;
        default: // CMP
          sub8(prevA, val, 0);
          mnemonic = `CMP ${srcName}`;
          explanation = `Compared A (${hex2(prevA)}H) with ${srcName} (${hex2(val)}H): ${prevA === val ? "Equal (Z=1)" : prevA < val ? "A < operand (CY=1)" : "A > operand (CY=0, Z=0)"}. A is unchanged.`;
          dataFlow.push({ from: srcName, to: "FLAGS", value: `Z=${this.flags.Z ? 1 : 0} CY=${this.flags.CY ? 1 : 0}`, viaAlu: true, aluOp: "CMP" });
          break;
      }
    } else {
      switch (opcode) {
        case 0x00:
          mnemonic = "NOP";
          explanation = "No operation — advanced PC by 1 byte (4 T-states).";
          break;
        // LXI rp, d16
        case 0x01:
        case 0x11:
        case 0x21:
        case 0x31: {
          const rp = (opcode >> 4) & 0x03;
          const word = fetchImm16();
          this.setRegPair(rp, word);
          mnemonic = `LXI ${RP_NAMES[rp]!}, ${hex4(word)}H`;
          explanation = `Loaded 16-bit immediate ${hex4(word)}H into register pair ${RP_NAMES[rp]!}.`;
          dataFlow.push({ from: "MEM", to: RP_NAMES[rp]!, value: `${hex4(word)}H` });
          break;
        }
        // STAX B / D
        case 0x02:
        case 0x12: {
          const addr = opcode === 0x02 ? this.getBC() : this.getDE();
          writeMem(addr, this.regs.A, "Memory Write (STAX)");
          mnemonic = opcode === 0x02 ? "STAX B" : "STAX D";
          explanation = `Stored Accumulator (${hex2(this.regs.A)}H) into memory [${hex4(addr)}H].`;
          dataFlow.push({ from: "A", to: "MEM", value: `${hex2(this.regs.A)}H` });
          break;
        }
        // LDAX B / D
        case 0x0a:
        case 0x1a: {
          const addr = opcode === 0x0a ? this.getBC() : this.getDE();
          this.regs.A = readMem(addr, "Memory Read (LDAX)");
          mnemonic = opcode === 0x0a ? "LDAX B" : "LDAX D";
          explanation = `Loaded Accumulator with ${hex2(this.regs.A)}H from memory [${hex4(addr)}H].`;
          dataFlow.push({ from: "MEM", to: "A", value: `${hex2(this.regs.A)}H` });
          break;
        }
        // INX rp
        case 0x03:
        case 0x13:
        case 0x23:
        case 0x33: {
          const rp = (opcode >> 4) & 0x03;
          ofCycle.tStates = 6;
          const next = (this.getRegPair(rp) + 1) & 0xffff;
          this.setRegPair(rp, next);
          mnemonic = `INX ${RP_NAMES[rp]!}`;
          explanation = `Incremented 16-bit pair ${RP_NAMES[rp]!} to ${hex4(next)}H (no flags affected).`;
          dataFlow.push({ from: RP_NAMES[rp]!, to: RP_NAMES[rp]!, value: `${hex4(next)}H` });
          break;
        }
        // DCX rp
        case 0x0b:
        case 0x1b:
        case 0x2b:
        case 0x3b: {
          const rp = (opcode >> 4) & 0x03;
          ofCycle.tStates = 6;
          const next = (this.getRegPair(rp) - 1) & 0xffff;
          this.setRegPair(rp, next);
          mnemonic = `DCX ${RP_NAMES[rp]!}`;
          explanation = `Decremented 16-bit pair ${RP_NAMES[rp]!} to ${hex4(next)}H (no flags affected).`;
          dataFlow.push({ from: RP_NAMES[rp]!, to: RP_NAMES[rp]!, value: `${hex4(next)}H` });
          break;
        }
        // INR r
        case 0x04: case 0x0c: case 0x14: case 0x1c: case 0x24: case 0x2c: case 0x34: case 0x3c: {
          const r = (opcode >> 3) & 0x07;
          const prev = readReg(r);
          const next = (prev + 1) & 0xff;
          writeReg(r, next);
          this.flags.AC = (prev & 0x0f) + 1 > 0x0f;
          this.setSZP(next);
          // CY is NOT modified by INR in Intel 8085!
          mnemonic = `INR ${REG_NAMES[r]!}`;
          explanation = `Incremented ${REG_NAMES[r]!} from ${hex2(prev)}H to ${hex2(next)}H (CY flag preserved).`;
          dataFlow.push({ from: REG_NAMES[r]!, to: REG_NAMES[r]!, value: `${hex2(next)}H`, viaAlu: true, aluOp: "INC" });
          break;
        }
        // DCR r
        case 0x05: case 0x0d: case 0x15: case 0x1d: case 0x25: case 0x2d: case 0x35: case 0x3d: {
          const r = (opcode >> 3) & 0x07;
          const prev = readReg(r);
          const next = (prev - 1) & 0xff;
          writeReg(r, next);
          this.flags.AC = (prev & 0x0f) !== 0;
          this.setSZP(next);
          // CY is NOT modified by DCR in Intel 8085!
          mnemonic = `DCR ${REG_NAMES[r]!}`;
          explanation = `Decremented ${REG_NAMES[r]!} from ${hex2(prev)}H to ${hex2(next)}H (CY flag preserved).`;
          dataFlow.push({ from: REG_NAMES[r]!, to: REG_NAMES[r]!, value: `${hex2(next)}H`, viaAlu: true, aluOp: "DEC" });
          break;
        }
        // MVI r, d8
        case 0x06: case 0x0e: case 0x16: case 0x1e: case 0x26: case 0x2e: case 0x36: case 0x3e: {
          const r = (opcode >> 3) & 0x07;
          const imm = fetchImm8();
          writeReg(r, imm);
          mnemonic = `MVI ${REG_NAMES[r]!}, ${hex2(imm)}H`;
          explanation = `Loaded immediate byte ${hex2(imm)}H into ${REG_NAMES[r]! === "M" ? `memory [${hex4(this.getHL())}H]` : `register ${REG_NAMES[r]!}`}.`;
          dataFlow.push({ from: "MEM", to: REG_NAMES[r]!, value: `${hex2(imm)}H` });
          break;
        }
        // DAD rp
        case 0x09: case 0x19: case 0x29: case 0x39: {
          const rp = (opcode >> 4) & 0x03;
          const sum = this.getHL() + this.getRegPair(rp);
          this.flags.CY = sum > 0xffff;
          this.setRegPair(2, sum & 0xffff);
          machineCycles.push({ type: "BI", tStates: 3, address: this.getHL(), data: 0, label: "Bus Idle (16-bit Add Lo)" });
          machineCycles.push({ type: "BI", tStates: 3, address: this.getHL(), data: 0, label: "Bus Idle (16-bit Add Hi)" });
          mnemonic = `DAD ${RP_NAMES[rp]!}`;
          explanation = `Added 16-bit pair ${RP_NAMES[rp]!} to HL → HL = ${hex4(this.getHL())}H, CY = ${this.flags.CY ? 1 : 0}.`;
          dataFlow.push({ from: RP_NAMES[rp]!, to: "HL", value: `${hex4(this.getHL())}H`, viaAlu: true, aluOp: "ADD16" });
          break;
        }
        // Rotates & accumulator flags
        case 0x07: { // RLC
          const bit7 = (this.regs.A >> 7) & 1;
          this.regs.A = ((this.regs.A << 1) | bit7) & 0xff;
          this.flags.CY = bit7 === 1;
          mnemonic = "RLC";
          explanation = `Rotated A left: bit 7 (${bit7}) moved to bit 0 and CY → A = ${hex2(this.regs.A)}H.`;
          dataFlow.push({ from: "A", to: "A", value: `${hex2(this.regs.A)}H`, viaAlu: true, aluOp: "RLC" });
          break;
        }
        case 0x0f: { // RRC
          const bit0 = this.regs.A & 1;
          this.regs.A = ((this.regs.A >> 1) | (bit0 << 7)) & 0xff;
          this.flags.CY = bit0 === 1;
          mnemonic = "RRC";
          explanation = `Rotated A right: bit 0 (${bit0}) moved to bit 7 and CY → A = ${hex2(this.regs.A)}H.`;
          dataFlow.push({ from: "A", to: "A", value: `${hex2(this.regs.A)}H`, viaAlu: true, aluOp: "RRC" });
          break;
        }
        case 0x17: { // RAL
          const bit7 = (this.regs.A >> 7) & 1;
          this.regs.A = ((this.regs.A << 1) | (this.flags.CY ? 1 : 0)) & 0xff;
          this.flags.CY = bit7 === 1;
          mnemonic = "RAL";
          explanation = `Rotated A left through Carry → A = ${hex2(this.regs.A)}H, CY = ${bit7}.`;
          dataFlow.push({ from: "A", to: "A", value: `${hex2(this.regs.A)}H`, viaAlu: true, aluOp: "RAL" });
          break;
        }
        case 0x1f: { // RAR
          const bit0 = this.regs.A & 1;
          this.regs.A = ((this.regs.A >> 1) | (this.flags.CY ? 0x80 : 0)) & 0xff;
          this.flags.CY = bit0 === 1;
          mnemonic = "RAR";
          explanation = `Rotated A right through Carry → A = ${hex2(this.regs.A)}H, CY = ${bit0}.`;
          dataFlow.push({ from: "A", to: "A", value: `${hex2(this.regs.A)}H`, viaAlu: true, aluOp: "RAR" });
          break;
        }
        case 0x27: { // DAA
          let a = this.regs.A;
          let adjust = 0;
          let cy = this.flags.CY;
          let ac = false;
          if ((a & 0x0f) > 9 || this.flags.AC) {
            adjust |= 0x06;
            if ((a & 0x0f) + 6 > 0x0f) ac = true;
          }
          if (a > 0x99 || this.flags.CY || ((a + adjust) >> 4) > 9) {
            adjust |= 0x60;
            cy = true;
          }
          this.regs.A = (a + adjust) & 0xff;
          this.flags.AC = ac;
          this.flags.CY = cy;
          this.setSZP(this.regs.A);
          mnemonic = "DAA";
          explanation = `Decimal Adjust Accumulator for BCD: adjusted by ${hex2(adjust)}H → A = ${hex2(this.regs.A)}H.`;
          dataFlow.push({ from: "A", to: "A", value: `${hex2(this.regs.A)}H`, viaAlu: true, aluOp: "DAA" });
          break;
        }
        case 0x2f:
          this.regs.A = (~this.regs.A) & 0xff;
          mnemonic = "CMA";
          explanation = `Complemented all bits of A → A = ${hex2(this.regs.A)}H.`;
          dataFlow.push({ from: "A", to: "A", value: `${hex2(this.regs.A)}H`, viaAlu: true, aluOp: "NOT" });
          break;
        case 0x37:
          this.flags.CY = true;
          mnemonic = "STC";
          explanation = "Set Carry flag CY = 1.";
          break;
        case 0x3f:
          this.flags.CY = !this.flags.CY;
          mnemonic = "CMC";
          explanation = `Complemented Carry flag → CY = ${this.flags.CY ? 1 : 0}.`;
          break;
        // Direct memory transfers
        case 0x22: { // SHLD
          const addr = fetchImm16();
          writeMem(addr, this.regs.L, "Memory Write (L)");
          writeMem((addr + 1) & 0xffff, this.regs.H, "Memory Write (H)");
          mnemonic = `SHLD ${hex4(addr)}H`;
          explanation = `Stored L (${hex2(this.regs.L)}H) at [${hex4(addr)}H] and H (${hex2(this.regs.H)}H) at [${hex4((addr + 1) & 0xffff)}H].`;
          dataFlow.push({ from: "HL", to: "MEM", value: `${hex4(this.getHL())}H` });
          break;
        }
        case 0x2a: { // LHLD
          const addr = fetchImm16();
          this.regs.L = readMem(addr, "Memory Read (L)");
          this.regs.H = readMem((addr + 1) & 0xffff, "Memory Read (H)");
          mnemonic = `LHLD ${hex4(addr)}H`;
          explanation = `Loaded HL = ${hex4(this.getHL())}H from [${hex4(addr)}H..${hex4((addr + 1) & 0xffff)}H].`;
          dataFlow.push({ from: "MEM", to: "HL", value: `${hex4(this.getHL())}H` });
          break;
        }
        case 0x32: { // STA
          const addr = fetchImm16();
          writeMem(addr, this.regs.A, "Memory Write (STA)");
          mnemonic = `STA ${hex4(addr)}H`;
          explanation = `Stored A (${hex2(this.regs.A)}H) at memory address ${hex4(addr)}H.`;
          dataFlow.push({ from: "A", to: "MEM", value: `${hex2(this.regs.A)}H` });
          break;
        }
        case 0x3a: { // LDA
          const addr = fetchImm16();
          this.regs.A = readMem(addr, "Memory Read (LDA)");
          mnemonic = `LDA ${hex4(addr)}H`;
          explanation = `Loaded A = ${hex2(this.regs.A)}H from memory address ${hex4(addr)}H.`;
          dataFlow.push({ from: "MEM", to: "A", value: `${hex2(this.regs.A)}H` });
          break;
        }
        // Immediate ALU
        case 0xc6: case 0xce: case 0xd6: case 0xde: case 0xe6: case 0xee: case 0xf6: case 0xfe: {
          const imm = fetchImm8();
          const prevA = this.regs.A;
          if (opcode === 0xc6) {
            this.regs.A = add8(prevA, imm, 0);
            mnemonic = `ADI ${hex2(imm)}H`;
            explanation = `Added immediate ${hex2(imm)}H to A (${hex2(prevA)}H) → A = ${hex2(this.regs.A)}H.`;
            dataFlow.push({ from: "MEM", to: "A", value: `${hex2(this.regs.A)}H`, viaAlu: true, aluOp: "ADD" });
          } else if (opcode === 0xce) {
            this.regs.A = add8(prevA, imm, this.flags.CY ? 1 : 0);
            mnemonic = `ACI ${hex2(imm)}H`;
            explanation = `Added immediate ${hex2(imm)}H + CY to A → A = ${hex2(this.regs.A)}H.`;
            dataFlow.push({ from: "MEM", to: "A", value: `${hex2(this.regs.A)}H`, viaAlu: true, aluOp: "ADC" });
          } else if (opcode === 0xd6) {
            this.regs.A = sub8(prevA, imm, 0);
            mnemonic = `SUI ${hex2(imm)}H`;
            explanation = `Subtracted immediate ${hex2(imm)}H from A (${hex2(prevA)}H) → A = ${hex2(this.regs.A)}H.`;
            dataFlow.push({ from: "MEM", to: "A", value: `${hex2(this.regs.A)}H`, viaAlu: true, aluOp: "SUB" });
          } else if (opcode === 0xde) {
            this.regs.A = sub8(prevA, imm, this.flags.CY ? 1 : 0);
            mnemonic = `SBI ${hex2(imm)}H`;
            explanation = `Subtracted immediate ${hex2(imm)}H + borrow from A → A = ${hex2(this.regs.A)}H.`;
            dataFlow.push({ from: "MEM", to: "A", value: `${hex2(this.regs.A)}H`, viaAlu: true, aluOp: "SBB" });
          } else if (opcode === 0xe6) {
            this.regs.A = (prevA & imm) & 0xff;
            this.flags.CY = false;
            this.flags.AC = true;
            this.setSZP(this.regs.A);
            mnemonic = `ANI ${hex2(imm)}H`;
            explanation = `Bitwise AND A with ${hex2(imm)}H → A = ${hex2(this.regs.A)}H.`;
            dataFlow.push({ from: "MEM", to: "A", value: `${hex2(this.regs.A)}H`, viaAlu: true, aluOp: "AND" });
          } else if (opcode === 0xee) {
            this.regs.A = (prevA ^ imm) & 0xff;
            this.flags.CY = false;
            this.flags.AC = false;
            this.setSZP(this.regs.A);
            mnemonic = `XRI ${hex2(imm)}H`;
            explanation = `Bitwise XOR A with ${hex2(imm)}H → A = ${hex2(this.regs.A)}H.`;
            dataFlow.push({ from: "MEM", to: "A", value: `${hex2(this.regs.A)}H`, viaAlu: true, aluOp: "XOR" });
          } else if (opcode === 0xf6) {
            this.regs.A = (prevA | imm) & 0xff;
            this.flags.CY = false;
            this.flags.AC = false;
            this.setSZP(this.regs.A);
            mnemonic = `ORI ${hex2(imm)}H`;
            explanation = `Bitwise OR A with ${hex2(imm)}H → A = ${hex2(this.regs.A)}H.`;
            dataFlow.push({ from: "MEM", to: "A", value: `${hex2(this.regs.A)}H`, viaAlu: true, aluOp: "OR" });
          } else {
            sub8(prevA, imm, 0);
            mnemonic = `CPI ${hex2(imm)}H`;
            explanation = `Compared A (${hex2(prevA)}H) with immediate ${hex2(imm)}H → Z=${this.flags.Z ? 1 : 0}, CY=${this.flags.CY ? 1 : 0}.`;
            dataFlow.push({ from: "MEM", to: "FLAGS", value: `Z=${this.flags.Z ? 1 : 0} CY=${this.flags.CY ? 1 : 0}`, viaAlu: true, aluOp: "CMP" });
          }
          break;
        }
        // Unconditional & Conditional Jumps
        case 0xc3: {
          const addr = fetchImm16();
          this.regs.PC = addr;
          mnemonic = `JMP ${hex4(addr)}H`;
          explanation = `Unconditionally jumped to address ${hex4(addr)}H.`;
          dataFlow.push({ from: "MEM", to: "PC", value: `${hex4(addr)}H` });
          break;
        }
        case 0xc2: case 0xca: case 0xd2: case 0xda: case 0xe2: case 0xea: case 0xf2: case 0xfa: {
          const cond = checkCond((opcode >> 3) & 0x07);
          const addr = fetchImm16();
          mnemonic = `J${cond.name} ${hex4(addr)}H`;
          if (cond.taken) {
            this.regs.PC = addr;
            explanation = `Condition ${cond.name} is TRUE — jumped to ${hex4(addr)}H.`;
            dataFlow.push({ from: "MEM", to: "PC", value: `${hex4(addr)}H` });
          } else {
            // Not taken in 8085 uses 7 T-states instead of 10
            machineCycles.pop();
            explanation = `Condition ${cond.name} is FALSE — continued to ${hex4(this.regs.PC)}H.`;
          }
          break;
        }
        // CALL & Conditional CALL
        case 0xcd: {
          const addr = fetchImm16();
          ofCycle.tStates = 6;
          push16(this.regs.PC);
          this.regs.PC = addr;
          mnemonic = `CALL ${hex4(addr)}H`;
          explanation = `Pushed return address ${hex4(prevRegs.PC + 3)}H to stack and called subroutine at ${hex4(addr)}H.`;
          dataFlow.push({ from: "PC", to: "STACK", value: `${hex4((prevRegs.PC + 3) & 0xffff)}H` });
          break;
        }
        case 0xc4: case 0xcc: case 0xd4: case 0xdc: case 0xe4: case 0xec: case 0xf4: case 0xfc: {
          const cond = checkCond((opcode >> 3) & 0x07);
          const addr = fetchImm16();
          mnemonic = `C${cond.name} ${hex4(addr)}H`;
          if (cond.taken) {
            ofCycle.tStates = 6;
            push16(this.regs.PC);
            this.regs.PC = addr;
            explanation = `Condition ${cond.name} TRUE — called subroutine at ${hex4(addr)}H.`;
            dataFlow.push({ from: "PC", to: "STACK", value: `${hex4((prevRegs.PC + 3) & 0xffff)}H` });
          } else {
            ofCycle.tStates = 6;
            machineCycles.pop();
            explanation = `Condition ${cond.name} FALSE — skipped subroutine call.`;
          }
          break;
        }
        // RET & Conditional RET
        case 0xc9: {
          this.regs.PC = pop16();
          mnemonic = "RET";
          explanation = `Popped return address ${hex4(this.regs.PC)}H from stack into PC.`;
          dataFlow.push({ from: "STACK", to: "PC", value: `${hex4(this.regs.PC)}H` });
          break;
        }
        case 0xc0: case 0xc8: case 0xd0: case 0xd8: case 0xe0: case 0xe8: case 0xf0: case 0xf8: {
          const cond = checkCond((opcode >> 3) & 0x07);
          ofCycle.tStates = 6;
          mnemonic = `R${cond.name}`;
          if (cond.taken) {
            this.regs.PC = pop16();
            explanation = `Condition ${cond.name} TRUE — returned to ${hex4(this.regs.PC)}H.`;
            dataFlow.push({ from: "STACK", to: "PC", value: `${hex4(this.regs.PC)}H` });
          } else {
            explanation = `Condition ${cond.name} FALSE — did not return.`;
          }
          break;
        }
        // PUSH & POP
        case 0xc5: case 0xd5: case 0xe5: case 0xf5: {
          const rp = (opcode >> 4) & 0x03;
          ofCycle.tStates = 6;
          const val = rp === 3 ? ((this.regs.A << 8) | this.getFlagByte()) : this.getRegPair(rp);
          push16(val);
          mnemonic = `PUSH ${RP_PSW_NAMES[rp]!}`;
          explanation = `Pushed ${RP_PSW_NAMES[rp]!} (${hex4(val)}H) onto stack at SP = ${hex4(this.regs.SP)}H.`;
          dataFlow.push({ from: RP_PSW_NAMES[rp]!, to: "STACK", value: `${hex4(val)}H` });
          break;
        }
        case 0xc1: case 0xd1: case 0xe1: case 0xf1: {
          const rp = (opcode >> 4) & 0x03;
          const val = pop16();
          if (rp === 3) {
            this.regs.A = (val >> 8) & 0xff;
            this.setFlagByte(val & 0xff);
          } else {
            this.setRegPair(rp, val);
          }
          mnemonic = `POP ${RP_PSW_NAMES[rp]!}`;
          explanation = `Popped ${hex4(val)}H from stack into ${RP_PSW_NAMES[rp]!}.`;
          dataFlow.push({ from: "STACK", to: RP_PSW_NAMES[rp]!, value: `${hex4(val)}H` });
          break;
        }
        // RST 0..7
        case 0xc7: case 0xcf: case 0xd7: case 0xdf: case 0xe7: case 0xef: case 0xf7: case 0xff: {
          const n = (opcode >> 3) & 0x07;
          ofCycle.tStates = 6;
          push16(this.regs.PC);
          this.regs.PC = n * 8;
          mnemonic = `RST ${n}`;
          explanation = `Software restart RST ${n}: pushed PC and jumped to vector ${hex4(n * 8)}H.`;
          dataFlow.push({ from: "PC", to: "STACK", value: `${hex4(prevRegs.PC + 1)}H` });
          break;
        }
        // Stack / HL exchange
        case 0xe3: { // XTHL
          const lo = readMem(this.regs.SP, "Stack Read (Lo)");
          const hi = readMem((this.regs.SP + 1) & 0xffff, "Stack Read (Hi)");
          writeMem(this.regs.SP, this.regs.L, "Stack Write (L)");
          writeMem((this.regs.SP + 1) & 0xffff, this.regs.H, "Stack Write (H)");
          this.regs.L = lo;
          this.regs.H = hi;
          mnemonic = "XTHL";
          explanation = `Exchanged HL with top of stack → HL = ${hex4(this.getHL())}H.`;
          dataFlow.push({ from: "STACK", to: "HL", value: `${hex4(this.getHL())}H` });
          break;
        }
        case 0xe9: // PCHL
          ofCycle.tStates = 6;
          this.regs.PC = this.getHL();
          mnemonic = "PCHL";
          explanation = `Loaded PC with HL (${hex4(this.regs.PC)}H).`;
          dataFlow.push({ from: "HL", to: "PC", value: `${hex4(this.regs.PC)}H` });
          break;
        case 0xeb: { // XCHG
          const h = this.regs.H;
          const l = this.regs.L;
          this.regs.H = this.regs.D;
          this.regs.L = this.regs.E;
          this.regs.D = h;
          this.regs.E = l;
          mnemonic = "XCHG";
          explanation = `Exchanged HL and DE → HL = ${hex4(this.getHL())}H, DE = ${hex4(this.getDE())}H.`;
          dataFlow.push({ from: "DE", to: "HL", value: `${hex4(this.getHL())}H` });
          break;
        }
        case 0xf9: // SPHL
          ofCycle.tStates = 6;
          this.regs.SP = this.getHL();
          mnemonic = "SPHL";
          explanation = `Copied HL (${hex4(this.regs.SP)}H) into Stack Pointer SP.`;
          dataFlow.push({ from: "HL", to: "SP", value: `${hex4(this.regs.SP)}H` });
          break;
        // I/O instructions
        case 0xd3: { // OUT port
          const port = fetchImm8();
          const prevPort = this.ioPorts[port] ?? 0;
          ioDiffs.push({ port, prev: prevPort });
          this.ioPorts[port] = this.regs.A;
          ioWrites.push({ port, value: this.regs.A });
          machineCycles.push({ type: "IOW", tStates: 3, address: (port << 8) | port, data: this.regs.A, label: `I/O Write (Port ${hex2(port)}H)` });
          this.ioHandlers.onPortWrite?.(port, this.regs.A);
          mnemonic = `OUT ${hex2(port)}H`;
          explanation = `Sent A (${hex2(this.regs.A)}H) to output port ${hex2(port)}H.`;
          dataFlow.push({ from: "A", to: "IO", value: `${hex2(this.regs.A)}H → P${hex2(port)}` });
          break;
        }
        case 0xdb: { // IN port
          const port = fetchImm8();
          const hooked = this.ioHandlers.onPortRead?.(port);
          const val = (hooked !== undefined ? hooked : (this.ioPorts[port] ?? 0)) & 0xff;
          this.regs.A = val;
          ioReads.push({ port, value: val });
          machineCycles.push({ type: "IOR", tStates: 3, address: (port << 8) | port, data: val, label: `I/O Read (Port ${hex2(port)}H)` });
          mnemonic = `IN ${hex2(port)}H`;
          explanation = `Read ${hex2(val)}H from input port ${hex2(port)}H into A.`;
          dataFlow.push({ from: "IO", to: "A", value: `${hex2(val)}H ← P${hex2(port)}` });
          break;
        }
        // Interrupt control
        case 0xf3:
          this.interrupts.IE = false;
          mnemonic = "DI";
          explanation = "Disabled maskable interrupts (IE = 0). TRAP remains active.";
          break;
        case 0xfb:
          this.interrupts.IE = true;
          mnemonic = "EI";
          explanation = "Enabled maskable interrupts (IE = 1).";
          break;
        case 0x30: { // SIM
          const a = this.regs.A;
          if (a & 0x08) {
            this.interrupts.IM55 = (a & 0x01) !== 0;
            this.interrupts.IM65 = (a & 0x02) !== 0;
            this.interrupts.IM75 = (a & 0x04) !== 0;
          }
          if (a & 0x10) this.interrupts.pendingRST75 = false;
          if (a & 0x40) this.interrupts.sod = (a & 0x80) !== 0;
          mnemonic = "SIM";
          explanation = `Set Interrupt Mask from A (${hex2(a)}H): M7.5=${this.interrupts.IM75 ? 1 : 0}, M6.5=${this.interrupts.IM65 ? 1 : 0}, M5.5=${this.interrupts.IM55 ? 1 : 0}.`;
          break;
        }
        case 0x20: { // RIM
          const v =
            (this.interrupts.sid ? 0x80 : 0) |
            (this.interrupts.pendingRST75 ? 0x40 : 0) |
            (this.interrupts.pendingRST65 ? 0x20 : 0) |
            (this.interrupts.pendingRST55 ? 0x10 : 0) |
            (this.interrupts.IE ? 0x08 : 0) |
            (this.interrupts.IM75 ? 0x04 : 0) |
            (this.interrupts.IM65 ? 0x02 : 0) |
            (this.interrupts.IM55 ? 0x01 : 0);
          this.regs.A = v;
          mnemonic = "RIM";
          explanation = `Read Interrupt Mask into A = ${hex2(v)}H (IE=${this.interrupts.IE ? 1 : 0}).`;
          break;
        }
        default:
          mnemonic = `UNDEF ${hex2(opcode)}H`;
          explanation = `Undocumented opcode ${hex2(opcode)}H treated as NOP.`;
          break;
      }
    }

    return this.finalizeStep(
      pc,
      opcode,
      instrBytes,
      mnemonic,
      explanation,
      prevRegs,
      prevFlags,
      prevInterrupts,
      prevHalted,
      prevTStates,
      prevInstructions,
      memoryDiffs,
      ioDiffs,
      memoryWrites,
      memoryReads,
      ioWrites,
      ioReads,
      machineCycles,
      dataFlow,
    );
  }

  private finalizeStep(
    pc: number,
    opcode: number,
    bytes: number[],
    mnemonic: string,
    explanation: string,
    prevRegs: Registers8085,
    prevFlags: Flags8085,
    prevInterrupts: InterruptState8085,
    prevHalted: boolean,
    prevTStates: number,
    prevInstructions: number,
    memoryDiffs: Array<{ address: number; prev: number }>,
    ioDiffs: Array<{ port: number; prev: number }>,
    memoryWrites: Array<{ address: number; prev: number; next: number }>,
    memoryReads: Array<{ address: number; value: number }>,
    ioWrites: Array<{ port: number; value: number }>,
    ioReads: Array<{ port: number; value: number }>,
    machineCycles: MachineCycle8085[],
    dataFlow: DataFlowStep[],
  ): ExecutionEvent8085 {
    const tStates = machineCycles.reduce((acc, c) => acc + c.tStates, 0);
    this.totalTStates += tStates;
    this.totalInstructions += 1;

    const changedRegisters = (Object.keys(this.regs) as Array<keyof Registers8085>).filter(
      (k) => this.regs[k] !== prevRegs[k],
    );
    const changedFlags = (Object.keys(this.flags) as Array<keyof Flags8085>).filter(
      (k) => this.flags[k] !== prevFlags[k],
    );

    const sourceLine = this.addressToLine.get(pc);
    const event: ExecutionEvent8085 = {
      stepNumber: this.totalInstructions,
      pc,
      nextPc: this.regs.PC,
      opcode,
      bytes,
      mnemonic,
      ...(sourceLine !== undefined ? { sourceLine } : {}),
      changedRegisters,
      changedFlags,
      memoryWrites,
      memoryReads,
      ioWrites,
      ioReads,
      machineCycles,
      tStates,
      explanation,
      dataFlow,
    };

    this.history.push({
      regs: prevRegs,
      flags: prevFlags,
      interrupts: prevInterrupts,
      halted: prevHalted,
      totalTStates: prevTStates,
      totalInstructions: prevInstructions,
      memoryDiffs,
      ioDiffs,
      event,
    });
    if (this.history.length > this.maxHistory) {
      this.history.shift();
    }

    return event;
  }

  run(maxSteps = 10000): { steps: number; reason: "halted" | "breakpoint" | "limit"; lastEvent: ExecutionEvent8085 | null } {
    let steps = 0;
    let lastEvent: ExecutionEvent8085 | null = null;
    while (!this.halted && steps < maxSteps) {
      if (steps > 0 && this.breakpoints.has(this.regs.PC)) {
        return { steps, reason: "breakpoint", lastEvent };
      }
      const ev = this.step();
      if (!ev) break;
      lastEvent = ev;
      steps++;
    }
    return { steps, reason: this.halted ? "halted" : "limit", lastEvent };
  }
}