import type { AssembledLine8085, AssembledProgram8085, AssembleError8085 } from "./types";

const REG_INDEX: Record<string, number> = {
  B: 0,
  C: 1,
  D: 2,
  E: 3,
  H: 4,
  L: 5,
  M: 6,
  A: 7,
};

const RP_INDEX: Record<string, number> = {
  B: 0,
  BC: 0,
  D: 1,
  DE: 1,
  H: 2,
  HL: 2,
  SP: 3,
};

const RP_PSW_INDEX: Record<string, number> = {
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
  RIM: 0x20,
  DAA: 0x27,
  CMA: 0x2f,
  SIM: 0x30,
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

function stripComment(line: string): string {
  let inSingle = false;
  let inDouble = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === "'" && !inDouble) inSingle = !inSingle;
    else if (ch === '"' && !inSingle) inDouble = !inDouble;
    else if ((ch === ";" || ch === "#") && !inSingle && !inDouble) {
      return line.slice(0, i);
    }
  }
  return line;
}

export function parseNumber8085(raw: string, symbols: Record<string, number>): number | null {
  const s = raw.trim();
  if (!s) return null;

  // Character literal like 'A'
  if (s.length === 3 && s.startsWith("'") && s.endsWith("'")) {
    return s.charCodeAt(1);
  }

  const upper = s.toUpperCase();
  if (Object.prototype.hasOwnProperty.call(symbols, upper)) {
    return symbols[upper] ?? null;
  }

  // Expression with + or -
  const exprMatch = /^([A-Z0-9_$']+?)\s*([+-])\s*([A-Z0-9_$']+)$/i.exec(s);
  if (exprMatch && exprMatch[1] && exprMatch[2] && exprMatch[3]) {
    const left = parseNumber8085(exprMatch[1], symbols);
    const right = parseNumber8085(exprMatch[3], symbols);
    if (left !== null && right !== null) {
      return exprMatch[2] === "+" ? left + right : left - right;
    }
  }

  if (/^0X[0-9A-F]+$/i.test(upper)) {
    return parseInt(upper.slice(2), 16);
  }
  if (/^\$[0-9A-F]+$/i.test(upper)) {
    return parseInt(upper.slice(1), 16);
  }
  if (/^[0-9][0-9A-F]*H$/i.test(upper)) {
    return parseInt(upper.slice(0, -1), 16);
  }
  if (/^[01]+B$/i.test(upper)) {
    return parseInt(upper.slice(0, -1), 2);
  }
  if (/^[0-7]+[OQ]$/i.test(upper)) {
    return parseInt(upper.slice(0, -1), 8);
  }
  if (/^-?[0-9]+D?$/i.test(upper)) {
    return parseInt(upper.replace(/D$/i, ""), 10);
  }
  return null;
}

function splitOperands(text: string): string[] {
  const out: string[] = [];
  let current = "";
  let inQuotes: string | null = null;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i] ?? "";
    if (inQuotes) {
      current += ch;
      if (ch === inQuotes) inQuotes = null;
    } else if (ch === "'" || ch === '"') {
      inQuotes = ch;
      current += ch;
    } else if (ch === ",") {
      out.push(current.trim());
      current = "";
    } else {
      current += ch;
    }
  }
  if (current.trim().length > 0) out.push(current.trim());
  return out;
}

interface ParsedStatement {
  line: number;
  source: string;
  label?: string;
  op?: string;
  operands: string[];
}

