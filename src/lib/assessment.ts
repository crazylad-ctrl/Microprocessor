import { ENEX_CURRICULUM } from "@/data/curriculum";
import type { CustomQuestion } from "@/store/microlabStore";
import type { ChallengeTestCase, ProgrammingChallenge } from "@/data/practice";
import { Cpu8085 } from "@/emulators/cpu8085";
import { Cpu8086 } from "@/emulators/cpu8086";

export interface ExamQuestion {
  id: string;
  chapter: number;
  marks: number;
  question: string;
  options: [string, string, string, string];
  correctIndex: number;
  explanation: string;
}

export const MOCK_CHAPTER_QUESTION_COUNTS: Record<number, number> = { 1: 2, 2: 5, 3: 6, 4: 4, 5: 2, 6: 1 };

export function buildMockPaper(customQuestions: CustomQuestion[] = []): ExamQuestion[] {
  return ENEX_CURRICULUM.flatMap((chapter) => {
    const custom = customQuestions.filter((q) => q.chapter === chapter.number);
    const standard = chapter.topics.map((topic): ExamQuestion => ({ id: topic.id, chapter: chapter.number, marks: 3, question: topic.mcq.question, options: topic.mcq.options, correctIndex: topic.mcq.correctIndex, explanation: topic.mcq.explanation }));
    const customMapped = custom.map((q): ExamQuestion => ({ id: q.id, chapter: q.chapter, marks: 3, question: q.question, options: q.options, correctIndex: q.correctIndex, explanation: q.explanation }));
    return [...customMapped, ...standard].slice(0, MOCK_CHAPTER_QUESTION_COUNTS[chapter.number] ?? 0).map((q) => ({ ...q, marks: 3 }));
  });
}

export interface EvaluationResult { passed: boolean; results: Array<{ name: string; passed: boolean; detail: string }>; message: string }

export function evaluateChallenge(challenge: ProgrammingChallenge, source: string): EvaluationResult {
  const results = challenge.testCases.map((test) => challenge.processor === "8085" ? evaluate8085(test, source) : evaluate8086(test, source));
  const passed = results.every((r) => r.passed);
  return { passed, results, message: passed ? `All ${results.length} CPU-state test cases passed.` : `${results.filter((r) => r.passed).length}/${results.length} test cases passed.` };
}

function evaluate8085(test: ChallengeTestCase, source: string) {
  const cpu = new Cpu8085();
  const asm = cpu.assembleAndLoad(source, 0x2000, true);
  if (!asm.ok) return { name: test.name, passed: false, detail: asm.errors.map((e) => `Line ${e.line}: ${e.message}`).join("; ") };
  for (const [address, value] of Object.entries(test.preload ?? {})) cpu.memory[Number(address)] = value;
  const run = cpu.run(5000);
  if (run.reason === "limit") return { name: test.name, passed: false, detail: "Execution limit reached (5,000 instructions). Check loop termination." };
  const failures: string[] = [];
  for (const [address, expected] of Object.entries(test.expectedMemory ?? {})) {
    const actual = cpu.memory[Number(address)] ?? 0;
    if (actual !== expected) failures.push(`Memory[${Number(address).toString(16).toUpperCase()}H]=${actual.toString(16).toUpperCase()}H, expected ${expected.toString(16).toUpperCase()}H`);
  }
  for (const [name, expected] of Object.entries(test.expectedRegisters8085 ?? {})) {
    if (name in cpu.regs) { const actual = cpu.regs[name as keyof typeof cpu.regs]; if (actual !== expected) failures.push(`${name}=${actual}, expected ${expected}`); }
  }
  return { name: test.name, passed: failures.length === 0, detail: failures.length ? failures.join("; ") : "Registers and memory match expected state." };
}

function evaluate8086(test: ChallengeTestCase, source: string) {
  const cpu = new Cpu8086(); const asm = cpu.assembleAndLoad(source);
  if (!asm.ok) return { name: test.name, passed: false, detail: asm.errors.map((e) => `Line ${e.line}: ${e.message}`).join("; ") };
  const run = cpu.run(5000);
  if (run.reason === "limit") return { name: test.name, passed: false, detail: "Execution limit reached (5,000 instructions)." };
  if (run.reason === "input") return { name: test.name, passed: false, detail: "Program is waiting for keyboard input." };
  const failures: string[] = [];
  for (const [name, expected] of Object.entries(test.expectedRegisters8086 ?? {})) {
    if (name in cpu.regs) { const actual = cpu.regs[name as keyof typeof cpu.regs]; if (actual !== expected) failures.push(`${name}=${actual}, expected ${expected}`); }
  }
  if (test.terminal !== undefined && cpu.terminalText !== test.terminal) failures.push(`Terminal='${cpu.terminalText}', expected '${test.terminal}'`);
  // The array challenge verifies the declared TOTAL symbol in physical DS memory, not output text.
  if (test.name === "Array total and loop counter" && asm.symbols["TOTAL"]) {
    const symbol = asm.symbols["TOTAL"]; const low = cpu.memory[(cpu.regs.DS << 4) + symbol.offset] ?? 0; const high = cpu.memory[(cpu.regs.DS << 4) + symbol.offset + 1] ?? 0;
    if ((low | (high << 8)) !== 150) failures.push(`TOTAL=${low | (high << 8)}, expected 150`);
  }
  return { name: test.name, passed: failures.length === 0, detail: failures.length ? failures.join("; ") : "Registers, memory and terminal match expected state." };
}
