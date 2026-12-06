export interface Flags8085 {
  S: boolean;  // Sign (bit 7)
  Z: boolean;  // Zero (bit 6)
  AC: boolean; // Auxiliary Carry (bit 4)
  P: boolean;  // Parity (bit 2, true if even number of 1s)
  CY: boolean; // Carry (bit 0)
}

export interface Registers8085 {
  A: number;
  B: number;
  C: number;
  D: number;
  E: number;
  H: number;
  L: number;
  SP: number;
  PC: number;
}

export interface InterruptState8085 {
  IE: boolean;
  IM75: boolean;
  IM65: boolean;
  IM55: boolean;
  pendingTRAP: boolean;
  pendingRST75: boolean;
  pendingRST65: boolean;
  pendingRST55: boolean;
  pendingINTR: boolean;
  intrVector: number; // default 0xFF (RST 7)
  sod: boolean;
  sid: boolean;
}

export type MachineCycleType =
  | "OF"   // Opcode Fetch (4T or 6T)
  | "MR"   // Memory Read (3T)
  | "MW"   // Memory Write (3T)
  | "IOR"  // I/O Read (3T)
  | "IOW"  // I/O Write (3T)
  | "INA"  // Interrupt Acknowledge (6T)
  | "BI";  // Bus Idle (2T-3T)

export interface MachineCycle8085 {
  type: MachineCycleType;
  tStates: number;
  address: number;
  data: number;
  label: string;
}

export interface DataFlowStep {
  from: string;
  to: string;
  value: string;
  viaAlu?: boolean;
  aluOp?: string;
}

export interface ExecutionEvent8085 {
  stepNumber: number;
  pc: number;
  nextPc: number;
  opcode: number;
  bytes: number[];
  mnemonic: string;
  sourceLine?: number;
  changedRegisters: Array<keyof Registers8085>;
  changedFlags: Array<keyof Flags8085>;
  memoryWrites: Array<{ address: number; prev: number; next: number }>;
  memoryReads: Array<{ address: number; value: number }>;
  ioWrites: Array<{ port: number; value: number }>;
  ioReads: Array<{ port: number; value: number }>;
  machineCycles: MachineCycle8085[];
  tStates: number;
  explanation: string;
  dataFlow: DataFlowStep[];
}

export interface HistorySnapshot8085 {
  regs: Registers8085;
  flags: Flags8085;
  interrupts: InterruptState8085;
  halted: boolean;
  totalTStates: number;
  totalInstructions: number;
  memoryDiffs: Array<{ address: number; prev: number }>;
  ioDiffs: Array<{ port: number; prev: number }>;
  event: ExecutionEvent8085;
}

export interface AssembleError8085 {
  line: number;
  message: string;
  source: string;
}

export interface AssembledLine8085 {
  line: number;
  address: number;
  bytes: number[];
  source: string;
  mnemonic: string;
}

export interface AssembledProgram8085 {
  ok: boolean;
  errors: AssembleError8085[];
  origin: number;
  bytes: Map<number, number>;
  lines: AssembledLine8085[];
  symbols: Record<string, number>;
  addressToLine: Map<number, number>;
  lineToAddress: Map<number, number>;
}

export interface Example8085 {
  id: string;
  title: string;
  category: string;
  description: string;
  code: string;
  preloadMemory?: Record<number, number>;
}