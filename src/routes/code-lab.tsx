import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import {
  CheckCircle2,
  Code2,
  Eye,
  EyeOff,
  Lightbulb,
  Play,
  RotateCcw,
  StepForward,
  Terminal,
  XCircle,
} from "lucide-react";
import { PageHeader, Panel, Tag } from "@/components/LabUi";
import { Button } from "@/components/ui/button";
import { assemble8085, type AssembledLine } from "@/lib/assembler8085";
import {
  cloneCpu,
  createInitialCpu,
  hex2,
  hex4,
  packFlags,
  run8085,
  step8085,
  type Dyna85CpuState,
} from "@/lib/dyna85Cpu";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/code-lab")({
  head: () => ({
    meta: [
      { title: "8085 Code Practice Lab · MicroLab" },
      {
        name: "description",
        content:
          "Type, assemble, single-step, and auto-grade your own Intel 8085 assembly programs against IOE ENEX 201 lab problems and test cases.",
      },
    ],
  }),
  component: CodeLabPage,
});

interface TestCase {
  label: string;
  initialMem: Record<number, number>;
  expectedMem?: Record<number, number>;
  expectedReg?: Partial<Record<"A" | "B" | "C" | "D" | "E" | "H" | "L", number>>;
}

interface PracticeProblem {
  id: string;
  title: string;
  level: "Beginner" | "Intermediate" | "Exam Prep" | "Sandbox";
  chapter: string;
  prompt: string;
  memorySpec: string;
  starterCode: string;
  hint: string;
  solution: string;
  watchAddrs: number[];
  tests: TestCase[];
}