function parseLine(raw: string, lineNumber: number): ParsedStatement {
  const cleaned = stripComment(raw).trim();
  if (!cleaned) {
    return { line: lineNumber, source: raw, operands: [] };
  }

  let rest = cleaned;
  let label: string | undefined;

  // Label with colon
  const colonIdx = rest.indexOf(":");
  if (colonIdx > 0) {
    const before = rest.slice(0, colonIdx).trim();
    if (/^[A-Za-z_.$?][A-Za-z0-9_.$?]*$/.test(before)) {
      label = before.toUpperCase();
      rest = rest.slice(colonIdx + 1).trim();
    }
  }

  if (!rest) {
    return label ? { line: lineNumber, source: raw, label, operands: [] } : { line: lineNumber, source: raw, operands: [] };
  }

  // Check for "NAME EQU VALUE" without colon
  const equMatch = /^([A-Za-z_.$?][A-Za-z0-9_.$?]*)\s+EQU\s+(.+)$/i.exec(rest);
  if (equMatch && equMatch[1] && equMatch[2]) {
    return {
      line: lineNumber,
      source: raw,
      label: equMatch[1].toUpperCase(),
      op: "EQU",
      operands: [equMatch[2].trim()],
    };
  }

  const spaceMatch = /^([A-Za-z0-9_.]+)(?:\s+(.*))?$/.exec(rest);
  if (!spaceMatch || !spaceMatch[1]) {
    return { line: lineNumber, source: raw, operands: [] };
  }
  const op = spaceMatch[1].toUpperCase();
  const operands = spaceMatch[2] ? splitOperands(spaceMatch[2]) : [];
  return label ? { line: lineNumber, source: raw, label, op, operands } : { line: lineNumber, source: raw, op, operands };
}

function instructionLength(op: string, operands: string[]): number | null {
  if (op in ZERO_OP) return 1;
  if (op in IMM8_OP) return 2;
  if (op in ADDR16_OP) return 3;
  if (op in ALU_REG_BASE) return 1;
  switch (op) {
    case "MOV":
    case "INR":
    case "DCR":
    case "INX":
    case "DCX":
    case "DAD":
    case "STAX":
    case "LDAX":
    case "PUSH":
    case "POP":
    case "RST":
      return 1;
    case "MVI":
      return 2;
    case "LXI":
      return 3;
    case "DB": {
      let count = 0;
      for (const item of operands) {
        if ((item.startsWith('"') && item.endsWith('"')) || (item.startsWith("'") && item.endsWith("'") && item.length > 3)) {
          count += item.length - 2;
        } else {
          count += 1;
        }
      }
      return count;
    }
    case "DW":
      return operands.length * 2;
    case "DS": {
      const n = parseNumber8085(operands[0] ?? "0", {});
      return n !== null && n >= 0 ? n : 0;
    }
    default:
      return null;
  }
}

