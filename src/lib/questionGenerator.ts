import { ENEX_CURRICULUM } from "@/data/curriculum";
import type { ExamQuestion } from "@/lib/assessment";

function shuffle<T>(items: readonly T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = arr[i]!;
    arr[i] = arr[j]!;
    arr[j] = tmp;
  }
  return arr;
}

function toHex(val: number, digits: number): string {
  return (val >>> 0).toString(16).toUpperCase().padStart(digits, "0");
}

function buildOptions(
  correct: string,
  distractors: readonly string[],
): { options: [string, string, string, string]; correctIndex: number } {
  const uniqueWrong: string[] = [];
  for (const d of distractors) {
    const clean = d.trim();
    if (clean && clean !== correct && !uniqueWrong.includes(clean)) {
      uniqueWrong.push(clean);
    }
    if (uniqueWrong.length === 3) break;
  }
  const fallbacks = [
    "None of the other choices",
    "Depends on external clock frequency only",
    "Not supported in standard ENEX 201 architecture",
    "Reserved for future processor extensions",
  ];
  for (const fb of fallbacks) {
    if (uniqueWrong.length >= 3) break;
    if (fb !== correct && !uniqueWrong.includes(fb)) uniqueWrong.push(fb);
  }
  const mixed = shuffle([correct, uniqueWrong[0]!, uniqueWrong[1]!, uniqueWrong[2]!]);
  const correctIndex = mixed.indexOf(correct);
  return {
    options: [mixed[0]!, mixed[1]!, mixed[2]!, mixed[3]!],
    correctIndex: correctIndex >= 0 ? correctIndex : 0,
  };
}

function makeQ(
  id: string,
  chapter: number,
  question: string,
  correct: string,
  distractors: readonly string[],
  explanation: string,
  marks = 1,
): ExamQuestion {
  const { options, correctIndex } = buildOptions(correct, distractors);
  return { id, chapter, marks, question, options, correctIndex, explanation };
}

function curriculumDerivedQuestions(chapterNum: number): ExamQuestion[] {
  const chapter = ENEX_CURRICULUM.find((c) => c.number === chapterNum);
  if (!chapter) return [];

  const out: ExamQuestion[] = [];
  const allDefs = chapter.topics.flatMap((t) => t.definitions.map((d) => ({ ...d, topic: t.title, code: t.code })));
  const allOtherDefs = ENEX_CURRICULUM.flatMap((c) =>
    c.topics.flatMap((t) => t.definitions.map((d) => ({ ...d, topic: t.title, code: t.code }))),
  );
  const allRevisions = chapter.topics.flatMap((t) => t.revisionNotes.map((note) => ({ note, topic: t.title, code: t.code })));
  const allMistakes = chapter.topics.flatMap((t) => t.commonMistakes.map((m) => ({ mistake: m, topic: t.title, code: t.code })));

  // 1. Original topic MCQs (with shuffled options)
  chapter.topics.forEach((t, idx) => {
    const correct = t.mcq.options[t.mcq.correctIndex] ?? t.mcq.options[0];
    const wrong = t.mcq.options.filter((_, i) => i !== t.mcq.correctIndex);
    out.push(makeQ(`ch${chapterNum}-mcq-${idx}`, chapterNum, t.mcq.question, correct, wrong, t.mcq.explanation));
  });

  // 2. Definition -> Term questions
  allDefs.forEach((d, idx) => {
    const pool = shuffle(allDefs.filter((x) => x.term !== d.term).map((x) => x.term));
    const fallbackPool = shuffle(allOtherDefs.filter((x) => x.term !== d.term).map((x) => x.term));
    out.push(
      makeQ(
        `ch${chapterNum}-d2t-${idx}`,
        chapterNum,
        `In ${d.code} (${d.topic}), which term is best described as: “${d.meaning}”?`,
        d.term,
        [...pool, ...fallbackPool],
        `${d.term}: ${d.meaning}`,
      ),
    );
  });

  // 3. Term -> Definition questions
  allDefs.forEach((d, idx) => {
    const pool = shuffle(allDefs.filter((x) => x.meaning !== d.meaning).map((x) => x.meaning));
    const fallbackPool = shuffle(allOtherDefs.filter((x) => x.meaning !== d.meaning).map((x) => x.meaning));
    out.push(
      makeQ(
        `ch${chapterNum}-t2d-${idx}`,
        chapterNum,
        `Which statement accurately defines “${d.term}” in ${d.code} (${d.topic})?`,
        d.meaning,
        [...pool, ...fallbackPool],
        `${d.term} (${d.code}): ${d.meaning}`,
      ),
    );
  });

  // 4. Common mistake / exam-trap questions
  allMistakes.forEach((item, idx) => {
    const goodNotes = shuffle(allRevisions.map((r) => r.note));
    out.push(
      makeQ(
        `ch${chapterNum}-trap-${idx}`,
        chapterNum,
        `Which of the following is a common misconception or exam mistake in ${item.code} (${item.topic})?`,
        item.mistake,
        goodNotes,
        `Watch out for this in ENEX 201: ${item.mistake}`,
      ),
    );
  });

  // 5. Revision point verification questions
  allRevisions.forEach((item, idx) => {
    const traps = shuffle(allMistakes.map((m) => m.mistake));
    out.push(
      makeQ(
        `ch${chapterNum}-rev-${idx}`,
        chapterNum,
        `Which of the following is a correct exam revision fact for ${item.code} (${item.topic})?`,
        item.note,
        traps,
        `Verified revision point (${item.code}): ${item.note}`,
      ),
    );
  });

  return out;
}

