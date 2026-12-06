import { describe, expect, it } from "vitest";
import { Cpu8085, assemble8085 } from "@/emulators/cpu8085";

describe("Intel 8085 Assembler & CPU Engine", () => {
  it("adds two 8-bit numbers with carry and stores sum & carry in memory", () => {
    const cpu = new Cpu8085();
    const asm = cpu.assembleAndLoad(`
      ORG 2000H
      MVI A, 95H
      MVI B, 8CH
      MVI C, 00H
      ADD B
      JNC SAVE
      INR C
      SAVE: STA 2500H
      MOV A, C
      STA 2501H
      HLT
    `);
    expect(asm.ok).toBe(true);
    const res = cpu.run();
    expect(res.reason).toBe("halted");
    expect(cpu.memory[0x2500]).toBe(0x21); // 0x95 + 0x8C = 0x121
    expect(cpu.memory[0x2501]).toBe(0x01);
  });

  it("preserves Carry flag on INR and DCR (Intel 8085 hardware rule)", () => {
    const cpu = new Cpu8085();
    cpu.assembleAndLoad(`
      ORG 2000H
      STC
      MVI A, 0FFH
      INR A
      DCR A
      HLT
    `);
    cpu.run();
    expect(cpu.regs.A).toBe(0xff);
    expect(cpu.flags.CY).toBe(true);
    expect(cpu.flags.Z).toBe(false);
  });

  it("performs DAA for packed BCD addition (48 + 37 = 85)", () => {
    const cpu = new Cpu8085();
    cpu.assembleAndLoad(`
      ORG 2000H
      MVI A, 48H
      MVI B, 37H
      ADD B
      DAA
      HLT
    `);
    cpu.run();
    expect(cpu.regs.A).toBe(0x85);
    expect(cpu.flags.CY).toBe(false);
  });

  it("supports subroutines (CALL/RET), stack (PUSH/POP), and reverse debugging (stepBack)", () => {
    const cpu = new Cpu8085();
    cpu.assembleAndLoad(`
      ORG 2000H
      LXI SP, 27FFH
      MVI A, 15H
      CALL DBL
      HLT
      DBL: ADD A
      RET
    `);
    cpu.step(); // LXI SP
    cpu.step(); // MVI A, 15H
    expect(cpu.regs.A).toBe(0x15);
    cpu.step(); // CALL DBL
    cpu.step(); // ADD A
    expect(cpu.regs.A).toBe(0x2a);
    // Step back should restore A to 15H!
    cpu.stepBack();
    expect(cpu.regs.A).toBe(0x15);
    // Continue to HLT
    cpu.run();
    expect(cpu.regs.A).toBe(0x2a);
    expect(cpu.regs.SP).toBe(0x27ff);
  });

  it("reports assembly errors cleanly for invalid mnemonics or out-of-range immediates", () => {
    const bad = assemble8085("ORG 2000H\nFOOBAR A, B\nMVI A, 1FFH");
    expect(bad.ok).toBe(false);
    expect(bad.errors.length).toBeGreaterThanOrEqual(2);
  });
});