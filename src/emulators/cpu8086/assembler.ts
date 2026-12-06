import type {
  AssembledProgram8086,
  AssembleError8086,
  DecodedInstruction8086,
  OperandKind8086,
  SymbolEntry8086,
} from "./types";

const REG16 = new Set(["AX", "BX", "CX", "DX", "SP", "BP", "SI", "DI"]);
const REG8 = new Set(["AL", "AH", "BL", "BH", "CL", "CH", "DL", "DH"]);
const SEG_REGS = new Set(["CS", "DS", "SS", "ES"]);

const SUPPORTED_OPS = new Set([
  "MOV", "XCHG", "LEA", "PUSH", "POP",
  "ADD", "ADC", "SUB", "SBB", "INC", "DEC", "NEG", "CMP",
  "MUL", "IMUL", "DIV", "IDIV",
  "AND", "OR", "XOR", "NOT", "TEST",
  "SHL", "SAL", "SHR", "SAR", "ROL", "ROR",
  "JMP", "JE", "JZ", "JNE", "JNZ", "JL", "JNGE", "JLE", "JNG", "JG", "JNLE", "JGE", "JNL",
  "JB", "JC", "JNAE", "JAE", "JNB", "JNC", "JA", "JNBE", "JBE", "JNA", "JS", "JNS", "JO", "JNO", "JP", "JNP",
  "LOOP", "LOOPE", "LOOPZ", "LOOPNE", "LOOPNZ",
  "CALL", "RET", "INT", "IRET",
  "MOVSB", "MOVSW", "STOSB", "LODSB", "SCASB",
  "CLD", "STD", "CLC", "STC", "CMC", "CLI", "STI",
  "CBW", "CWD", "DAA", "AAA",
  "IN", "OUT", "NOP", "HLT",
]);

function stripComment(line: string): string {
  let inSingle = false;
  let inDouble = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === "'" && !inDouble) inSingle = !inSingle;
    else if (ch === '"' && !inSingle) inDouble = !inDouble;
    else if (ch === ";" && !inSingle && !inDouble) return line.slice(0, i);
  }
  return line;
}

function splitOperands(text: string): string[] {
  const out: string[] = [];
  let cur = "";
  let quote: string | null = null;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i] ?? "";
    if (quote) {
      cur += ch;
      if (ch === quote) quote = null;
    } else if (ch === "'" || ch === '"') {
      quote = ch;
      cur += ch;
    } else if (ch === ",") {
      out.push(cur.trim());
      cur = "";
    } else {
      cur += ch;
    }
  }
  if (cur.trim()) out.push(cur.trim());
  return out;
}

export function parseNum8086(raw: string, symbols: Record<string, SymbolEntry8086>): number | null {
  const s = raw.trim();
  if (!s) return null;
  if (s.length === 3 && s.startsWith("'") && s.endsWith("'")) {
    return s.charCodeAt(1);
  }
  const upper = s.toUpperCase();
  if (upper.startsWith("OFFSET ")) {
    const symName = upper.slice(7).trim();
    const sym = symbols[symName];
    return sym ? sym.offset : null;
  }
  if (Object.prototype.hasOwnProperty.call(symbols, upper)) {
    return symbols[upper]!.offset;
  }
  if (/^0X[0-9A-F]+$/i.test(upper)) return parseInt(upper.slice(2), 16);
  if (/^[0-9][0-9A-F]*H$/i.test(upper)) return parseInt(upper.slice(0, -1), 16);
  if (/^[01]+B$/i.test(upper)) return parseInt(upper.slice(0, -1), 2);
  if (/^-?[0-9]+D?$/i.test(upper)) return parseInt(upper.replace(/D$/i, ""), 10);
  return null;
}

function estimateLength(op: string, operands: OperandKind8086[]): number {
  if (["NOP", "HLT", "RET", "IRET", "CLD", "STD", "CLC", "STC", "CMC", "CLI", "STI", "CBW", "CWD", "DAA", "AAA", "MOVSB", "MOVSW", "STOSB", "LODSB", "SCASB"].includes(op)) {
    return 1;
  }
  if (op === "INT") return 2;
  if (op.startsWith("J") || op.startsWith("LOOP")) return op === "JMP" ? 3 : 2;
  if (op === "CALL") return 3;
  if (operands.some((o) => o.type === "mem" || o.type === "imm")) return 3;
  return 2;
}