function formatMem(bits: number): string {
  const bytes = 1n << BigInt(bits);
  if (bytes >= 1n << 30n) return `${(bytes / (1n << 30n)).toString()} GB`;
  if (bytes >= 1n << 20n) return `${(bytes / (1n << 20n)).toString()} MB`;
  if (bytes >= 1n << 10n) return `${(bytes / (1n << 10n)).toString()} KB`;
  return `${bytes.toString()} bytes`;
}

function generateChapter1Parametric(): ExamQuestion[] {
  const out: ExamQuestion[] = [];

  // Address bus width -> max memory
  for (let bits = 8; bits <= 32; bits += 1) {
    const correct = formatMem(bits);
    const wrong = [
      formatMem(Math.max(4, bits - 1)),
      formatMem(bits + 1),
      formatMem(Math.max(4, bits - 2)),
    ];
    out.push(
      makeQ(
        `ch1-bus-${bits}`,
        1,
        `A microprocessor with a ${bits}-bit address bus can directly address at most how many memory locations (bytes)?`,
        correct,
        wrong,
        `With n = ${bits} address lines, maximum addressable memory is 2^${bits} = ${correct}.`,
      ),
    );
  }

  // Hex -> Decimal conversions
  const hexSamples = [0x1a, 0x2f, 0x3c, 0x45, 0x5b, 0x64, 0x7e, 0x8a, 0x99, 0xa5, 0xb4, 0xc8, 0xd2, 0xe1, 0xf0, 0xff, 0x19, 0x28, 0x37, 0x4e, 0x55, 0x6c, 0x77, 0x88, 0x9f, 0xab, 0xbc, 0xcd, 0xde, 0xef];
  hexSamples.forEach((val, idx) => {
    const h = toHex(val, 2);
    out.push(
      makeQ(
        `ch1-hex2dec-${idx}`,
        1,
        `What is the decimal equivalent of the hexadecimal byte ${h}H?`,
        `${val}`,
        [`${val + 16}`, `${Math.max(0, val - 10)}`, `${val + 6}`],
        `${h}H = ${(val >> 4)} × 16 + ${(val & 0xf)} = ${val}.`,
      ),
    );
  });

  // Decimal -> Hex conversions
  const decSamples = [18, 35, 50, 68, 85, 100, 117, 132, 149, 166, 183, 200, 215, 230, 245];
  decSamples.forEach((val, idx) => {
    const h = `${toHex(val, 2)}H`;
    out.push(
      makeQ(
        `ch1-dec2hex-${idx}`,
        1,
        `Convert the unsigned decimal value ${val} into an 8-bit hexadecimal number.`,
        h,
        [`${toHex((val + 1) & 0xff, 2)}H`, `${toHex((val + 16) & 0xff, 2)}H`, `${toHex((val - 6) & 0xff, 2)}H`],
        `${val} ÷ 16 = ${Math.floor(val / 16)} remainder ${val % 16} → ${h}.`,
      ),
    );
  });

  return out;
}

