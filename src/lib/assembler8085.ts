import { hex2, hex4 } from "@/lib/dyna85Cpu";

export interface AssembledLine {
  lineNo: number;
  addr: number;
  bytes: number[];
  source: string;
}

export interface AssembleResult {
  ok: boolean;
  startAddr: number;
  bytes: Record<number, number>;
  lines: AssembledLine[];
  errors: Array<{ lineNo: number; message: string }>;
}

const REG_CODE: Record<string, number> = {
  B: 0,
  C: 1,
  D: 2,
  E: 3,
  H: 4,
  L: 5,
  M: 6,
  A: 7,
};

const RP_CODE: Record<string, number> = {
  B: 0,
  BC: 0,
  D: 1,
  DE: 1,
  H: 2,
  HL: 2,
  SP: 3,
};

const PUSH_RP_CODE: Record<string, number> = {
  B: 0,
  BC: 0,
  D: 1,
  DE: 1,
  H: 2,
  HL: 2,
  PSW: 3,
};

const ZERO_OP: Record<string, number> = {
  NOP: 0x00,
  RLC: 0x07,
  RRC: 0x0f,
  RAL: 0x17,
  RAR: 0x1f,
  DAA: 0x27,
  CMA: 0x2f,
  STC: 0x37,
  CMC: 0x3f,
  HLT: 0x76,
  RNZ: 0xc0,
  RZ: 0xc8,
  RET: 0xc9,
  RNC: 0xd0,
  RC: 0xd8,
  RPO: 0xe0,
  XTHL: 0xe3,
  RPE: 0xe8,
  PCHL: 0xe9,
  XCHG: 0xeb,
  RP: 0xf0,
  DI: 0xf3,
  RM: 0xf8,
  SPHL: 0xf9,
  EI: 0xfb,
};

const IMM8_OP: Record<string, number> = {
  ADI: 0xc6,
  ACI: 0xce,
  OUT: 0xd3,
  SUI: 0xd6,
  IN: 0xdb,
  SBI: 0xde,
  ANI: 0xe6,
  XRI: 0xee,
  ORI: 0xf6,
  CPI: 0xfe,
};

const ADDR16_OP: Record<string, number> = {
  SHLD: 0x22,
  LHLD: 0x2a,
  STA: 0x32,
  LDA: 0x3a,
  JNZ: 0xc2,
  JMP: 0xc3,
  CNZ: 0xc4,
  JZ: 0xca,
  CZ: 0xcc,
  CALL: 0xcd,
  JNC: 0xd2,
  CNC: 0xd4,
  JC: 0xda,
  CC: 0xdc,
  JPO: 0xe2,
  CPO: 0xe4,
  JPE: 0xea,
  CPE: 0xec,
  JP: 0xf2,
  CP: 0xf4,
  JM: 0xfa,
  CM: 0xfc,
};

const ALU_REG_BASE: Record<string, number> = {
  ADD: 0x80,
  ADC: 0x88,
  SUB: 0x90,
  SBB: 0x98,
  ANA: 0xa0,
  XRA: 0xa8,
  ORA: 0xb0,
  CMP: 0xb8,
};

function parseNumber(raw: string, labels: Record<string, number>): number | null {
  const s = raw.trim().toUpperCase();
  if (!s) return null;
  if (s in labels) return labels[s] ?? null;
  if (/^0X[0-9A-F]+$/.test(s)) return Number.parseInt(s.slice(2), 16);
  if (/^[0-9][0-9A-F]*H$/.test(s)) return Number.parseInt(s.slice(0, -1), 16);
  if (/^[0-9A-F]+H$/.test(s)) return Number.parseInt(s.slice(0, -1), 16);
  if (/^[0-9]+$/.test(s)) return Number.parseInt(s, 10);
  return null;
}

interface ParsedStmt {
  lineNo: number;
  rawLine: string;
  op: string;
  args: string[];
}