function syntheticMachineBytes(op: string, length: number, firstImm = 0): number[] {
  // Deterministic opcode byte for instruction queue & machine code visualization
  const baseMap: Record<string, number> = {
    MOV: 0x89, ADD: 0x01, ADC: 0x11, SUB: 0x29, SBB: 0x19, CMP: 0x39,
    INC: 0x40, DEC: 0x48, PUSH: 0x50, POP: 0x58, AND: 0x21, OR: 0x09,
    XOR: 0x31, NOT: 0xf7, NEG: 0xf7, MUL: 0xf7, DIV: 0xf7, SHL: 0xd1,
    SHR: 0xd1, JMP: 0xe9, JE: 0x74, JZ: 0x74, JNE: 0x75, JNZ: 0x75,
    JC: 0x72, JB: 0x72, JNC: 0x73, JAE: 0x73, JL: 0x7c, JG: 0x7f,
    LOOP: 0xe2, CALL: 0xe8, RET: 0xc3, INT: 0xcd, IRET: 0xcf,
    LEA: 0x8d, XCHG: 0x87, NOP: 0x90, HLT: 0xf4, CLD: 0xfc, STD: 0xfd,
    MOVSB: 0xa4, STOSB: 0xaa, LODSB: 0xac,
  };
  const b0 = baseMap[op] ?? 0x90;
  if (length === 1) return [b0];
  if (length === 2) return [b0, firstImm & 0xff];
  return [b0, firstImm & 0xff, (firstImm >> 8) & 0xff];
}

function parseOperand(raw: string, symbols: Record<string, SymbolEntry8086>): OperandKind8086 {
  const trimmed = raw.trim();
  const upper = trimmed.toUpperCase();

  if (REG16.has(upper)) return { type: "reg16", name: upper as "AX" };
  if (REG8.has(upper)) return { type: "reg8", name: upper as "AL" };
  if (SEG_REGS.has(upper)) return { type: "seg", name: upper as "CS" };
  if (upper === "@DATA") return { type: "imm", value: 0x2000, raw: "@DATA" };

  if (upper.startsWith("OFFSET ")) {
    const val = parseNum8086(trimmed, symbols) ?? 0;
    return { type: "imm", value: val & 0xffff, raw: trimmed };
  }

  // Memory access: [expr], BYTE PTR [expr], WORD PTR [expr], ES:[DI]
  let size: 8 | 16 | undefined;
  let body = trimmed;
  if (/^BYTE\s+PTR\s+/i.test(body)) {
    size = 8;
    body = body.replace(/^BYTE\s+PTR\s+/i, "").trim();
  } else if (/^WORD\s+PTR\s+/i.test(body)) {
    size = 16;
    body = body.replace(/^WORD\s+PTR\s+/i, "").trim();
  }
  let segmentOverride: "CS" | "DS" | "SS" | "ES" | undefined;
  const segPrefix = /^(CS|DS|SS|ES):(.*)$/i.exec(body);
  if (segPrefix && segPrefix[1] && segPrefix[2]) {
    segmentOverride = segPrefix[1].toUpperCase() as "CS" | "DS" | "SS" | "ES";
    body = segPrefix[2].trim();
  }

  if (body.startsWith("[") && body.endsWith("]")) {
    return {
      type: "mem",
      expr: body.slice(1, -1).trim(),
      ...(size ? { size } : {}),
      ...(segmentOverride ? { segmentOverride } : {}),
    };
  }

  // Data symbol used directly (e.g. MOV AL, NUM1)
  const sym = symbols[upper];
  if (sym) {
    if (sym.segment === "DATA") {
      return { type: "mem", expr: upper, size: sym.size };
    }
    if (sym.segment === "CONST") {
      return { type: "imm", value: sym.offset, raw: trimmed };
    }
    return { type: "label", name: upper };
  }

  const num = parseNum8086(trimmed, symbols);
  if (num !== null) {
    return { type: "imm", value: num & 0xffff, raw: trimmed };
  }

  return { type: "label", name: upper };
}