function generateChapter2Parametric(): ExamQuestion[] {
  const out: ExamQuestion[] = [];

  // 8085 ADD B results
  const pairs: Array<[number, number]> = [
    [0x24, 0x35], [0x4f, 0xb2], [0x7a, 0x18], [0x95, 0x82], [0x3c, 0x44],
    [0x61, 0x29], [0x88, 0x78], [0x55, 0xaa], [0x1f, 0x01], [0xc3, 0x4d],
    [0x2b, 0x19], [0x90, 0x70], [0x33, 0x4c], [0xfe, 0x02], [0x6e, 0x32],
    [0x47, 0x58], [0xa2, 0x5e], [0x1c, 0x24], [0x73, 0x1d], [0xd4, 0x2c],
  ];

  pairs.forEach(([a, b], idx) => {
    const sum = (a + b) & 0xff;
    const cy = a + b > 0xff ? 1 : 0;
    out.push(
      makeQ(
        `ch2-add-${idx}`,
        2,
        `In Intel 8085, if A = ${toHex(a, 2)}H and B = ${toHex(b, 2)}H, what are A and CY after executing ADD B?`,
        `A = ${toHex(sum, 2)}H, CY = ${cy}`,
        [
          `A = ${toHex(sum, 2)}H, CY = ${cy ^ 1}`,
          `A = ${toHex((sum + 1) & 0xff, 2)}H, CY = ${cy}`,
          `A = ${toHex((a ^ b) & 0xff, 2)}H, CY = 0`,
        ],
        `${toHex(a, 2)}H + ${toHex(b, 2)}H = ${toHex(a + b, 3)}H → A = ${toHex(sum, 2)}H and CY = ${cy}.`,
      ),
    );
  });

  // 8085 Logical operations (ANA, ORA, XRA)
  pairs.slice(0, 15).forEach(([a, b], idx) => {
    const mode = idx % 3;
    const op = mode === 0 ? "ANA B" : mode === 1 ? "ORA B" : "XRA B";
    const res = mode === 0 ? a & b : mode === 1 ? a | b : a ^ b;
    const ac = mode === 0 ? 1 : 0;
    out.push(
      makeQ(
        `ch2-log-${idx}`,
        2,
        `In 8085, with A = ${toHex(a, 2)}H and B = ${toHex(b, 2)}H, what is the result in A after ${op}?`,
        `${toHex(res, 2)}H`,
        [
          `${toHex((a + b) & 0xff, 2)}H`,
          `${toHex((mode === 0 ? a | b : a & b) & 0xff, 2)}H`,
          `${toHex((~res) & 0xff, 2)}H`,
        ],
        `Bitwise ${op} of ${toHex(a, 2)}H and ${toHex(b, 2)}H gives ${toHex(res, 2)}H (CY = 0, AC = ${ac}).`,
      ),
    );
  });

  // 8085 Stack Pointer after PUSH / POP
  const spBases = [0x2000, 0x2050, 0x2400, 0x3000, 0x3500, 0x4000, 0x4200, 0x5000, 0x8000, 0x9000, 0xc000, 0xf000];
  spBases.forEach((sp, idx) => {
    const isPush = idx % 2 === 0;
    const next = isPush ? (sp - 2) & 0xffff : (sp + 2) & 0xffff;
    const inst = isPush ? "PUSH B" : "POP D";
    out.push(
      makeQ(
        `ch2-sp-${idx}`,
        2,
        `If SP = ${toHex(sp, 4)}H in Intel 8085, what is SP after executing one ${inst} instruction?`,
        `${toHex(next, 4)}H`,
        [
          `${toHex(isPush ? (sp - 1) & 0xffff : (sp + 1) & 0xffff, 4)}H`,
          `${toHex(isPush ? (sp + 2) & 0xffff : (sp - 2) & 0xffff, 4)}H`,
          `${toHex(sp, 4)}H`,
        ],
        `8085 stack grows downward by 2 bytes on PUSH (SP − 2) and rises by 2 bytes on POP (SP + 2) → ${toHex(next, 4)}H.`,
      ),
    );
  });

  // 8085 Instruction byte sizes
  const instSizes: Array<[string, string, string]> = [
    ["MOV A, B", "1 byte", "Register-to-register MOV uses a single opcode byte."],
    ["MVI A, 45H", "2 bytes", "MVI takes 1 opcode byte + 1 immediate data byte."],
    ["LXI H, 2050H", "3 bytes", "LXI takes 1 opcode byte + 2 address/data bytes."],
    ["LDA 2500H", "3 bytes", "LDA takes 1 opcode byte + 2-byte 16-bit memory address."],
    ["STA 3000H", "3 bytes", "STA takes 1 opcode byte + 2-byte 16-bit memory address."],
    ["IN 01H", "2 bytes", "IN takes 1 opcode byte + 1-byte 8-bit port address."],
    ["OUT 02H", "2 bytes", "OUT takes 1 opcode byte + 1-byte 8-bit port address."],
    ["ADI 10H", "2 bytes", "ADI takes 1 opcode byte + 1 immediate data byte."],
    ["JMP 2000H", "3 bytes", "JMP takes 1 opcode byte + 2-byte target address."],
    ["CALL 3050H", "3 bytes", "CALL takes 1 opcode byte + 2-byte subroutine address."],
    ["RET", "1 byte", "RET pops the return address from stack; 1 opcode byte."],
    ["XCHG", "1 byte", "XCHG exchanges HL and DE internally; 1 opcode byte."],
  ];
  instSizes.forEach(([inst, size, exp], idx) => {
    out.push(
      makeQ(
        `ch2-size-${idx}`,
        2,
        `How many bytes does the Intel 8085 instruction “${inst}” occupy in memory?`,
        size,
        ["1 byte", "2 bytes", "3 bytes", "4 bytes"],
        exp,
      ),
    );
  });

  return out;
}

