import type { Example8086 } from "./types";

export const EXAMPLES_8086: Example8086[] = [
  {
    id: "hello-dos-8086",
    title: "Hello MicroLab (INT 21H String Output)",
    category: "DOS Interrupts",
    description: "Displays a $-terminated string from the DATA segment using DOS interrupt INT 21H (AH=09H).",
    code: `; ENEX 201: 8086 String Display using INT 21H
.MODEL SMALL
.STACK 100H
.DATA
MSG DB 'Hello from Intel 8086 MicroLab!$'
.CODE
MAIN PROC
    MOV AX, @DATA
    MOV DS, AX
    LEA DX, MSG      ; Load offset of MSG into DX
    MOV AH, 09H      ; DOS print $-terminated string
    INT 21H
    MOV AH, 4CH      ; Terminate program
    INT 21H
MAIN ENDP
END MAIN`,
  },
  {
    id: "sum-array-8086",
    title: "Sum of 5 Numbers in Array (LOOP)",
    category: "Arrays & Loops",
    description: "Uses SI indexed addressing and LOOP to sum 5 bytes in DATA segment and stores result in AX.",
    code: `; Sum of 5 bytes using indexed addressing & LOOP
.MODEL SMALL
.DATA
ARR DB 10, 20, 30, 40, 50
TOTAL DW 0
.CODE
START:
    MOV AX, @DATA
    MOV DS, AX
    LEA SI, ARR      ; Point SI to start of ARR
    MOV CX, 5        ; Loop counter = 5
    MOV AX, 0        ; Accumulator = 0
    MOV BH, 0
NEXT:
    MOV BL, [SI]     ; Load byte from DS:SI
    ADD AX, BX       ; Add to running sum
    INC SI           ; Advance pointer
    LOOP NEXT        ; Decrement CX and jump if != 0
    MOV TOTAL, AX    ; Store 150 (0096H) in TOTAL
    MOV AH, 4CH
    INT 21H
END START`,
  },
  {
    id: "print-decimal-8086",
    title: "Display 16-bit Number in Decimal",
    category: "Number Conversion",
    description: "Converts AX=2026 to ASCII digits using DIV 10 and PUSH/POP on the stack, then prints via INT 21H.",
    code: `; Display AX = 2026 as decimal ASCII digits
.MODEL SMALL
.DATA
LABEL1 DB 'Result: $'
.CODE
START:
    MOV AX, @DATA
    MOV DS, AX
    LEA DX, LABEL1
    MOV AH, 09H
    INT 21H

    MOV AX, 2026     ; Number to print
    MOV CX, 0        ; Digit counter
    MOV BX, 10       ; Base 10
DIV_LOOP:
    MOV DX, 0
    DIV BX           ; AX = quotient, DX = remainder
    PUSH DX          ; Push digit on stack
    INC CX
    CMP AX, 0
    JNE DIV_LOOP

PRINT_LOOP:
    POP DX           ; Pop most significant digit
    ADD DL, 30H      ; Convert to ASCII
    MOV AH, 02H      ; Print character
    INT 21H
    LOOP PRINT_LOOP

    MOV AH, 4CH
    INT 21H
END START`,
  },
  {
    id: "bios-display-8086",
    title: "BIOS Display with INT 10H",
    category: "BIOS Interrupts",
    description: "Clears screen using INT 10H (AH=06H), positions cursor (AH=02H), and writes characters (AH=09H).",
    code: `; BIOS Video Services (INT 10H)
.MODEL SMALL
.CODE
START:
    MOV AH, 06H      ; Clear screen
    MOV AL, 00H
    INT 10H
    MOV AH, 02H      ; Set cursor row=2, col=4
    MOV DH, 2
    MOV DL, 4
    INT 10H
    MOV AH, 09H      ; Repeat character '*' 8 times
    MOV AL, '*'
    MOV CX, 8
    INT 10H
    MOV AH, 4CH
    INT 21H
END START`,
  },
];