export function assemble8085(source: string, defaultOrg = 0xc000): AssembleResult {
  const rawLines = source.split(/\r?\n/);
  const labels: Record<string, number> = {};
  const stmts: ParsedStmt[] = [];
  const errors: Array<{ lineNo: number; message: string }> = [];

  // Pass 1: parse labels and compute instruction addresses
  let pc = defaultOrg & 0xffff;
  let startAddr = defaultOrg & 0xffff;
  let setStart = false;

  for (let i = 0; i < rawLines.length; i += 1) {
    const lineNo = i + 1;
    const rawLine = rawLines[i] ?? "";
    const noComment = rawLine.replace(/(;|\/\/).*$/, "").trim();
    if (!noComment) continue;

    let rest = noComment;
    const colonIdx = rest.indexOf(":");
    if (colonIdx !== -1) {
      const label = rest.slice(0, colonIdx).trim().toUpperCase();
      if (!/^[A-Z_][A-Z0-9_]*$/.test(label)) {
        errors.push({ lineNo, message: `Invalid label "${label}"` });
        continue;
      }
      labels[label] = pc;
      rest = rest.slice(colonIdx + 1).trim();
      if (!rest) continue;
    }

    const firstSpace = rest.search(/\s/);
    const op = (firstSpace === -1 ? rest : rest.slice(0, firstSpace)).toUpperCase();
    const argStr = firstSpace === -1 ? "" : rest.slice(firstSpace).trim();
    const args = argStr ? argStr.split(",").map((a) => a.trim()).filter(Boolean) : [];

    if (op === "ORG") {
      const n = parseNumber(args[0] ?? "", labels);
      if (n === null) {
        errors.push({ lineNo, message: `Invalid ORG address "${args[0] ?? ""}"` });
      } else {
        pc = n & 0xffff;
        if (!setStart) {
          startAddr = pc;
          setStart = true;
        }
      }
      stmts.push({ lineNo, rawLine, op, args });
      continue;
    }

    if (!setStart) {
      startAddr = pc;
      setStart = true;
    }

    stmts.push({ lineNo, rawLine, op, args });

    // Estimate byte length
    if (op === "DB") {
      pc = (pc + Math.max(1, args.length)) & 0xffff;
    } else if (op in ZERO_OP || op === "MOV" || op in ALU_REG_BASE || op === "INR" || op === "DCR" || op === "INX" || op === "DCX" || op === "DAD" || op === "PUSH" || op === "POP" || op === "LDAX" || op === "STAX" || op === "RST") {
      pc = (pc + 1) & 0xffff;
    } else if (op === "MVI" || op in IMM8_OP) {
      pc = (pc + 2) & 0xffff;
    } else if (op === "LXI" || op in ADDR16_OP) {
      pc = (pc + 3) & 0xffff;
    } else {
      errors.push({ lineNo, message: `Unknown 8085 mnemonic "${op}"` });
    }
  }

  if (errors.length > 0) {
    return { ok: false, startAddr, bytes: {}, lines: [], errors };
  }

  // Pass 2: emit exact machine code bytes
  const bytes: Record<number, number> = {};
  const lines: AssembledLine[] = [];
  pc = defaultOrg & 0xffff;

  for (const st of stmts) {
    const { lineNo, rawLine, op, args } = st;
    if (op === "ORG") {
      const n = parseNumber(args[0] ?? "", labels);
      if (n !== null) pc = n & 0xffff;
      continue;
    }

    const out: number[] = [];
    const emit = (b: number) => out.push(b & 0xff);

    if (op === "DB") {
      for (const a of args) {
        const n = parseNumber(a, labels);
        if (n === null) {
          errors.push({ lineNo, message: `Invalid DB byte "${a}"` });
        } else {
          emit(n);
        }
      }
    } else if (op in ZERO_OP) {
      emit(ZERO_OP[op]!);
    } else if (op === "MOV") {
      const d = REG_CODE[(args[0] ?? "").toUpperCase()];
      const s = REG_CODE[(args[1] ?? "").toUpperCase()];
      if (d === undefined || s === undefined || (d === 6 && s === 6)) {
        errors.push({ lineNo, message: `Invalid MOV operands "${args.join(", ")}"` });
      } else {
        emit(0x40 | (d << 3) | s);
      }
    } else if (op === "MVI") {
      const d = REG_CODE[(args[0] ?? "").toUpperCase()];
      const v = parseNumber(args[1] ?? "", labels);
      if (d === undefined || v === null) {
        errors.push({ lineNo, message: `Invalid MVI operands "${args.join(", ")}"` });
      } else {
        emit(0x06 | (d << 3));
        emit(v);
      }
    } else if (op === "LXI") {
      const rp = RP_CODE[(args[0] ?? "").toUpperCase()];
      const v = parseNumber(args[1] ?? "", labels);
      if (rp === undefined || v === null) {
        errors.push({ lineNo, message: `Invalid LXI operands "${args.join(", ")}"` });
      } else {
        emit(0x01 | (rp << 4));
        emit(v & 0xff);
        emit((v >> 8) & 0xff);
      }
    } else if (op in ALU_REG_BASE) {
      const s = REG_CODE[(args[0] ?? "").toUpperCase()];
      if (s === undefined) {
        errors.push({ lineNo, message: `Invalid register "${args[0] ?? ""}" for ${op}` });
      } else {
        emit(ALU_REG_BASE[op]! | s);
      }
    } else if (op === "INR" || op === "DCR") {
      const r = REG_CODE[(args[0] ?? "").toUpperCase()];
      if (r === undefined) {
        errors.push({ lineNo, message: `Invalid register "${args[0] ?? ""}" for ${op}` });
      } else {
        emit((op === "INR" ? 0x04 : 0x05) | (r << 3));
      }
    } else if (op === "INX" || op === "DCX" || op === "DAD") {
      const rp = RP_CODE[(args[0] ?? "").toUpperCase()];
      if (rp === undefined) {
        errors.push({ lineNo, message: `Invalid register pair "${args[0] ?? ""}" for ${op}` });
      } else {
        const base = op === "INX" ? 0x03 : op === "DCX" ? 0x0b : 0x09;
        emit(base | (rp << 4));
      }
    } else if (op === "PUSH" || op === "POP") {
      const rp = PUSH_RP_CODE[(args[0] ?? "").toUpperCase()];
      if (rp === undefined) {
        errors.push({ lineNo, message: `Invalid register pair "${args[0] ?? ""}" for ${op}` });
      } else {
        emit((op === "PUSH" ? 0xc5 : 0xc1) | (rp << 4));
      }
    } else if (op === "LDAX" || op === "STAX") {
      const rp = (args[0] ?? "").toUpperCase();
      if (rp === "B" || rp === "BC") emit(op === "LDAX" ? 0x0a : 0x02);
      else if (rp === "D" || rp === "DE") emit(op === "LDAX" ? 0x1a : 0x12);
      else errors.push({ lineNo, message: `${op} only accepts B or D` });
    } else if (op === "RST") {
      const n = parseNumber(args[0] ?? "", labels);
      if (n === null || n < 0 || n > 7) {
        errors.push({ lineNo, message: `RST requires 0–7, got "${args[0] ?? ""}"` });
      } else {
        emit(0xc7 | ((n & 7) << 3));
      }
    } else if (op in IMM8_OP) {
      const v = parseNumber(args[0] ?? "", labels);
      if (v === null) {
        errors.push({ lineNo, message: `Invalid 8-bit immediate "${args[0] ?? ""}" for ${op}` });
      } else {
        emit(IMM8_OP[op]!);
        emit(v);
      }
    } else if (op in ADDR16_OP) {
      const v = parseNumber(args[0] ?? "", labels);
      if (v === null) {
        errors.push({ lineNo, message: `Unknown label or 16-bit address "${args[0] ?? ""}" for ${op}` });
      } else {
        emit(ADDR16_OP[op]!);
        emit(v & 0xff);
        emit((v >> 8) & 0xff);
      }
    }

    const lineAddr = pc;
    for (let k = 0; k < out.length; k += 1) {
      bytes[(pc + k) & 0xffff] = out[k]!;
    }
    lines.push({ lineNo, addr: lineAddr, bytes: out, source: rawLine.trim() });
    pc = (pc + out.length) & 0xffff;
  }

  return {
    ok: errors.length === 0,
    startAddr,
    bytes,
    lines,
    errors,
  };
}

export function formatHexListing(lines: AssembledLine[]): string {
  return lines
    .map((l) => `${hex4(l.addr)}H: ${l.bytes.map(hex2).join(" ").padEnd(9, " ")} ; ${l.source}`)
    .join("\n");
}