function generateChapter3Parametric(): ExamQuestion[] {
  const out: ExamQuestion[] = [];

  // 8086 Physical Address = Segment * 10H + Offset
  const segOffPairs: Array<[number, number]> = [
    [0x1000, 0x0234], [0x2000, 0x1234], [0x2500, 0x0450], [0x3000, 0x0080], [0x3456, 0x0120],
    [0x4000, 0x2000], [0x4a00, 0x0350], [0x5000, 0x1a2b], [0x6000, 0x0fff], [0x7100, 0x0240],
    [0x8000, 0x1000], [0x8200, 0x0555], [0x9000, 0x0abc], [0xa000, 0x0100], [0xb800, 0x00a0],
    [0xc000, 0x0400], [0xd000, 0x1200], [0xe000, 0x0050], [0x1234, 0x5678], [0x2400, 0x0108],
    [0x3100, 0x0f00], [0x4500, 0x0040], [0x5200, 0x0800], [0x6400, 0x0024], [0x7500, 0x0330],
    [0x1800, 0x0620], [0x2c00, 0x0110], [0x3a00, 0x0420], [0x4e00, 0x0090], [0x5f00, 0x0010],
  ];

  segOffPairs.forEach(([seg, off], idx) => {
    const phys = ((seg << 4) + off) & 0xfffff;
    const wrong1 = ((seg + off) & 0xfffff);
    const wrong2 = (((seg << 4) + off + 0x10) & 0xfffff);
    const wrong3 = (((off << 4) + seg) & 0xfffff);
    out.push(
      makeQ(
        `ch3-phys-${idx}`,
        3,
        `In Intel 8086, what 20-bit physical address corresponds to logical address ${toHex(seg, 4)}H:${toHex(off, 4)}H?`,
        `${toHex(phys, 5)}H`,
        [`${toHex(wrong1, 5)}H`, `${toHex(wrong2, 5)}H`, `${toHex(wrong3, 5)}H`],
        `Physical Address = (${toHex(seg, 4)}H × 10H) + ${toHex(off, 4)}H = ${toHex(seg << 4, 5)}H + ${toHex(off, 4)}H = ${toHex(phys, 5)}H.`,
      ),
    );
  });

  // 8086 Segment upper limit
  const segs = [0x1000, 0x2000, 0x3500, 0x4200, 0x5000, 0x6800, 0x7000, 0x8400, 0x9000, 0xa000, 0xb000, 0xc500];
  segs.forEach((seg, idx) => {
    const base = seg << 4;
    const end = (base + 0xffff) & 0xfffff;
    out.push(
      makeQ(
        `ch3-limit-${idx}`,
        3,
        `If DS = ${toHex(seg, 4)}H in Intel 8086, what is the highest physical address in that 64 KB data segment?`,
        `${toHex(end, 5)}H`,
        [`${toHex(base, 5)}H`, `${toHex((base + 0x1000) & 0xfffff, 5)}H`, `${toHex((base + 0x7fff) & 0xfffff, 5)}H`],
        `Base = ${toHex(base, 5)}H; upper limit = Base + FFFFH = ${toHex(end, 5)}H.`,
      ),
    );
  });

  // DOS INT 21H services
  const dosFuncs: Array<[string, string, string]> = [
    ["AH = 01H", "Read single character from keyboard with echo", "INT 21H with AH=01H reads a key into AL and echoes it."],
    ["AH = 02H", "Display single character in DL on screen", "INT 21H with AH=02H outputs the ASCII character in DL."],
    ["AH = 09H", "Display '$'-terminated string at DS:DX", "INT 21H with AH=09H prints a string ending with '$' pointed to by DS:DX."],
    ["AH = 0AH", "Buffered keyboard string input at DS:DX", "INT 21H with AH=0AH reads a line into a structured input buffer at DS:DX."],
    ["AH = 4CH", "Terminate program and return control to DOS", "INT 21H with AH=4CH exits cleanly with return code in AL."],
  ];
  dosFuncs.forEach(([ah, desc, exp], idx) => {
    out.push(
      makeQ(
        `ch3-dos-${idx}`,
        3,
        `In 8086 DOS assembly, what does INT 21H perform when ${ah}?`,
        desc,
        dosFuncs.filter((x) => x[0] !== ah).map((x) => x[1]),
        exp,
      ),
    );
  });

  return out;
}

