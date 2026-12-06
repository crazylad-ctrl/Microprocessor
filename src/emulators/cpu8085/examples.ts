import type { Example8085 } from "./types";

export const EXAMPLES_8085: Example8085[] = [
  {
    id: "add-two-8bit",
    title: "Add Two 8-bit Numbers with Carry",
    category: "Arithmetic",
    description: "Adds two 8-bit numbers (95H + 8CH), stores the sum at 2500H and carry at 2501H.",
    code: `; ENEX 201: 8-bit Addition with Carry
ORG 2000H
MVI A, 95H      ; Load first number into A
MVI B, 8CH      ; Load second number into B
MVI C, 00H      ; Clear carry counter
ADD B           ; A = A + B
JNC SAVE        ; Jump if no carry generated
INR C           ; Increment carry counter
SAVE: STA 2500H ; Store sum at 2500H
MOV A, C        ; Move carry to A
STA 2501H       ; Store carry at 2501H
HLT             ; Halt processor`,
  },
  {
    id: "largest-in-array",
    title: "Find Largest Number in an Array",
    category: "Arrays & Loops",
    description: "Scans 5 bytes stored at 2501H–2505H and writes the largest value to 2510H.",
    preloadMemory: {
      0x2500: 0x05,
      0x2501: 0x24,
      0x2502: 0x7b,
      0x2503: 0x19,
      0x2504: 0x9e,
      0x2505: 0x4c,
    },
    code: `; Find largest of N numbers in memory
; 2500H = count (5), 2501H..2505H = elements
ORG 2000H
LXI H, 2500H    ; Point HL to count
MOV C, M        ; C = count
INX H           ; Point to first element
MOV A, M        ; Assume first element is max
DCR C           ; Remaining elements = N - 1
LOOP: INX H     ; Next element
CMP M           ; Compare A with M
JNC SKIP        ; If A >= M, keep A
MOV A, M        ; Otherwise A = M
SKIP: DCR C     ; Decrement counter
JNZ LOOP        ; Repeat until C == 0
STA 2510H       ; Store largest value at 2510H
HLT`,
  },
  {
    id: "multiply-repeated-add",
    title: "8-bit Multiplication (Repeated Addition)",
    category: "Multiplication & Division",
    description: "Multiplies 12H × 05H using repeated addition and stores the 16-bit result in HL and 2500H–2501H.",
    code: `; 8-bit Multiplication: 12H * 05H = 005AH (90 decimal)
ORG 2000H
MVI B, 12H      ; Multiplicand = 18
MVI C, 05H      ; Multiplier = 5
LXI H, 0000H    ; Clear 16-bit product
MVI D, 00H      ; High byte of multiplicand
MOV E, B        ; DE = 0012H
MULT: DAD D     ; HL = HL + DE
DCR C           ; Decrement multiplier
JNZ MULT        ; Repeat C times
SHLD 2500H      ; Store 16-bit product at 2500H (Lo) & 2501H (Hi)
HLT`,
  },
  {
    id: "bcd-addition",
    title: "BCD Addition Using DAA",
    category: "BCD Conversion",
    description: "Adds two packed BCD numbers (48 BCD + 37 BCD = 85 BCD) using DAA.",
    code: `; Packed BCD Addition: 48 + 37 = 85 (BCD)
ORG 2000H
MVI A, 48H      ; 48 in packed BCD
MVI B, 37H      ; 37 in packed BCD
ADD B           ; Binary sum = 7FH, AC = 0
DAA             ; Decimal Adjust -> A = 85H (BCD)
STA 2500H       ; Save BCD result
HLT`,
  },
  {
    id: "io-led-counter",
    title: "I/O Port LED Counter (Virtual Hardware)",
    category: "I/O & Hardware",
    description: "Outputs an incrementing binary count to Port 01H (connect an LED bank to Port 01H in Virtual Hardware!).",
    code: `; Output 01H..08H to Output Port 01H
ORG 2000H
MVI A, 01H      ; Start pattern
MVI C, 08H      ; 8 iterations
NEXT: OUT 01H   ; Send A to Port 01H (LED Bank)
RLC             ; Rotate LED bit left
DCR C           ; Decrement counter
JNZ NEXT        ; Continue loop
HLT`,
  },
  {
    id: "stack-subroutine",
    title: "Subroutine & Stack Demonstration",
    category: "Stack & Subroutines",
    description: "Uses LXI SP, CALL, PUSH, POP, and RET to compute double of A inside a subroutine.",
    code: `; Subroutine Call & Stack Operations
ORG 2000H
LXI SP, 27FFH   ; Initialize Stack Pointer
MVI A, 15H      ; Input value = 15H (21)
CALL DOUBLE     ; Call subroutine
STA 2500H       ; Store doubled result (2AH = 42)
HLT

DOUBLE: PUSH B  ; Save BC on stack
MOV B, A        ; B = A
ADD B           ; A = 2 * A
POP B           ; Restore BC
RET             ; Return to main program`,
  },
];