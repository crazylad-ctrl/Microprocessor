import type { ProcessorKind } from "@/store/microlabStore";

export interface LabExperiment {
  number: number;
  title: string;
  processor: ProcessorKind;
  objectives: string[];
  theory: string;
  apparatus: string[];
  problemStatement: string;
  algorithm: string[];
  code: string;
  preloadMemory?: Record<number, number>;
  expectedOutput: string;
  vivaQuestions: Array<{ q: string; a: string }>;
  additionalExercise: string;
}

export const PRACTICAL_LABS: LabExperiment[] = [
  {
    number: 1,
    title: "Familiarization with 8085 Programming Kit & Program Execution",
    processor: "8085",
    objectives: ["Enter opcodes at starting address 2000H", "Execute step-by-step and inspect A, B, PC, and Flags"],
    theory: "An 8085 microprocessor kit loads user programs into RAM (commonly starting at 2000H) and provides register examine, single-step, and execute functions.",
    apparatus: ["MicroLab Virtual 8085 Trainer Kit", "64 KB Virtual RAM", "Register & Flag Inspector"],
    problemStatement: "Load immediate data 25H into A, copy to B, increment A, and store the final value at memory location 2500H.",
    algorithm: ["Load A with 25H (MVI A, 25H)", "Copy A into B (MOV B, A)", "Increment A to 26H (INR A)", "Store A at 2500H (STA 2500H)", "Halt processor (HLT)"],
    code: "ORG 2000H\nMVI A, 25H\nMOV B, A\nINR A\nSTA 2500H\nHLT",
    expectedOutput: "A = 26H, B = 25H, Memory[2500H] = 26H",
    vivaQuestions: [
      { q: "Why do user programs typically start at 2000H on 8085 trainer kits?", a: "Lower addresses (0000H–1FFFH) are reserved for the monitor ROM and interrupt vector table." },
      { q: "What happens when HLT executes?", a: "The CPU enters the halt state and stops fetching instructions until reset or an unmasked interrupt." },
    ],
    additionalExercise: "Modify the program to load 40H into C and store C at 2501H.",
  },
  {
    number: 2,
    title: "8085 Data Transfer Instructions",
    processor: "8085",
    objectives: ["Use MVI, MOV, LXI, LDA, STA, LHLD, SHLD, XCHG", "Verify that data transfer instructions do not alter flags"],
    theory: "Data transfer instructions copy 8-bit or 16-bit data between registers, immediate operands, and memory without modifying any CPU flags.",
    apparatus: ["8085 Simulator", "64 KB Memory Viewer"],
    problemStatement: "Exchange two bytes stored at 2500H and 2501H using register pairs and direct/indirect transfers.",
    algorithm: ["Load HL with 2500H", "Read [2500H] into A and [2501H] into B", "Write B to [2500H] and A to [2501H]", "Halt"],
    preloadMemory: { 0x2500: 0x3a, 0x2501: 0x9c },
    code: "ORG 2000H\nLXI H, 2500H\nMOV A, M\nINX H\nMOV B, M\nMOV M, A\nDCX H\nMOV M, B\nHLT",
    expectedOutput: "Memory[2500H] = 9CH, Memory[2501H] = 3AH (swapped)",
    vivaQuestions: [
      { q: "Do MOV or LDA instructions affect the Zero flag if 00H is loaded?", a: "No. Data transfer instructions never affect any flags in 8085." },
      { q: "What does XCHG do?", a: "Exchanges the 16-bit contents of HL with DE." },
    ],
    additionalExercise: "Transfer a block of 4 bytes from 2500H–2503H to 2600H–2603H.",
  },
  {
    number: 3,
    title: "8085 Arithmetic Instructions",
    processor: "8085",
    objectives: ["Perform 8-bit addition with carry and 16-bit addition using DAD", "Observe S, Z, AC, P, CY flags"],
    theory: "8085 arithmetic instructions operate through the 8-bit ALU (ADD, SUB, INR, DCR, DAA) and 16-bit pair addition (DAD).",
    apparatus: ["8085 Simulator", "ALU Data-Flow Visualizer"],
    problemStatement: "Add 95H and 8CH, storing the 8-bit sum at 2500H and carry at 2501H.",
    algorithm: ["Load A=95H, B=8CH, C=00H", "Compute A = A + B", "If CY=1, increment C", "Store sum at 2500H and carry at 2501H"],
    code: "ORG 2000H\nMVI A, 95H\nMVI B, 8CH\nMVI C, 00H\nADD B\nJNC NEXT\nINR C\nNEXT: STA 2500H\nMOV A, C\nSTA 2501H\nHLT",
    expectedOutput: "Memory[2500H] = 21H, Memory[2501H] = 01H, CY = 1",
    vivaQuestions: [
      { q: "Why does INR C not clear the Carry flag?", a: "Intel 8085 INR/DCR intentionally preserve CY so loop counters don't clobber multi-byte carry." },
    ],
    additionalExercise: "Subtract 45H from 20H and record the 2's complement result and CY (borrow) flag.",
  },
  {
    number: 4,
    title: "8085 Logical Instructions",
    processor: "8085",
    objectives: ["Apply ANA, ORA, XRA, CMA, RLC, RRC, CMP", "Mask upper and lower nibbles of a byte"],
    theory: "Logical instructions perform bitwise AND, OR, XOR, NOT, rotate, and compare operations, updating flags accordingly.",
    apparatus: ["8085 Simulator", "Binary Register Inspector"],
    problemStatement: "Split byte 7AH into lower nibble (0AH at 2500H) and upper nibble (07H at 2501H) using ANI and RRC.",
    algorithm: ["Load 7AH into A and B", "Mask lower nibble with ANI 0FH → store at 2500H", "Reload A from B, mask upper nibble ANI F0H", "Rotate right 4 times (RRC ×4) → store at 2501H"],
    code: "ORG 2000H\nMVI B, 7AH\nMOV A, B\nANI 0FH\nSTA 2500H\nMOV A, B\nANI 0F0H\nRRC\nRRC\nRRC\nRRC\nSTA 2501H\nHLT",
    expectedOutput: "Memory[2500H] = 0AH, Memory[2501H] = 07H",
    vivaQuestions: [
      { q: "What is the effect of XRA A?", a: "Clears A to 00H, sets Z=1, P=1, and clears CY=0, AC=0, S=0 in just 1 byte (4 T-states)." },
    ],
    additionalExercise: "Check if a byte in A is even or odd using ANI 01H.",
  },
  {
    number: 5,
    title: "8085 Branching and Stack Instructions",
    processor: "8085",
    objectives: ["Use conditional jumps (JZ/JNZ/JC/JNC)", "Demonstrate LXI SP, CALL, PUSH, POP, RET"],
    theory: "Branch instructions alter PC conditionally or unconditionally. The stack is a LIFO RAM area growing downward from SP used for subroutine return addresses and register saving.",
    apparatus: ["8085 Simulator", "Stack Viewer"],
    problemStatement: "Call a subroutine DOUBLE that doubles register A while preserving BC using PUSH/POP.",
    algorithm: ["Initialize SP = 27FFH", "Load A = 14H, B = 55H", "CALL DOUBLE", "Inside DOUBLE: PUSH B, MOV B,A, ADD B, POP B, RET", "Store A at 2500H"],
    code: "ORG 2000H\nLXI SP, 27FFH\nMVI A, 14H\nMVI B, 55H\nCALL DOUBLE\nSTA 2500H\nHLT\nDOUBLE: PUSH B\nMOV B, A\nADD B\nPOP B\nRET",
    expectedOutput: "A = 28H, B = 55H (preserved), SP = 27FFH, Memory[2500H] = 28H",
    vivaQuestions: [
      { q: "In which direction does the 8085 stack grow?", a: "Downward toward lower memory addresses (SP decrements by 2 on PUSH/CALL)." },
    ],
    additionalExercise: "Call DOUBLE twice to compute 4 × A.",
  },
  {
    number: 6,
    title: "Miscellaneous 8085 Programming (Multiplication & Division)",
    processor: "8085",
    objectives: ["Implement 8-bit multiplication via repeated addition", "Implement division via repeated subtraction"],
    theory: "Intel 8085 has no hardware MUL or DIV instruction, so multiplication and division are implemented algorithmically using loops.",
    apparatus: ["8085 Simulator", "Execution Trace"],
    problemStatement: "Multiply 0CH (12) by 07H (7) using repeated addition and store the 16-bit product at 2500H–2501H.",
    algorithm: ["HL = 0000H, DE = 000CH, C = 07H", "Loop: DAD D, DCR C, JNZ LOOP", "SHLD 2500H"],
    code: "ORG 2000H\nLXI H, 0000H\nLXI D, 000CH\nMVI C, 07H\nMULT: DAD D\nDCR C\nJNZ MULT\nSHLD 2500H\nHLT",
    expectedOutput: "HL = 0054H (84 decimal), Memory[2500H]=54H, Memory[2501H]=00H",
    vivaQuestions: [
      { q: "Why use DAD D instead of ADD for 8×8 multiplication?", a: "Two 8-bit numbers can produce up to a 16-bit product (FFH × FFH = FE01H), so 16-bit HL avoids overflow." },
    ],
    additionalExercise: "Write an 8085 program to divide 29H by 05H, storing quotient in B and remainder in A.",
  },
  {
    number: 7,
    title: "Familiarization with DEBUG and 8086 Program Execution",
    processor: "8086",
    objectives: ["Inspect CS:IP, DS, SS:SP, and 16-bit registers", "Single-step and reverse-step 8086 instructions"],
    theory: "DOS DEBUG / MicroLab 8086 Debugger allows assembling instructions, inspecting physical addresses (Seg×10H + Off), and tracing register/flag changes.",
    apparatus: ["MicroLab 8086 Simulator", "BIU/EU Visualizer"],
    problemStatement: "Load AX=1234H, BX=0066H, add them, and push/pop AX on the stack while observing CS:IP and SS:SP.",
    algorithm: ["MOV AX, 1234H", "MOV BX, 0066H", "ADD AX, BX", "PUSH AX / POP CX", "Terminate via INT 21H AH=4CH"],
    code: ".MODEL SMALL\n.CODE\nSTART:\n  MOV AX, 1234H\n  MOV BX, 0066H\n  ADD AX, BX\n  PUSH AX\n  POP CX\n  MOV AH, 4CH\n  INT 21H\nEND START",
    expectedOutput: "CX = 129AH, BX = 0066H, Program terminated cleanly",
    vivaQuestions: [
      { q: "How is the physical address of the next instruction calculated?", a: "Physical Address = CS × 10H + IP." },
    ],
    additionalExercise: "Inspect the 6-byte prefetch queue before and after a JMP instruction.",
  },
  {
    number: 8,
    title: "8086 Simple Assembly Programs (Assembling, Linking & Executing)",
    processor: "8086",
    objectives: ["Structure .MODEL SMALL, .DATA, .CODE segments", "Sum an array in .DATA using SI and LOOP"],
    theory: "MASM/TASM separates data and code into segments; the assembler generates symbol offsets and machine code, and the loader maps segments into RAM.",
    apparatus: ["8086 Simulator", "Symbol Table & Memory Viewer"],
    problemStatement: "Sum five bytes (10, 20, 30, 40, 50) in .DATA and store the 16-bit total in variable TOTAL.",
    algorithm: ["Initialize DS = @DATA", "LEA SI, ARR; CX = 5; AX = 0", "Loop: add [SI] to AX, INC SI, LOOP", "Store AX in TOTAL"],
    code: ".MODEL SMALL\n.DATA\nARR DB 10, 20, 30, 40, 50\nTOTAL DW 0\n.CODE\nSTART:\n  MOV AX, @DATA\n  MOV DS, AX\n  LEA SI, ARR\n  MOV CX, 5\n  MOV AX, 0\n  MOV BH, 0\nNEXT:\n  MOV BL, [SI]\n  ADD AX, BX\n  INC SI\n  LOOP NEXT\n  MOV TOTAL, AX\n  MOV AH, 4CH\n  INT 21H\nEND START",
    expectedOutput: "TOTAL (in DS) = 0096H (150 decimal), CX = 0",
    vivaQuestions: [
      { q: "What does the LOOP instruction do automatically?", a: "Decrements CX by 1 and jumps to the target label if CX ≠ 0 (without altering flags)." },
    ],
    additionalExercise: "Compute the average of the 5 bytes using DIV.",
  },
  {
    number: 9,
    title: "8086 Input/Output Using DOS INT 21H",
    processor: "8086",
    objectives: ["Display strings using AH=09H and characters using AH=02H", "Terminate cleanly with AH=4CH"],
    theory: "DOS interrupt 21H provides OS-level console I/O services selected by the function number placed in AH.",
    apparatus: ["8086 Simulator", "DOS Virtual Terminal"],
    problemStatement: "Display a greeting banner followed by the letters A through E using INT 21H.",
    algorithm: ["Print banner via AH=09H", "Loop CX=5 with DL='A', AH=02H, INT 21H, INC DL", "Exit with AH=4CH"],
    code: ".MODEL SMALL\n.DATA\nMSG DB 'ENEX 201 LAB 09: $'\n.CODE\nSTART:\n  MOV AX, @DATA\n  MOV DS, AX\n  LEA DX, MSG\n  MOV AH, 09H\n  INT 21H\n  MOV CX, 5\n  MOV DL, 'A'\n  MOV AH, 02H\nL1:\n  INT 21H\n  INC DL\n  LOOP L1\n  MOV AH, 4CH\n  INT 21H\nEND START",
    expectedOutput: "DOS Terminal prints: ENEX 201 LAB 09: ABCDE",
    vivaQuestions: [
      { q: "Which registers hold the string address for INT 21H AH=09H?", a: "DS:DX (Data Segment and Offset in DX)." },
    ],
    additionalExercise: "Print digits '0' through '9' separated by spaces.",
  },
  {
    number: 10,
    title: "8086 Display Using BIOS INT 10H",
    processor: "8086",
    objectives: ["Clear display (AH=06H), position cursor (AH=02H), and write repeated characters (AH=09H)"],
    theory: "BIOS interrupt 10H interfaces directly with video display services for cursor movement, scrolling/clearing, and character output.",
    apparatus: ["8086 Simulator", "DOS/BIOS Virtual Terminal"],
    problemStatement: "Clear the screen, move the cursor to row 3, col 5, and render 10 '#' symbols via INT 10H.",
    algorithm: ["AH=06H, AL=00H, INT 10H (clear)", "AH=02H, DH=3, DL=5, INT 10H (cursor)", "AH=09H, AL='#', CX=10, INT 10H"],
    code: ".MODEL SMALL\n.CODE\nSTART:\n  MOV AH, 06H\n  MOV AL, 00H\n  INT 10H\n  MOV AH, 02H\n  MOV DH, 3\n  MOV DL, 5\n  INT 10H\n  MOV AH, 09H\n  MOV AL, '#'\n  MOV CX, 10\n  INT 10H\n  MOV AH, 4CH\n  INT 21H\nEND START",
    expectedOutput: "Cursor moves to (3, 5) and terminal outputs ##########",
    vivaQuestions: [
      { q: "How does INT 10H differ from INT 21H?", a: "INT 10H is a lower-level ROM BIOS video interrupt; INT 21H is an MS-DOS operating system interrupt." },
    ],
    additionalExercise: "Draw a second line of 10 '=' characters using INT 10H.",
  },
  {
    number: 11,
    title: "8086 Conditions and I/O Operations",
    processor: "8086",
    objectives: ["Use CMP with conditional jumps (JG, JL, JE)", "Display conditional results via INT 21H"],
    theory: "CMP subtracts source from destination without storing the result, setting ZF, SF, CF, and OF for signed/unsigned branching.",
    apparatus: ["8086 Simulator", "Flag Monitor & DOS Terminal"],
    problemStatement: "Compare AX=45 with BX=30 and print 'GREATER' if AX > BX, otherwise print 'NOT GREATER'.",
    algorithm: ["Load AX=45, BX=30", "CMP AX, BX", "JG PRINT_GT", "Load NOT_GT string, JMP SHOW", "Display via INT 21H AH=09H"],
    code: ".MODEL SMALL\n.DATA\nM1 DB 'AX IS GREATER$'\nM2 DB 'AX IS NOT GREATER$'\n.CODE\nSTART:\n  MOV AX, @DATA\n  MOV DS, AX\n  MOV AX, 45\n  MOV BX, 30\n  CMP AX, BX\n  JG IS_GT\n  LEA DX, M2\n  JMP SHOW\nIS_GT:\n  LEA DX, M1\nSHOW:\n  MOV AH, 09H\n  INT 21H\n  MOV AH, 4CH\n  INT 21H\nEND START",
    expectedOutput: "DOS Terminal prints: AX IS GREATER",
    vivaQuestions: [
      { q: "What is the difference between JG and JA?", a: "JG is for signed comparison (uses SF, OF, ZF); JA is for unsigned comparison (uses CF, ZF)." },
    ],
    additionalExercise: "Change AX to 20 and verify that 'AX IS NOT GREATER' prints.",
  },
  {
    number: 12,
    title: "Comprehensive Practical Laboratory Test",
    processor: "8085",
    objectives: ["Independently design, assemble, debug, and verify an end-to-end microprocessor program"],
    theory: "Evaluates mastery of registers, loops, comparisons, memory addressing, and verification under timed lab conditions.",
    apparatus: ["8085 & 8086 Simulators", "Printable Lab Report Generator"],
    problemStatement: "Find the largest number among 5 bytes at 2501H–2505H (count at 2500H) and store the maximum at 2510H.",
    algorithm: ["Point HL to 2500H; load count into C", "Load first element into A; DCR C", "Loop: INX H, CMP M, if A < M then MOV A, M", "Store maximum at 2510H"],
    preloadMemory: { 0x2500: 5, 0x2501: 0x18, 0x2502: 0x64, 0x2503: 0x2f, 0x2504: 0x99, 0x2505: 0x41 },
    code: "ORG 2000H\nLXI H, 2500H\nMOV C, M\nINX H\nMOV A, M\nDCR C\nLOOP: INX H\nCMP M\nJNC SKIP\nMOV A, M\nSKIP: DCR C\nJNZ LOOP\nSTA 2510H\nHLT",
    expectedOutput: "A = 99H, Memory[2510H] = 99H",
    vivaQuestions: [
      { q: "Why is JNC used after CMP M to keep the larger value?", a: "CMP M computes A - M; if A >= M no borrow occurs so CY=0 (JNC taken)." },
    ],
    additionalExercise: "Adapt the program to find the SMALLEST number instead (change JNC to JC).",
  },
];