function generateChapter4Parametric(): ExamQuestion[] {
  const out: ExamQuestion[] = [];

  // Memory chip internal lines & address ranges
  const chipConfigs: Array<{ kb: number; lines: number; base: number }> = [
    { kb: 1, lines: 10, base: 0x0000 }, { kb: 1, lines: 10, base: 0x2000 },
    { kb: 2, lines: 11, base: 0x0000 }, { kb: 2, lines: 11, base: 0x2000 }, { kb: 2, lines: 11, base: 0x4000 }, { kb: 2, lines: 11, base: 0x8000 },
    { kb: 4, lines: 12, base: 0x0000 }, { kb: 4, lines: 12, base: 0x2000 }, { kb: 4, lines: 12, base: 0x4000 }, { kb: 4, lines: 12, base: 0x6000 }, { kb: 4, lines: 12, base: 0x8000 }, { kb: 4, lines: 12, base: 0xc000 },
    { kb: 8, lines: 13, base: 0x0000 }, { kb: 8, lines: 13, base: 0x2000 }, { kb: 8, lines: 13, base: 0x4000 }, { kb: 8, lines: 13, base: 0x8000 }, { kb: 8, lines: 13, base: 0xa000 }, { kb: 8, lines: 13, base: 0xe000 },
    { kb: 16, lines: 14, base: 0x0000 }, { kb: 16, lines: 14, base: 0x4000 }, { kb: 16, lines: 14, base: 0x8000 }, { kb: 16, lines: 14, base: 0xc000 },
    { kb: 32, lines: 15, base: 0x0000 }, { kb: 32, lines: 15, base: 0x8000 },
  ];

  chipConfigs.forEach(({ kb, lines, base }, idx) => {
    const end = base + (1 << lines) - 1;
    out.push(
      makeQ(
        `ch4-range-${idx}`,
        4,
        `A ${kb} KB memory chip is interfaced to an 8085 starting at ${toHex(base, 4)}H. What is its ending hex address?`,
        `${toHex(end, 4)}H`,
        [
          `${toHex((base + (1 << lines)) & 0xffff, 4)}H`,
          `${toHex((base + (1 << (lines - 1)) - 1) & 0xffff, 4)}H`,
          `${toHex((end - 0x0100) & 0xffff, 4)}H`,
        ],
        `A ${kb} KB chip has 2^${lines} = ${1 << lines} bytes, spanning ${toHex(base, 4)}H to ${toHex(end, 4)}H.`,
      ),
    );

    if (idx % 2 === 0) {
      const csLines = 16 - lines;
      out.push(
        makeQ(
          `ch4-dec-${idx}`,
          4,
          `When interfacing a ${kb} KB RAM chip to an 8085 (16-bit address bus) with full decoding, how many high-order address lines feed the chip-select (CS̅) decoder?`,
          `${csLines} lines`,
          [`${lines} lines`, `${csLines + 1} lines`, `${Math.max(1, csLines - 1)} lines`],
          `${kb} KB uses ${lines} internal chip lines (A0–A${lines - 1}), leaving 16 − ${lines} = ${csLines} lines for CS̅ decoding.`,
        ),
      );
    }
  });

  // 8255 PPI Control Word calculations (Mode 0)
  for (let mask = 0; mask < 16; mask++) {
    const paIn = (mask & 8) !== 0;
    const pcuIn = (mask & 4) !== 0;
    const pbIn = (mask & 2) !== 0;
    const pclIn = (mask & 1) !== 0;
    const cwr = 0x80 | (paIn ? 0x10 : 0) | (pcuIn ? 0x08 : 0) | (pbIn ? 0x02 : 0) | (pclIn ? 0x01 : 0);
    out.push(
      makeQ(
        `ch4-8255-${mask}`,
        4,
        `What is the 8255 PPI Control Word (I/O Mode 0) for Port A = ${paIn ? "Input" : "Output"}, Port C Upper = ${pcuIn ? "Input" : "Output"}, Port B = ${pbIn ? "Input" : "Output"}, Port C Lower = ${pclIn ? "Input" : "Output"}?`,
        `${toHex(cwr, 2)}H`,
        [
          `${toHex(cwr ^ 0x10, 2)}H`,
          `${toHex(cwr ^ 0x02, 2)}H`,
          `${toHex(cwr ^ 0x80, 2)}H`,
        ],
        `D7=1 (I/O mode), D6–D5=00 (Mode 0), D4=${paIn ? 1 : 0}, D3=${pcuIn ? 1 : 0}, D2=0, D1=${pbIn ? 1 : 0}, D0=${pclIn ? 1 : 0} → ${toHex(cwr, 2)}H.`,
      ),
    );
  }

  return out;
}

