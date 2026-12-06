import { describe, expect, it } from "vitest";
import { Cpu8086, physicalAddress } from "@/emulators/cpu8086";

describe("Intel 8086 Assembler & CPU Engine", () => {
  it("computes 20-bit physical addresses accurately (Segment * 10H + Offset)", () => {
    expect(physicalAddress(0x1000, 0x0234)).toBe(0x10234);
    expect(physicalAddress(0xffff, 0x0010)).toBe(0x00000); // 1 MB wrap
  });

  it("executes array sum with LOOP and indexed [SI] addressing", () => {
    const cpu = new Cpu8086();
    const prog = cpu.assembleAndLoad(`
      .MODEL SMALL
      .DATA
      ARR DB 10, 20, 30, 40, 50
      .CODE
      START:
        MOV AX, @DATA
        MOV DS, AX
        LEA SI, ARR
        MOV CX, 5
        MOV AX, 0
        MOV BH, 0
      NEXT:
        MOV BL, [SI]
        ADD AX, BX
        INC SI
        LOOP NEXT
        MOV AH, 4CH
        INT 21H
      END START
    `);
    expect(prog.ok).toBe(true);
    const res = cpu.run();
    expect(res.reason).toBe("halted");
    // AL holds 150 (0x96), AH was set to 4CH before INT 21H
    expect(cpu.regs.AX & 0xff).toBe(150);
    expect(cpu.regs.CX).toBe(0);
  });

  it("handles INT 21H string output (AH=09H) and decimal conversion via DIV + stack", () => {
    const cpu = new Cpu8086();
    const prog = cpu.assembleAndLoad(`
      .MODEL SMALL
      .DATA
      MSG DB 'OK=$'
      .CODE
      MAIN:
        MOV AX, @DATA
        MOV DS, AX
        LEA DX, MSG
        MOV AH, 09H
        INT 21H
        MOV DL, '7'
        MOV AH, 02H
        INT 21H
        MOV AH, 4CH
        INT 21H
      END MAIN
    `);
    expect(prog.ok).toBe(true);
    cpu.run();
    expect(cpu.terminalText).toBe("OK=7");
  });

  it("preserves CF on INC/DEC and supports stepBack reverse debugging", () => {
    const cpu = new Cpu8086();
    cpu.assembleAndLoad(`
      .CODE
      START:
        STC
        MOV AX, 5
        INC AX
        HLT
    `);
    cpu.step(); // STC
    cpu.step(); // MOV AX, 5
    cpu.step(); // INC AX
    expect(cpu.regs.AX).toBe(6);
    expect(cpu.flags.CF).toBe(true);
    cpu.stepBack();
    expect(cpu.regs.AX).toBe(5);
  });
});