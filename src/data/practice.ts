import type { ProcessorKind } from "@/store/microlabStore";

export interface ChallengeTestCase {
  name: string;
  preload?: Record<number, number>;
  registers8085?: Record<string, number>;
  registers8086?: Record<string, number>;
  expectedMemory?: Record<number, number>;
  expectedRegisters8085?: Record<string, number>;
  expectedRegisters8086?: Record<string, number>;
  terminal?: string;
}

export interface ProgrammingChallenge {
  id: string;
  title: string;
  processor: ProcessorKind;
  difficulty: "Beginner" | "Intermediate" | "Advanced";
  category: string;
  statement: string;
  objective: string;
  input: string;
  output: string;
  example: string;
  constraints: string;
  hint: string;
  starter: string;
  solution: string;
  testCases: ChallengeTestCase[];
}

export const PROGRAMMING_CHALLENGES: ProgrammingChallenge[] = [
  {
    id: "sum-with-carry-85", title: "8-bit Addition with Carry", processor: "8085", difficulty: "Beginner", category: "Arithmetic",
    statement: "Add the bytes at 2500H and 2501H. Store the 8-bit sum at 2502H and the carry (00H or 01H) at 2503H.",
    objective: "Use ADD, conditional branching and direct memory stores.", input: "Two unsigned bytes at 2500H and 2501H.", output: "Sum at 2502H; carry at 2503H.", example: "95H + 8CH → sum 21H, carry 01H.", constraints: "Do not use a lookup table. Preserve the input bytes.", hint: "Clear C, add the operands, and increment C only when CY=1.",
    starter: "ORG 2000H\n; Load operands and compute sum\nHLT",
    solution: "ORG 2000H\nMVI C, 00H\nLDA 2500H\nMOV B, A\nLDA 2501H\nADD B\nJNC SAVE\nINR C\nSAVE: STA 2502H\nMOV A, C\nSTA 2503H\nHLT",
    testCases: [
      { name: "Overflow case", preload: { 0x2500: 0x95, 0x2501: 0x8c }, expectedMemory: { 0x2502: 0x21, 0x2503: 1 } },
      { name: "No carry", preload: { 0x2500: 0x12, 0x2501: 0x34 }, expectedMemory: { 0x2502: 0x46, 0x2503: 0 } },
      { name: "Zero sum", preload: { 0x2500: 0, 0x2501: 0 }, expectedMemory: { 0x2502: 0, 0x2503: 0 } },
    ],
  },
  {
    id: "swap-memory-85", title: "Exchange Two Memory Bytes", processor: "8085", difficulty: "Beginner", category: "Data Transfer",
    statement: "Exchange the values stored at 2500H and 2501H without changing any other memory outside your program.",
    objective: "Combine direct and register-indirect data transfer.", input: "Any two bytes at 2500H and 2501H.", output: "The same bytes in reversed locations.", example: "3AH, 9CH → 9CH, 3AH.", constraints: "Input locations must hold the exchanged values after HLT.", hint: "Use HL as a pointer and a second register as temporary storage.",
    starter: "ORG 2000H\nLXI H, 2500H\n; Exchange [2500H] and [2501H]\nHLT",
    solution: "ORG 2000H\nLXI H, 2500H\nMOV A, M\nINX H\nMOV B, M\nMOV M, A\nDCX H\nMOV M, B\nHLT",
    testCases: [{ name: "Distinct bytes", preload: { 0x2500: 0x3a, 0x2501: 0x9c }, expectedMemory: { 0x2500: 0x9c, 0x2501: 0x3a } },{ name: "Equal bytes", preload: { 0x2500: 0x55, 0x2501: 0x55 }, expectedMemory: { 0x2500: 0x55, 0x2501: 0x55 } }],
  },
  {
    id: "largest-array-85", title: "Find the Largest Array Element", processor: "8085", difficulty: "Intermediate", category: "Arrays & Loops",
    statement: "Memory 2500H contains N. Find the largest unsigned byte among N elements at 2501H onward and store it at 2510H.",
    objective: "Use CMP, carry-based unsigned comparison, indirect addressing and a counted loop.", input: "N at 2500H (1–8), then N bytes.", output: "Maximum byte at 2510H.", example: "18H,64H,2FH,99H,41H → 99H.", constraints: "Use unsigned comparison. N is at least 1.", hint: "After CMP M, JNC means A ≥ M, so keep the current maximum.",
    starter: "ORG 2000H\nLXI H, 2500H\nMOV C, M\n; Scan N bytes and store maximum\nHLT",
    solution: "ORG 2000H\nLXI H, 2500H\nMOV C, M\nINX H\nMOV A, M\nDCR C\nJZ DONE\nLOOP: INX H\nCMP M\nJNC SKIP\nMOV A, M\nSKIP: DCR C\nJNZ LOOP\nDONE: STA 2510H\nHLT",
    testCases: [{ name: "Five mixed values", preload: { 0x2500:5,0x2501:0x18,0x2502:0x64,0x2503:0x2f,0x2504:0x99,0x2505:0x41 }, expectedMemory: { 0x2510:0x99 } },{ name: "Single element", preload: { 0x2500:1,0x2501:0x37 }, expectedMemory: { 0x2510:0x37 } },{ name: "Maximum first", preload: { 0x2500:3,0x2501:0xf0,0x2502:0x20,0x2503:0x10 }, expectedMemory: { 0x2510:0xf0 } }],
  },
  {
    id: "multiply-85", title: "Unsigned 8-bit Multiplication", processor: "8085", difficulty: "Advanced", category: "Multiplication & Division",
    statement: "Multiply unsigned bytes at 2502H (multiplicand) and 2503H (multiplier) using repeated addition. Store the 16-bit product little-endian at 2500H–2501H.",
    objective: "Build a 16-bit result with DAD and a software loop.", input: "Multiplicand at 2502H, multiplier at 2503H (both non-zero in test cases).", output: "Low product byte at 2500H, high byte at 2501H.", example: "12H × 05H = 005AH.", constraints: "Do not hardcode operands; load them from 2502H and 2503H.", hint: "Load 2502H into B and 2503H into C, clear HL, copy B into DE, then DAD D exactly C times.",
    starter: "ORG 2000H\nLDA 2502H\nMOV B, A\nLDA 2503H\nMOV C, A\n; Compute 16-bit B × C in HL and store at 2500H-2501H\nHLT",
    solution: "ORG 2000H\nLDA 2502H\nMOV B, A\nLDA 2503H\nMOV C, A\nLXI H, 0000H\nMVI D, 00H\nMOV E, B\nMULT: DAD D\nDCR C\nJNZ MULT\nSHLD 2500H\nHLT",
    testCases: [
      { name: "18 × 5", preload: { 0x2502: 0x12, 0x2503: 0x05 }, expectedMemory: { 0x2500: 0x5a, 0x2501: 0x00 }, expectedRegisters8085: { H: 0x00, L: 0x5a } },
      { name: "16-bit overflow (FFH × 04H)", preload: { 0x2502: 0xff, 0x2503: 0x04 }, expectedMemory: { 0x2500: 0xfc, 0x2501: 0x03 }, expectedRegisters8085: { H: 0x03, L: 0xfc } },
      { name: "Multiply by 1 (37H × 01H)", preload: { 0x2502: 0x37, 0x2503: 0x01 }, expectedMemory: { 0x2500: 0x37, 0x2501: 0x00 }, expectedRegisters8085: { H: 0x00, L: 0x37 } },
    ],
  },
  {
    id: "array-sum-86", title: "8086 Array Sum with LOOP", processor: "8086", difficulty: "Intermediate", category: "Arrays & Loops",
    statement: "Sum the five bytes in ARR using SI indexed addressing and LOOP. Store the 16-bit total in TOTAL before terminating.",
    objective: "Initialize DS, use [SI], preserve byte-to-word sums and apply LOOP.", input: "ARR DB 10,20,30,40,50 and TOTAL DW 0 in .DATA.", output: "TOTAL = 0096H (150) and CX = 0.", example: "10 + 20 + 30 + 40 + 50 = 150.", constraints: "Use the supplied data declarations and a LOOP instruction.", hint: "Clear BH before MOV BL,[SI], so BX contains one unsigned byte.",
    starter: ".MODEL SMALL\n.DATA\nARR DB 10,20,30,40,50\nTOTAL DW 0\n.CODE\nSTART:\n  MOV AX, @DATA\n  MOV DS, AX\n  ; Sum ARR into AX and store TOTAL\n  MOV AH, 4CH\n  INT 21H\nEND START",
    solution: ".MODEL SMALL\n.DATA\nARR DB 10,20,30,40,50\nTOTAL DW 0\n.CODE\nSTART:\n MOV AX,@DATA\n MOV DS,AX\n LEA SI,ARR\n MOV CX,5\n MOV AX,0\n MOV BH,0\nNEXT: MOV BL,[SI]\n ADD AX,BX\n INC SI\n LOOP NEXT\n MOV TOTAL,AX\n MOV AH,4CH\n INT 21H\nEND START",
    testCases: [{ name: "Array total and loop counter", expectedRegisters8086: { CX:0 } }],
  },
  {
    id: "dos-banner-86", title: "DOS String and Character Output", processor: "8086", difficulty: "Beginner", category: "DOS Interrupts",
    statement: "Display the string 'MICROLAB' using INT 21H AH=09H, then print '!' using AH=02H and terminate cleanly.",
    objective: "Use DS:DX string addressing and DL character output.", input: "A dollar-terminated message in .DATA.", output: "Terminal exactly 'MICROLAB!'.", example: "MSG DB 'MICROLAB$'.", constraints: "Use INT 21H for both string and character output.", hint: "LEA DX,MSG for AH=09H; place '!' in DL before AH=02H.",
    starter: ".MODEL SMALL\n.DATA\nMSG DB 'MICROLAB$'\n.CODE\nSTART:\n  MOV AX, @DATA\n  MOV DS, AX\n  ; Print MSG then !\n  MOV AH, 4CH\n  INT 21H\nEND START",
    solution: ".MODEL SMALL\n.DATA\nMSG DB 'MICROLAB$'\n.CODE\nSTART:\n MOV AX,@DATA\n MOV DS,AX\n LEA DX,MSG\n MOV AH,09H\n INT 21H\n MOV DL,'!'\n MOV AH,02H\n INT 21H\n MOV AH,4CH\n INT 21H\nEND START",
    testCases: [{ name: "Exact DOS terminal output", terminal: "MICROLAB!" }],
  },
];