function generateChapter5Parametric(): ExamQuestion[] {
  const out: ExamQuestion[] = [];

  // 8086 IVT Vector Address = Type * 4
  const types = [0, 1, 2, 3, 4, 5, 8, 9, 10, 12, 16, 19, 20, 21, 22, 24, 32, 33, 34, 40, 48, 50, 64, 80, 96, 100, 128, 160, 200, 255];
  types.forEach((n, idx) => {
    const base = n * 4;
    out.push(
      makeQ(
        `ch5-ivt-${idx}`,
        5,
        `In Intel 8086, what starting physical address in the Interrupt Vector Table (IVT) holds the IP/CS vector for Interrupt Type ${n} (${toHex(n, 2)}H)?`,
        `${toHex(base, 5)}H`,
        [
          `${toHex(n * 2, 5)}H`,
          `${toHex((base + 4) & 0x3ff, 5)}H`,
          `${toHex(n * 8, 5)}H`,
        ],
        `Each 8086 IVT entry is 4 bytes (2 bytes IP + 2 bytes CS), so Type ${n} starts at ${n} × 4 = ${toHex(base, 5)}H.`,
      ),
    );
  });

  // 8085 RST n vector addresses (RST 0 to RST 7)
  for (let n = 0; n <= 7; n++) {
    const vec = n * 8;
    out.push(
      makeQ(
        `ch5-rst-${n}`,
        5,
        `What is the fixed call/vector address of the Intel 8085 software interrupt instruction RST ${n}?`,
        `${toHex(vec, 4)}H`,
        [
          `${toHex((n + 1) * 8, 4)}H`,
          `${toHex(n * 4, 4)}H`,
          `${toHex(vec + 4, 4)}H`,
        ],
        `8085 RST n vectors to n × 8 → ${n} × 8 = ${vec}₁₀ = ${toHex(vec, 4)}H.`,
      ),
    );
  }

  // 8085 SIM mask bytes (MSE = 1 -> bit D3 = 1)
  for (let mask = 0; mask < 8; mask++) {
    const m75 = (mask & 4) !== 0;
    const m65 = (mask & 2) !== 0;
    const m55 = (mask & 1) !== 0;
    const simByte = 0x08 | mask;
    out.push(
      makeQ(
        `ch5-sim-${mask}`,
        5,
        `To configure 8085 interrupts via SIM (with MSE=1, SOD/SDE/R7.5=0) so RST 7.5 is ${m75 ? "masked" : "enabled"}, RST 6.5 is ${m65 ? "masked" : "enabled"}, and RST 5.5 is ${m55 ? "masked" : "enabled"}, what byte is loaded into A?`,
        `${toHex(simByte, 2)}H`,
        [
          `${toHex(mask, 2)}H`,
          `${toHex(simByte ^ 0x07, 2)}H`,
          `${toHex(simByte | 0x10, 2)}H`,
        ],
        `With D3 (MSE) = 1 and [M7.5, M6.5, M5.5] = [${m75 ? 1 : 0}, ${m65 ? 1 : 0}, ${m55 ? 1 : 0}], A = ${toHex(simByte, 2)}H.`,
      ),
    );
  }

  return out;
}