const PROBLEMS: PracticeProblem[] = [
  {
    id: "add-8",
    title: "1. 8-Bit Addition (Memory to Memory)",
    level: "Beginner",
    chapter: "Ch 2",
    prompt: "Read two 8-bit numbers stored at C100H and C101H, add them, and store the 8-bit sum at C102H.",
    memorySpec: "Input: [C100H], [C101H]  →  Output: [C102H] = [C100H] + [C101H]",
    starterCode: `; Add [C100H] + [C101H] -> [C102H]\nORG C000H\n\nHLT`,
    hint: "Use LDA C100H, save A into B with MOV B, A, load C101H with LDA C101H, then ADD B and STA C102H.",
    solution: `ORG C000H\nLDA C100H\nMOV B, A\nLDA C101H\nADD B\nSTA C102H\nHLT`,
    watchAddrs: [0xc100, 0xc101, 0xc102],
    tests: [
      { label: "25H + 14H = 39H", initialMem: { 0xc100: 0x25, 0xc101: 0x14 }, expectedMem: { 0xc102: 0x39 } },
      { label: "4AH + 22H = 6CH", initialMem: { 0xc100: 0x4a, 0xc101: 0x22 }, expectedMem: { 0xc102: 0x6c } },
      { label: "0FH + 01H = 10H", initialMem: { 0xc100: 0x0f, 0xc101: 0x01 }, expectedMem: { 0xc102: 0x10 } },
    ],
  },
  {
    id: "sub-8",
    title: "2. 8-Bit Subtraction",
    level: "Beginner",
    chapter: "Ch 2",
    prompt: "Subtract the byte at C101H from the byte at C100H ([C100H] - [C101H]) and store the difference at C102H.",
    memorySpec: "Input: [C100H], [C101H]  →  Output: [C102H] = [C100H] - [C101H]",
    starterCode: `; Compute [C100H] - [C101H] -> [C102H]\nORG C000H\n\nHLT`,
    hint: "Load the subtrahend C101H into B first, then LDA C100H, SUB B, STA C102H.",
    solution: `ORG C000H\nLDA C101H\nMOV B, A\nLDA C100H\nSUB B\nSTA C102H\nHLT`,
    watchAddrs: [0xc100, 0xc101, 0xc102],
    tests: [
      { label: "58H - 23H = 35H", initialMem: { 0xc100: 0x58, 0xc101: 0x23 }, expectedMem: { 0xc102: 0x35 } },
      { label: "90H - 45H = 4BH", initialMem: { 0xc100: 0x90, 0xc101: 0x45 }, expectedMem: { 0xc102: 0x4b } },
    ],
  },
  {
    id: "twos-comp",
    title: "3. 2's Complement of an 8-Bit Number",
    level: "Beginner",
    chapter: "Ch 2",
    prompt: "Find the 2's complement of the byte at C100H and store the result at C101H.",
    memorySpec: "Input: [C100H]  →  Output: [C101H] = (~[C100H] + 1)",
    starterCode: `; 2's complement of [C100H] -> [C101H]\nORG C000H\n\nHLT`,
    hint: "Use LDA C100H, CMA (1's complement), INR A (add 1), and STA C101H.",
    solution: `ORG C000H\nLDA C100H\nCMA\nINR A\nSTA C101H\nHLT`,
    watchAddrs: [0xc100, 0xc101],
    tests: [
      { label: "2's comp of 05H = FBH", initialMem: { 0xc100: 0x05 }, expectedMem: { 0xc101: 0xfb } },
      { label: "2's comp of 80H = 80H", initialMem: { 0xc100: 0x80 }, expectedMem: { 0xc101: 0x80 } },
    ],
  },
  {
    id: "swap-mem",
    title: "4. Swap Two Memory Bytes",
    level: "Beginner",
    chapter: "Ch 2",
    prompt: "Exchange the contents of memory locations C100H and C101H.",
    memorySpec: "Swap [C100H] ↔ [C101H]",
    starterCode: `; Swap [C100H] and [C101H]\nORG C000H\n\nHLT`,
    hint: "Load C100H into B, C101H into A, STA C100H, then MOV A, B and STA C101H.",
    solution: `ORG C000H\nLDA C100H\nMOV B, A\nLDA C101H\nSTA C100H\nMOV A, B\nSTA C101H\nHLT`,
    watchAddrs: [0xc100, 0xc101],
    tests: [
      { label: "AAH ↔ 55H", initialMem: { 0xc100: 0xaa, 0xc101: 0x55 }, expectedMem: { 0xc100: 0x55, 0xc101: 0xaa } },
      { label: "12H ↔ 9FH", initialMem: { 0xc100: 0x12, 0xc101: 0x9f }, expectedMem: { 0xc100: 0x9f, 0xc101: 0x12 } },
    ],
  },
  {
    id: "add-16",
    title: "5. 16-Bit Addition using DAD",
    level: "Intermediate",
    chapter: "Ch 2",
    prompt: "Add the 16-bit number at C100H–C101H (little-endian) and C102H–C103H, storing the 16-bit sum at C104H–C105H.",
    memorySpec: "Input: [C100H..C101H], [C102H..C103H]  →  Output: [C104H..C105H]",
    starterCode: `; 16-bit addition using LHLD, XCHG, DAD D, SHLD\nORG C000H\n\nHLT`,
    hint: "LHLD C100H → XCHG → LHLD C102H → DAD D → SHLD C104H.",
    solution: `ORG C000H\nLHLD C100H\nXCHG\nLHLD C102H\nDAD D\nSHLD C104H\nHLT`,
    watchAddrs: [0xc100, 0xc101, 0xc102, 0xc103, 0xc104, 0xc105],
    tests: [
      {
        label: "1234H + 2345H = 3579H",
        initialMem: { 0xc100: 0x34, 0xc101: 0x12, 0xc102: 0x45, 0xc103: 0x23 },
        expectedMem: { 0xc104: 0x79, 0xc105: 0x35 },
      },
      {
        label: "00FFH + 0002H = 0101H",
        initialMem: { 0xc100: 0xff, 0xc101: 0x00, 0xc102: 0x02, 0xc103: 0x00 },
        expectedMem: { 0xc104: 0x01, 0xc105: 0x01 },
      },
    ],
  },
  {
    id: "bcd-add",
    title: "6. BCD Addition with DAA",
    level: "Intermediate",
    chapter: "Ch 2",
    prompt: "Add two packed BCD numbers at C100H and C101H, adjust to valid BCD using DAA, and store at C102H.",
    memorySpec: "Input: BCD [C100H], [C101H]  →  Output: BCD [C102H]",
    starterCode: `; Packed BCD addition using DAA\nORG C000H\n\nHLT`,
    hint: "Load both numbers, ADD B, then call DAA right after ADD before STA C102H.",
    solution: `ORG C000H\nLDA C100H\nMOV B, A\nLDA C101H\nADD B\nDAA\nSTA C102H\nHLT`,
    watchAddrs: [0xc100, 0xc101, 0xc102],
    tests: [
      { label: "29 + 18 = 47 (BCD)", initialMem: { 0xc100: 0x29, 0xc101: 0x18 }, expectedMem: { 0xc102: 0x47 } },
      { label: "45 + 37 = 82 (BCD)", initialMem: { 0xc100: 0x45, 0xc101: 0x37 }, expectedMem: { 0xc102: 0x82 } },
    ],
  },
  {
    id: "block-copy",
    title: "7. Block Data Transfer (4 Bytes)",
    level: "Intermediate",
    chapter: "Ch 2",
    prompt: "Copy a block of 4 bytes starting at C100H (C100H–C103H) to destination C150H–C153H.",
    memorySpec: "Source: C100H..C103H  →  Dest: C150H..C153H",
    starterCode: `; Copy 4 bytes from C100H to C150H\nORG C000H\n\nHLT`,
    hint: "LXI H, C100H · LXI D, C150H · MVI C, 04H · Loop: MOV A, M · STAX D · INX H · INX D · DCR C · JNZ LOOP.",
    solution: `ORG C000H\nLXI H, C100H\nLXI D, C150H\nMVI C, 04H\nLOOP: MOV A, M\nSTAX D\nINX H\nINX D\nDCR C\nJNZ LOOP\nHLT`,
    watchAddrs: [0xc100, 0xc101, 0xc102, 0xc103, 0xc150, 0xc151, 0xc152, 0xc153],
    tests: [
      {
        label: "Copy 11 22 33 44",
        initialMem: { 0xc100: 0x11, 0xc101: 0x22, 0xc102: 0x33, 0xc103: 0x44 },
        expectedMem: { 0xc150: 0x11, 0xc151: 0x22, 0xc152: 0x33, 0xc153: 0x44 },
      },
      {
        label: "Copy A1 B2 C3 D4",
        initialMem: { 0xc100: 0xa1, 0xc101: 0xb2, 0xc102: 0xc3, 0xc103: 0xd4 },
        expectedMem: { 0xc150: 0xa1, 0xc151: 0xb2, 0xc152: 0xc3, 0xc153: 0xd4 },
      },
    ],
  },
  {
    id: "largest-arr",
    title: "8. Largest Number in an Array",
    level: "Exam Prep",
    chapter: "Ch 2",
    prompt: "C200H holds the array length N (N ≥ 2), followed by N unsigned bytes at C201H..C200H+N. Store the largest byte at C210H.",
    memorySpec: "Count: [C200H], Data: C201H+  →  Output: Max at [C210H]",
    starterCode: `; Find largest unsigned byte in array\nORG C000H\n\nHLT`,
    hint: "Load count into C, load first element into A, decrement C, then loop: INX H, CMP M, JNC SKIP, MOV A, M, SKIP: DCR C, JNZ LOOP.",
    solution: `ORG C000H\nLXI H, C200H\nMOV C, M\nINX H\nMOV A, M\nDCR C\nLOOP: INX H\nCMP M\nJNC SKIP\nMOV A, M\nSKIP: DCR C\nJNZ LOOP\nSTA C210H\nHLT`,
    watchAddrs: [0xc200, 0xc201, 0xc202, 0xc203, 0xc204, 0xc205, 0xc210],
    tests: [
      {
        label: "Max of [19, 4B, 7E, 2A, 63] = 7EH",
        initialMem: { 0xc200: 5, 0xc201: 0x19, 0xc202: 0x4b, 0xc203: 0x7e, 0xc204: 0x2a, 0xc205: 0x63 },
        expectedMem: { 0xc210: 0x7e },
      },
      {
        label: "Max of [F0, 12, 88] = F0H",
        initialMem: { 0xc200: 3, 0xc201: 0xf0, 0xc202: 0x12, 0xc203: 0x88 },
        expectedMem: { 0xc210: 0xf0 },
      },
    ],
  },
  {
    id: "smallest-arr",
    title: "9. Smallest Number in an Array",
    level: "Exam Prep",
    chapter: "Ch 2",
    prompt: "C200H holds the array length N (N ≥ 2), followed by N unsigned bytes at C201H+. Store the smallest byte at C210H.",
    memorySpec: "Count: [C200H], Data: C201H+  →  Output: Min at [C210H]",
    starterCode: `; Find smallest unsigned byte in array\nORG C000H\n\nHLT`,
    hint: "Same as Largest, except swap JNC SKIP to JC SKIP (keep A if A < M, i.e., Carry = 1).",
    solution: `ORG C000H\nLXI H, C200H\nMOV C, M\nINX H\nMOV A, M\nDCR C\nLOOP: INX H\nCMP M\nJC SKIP\nMOV A, M\nSKIP: DCR C\nJNZ LOOP\nSTA C210H\nHLT`,
    watchAddrs: [0xc200, 0xc201, 0xc202, 0xc203, 0xc204, 0xc210],
    tests: [
      {
        label: "Min of [44, 12, 9A, 07] = 07H",
        initialMem: { 0xc200: 4, 0xc201: 0x44, 0xc202: 0x12, 0xc203: 0x9a, 0xc204: 0x07 },
        expectedMem: { 0xc210: 0x07 },
      },
      {
        label: "Min of [20, 50, 30] = 20H",
        initialMem: { 0xc200: 3, 0xc201: 0x20, 0xc202: 0x50, 0xc203: 0x30 },
        expectedMem: { 0xc210: 0x20 },
      },
    ],
  },
  {
    id: "mul-8",
    title: "10. 8-Bit Multiplication (Repeated Addition)",
    level: "Exam Prep",
    chapter: "Ch 2",
    prompt: "Multiply the unsigned byte at C100H by the unsigned byte at C101H (product fits in 8 bits) and store the result at C102H.",
    memorySpec: "Input: [C100H], [C101H]  →  Output: [C102H] = [C100H] × [C101H]",
    starterCode: `; Multiply [C100H] * [C101H] -> [C102H]\nORG C000H\n\nHLT`,
    hint: "Load [C100H] into B, [C101H] into C (counter), MVI A, 00H, then loop ADD B / DCR C / JNZ LOOP (guard C = 0).",
    solution: `ORG C000H\nLDA C100H\nMOV B, A\nLDA C101H\nMOV C, A\nMVI A, 00H\nCPI 00H\nMOV D, A\nMOV A, C\nCPI 00H\nJZ DONE\nMOV A, D\nLOOP: ADD B\nDCR C\nJNZ LOOP\nDONE: STA C102H\nHLT`,
    watchAddrs: [0xc100, 0xc101, 0xc102],
    tests: [
      { label: "06H × 07H = 2AH (42)", initialMem: { 0xc100: 0x06, 0xc101: 0x07 }, expectedMem: { 0xc102: 0x2a } },
      { label: "0CH × 05H = 3CH (60)", initialMem: { 0xc100: 0x0c, 0xc101: 0x05 }, expectedMem: { 0xc102: 0x3c } },
    ],
  },
  {
    id: "count-even",
    title: "11. Count Even Numbers in an Array",
    level: "Exam Prep",
    chapter: "Ch 2",
    prompt: "C200H holds count N, followed by N bytes at C201H+. Count how many bytes are even (bit 0 = 0) and store the count at C210H.",
    memorySpec: "Count: [C200H], Data: C201H+  →  Output: Even count at [C210H]",
    starterCode: `; Count even bytes in array -> [C210H]\nORG C000H\n\nHLT`,
    hint: "Use ANI 01H (or RRC + JC) to test bit 0. If Zero flag is set (bit 0 = 0), increment your even counter in B.",
    solution: `ORG C000H\nLXI H, C200H\nMOV C, M\nMVI B, 00H\nLOOP: INX H\nMOV A, M\nANI 01H\nJNZ ODD\nINR B\nODD: DCR C\nJNZ LOOP\nMOV A, B\nSTA C210H\nHLT`,
    watchAddrs: [0xc200, 0xc201, 0xc202, 0xc203, 0xc204, 0xc205, 0xc210],
    tests: [
      {
        label: "[02, 05, 08, 0B, 14] → 3 evens",
        initialMem: { 0xc200: 5, 0xc201: 0x02, 0xc202: 0x05, 0xc203: 0x08, 0xc204: 0x0b, 0xc205: 0x14 },
        expectedMem: { 0xc210: 3 },
      },
      {
        label: "[01, 03, 05] → 0 evens",
        initialMem: { 0xc200: 3, 0xc201: 0x01, 0xc202: 0x03, 0xc203: 0x05 },
        expectedMem: { 0xc210: 0 },
      },
    ],
  },
  {
    id: "sandbox",
    title: "Free 8085 Assembly Sandbox",
    level: "Sandbox",
    chapter: "Any",
    prompt: "Write any 8085 assembly program from scratch, assemble it into hex opcodes, and run or single-step it freely.",
    memorySpec: "User RAM: C000H–DFFFH · All standard 8085 instructions & labels supported",
    starterCode: `; Free 8085 Sandbox — experiment with any instruction\nORG C000H\nMVI A, 15H\nMVI B, 27H\nADD B\nSTA C100H\nHLT`,
    hint: "Use ORG C000H, labels like LOOP:, comments with ;, and HLT to stop execution.",
    solution: `ORG C000H\nMVI A, 15H\nMVI B, 27H\nADD B\nSTA C100H\nHLT`,
    watchAddrs: [0xc100, 0xc101, 0xc102, 0xc103],
    tests: [],
  },
];