export function assemble8085(sourceCode: string, defaultOrigin = 0x2000): AssembledProgram8085 {
  const rawLines = sourceCode.split(/\r?\n/);
  const statements = rawLines.map((raw, idx) => parseLine(raw, idx + 1));

  const errors: AssembleError8085[] = [];
  const symbols: Record<string, number> = {};
  const bytes = new Map<number, number>();
  const lines: AssembledLine8085[] = [];
  const addressToLine = new Map<number, number>();
  const lineToAddress = new Map<number, number>();

  // Pass 1: collect labels, EQU constants, and compute addresses
  let pc = defaultOrigin;
  let origin = defaultOrigin;
  let hasSetOrigin = false;

  for (const st of statements) {
    if (st.op === "ORG") {
      const val = parseNumber8085(st.operands[0] ?? "", symbols);
      if (val === null || val < 0 || val > 0xffff) {
        errors.push({ line: st.line, message: `Invalid ORG address: "${st.operands[0] ?? ""}"`, source: st.source });
      } else {
        pc = val & 0xffff;
        if (!hasSetOrigin) {
          origin = pc;
          hasSetOrigin = true;
        }
      }
      continue;
    }

    if (st.op === "EQU") {
      if (!st.label) {
        errors.push({ line: st.line, message: "EQU requires a symbol name", source: st.source });
        continue;
      }
      const val = parseNumber8085(st.operands[0] ?? "", symbols);
      if (val === null) {
        errors.push({ line: st.line, message: `Invalid EQU value: "${st.operands[0] ?? ""}"`, source: st.source });
      } else {
        symbols[st.label] = val & 0xffff;
      }
      continue;
    }

    if (st.label) {
      if (Object.prototype.hasOwnProperty.call(symbols, st.label)) {
        errors.push({ line: st.line, message: `Duplicate label "${st.label}"`, source: st.source });
      } else {
        symbols[st.label] = pc;
      }
    }

    if (!st.op || st.op === "END") continue;
    if (!hasSetOrigin) {
      origin = pc;
      hasSetOrigin = true;
    }

    const len = instructionLength(st.op, st.operands);
    if (len === null) {
      errors.push({ line: st.line, message: `Unknown 8085 instruction "${st.op}"`, source: st.source });
    } else {
      pc = (pc + len) & 0xffff;
    }
  }

  // Pass 2: encode instructions
  pc = defaultOrigin;
  for (const st of statements) {
    if (st.op === "ORG") {
      const val = parseNumber8085(st.operands[0] ?? "", symbols);
      if (val !== null && val >= 0 && val <= 0xffff) pc = val & 0xffff;
      continue;
    }
    if (st.op === "EQU" || st.op === "END" || !st.op) continue;

    const op = st.op;
    const ops = st.operands;
    const encoded: number[] = [];

    const fail = (message: string) => {
      errors.push({ line: st.line, message, source: st.source });
    };

    const requireByte = (raw: string | undefined, label: string): number | null => {
      if (!raw) {
        fail(`${op} requires ${label}`);
        return null;
      }
      const v = parseNumber8085(raw, symbols);
      if (v === null) {
        fail(`Cannot resolve ${label} "${raw}"`);
        return null;
      }
      if (v < -128 || v > 0xff) {
        fail(`8-bit value out of range (00H–FFH): "${raw}"`);
        return null;
      }
      return v & 0xff;
    };

    const requireWord = (raw: string | undefined, label: string): number | null => {
      if (!raw) {
        fail(`${op} requires ${label}`);
        return null;
      }
      const v = parseNumber8085(raw, symbols);
      if (v === null) {
        fail(`Cannot resolve ${label} "${raw}"`);
        return null;
      }
      if (v < -32768 || v > 0xffff) {
        fail(`16-bit value out of range (0000H–FFFFH): "${raw}"`);
        return null;
      }
      return v & 0xffff;
    };

    if (op in ZERO_OP) {
      if (ops.length > 0) fail(`${op} takes no operands`);
      else encoded.push(ZERO_OP[op]!);
    } else if (op in IMM8_OP) {
      const v = requireByte(ops[0], "an 8-bit immediate value");
      if (v !== null) encoded.push(IMM8_OP[op]!, v);
    } else if (op in ADDR16_OP) {
      const addr = requireWord(ops[0], "a 16-bit address or label");
      if (addr !== null) encoded.push(ADDR16_OP[op]!, addr & 0xff, (addr >> 8) & 0xff);
    } else if (op in ALU_REG_BASE) {
      const reg = (ops[0] ?? "").toUpperCase();
      const rIdx = REG_INDEX[reg];
      if (rIdx === undefined) fail(`${op} expects register A, B, C, D, E, H, L, or M`);
      else encoded.push(ALU_REG_BASE[op]! | rIdx);
    } else if (op === "MOV") {
      const dst = REG_INDEX[(ops[0] ?? "").toUpperCase()];
      const src = REG_INDEX[(ops[1] ?? "").toUpperCase()];
      if (dst === undefined || src === undefined) {
        fail("MOV expects two registers (e.g., MOV A, B)");
      } else if (dst === 6 && src === 6) {
        fail("MOV M, M is not valid in 8085 (opcode 76H is HLT)");
      } else {
        encoded.push(0x40 | (dst << 3) | src);
      }
    } else if (op === "MVI") {
      const dst = REG_INDEX[(ops[0] ?? "").toUpperCase()];
      const imm = requireByte(ops[1], "an 8-bit immediate value");
      if (dst === undefined) fail("MVI expects destination register A, B, C, D, E, H, L, or M");
      else if (imm !== null) encoded.push(0x06 | (dst << 3), imm);
    } else if (op === "LXI") {
      const rp = RP_INDEX[(ops[0] ?? "").toUpperCase()];
      const word = requireWord(ops[1], "a 16-bit immediate value");
      if (rp === undefined) fail("LXI expects register pair B, D, H, or SP");
      else if (word !== null) encoded.push(0x01 | (rp << 4), word & 0xff, (word >> 8) & 0xff);
    } else if (op === "INR" || op === "DCR") {
      const r = REG_INDEX[(ops[0] ?? "").toUpperCase()];
      if (r === undefined) fail(`${op} expects register A, B, C, D, E, H, L, or M`);
      else encoded.push((op === "INR" ? 0x04 : 0x05) | (r << 3));
    } else if (op === "INX" || op === "DCX" || op === "DAD") {
      const rp = RP_INDEX[(ops[0] ?? "").toUpperCase()];
      const base = op === "INX" ? 0x03 : op === "DCX" ? 0x0b : 0x09;
      if (rp === undefined) fail(`${op} expects register pair B, D, H, or SP`);
      else encoded.push(base | (rp << 4));
    } else if (op === "STAX" || op === "LDAX") {
      const rp = (ops[0] ?? "").toUpperCase();
      if (rp === "B" || rp === "BC") encoded.push(op === "STAX" ? 0x02 : 0x0a);
      else if (rp === "D" || rp === "DE") encoded.push(op === "STAX" ? 0x12 : 0x1a);
      else fail(`${op} only supports register pair B (BC) or D (DE)`);
    } else if (op === "PUSH" || op === "POP") {
      const rp = RP_PSW_INDEX[(ops[0] ?? "").toUpperCase()];
      if (rp === undefined) fail(`${op} expects B, D, H, or PSW`);
      else encoded.push((op === "PUSH" ? 0xc5 : 0xc1) | (rp << 4));
    } else if (op === "RST") {
      const n = parseNumber8085(ops[0] ?? "", symbols);
      if (n === null || n < 0 || n > 7) fail("RST expects a vector number 0–7");
      else encoded.push(0xc7 | (n << 3));
    } else if (op === "DB") {
      for (const item of ops) {
        if ((item.startsWith('"') && item.endsWith('"')) || (item.startsWith("'") && item.endsWith("'") && item.length > 3)) {
          for (let i = 1; i < item.length - 1; i++) encoded.push(item.charCodeAt(i) & 0xff);
        } else {
          const b = requireByte(item, "byte");
          if (b !== null) encoded.push(b);
        }
      }
    } else if (op === "DW") {
      for (const item of ops) {
        const w = requireWord(item, "word");
        if (w !== null) encoded.push(w & 0xff, (w >> 8) & 0xff);
      }
    } else if (op === "DS") {
      const n = parseNumber8085(ops[0] ?? "0", symbols);
      if (n === null || n < 0) fail("DS requires a non-negative byte count");
      else {
        for (let i = 0; i < n; i++) encoded.push(0x00);
      }
    }

    if (encoded.length > 0) {
      const startAddr = pc;
      addressToLine.set(startAddr, st.line);
      lineToAddress.set(st.line, startAddr);
      for (const b of encoded) {
        bytes.set(pc, b);
        pc = (pc + 1) & 0xffff;
      }
      lines.push({
        line: st.line,
        address: startAddr,
        bytes: encoded,
        source: st.source.trim(),
        mnemonic: ops.length > 0 ? `${op} ${ops.join(", ")}` : op,
      });
    }
  }

  return {
    ok: errors.length === 0,
    errors,
    origin,
    bytes,
    lines,
    symbols,
    addressToLine,
    lineToAddress,
  };
}