function generateChapter6Parametric(): ExamQuestion[] {
  const out: ExamQuestion[] = [];

  // Ideal k-stage pipeline cycle count = k + n - 1
  const pipeCases: Array<[number, number]> = [
    [4, 5], [4, 8], [4, 10], [4, 12], [4, 20], [4, 50],
    [5, 6], [5, 10], [5, 15], [5, 20], [5, 25], [5, 100],
    [6, 10], [6, 12], [6, 20], [6, 30],
    [3, 8], [3, 12], [3, 15], [3, 24],
    [8, 10], [8, 16], [8, 25], [8, 40],
  ];

  pipeCases.forEach(([k, n], idx) => {
    const cycles = k + n - 1;
    out.push(
      makeQ(
        `ch6-pipe-${idx}`,
        6,
        `How many clock cycles are required to execute ${n} independent instructions in an ideal ${k}-stage pipeline (1 cycle per stage, no stalls)?`,
        `${cycles} cycles`,
        [`${k * n} cycles`, `${k + n} cycles`, `${n} cycles`],
        `Ideal pipeline time = k + (n − 1) = ${k} + (${n} − 1) = ${cycles} cycles (vs. ${k * n} non-pipelined cycles).`,
      ),
    );
  });

  // Cache AMAT = h * Tc + (1 - h) * Tm
  const cacheCases: Array<{ h: number; tc: number; tm: number }> = [
    { h: 0.9, tc: 2, tm: 22 }, { h: 0.95, tc: 1, tm: 21 }, { h: 0.8, tc: 2, tm: 12 },
    { h: 0.9, tc: 1, tm: 11 }, { h: 0.85, tc: 2, tm: 22 }, { h: 0.9, tc: 4, tm: 24 },
    { h: 0.8, tc: 5, tm: 25 }, { h: 0.95, tc: 2, tm: 42 }, { h: 0.75, tc: 2, tm: 10 },
    { h: 0.9, tc: 3, tm: 33 }, { h: 0.8, tc: 1, tm: 11 }, { h: 0.95, tc: 4, tm: 24 },
    { h: 0.9, tc: 5, tm: 55 }, { h: 0.8, tc: 4, tm: 14 }, { h: 0.9, tc: 2, tm: 12 },
  ];

  cacheCases.forEach(({ h, tc, tm }, idx) => {
    const amat = Number((h * tc + (1 - h) * tm).toFixed(2));
    out.push(
      makeQ(
        `ch6-amat-${idx}`,
        6,
        `A cache has a ${Math.round(h * 100)}% hit rate, ${tc} ns cache access time, and ${tm} ns main-memory access time on miss. What is the average memory access time (AMAT)?`,
        `${amat} ns`,
        [
          `${Number((tc + (1 - h) * tm).toFixed(2))} ns`,
          `${Number(((tc + tm) / 2).toFixed(2))} ns`,
          `${Number((h * tm + (1 - h) * tc).toFixed(2))} ns`,
        ],
        `AMAT = (${h} × ${tc}) + (${(1 - h).toFixed(2)} × ${tm}) = ${amat} ns.`,
      ),
    );
  });

  return out;
}