const SOLVED_KEY = "microlab_codelab_solved_v1";

function loadSolved(): string[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(SOLVED_KEY);
    return raw ? (JSON.parse(raw) as string[]) : [];
  } catch {
    return [];
  }
}

interface TestOutcome {
  label: string;
  passed: boolean;
  detail: string;
}

function CodeLabPage() {
  const [selectedId, setSelectedId] = useState<string>(PROBLEMS[0]!.id);
  const problem = useMemo(() => PROBLEMS.find((p) => p.id === selectedId) ?? PROBLEMS[0]!, [selectedId]);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [solved, setSolved] = useState<string[]>(() => loadSolved());
  const [showHint, setShowHint] = useState(false);
  const [showSolution, setShowSolution] = useState(false);

  const [cpu, setCpu] = useState<Dyna85CpuState>(() => createInitialCpu());
  const [assembledLines, setAssembledLines] = useState<AssembledLine[]>([]);
  const [asmErrors, setAsmErrors] = useState<Array<{ lineNo: number; message: string }>>([]);
  const [testResults, setTestResults] = useState<TestOutcome[]>([]);
  const [statusMsg, setStatusMsg] = useState<string>("Type your 8085 assembly code and click Run & Verify.");

  const code = drafts[problem.id] ?? problem.starterCode;

  const setCode = (next: string) => {
    setDrafts((prev) => ({ ...prev, [problem.id]: next }));
  };

  const selectProblem = (id: string) => {
    setSelectedId(id);
    setShowHint(false);
    setShowSolution(false);
    setAsmErrors([]);
    setTestResults([]);
    setAssembledLines([]);
    setStatusMsg("Ready · Type your solution and click Run & Verify.");
  };

  const buildCpuForTest = (bytes: Record<number, number>, startAddr: number, initialMem: Record<number, number>): Dyna85CpuState => {
    const fresh = createInitialCpu();
    fresh.mem.fill(0);
    for (const [a, v] of Object.entries(bytes)) fresh.mem[Number(a) & 0xffff] = v & 0xff;
    for (const [a, v] of Object.entries(initialMem)) fresh.mem[Number(a) & 0xffff] = v & 0xff;
    fresh.PC = startAddr & 0xffff;
    fresh.halted = false;
    return fresh;
  };

  const handleRunAndVerify = () => {
    const asm = assemble8085(code, 0xc000);
    setAssembledLines(asm.lines);
    setAsmErrors(asm.errors);
    if (!asm.ok) {
      setTestResults([]);
      setStatusMsg(`Assembly failed with ${asm.errors.length} error${asm.errors.length === 1 ? "" : "s"}.`);
      return;
    }

    if (problem.tests.length === 0) {
      const startCpu = buildCpuForTest(asm.bytes, asm.startAddr, {});
      const res = run8085(startCpu, asm.startAddr);
      setCpu(res.state);
      setTestResults([]);
      setStatusMsg(
        res.timedOut
          ? `Sandbox paused after ${res.steps} steps (loop guard).`
          : `Assembled & ran ${res.steps} instruction${res.steps === 1 ? "" : "s"} → HLT. A=${hex2(res.state.A)}H.`
      );
      return;
    }

    const outcomes: TestOutcome[] = [];
    let lastCpu: Dyna85CpuState = createInitialCpu();

    for (const tc of problem.tests) {
      const startCpu = buildCpuForTest(asm.bytes, asm.startAddr, tc.initialMem);
      const res = run8085(startCpu, asm.startAddr);
      lastCpu = res.state;

      if (res.timedOut) {
        outcomes.push({ label: tc.label, passed: false, detail: "Timed out (infinite loop or missing HLT)." });
        continue;
      }

      const mismatches: string[] = [];
      if (tc.expectedMem) {
        for (const [aStr, exp] of Object.entries(tc.expectedMem)) {
          const a = Number(aStr) & 0xffff;
          const got = res.state.mem[a] ?? 0;
          if (got !== (exp & 0xff)) {
            mismatches.push(`[${hex4(a)}H] expected ${hex2(exp)}H, got ${hex2(got)}H`);
          }
        }
      }
      if (tc.expectedReg) {
        for (const [reg, exp] of Object.entries(tc.expectedReg)) {
          if (exp === undefined) continue;
          const got = res.state[reg as "A" | "B" | "C" | "D" | "E" | "H" | "L"];
          if (got !== (exp & 0xff)) {
            mismatches.push(`Reg ${reg} expected ${hex2(exp)}H, got ${hex2(got)}H`);
          }
        }
      }

      outcomes.push({
        label: tc.label,
        passed: mismatches.length === 0,
        detail: mismatches.length === 0 ? `Passed in ${res.steps} instructions.` : mismatches.join(" · "),
      });
    }

    setCpu(lastCpu);
    setTestResults(outcomes);
    const allPassed = outcomes.length > 0 && outcomes.every((o) => o.passed);
    if (allPassed) {
      setStatusMsg(`All ${outcomes.length} test cases passed!`);
      if (!solved.includes(problem.id)) {
        const nextSolved = [...solved, problem.id];
        setSolved(nextSolved);
        try {
          window.localStorage.setItem(SOLVED_KEY, JSON.stringify(nextSolved));
        } catch {
          // ignore
        }
      }
    } else {
      const passCount = outcomes.filter((o) => o.passed).length;
      setStatusMsg(`${passCount}/${outcomes.length} test cases passed — inspect mismatches below.`);
    }
  };

  const handleLoadForStep = () => {
    const asm = assemble8085(code, 0xc000);
    setAssembledLines(asm.lines);
    setAsmErrors(asm.errors);
    if (!asm.ok) {
      setStatusMsg("Fix assembly errors before stepping.");
      return;
    }
    const initMem = problem.tests[0]?.initialMem ?? {};
    const fresh = buildCpuForTest(asm.bytes, asm.startAddr, initMem);
    setCpu(fresh);
    setStatusMsg(`Loaded at ${hex4(asm.startAddr)}H (Test 1 inputs). Click Step to trace instruction-by-instruction.`);
  };

  const handleStep = () => {
    if (assembledLines.length === 0) {
      handleLoadForStep();
      return;
    }
    const next = step8085(cloneCpu(cpu));
    setCpu(next);
    setStatusMsg(
      next.halted
        ? `Reached HLT · PC=${hex4(next.PC)}H · A=${hex2(next.A)}H`
        : `Stepped → PC=${hex4(next.PC)}H · A=${hex2(next.A)}H · B=${hex2(next.B)}H · C=${hex2(next.C)}H`
    );
  };

  return (
    <div className="p-4 md:p-6 lg:p-8">
      <PageHeader
        eyebrow="Interactive Coding Practice · Built-In 8085 Assembler & Auto-Grader"
        title="8085 Code Practice Lab"
        description="Type your own Intel 8085 assembly code, assemble it into hex machine code, trace it step-by-step, and verify against IOE ENEX 201 lab test cases."
        actions={
          <Tag tone="green">
            {solved.length} / {PROBLEMS.length - 1} Solved
          </Tag>
        }
      />

      {/* Mobile Problem Selector */}
      <div className="mb-4 xl:hidden">
        <label className="mb-1 block font-mono text-[10px] uppercase tracking-wider text-muted-foreground">Select Problem ({solved.length}/{PROBLEMS.length - 1} solved)</label>
        <select value={problem.id} onChange={(e) => selectProblem(e.target.value)} className="h-10 w-full rounded-sm border bg-card px-3 text-sm font-medium text-foreground">
          {PROBLEMS.map((p) => <option key={p.id} value={p.id}>{solved.includes(p.id) ? "✓ " : ""}{p.title} ({p.level})</option>)}
        </select>
      </div>

      <div className="grid gap-4 sm:gap-6 xl:grid-cols-[280px_minmax(0,1fr)_320px]">
        {/* LEFT: Problem List */}
        <Panel title="Problem Set" subtitle="Select a challenge or Free Sandbox" className="hidden xl:block">
          <div className="flex flex-col gap-1.5">
            {PROBLEMS.map((p) => {
              const isSel = p.id === problem.id;
              const isDone = solved.includes(p.id);
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => selectProblem(p.id)}
                  className={cn(
                    "flex items-center justify-between gap-2 rounded-sm border px-3 py-2 text-left transition-colors",
                    isSel
                      ? "border-primary bg-primary/10 text-foreground"
                      : "border-border bg-background text-muted-foreground hover:bg-accent hover:text-foreground"
                  )}
                >
                  <div className="min-w-0">
                    <p className="truncate text-xs font-medium text-foreground">{p.title}</p>
                    <p className="mt-0.5 font-mono text-[10px] text-muted-foreground">
                      {p.chapter} · {p.level}
                    </p>
                  </div>
                  {isDone && <CheckCircle2 className="size-4 shrink-0 text-emerald-600 dark:text-emerald-400" />}
                </button>
              );
            })}
          </div>
        </Panel>

        {/* CENTER: Problem Prompt + Assembly Code Editor + Auto-Grader Output */}
        <div className="flex flex-col gap-4">
          <Panel
            title={problem.title}
            subtitle={problem.memorySpec}
            action={<Tag tone={problem.level === "Exam Prep" ? "amber" : "cyan"}>{problem.level}</Tag>}
          >
            <p className="text-sm leading-6 text-foreground">{problem.prompt}</p>

            <div className="mt-3 flex flex-wrap items-center gap-2">
              <Button size="sm" variant="outline" onClick={() => setShowHint((v) => !v)}>
                <Lightbulb className="size-3.5" />
                {showHint ? "Hide Hint" : "Hint"}
              </Button>
              <Button size="sm" variant="outline" onClick={() => setShowSolution((v) => !v)}>
                {showSolution ? <EyeOff className="size-3.5" /> : <Eye className="size-3.5" />}
                {showSolution ? "Hide Solution" : "Reference Solution"}
              </Button>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => {
                  setCode(problem.starterCode);
                  setTestResults([]);
                  setAsmErrors([]);
                }}
              >
                <RotateCcw className="size-3.5" />
                Reset Code
              </Button>
            </div>

            {showHint && (
              <div className="mt-3 rounded-sm border-l-2 border-primary bg-muted/40 p-3 text-xs leading-5 text-muted-foreground">
                <strong className="text-foreground">Hint:</strong> {problem.hint}
              </div>
            )}

            {showSolution && (
              <div className="mt-3 rounded-sm border bg-muted/40 p-3">
                <div className="mb-1.5 flex items-center justify-between">
                  <span className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                    Reference 8085 Solution
                  </span>
                  <Button size="sm" variant="outline" onClick={() => setCode(problem.solution)}>
                    Load into Editor
                  </Button>
                </div>
                <pre className="overflow-x-auto font-mono text-xs text-foreground">{problem.solution}</pre>
              </div>
            )}
          </Panel>

          {/* Code Editor */}
          <Panel
            title="8085 Assembly Editor"
            subtitle="Write mnemonics, labels (LOOP:), hex constants (C100H), and comments (; ...)"
            action={
              <div className="flex flex-wrap items-center gap-2">
                <Button size="sm" variant="outline" onClick={handleLoadForStep}>
                  <Terminal className="size-3.5" />
                  Load
                </Button>
                <Button size="sm" variant="outline" onClick={handleStep}>
                  <StepForward className="size-3.5" />
                  Step
                </Button>
                <Button size="sm" onClick={handleRunAndVerify}>
                  <Play className="size-3.5" />
                  Run & Verify
                </Button>
              </div>
            }
          >
            <textarea
              value={code}
              onChange={(e) => setCode(e.target.value)}
              spellCheck={false}
              rows={13}
              aria-label="8085 Assembly Code Editor"
              className="w-full rounded-sm border bg-[#0E1B2A] p-3.5 font-mono text-sm leading-6 text-[#F6F2EB] focus:outline-none focus:ring-2 focus:ring-primary"
            />
            <p className="mt-2 font-mono text-xs text-primary">{statusMsg}</p>

            {asmErrors.length > 0 && (
              <div className="mt-3 space-y-1 rounded-sm border border-destructive/40 bg-destructive/10 p-3 font-mono text-xs text-destructive">
                {asmErrors.map((err, idx) => (
                  <div key={`${err.lineNo}-${idx}`}>
                    Line {err.lineNo}: {err.message}
                  </div>
                ))}
              </div>
            )}

            {testResults.length > 0 && (
              <div className="mt-3 space-y-2">
                {testResults.map((tr) => (
                  <div
                    key={tr.label}
                    className={cn(
                      "flex items-start justify-between gap-2 rounded-sm border p-2.5 text-xs",
                      tr.passed
                        ? "border-emerald-600/40 bg-emerald-500/10"
                        : "border-destructive/40 bg-destructive/10"
                    )}
                  >
                    <div>
                      <p className="font-mono font-semibold text-foreground">{tr.label}</p>
                      <p className="mt-0.5 text-[11px] text-muted-foreground">{tr.detail}</p>
                    </div>
                    {tr.passed ? (
                      <CheckCircle2 className="size-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                    ) : (
                      <XCircle className="size-4 shrink-0 text-destructive" />
                    )}
                  </div>
                ))}
              </div>
            )}
          </Panel>
        </div>

        {/* RIGHT: Live CPU State, Watched Memory & Assembled DYNA-85 Hex Table */}
        <div className="flex flex-col gap-4">
          <Panel title="Live CPU Registers & Flags" subtitle="State after Run or Step">
            <div className="grid grid-cols-4 gap-1.5 font-mono text-xs">
              {(
                [
                  ["A", hex2(cpu.A)],
                  ["B", hex2(cpu.B)],
                  ["C", hex2(cpu.C)],
                  ["D", hex2(cpu.D)],
                  ["E", hex2(cpu.E)],
                  ["H", hex2(cpu.H)],
                  ["L", hex2(cpu.L)],
                  ["F", hex2(packFlags(cpu.flags))],
                ] as const
              ).map(([k, v]) => (
                <div key={k} className="rounded-sm border bg-background px-2 py-1.5 text-center">
                  <span className="block text-[10px] text-muted-foreground">{k}</span>
                  <span className="font-semibold text-primary">{v}H</span>
                </div>
              ))}
            </div>
            <div className="mt-2 grid grid-cols-2 gap-1.5 font-mono text-xs">
              <div className="flex justify-between rounded-sm border bg-background px-2.5 py-1.5">
                <span className="text-muted-foreground">PC</span>
                <span className="font-semibold">{hex4(cpu.PC)}H</span>
              </div>
              <div className="flex justify-between rounded-sm border bg-background px-2.5 py-1.5">
                <span className="text-muted-foreground">SP</span>
                <span className="font-semibold">{hex4(cpu.SP)}H</span>
              </div>
            </div>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {(["S", "Z", "AC", "P", "CY"] as const).map((fl) => (
                <Tag key={fl} tone={cpu.flags[fl] ? "green" : "default"}>
                  {fl}={cpu.flags[fl] ? "1" : "0"}
                </Tag>
              ))}
            </div>
          </Panel>

          <Panel title="Watched Memory Locations" subtitle="Live RAM bytes for this problem">
            <div className="grid grid-cols-2 gap-1.5 font-mono text-xs">
              {problem.watchAddrs.map((addr) => (
                <div
                  key={addr}
                  className="flex items-center justify-between rounded-sm border bg-background px-2.5 py-1.5"
                >
                  <span className="text-muted-foreground">{hex4(addr)}H</span>
                  <span className="font-semibold text-primary">{hex2(cpu.mem[addr] ?? 0)}H</span>
                </div>
              ))}
            </div>
          </Panel>

          <Panel
            title="Assembled Hex Opcodes"
            subtitle="Ready to key directly into DYNA-85 (/dyna85)"
            action={<Code2 className="size-4 text-primary" />}
          >
            {assembledLines.length === 0 ? (
              <p className="text-xs text-muted-foreground">
                Click <strong>Run & Verify</strong> or <strong>Load</strong> to generate machine code.
              </p>
            ) : (
              <div className="max-h-64 overflow-y-auto rounded-sm border bg-background font-mono text-[11px]">
                {assembledLines.map((l) => (
                  <div
                    key={`${l.addr}-${l.lineNo}`}
                    className={cn(
                      "flex items-center justify-between gap-2 border-b px-2.5 py-1 last:border-b-0",
                      l.addr === cpu.PC && "bg-primary/10 font-semibold text-primary"
                    )}
                  >
                    <span>{hex4(l.addr)}H</span>
                    <span className="text-primary">{l.bytes.map(hex2).join(" ")}</span>
                    <span className="truncate text-muted-foreground">{l.source}</span>
                  </div>
                ))}
              </div>
            )}
          </Panel>
        </div>
      </div>
    </div>
  );
}