export function assemble8086(sourceCode: string): AssembledProgram8086 {
  const codeSegment = 0x1000;
  const dataSegment = 0x2000;
  const stackSegment = 0x3000;
  const errors: AssembleError8086[] = [];
  const symbols: Record<string, SymbolEntry8086> = {};
  const dataBytes = new Map<number, number>();
  const instructions = new Map<number, DecodedInstruction8086>();
  const instructionList: DecodedInstruction8086[] = [];
  const lineToOffset = new Map<number, number>();
  const offsetToLine = new Map<number, number>();

  const rawLines = sourceCode.split(/\r?\n/);

  // Pass 1: collect sections, data declarations, EQU, labels, and estimate instruction offsets
  let section: "CODE" | "DATA" = "CODE";
  let codeOff = 0x0100;
  let dataOff = 0x0000;
  let entryIp = 0x0100;
  let hasCodeStart = false;

  interface PendingInstr {
    line: number;
    source: string;
    address: number;
    length: number;
    repPrefix?: "REP" | "REPE" | "REPNE";
    op: string;
    rawOperands: string[];
  }
  const pending: PendingInstr[] = [];

  for (let i = 0; i < rawLines.length; i++) {
    const lineNum = i + 1;
    const raw = rawLines[i] ?? "";
    const cleaned = stripComment(raw).trim();
    if (!cleaned) continue;

    const upper = cleaned.toUpperCase();
    if (upper.startsWith(".MODEL") || upper.startsWith(".STACK") || upper.startsWith("ASSUME") || upper === "ENDS" || upper.endsWith(" ENDS")) {
      continue;
    }
    if (upper === ".DATA" || upper.startsWith("DATA SEGMENT")) {
      section = "DATA";
      continue;
    }
    if (upper === ".CODE" || upper.startsWith("CODE SEGMENT")) {
      section = "CODE";
      continue;
    }
    if (upper === "END" || upper.startsWith("END ")) {
      const parts = cleaned.split(/\s+/);
      if (parts[1]) {
        const entrySym = symbols[parts[1].toUpperCase()];
        if (entrySym && entrySym.segment === "CODE") entryIp = entrySym.offset;
      }
      continue;
    }
    if (upper.startsWith("ORG ")) {
      const val = parseNum8086(cleaned.slice(4), symbols);
      if (val !== null) {
        if (section === "CODE") {
          codeOff = val & 0xffff;
          if (!hasCodeStart) entryIp = codeOff;
        } else {
          dataOff = val & 0xffff;
        }
      } else {
        errors.push({ line: lineNum, message: `Invalid ORG value: "${cleaned.slice(4)}"`, source: raw });
      }
      continue;
    }

    // EQU
    const equMatch = /^([A-Za-z_.$?][A-Za-z0-9_.$?]*)\s+EQU\s+(.+)$/i.exec(cleaned);
    if (equMatch && equMatch[1] && equMatch[2]) {
      const val = parseNum8086(equMatch[2], symbols);
      if (val === null) {
        errors.push({ line: lineNum, message: `Invalid EQU value: "${equMatch[2]}"`, source: raw });
      } else {
        symbols[equMatch[1].toUpperCase()] = { name: equMatch[1].toUpperCase(), segment: "CONST", offset: val & 0xffff, size: 16 };
      }
      continue;
    }

    // PROC / ENDP
    const procMatch = /^([A-Za-z_.$?][A-Za-z0-9_.$?]*)\s+PROC(?:\s+(?:NEAR|FAR))?$/i.exec(cleaned);
    if (procMatch && procMatch[1]) {
      symbols[procMatch[1].toUpperCase()] = { name: procMatch[1].toUpperCase(), segment: "CODE", offset: codeOff, size: 16 };
      continue;
    }
    if (/^[A-Za-z_.$?][A-Za-z0-9_.$?]*\s+ENDP$/i.test(cleaned)) {
      continue;
    }

    // Data declarations (DB / DW)
    const dataMatch = /^(?:([A-Za-z_.$?][A-Za-z0-9_.$?]*)\s+)?(DB|DW)\s+(.+)$/i.exec(cleaned);
    if (dataMatch && dataMatch[2] && dataMatch[3]) {
      const varName = dataMatch[1]?.toUpperCase();
      const kind = dataMatch[2].toUpperCase();
      const items = splitOperands(dataMatch[3]);
      if (varName) {
        symbols[varName] = { name: varName, segment: "DATA", offset: dataOff, size: kind === "DW" ? 16 : 8 };
      }
      for (const item of items) {
        const dupMatch = /^(\d+)\s+DUP\s*\((.+)\)$/i.exec(item.trim());
        if (dupMatch && dupMatch[1] && dupMatch[2]) {
          const count = parseInt(dupMatch[1], 10);
          const fillVal = dupMatch[2].trim() === "?" ? 0 : (parseNum8086(dupMatch[2], symbols) ?? 0);
          for (let c = 0; c < count; c++) {
            if (kind === "DB") {
              dataBytes.set(dataOff++, fillVal & 0xff);
            } else {
              dataBytes.set(dataOff++, fillVal & 0xff);
              dataBytes.set(dataOff++, (fillVal >> 8) & 0xff);
            }
          }
          continue;
        }
        if ((item.startsWith("'") && item.endsWith("'") && item.length >= 2) || (item.startsWith('"') && item.endsWith('"') && item.length >= 2)) {
          for (let k = 1; k < item.length - 1; k++) {
            dataBytes.set(dataOff++, item.charCodeAt(k) & 0xff);
          }
        } else if (item.trim() === "?") {
          dataBytes.set(dataOff++, 0);
          if (kind === "DW") dataBytes.set(dataOff++, 0);
        } else {
          const v = parseNum8086(item, symbols);
          if (v === null) {
            errors.push({ line: lineNum, message: `Invalid ${kind} operand "${item}"`, source: raw });
          } else if (kind === "DB") {
            dataBytes.set(dataOff++, v & 0xff);
          } else {
            dataBytes.set(dataOff++, v & 0xff);
            dataBytes.set(dataOff++, (v >> 8) & 0xff);
          }
        }
      }
      continue;
    }

    // Label in code section
    let rest = cleaned;
    const colonIdx = rest.indexOf(":");
    if (colonIdx > 0) {
      const before = rest.slice(0, colonIdx).trim();
      if (/^[A-Za-z_.$?][A-Za-z0-9_.$?]*$/.test(before)) {
        symbols[before.toUpperCase()] = { name: before.toUpperCase(), segment: "CODE", offset: codeOff, size: 16 };
        rest = rest.slice(colonIdx + 1).trim();
      }
    }
    if (!rest) continue;

    // Optional REP prefix
    let repPrefix: "REP" | "REPE" | "REPNE" | undefined;
    const repMatch = /^(REP|REPE|REPZ|REPNE|REPNZ)\s+(.+)$/i.exec(rest);
    if (repMatch && repMatch[1] && repMatch[2]) {
      const r = repMatch[1].toUpperCase();
      repPrefix = r === "REPZ" ? "REPE" : r === "REPNZ" ? "REPNE" : (r as "REP" | "REPE" | "REPNE");
      rest = repMatch[2].trim();
    }

    const opMatch = /^([A-Za-z0-9_]+)(?:\s+(.*))?$/.exec(rest);
    if (!opMatch || !opMatch[1]) {
      errors.push({ line: lineNum, message: `Could not parse statement "${rest}"`, source: raw });
      continue;
    }
    const op = opMatch[1].toUpperCase();
    if (!SUPPORTED_OPS.has(op)) {
      errors.push({ line: lineNum, message: `Unsupported or unknown 8086 instruction "${op}"`, source: raw });
      continue;
    }
    const rawOperands = opMatch[2] ? splitOperands(opMatch[2]) : [];
    if (!hasCodeStart) {
      entryIp = codeOff;
      hasCodeStart = true;
    }

    // Estimate instruction size (resolved in pass 2)
    const estOps = rawOperands.map((ro) => parseOperand(ro, symbols));
    const len = estimateLength(op, estOps) + (repPrefix ? 1 : 0);
    pending.push({
      line: lineNum,
      source: raw.trim(),
      address: codeOff,
      length: len,
      ...(repPrefix ? { repPrefix } : {}),
      op,
      rawOperands,
    });
    codeOff = (codeOff + len) & 0xffff;
  }

  // Pass 2: finalize operands & machine bytes
  for (const item of pending) {
    const operands = item.rawOperands.map((ro) => parseOperand(ro, symbols));
    const normalizedOperands: OperandKind8086[] = operands.map((opd) => {
      if (opd.type === "label") {
        const sym = symbols[opd.name];
        if (!sym && item.op !== "INT") {
          errors.push({ line: item.line, message: `Undefined symbol "${opd.name}"`, source: item.source });
        }
      }
      return opd;
    });

    const len = item.length;
    const firstImm = normalizedOperands.find((o) => o.type === "imm");
    const bytes = syntheticMachineBytes(item.op, len, firstImm && firstImm.type === "imm" ? firstImm.value : 0);

    const mnemonic = `${item.repPrefix ? `${item.repPrefix} ` : ""}${item.op}${item.rawOperands.length ? ` ${item.rawOperands.join(", ")}` : ""}`;
    const decoded: DecodedInstruction8086 = {
      address: item.address,
      length: len,
      bytes,
      line: item.line,
      source: item.source,
      mnemonic,
      op: item.op,
      ...(item.repPrefix ? { repPrefix: item.repPrefix } : {}),
      operands: normalizedOperands,
    };
    instructions.set(item.address, decoded);
    instructionList.push(decoded);
    lineToOffset.set(item.line, item.address);
    offsetToLine.set(item.address, item.line);
  }

  return {
    ok: errors.length === 0,
    errors,
    codeSegment,
    dataSegment,
    stackSegment,
    entryIp,
    instructions,
    instructionList,
    dataBytes,
    symbols,
    lineToOffset,
    offsetToLine,
  };
}