export function buildChapterBank(chapter: number, count = 100): ExamQuestion[] {
  const base = curriculumDerivedQuestions(chapter);
  const parametric =
    chapter === 1
      ? generateChapter1Parametric()
      : chapter === 2
        ? generateChapter2Parametric()
        : chapter === 3
          ? generateChapter3Parametric()
          : chapter === 4
            ? generateChapter4Parametric()
            : chapter === 5
              ? generateChapter5Parametric()
              : generateChapter6Parametric();

  const seen = new Set<string>();
  const combined: ExamQuestion[] = [];
  for (const q of shuffle([...base, ...parametric])) {
    const key = q.question.trim().toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      combined.push(q);
    }
  }

  // If a chapter still has fewer than requested (e.g. 100), top up cleanly with fresh randomized cross-chapter revision items tagged to the chapter
  if (combined.length < count) {
    const extra = shuffle(
      ENEX_CURRICULUM.flatMap((c) => curriculumDerivedQuestions(c.number)),
    );
    for (const q of extra) {
      if (combined.length >= count) break;
      const key = q.question.trim().toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        combined.push({ ...q, id: `ch${chapter}-ext-${combined.length}` });
      }
    }
  }

  return shuffle(combined.slice(0, count)).map((q, idx) => ({
    ...q,
    id: `${q.id}-r${idx}-${Math.random().toString(36).slice(2, 6)}`,
  }));
}

export function buildShuffledMockPaper(customQuestions: ExamQuestion[] = []): ExamQuestion[] {
  // Indicative ENEX 201 distribution: 6 / 15 / 18 / 12 / 6 / 3 marks => 2 / 5 / 6 / 4 / 2 / 1 questions × 3 marks = 60 marks
  const quotas: Record<number, number> = { 1: 2, 2: 5, 3: 6, 4: 4, 5: 2, 6: 1 };
  const selected: ExamQuestion[] = [];

  for (const ch of [1, 2, 3, 4, 5, 6]) {
    const quota = quotas[ch] ?? 2;
    const customForCh = shuffle(customQuestions.filter((q) => q.chapter === ch)).slice(0, quota);
    const needed = Math.max(0, quota - customForCh.length);
    const bankForCh = buildChapterBank(ch, Math.max(needed, 20)).slice(0, needed);
    for (const q of [...customForCh, ...bankForCh]) {
      selected.push({ ...q, marks: 3 });
    }
  }

  return shuffle(selected);
}
