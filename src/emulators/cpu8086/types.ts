export interface Flags8086 {
  CF: boolean; // Carry
  PF: boolean; // Parity
  AF: boolean; // Auxiliary Carry
  ZF: boolean; // Zero
  SF: boolean; // Sign
  TF: boolean; // Trap
  IF: boolean; // Interrupt Enable
  DF: boolean; // Direction
  OF: boolean; // Overflow
}

export interface Registers8086 {
  AX: number;
  BX: number;
  CX: number;
  DX: number;
  SP: number;
  BP: number;
  SI: number;
  DI: number;
  CS: number;
  DS: number;
  SS: number;
  ES: number;
  IP: number;
}

export type OperandKind8086 =
  | { type: "reg16"; name: "AX" | "BX" | "CX" | "DX" | "SP" | "BP" | "SI" | "DI" }
  | { type: "reg8"; name: "AL" | "AH" | "BL" | "BH" | "CL" | "CH" | "DL" | "DH" }
  | { type: "seg"; name: "CS" | "DS" | "SS" | "ES" }
  | { type: "imm"; value: number; raw: string }
  | { type: "mem"; expr: string; size?: 8 | 16; segmentOverride?: "CS" | "DS" | "SS" | "ES" }
  | { type: "label"; name: string };

export interface DecodedInstruction8086 {
  address: number; // offset inside CS
  length: number;
  bytes: number[];
  line: number;
  source: string;
  mnemonic: string;
  op: string;
  repPrefix?: "REP" | "REPE" | "REPNE";
  operands: OperandKind8086[];
}

export interface AssembleError8086 {
  line: number;
  message: string;
  source: string;
}

export interface SymbolEntry8086 {
  name: string;
  segment: "CODE" | "DATA" | "CONST";
  offset: number;
  size: 8 | 16;
}

export interface AssembledProgram8086 {
  ok: boolean;
  errors: AssembleError8086[];
  codeSegment: number;
  dataSegment: number;
  stackSegment: number;
  entryIp: number;
  instructions: Map<number, DecodedInstruction8086>;
  instructionList: DecodedInstruction8086[];
  dataBytes: Map<number, number>; // offset in DS -> byte
  symbols: Record<string, SymbolEntry8086>;
  lineToOffset: Map<number, number>;
  offsetToLine: Map<number, number>;
}

export interface InterruptLog8086 {
  intNum: number;
  ah: number;
  description: string;
  inputs: string;
  outputs: string;
}

export interface ExecutionEvent8086 {
  stepNumber: number;
  cs: number;
  ip: number;
  physicalAddress: number;
  mnemonic: string;
  bytes: number[];
  sourceLine?: number;
  changedRegisters: Array<keyof Registers8086>;
  changedFlags: Array<keyof Flags8086>;
  prefetchQueue: number[];
  queueFlushed: boolean;
  terminalOutput?: string;
  interruptLog?: InterruptLog8086;
  explanation: string;
}

export interface HistorySnapshot8086 {
  regs: Registers8086;
  flags: Flags8086;
  halted: boolean;
  waitingForInput: boolean;
  terminalText: string;
  cursorRow: number;
  cursorCol: number;
  prefetchQueue: number[];
  totalInstructions: number;
  memoryDiffs: Array<{ physAddr: number; prev: number }>;
  event: ExecutionEvent8086;
}

export interface Example8086 {
  id: string;
  title: string;
  category: string;
  description: string;
  code: string;
}