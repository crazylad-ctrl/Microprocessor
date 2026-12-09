export interface IoeNoteSection {
  heading: string;
  points: string[];
  codeOrFormula?: string;
}

export interface IoeChapterNotes {
  chapter: number;
  title: string;
  author: string;
  reference: string;
  pdfUrl: string;
  sections: IoeNoteSection[];
}

export interface IoeQuestion {
  id: string;
  chapter: number;
  topic: string;
  question: string;
  options: [string, string, string, string];
  correctIndex: number;
  explanation: string;
}

export const IOE_HUB_URL =
  "https://www.ioenotes.edu.np/notes/microprocessor-notes-tutorial-solution-806";

export const IOE_CHAPTER_NOTES: Record<number, IoeChapterNotes> = {
  1: {
    chapter: 1,
    title: "Chapter 1 · Introduction (Er. Hari Aryal PDF Notes)",
    author: "Er. Hari Aryal",
    reference: "Ramesh S. Gaonkar",
    pdfUrl: "https://www.ioenotes.edu.np/media/notes/microprocessor/Chapter-1-Introduction.pdf",
    sections: [
      {
        heading: "1.1 Microprocessor Definition & Key Terms",
        points: [
          "A microprocessor is a multipurpose, programmable, clock-driven, register-based electronic device that reads binary instructions from memory, accepts binary data as input, processes data, and provides results as output.",
          "Bits (0 = low voltage, 1 = high voltage) are grouped into a word; microprocessors are classified by word length (8-bit, 16-bit, 32-bit, 64-bit).",
          "CPU = ALU + Control Unit; Microprocessor = single chip containing all CPU units; Microcomputer = computer using a microprocessor as CPU; Microcontroller = single chip combining MPU + memory + I/O + ADC + timers; MPU = complete microprocessing unit with control signals.",
        ],
      },
      {
        heading: "1.2–1.3 Computer Block Diagram & System Organization",
        points: [
          "Traditional computer has 4 blocks: CPU (ALU + CU + Registers), Memory, Input, and Output (peripherals).",
          "Microprocessor-based system organizes Microprocessor (LSI/VLSI: ALU, Register Array B/C/D/E/H/L, Control Unit), Memory (ROM for permanent programs, RAM/Read-Write for user data), and I/O peripherals around a common System Bus.",
          "Input peripherals: keyboard, switches, ADC. Output peripherals: LED, CRT, DAC, printer.",
        ],
      },
      {
        heading: "1.4 Bus Organization",
        points: [
          "A common bus system uses multiplexers to share lines across registers instead of excessive point-to-point wiring.",
          "A system bus typically has 50–100 lines divided into three functional groups: Data Bus (carries data), Address Bus (designates source/destination), and Control Bus (command & timing signals like MEMR, MEMW, IOR, IOW, Bus Request/Grant, Clock, Reset, INTR/INTA).",
        ],
      },
      {
        heading: "1.5 History, Von-Neumann vs. Harvard & Intel Evolution",
        points: [
          "Charles Babbage designed the Difference Engine (single algorithm) and Analytical Engine (Store: 1000 words × 50 decimal digits, Mill, punched cards).",
          "ENIAC used vacuum tubes (20 accumulators × 10 decimal digits) and required manual switch/cable programming. Automated calculators store standard programs in ROM and data in RAM.",
          "Von-Neumann Architecture (stored-program concept): shared memory & single bus for both instructions and data (1000 × 40-bit words). Registers: MAR, MBR, IR, IBR, PC, AC & MQ.",
          "Harvard Architecture: separate program memory and data memory with independent address/data buses allowing concurrent instruction and data fetch for higher speed.",
          "Intel Evolution: 4004 (1971, 4-bit/10-bit/640B) → 8008 (1972, 8b/14b/16K) → 8080 (1974, 8b/16b/64K) → 8085 (1976, 8b/16b/64K) → 8086 (1978, 16b/20b/1M) → 8088 (1979, 8b/20b/1M) → 80286 (1982, 16b/24b/16M) → 80386/80486 (32b/32b/4G) → Pentium/Pro/II/III/IV (36-bit addr/64G) → Itanium (128b/64b) → Core 2 (x86-64).",
        ],
      },
      {
        heading: "1.6–1.7 Processing Cycle, Microinstructions & Control Unit",
        points: [
          "Stored-Program Processing Cycle: Fetch → Identify (Decode) → Fetch Data → Process → Write Back.",
          "Micro-operations are atomic CPU steps across fetch, indirect, execute, and interrupt sub-cycles; microinstructions are low-level sequences across machine cycles and T-states.",
          "Hardwired Control Unit: combinational logic circuits from Boolean equations — faster, but requires hardware rewiring to modify.",
          "Microprogrammed Control Unit: stores control words in Control Memory using Control Address Register (CAR), Control Buffer Register (CBR), and sequencing unit — cheaper/simpler/flexible, but slower.",
        ],
        codeOrFormula:
          "Fetch Sequence (RTL):\nt1: MAR <- PC\nt2: MBR <- [MAR]  ;  PC <- PC + 1\nt3: IR  <- MBR",
      },
      {
        heading: "1.8 Register Transfer Language (RTL), Advantages & Applications",
        points: [
          "RTL is a symbolic HDL notation describing register-level micro-operation transfers inside digital computers.",
          "Advantages: high processing speed, intelligence, industrial/office automation, flexibility, compact size, easier maintenance.",
          "Applications: microcomputers, embedded controllers, test instruments (oscilloscopes, spectrum analyzers, baby incubators, blood analyzers), security/CCTV, traffic control, communication, and military systems.",
        ],
        codeOrFormula:
          "MOV A, B Execute RTL:\nt1: MAR <- IR(Addr of B)\nt2: MBR <- [B]\nt3: MAR <- IR(Addr of A)\nt4: [MAR] <- MBR",
      },
    ],
  },
  2: {
    chapter: 2,
    title: "Chapter 2 · Programming with 8085 (Er. Hari Aryal PDF Notes)",
    author: "Er. Hari Aryal",
    reference: "Ramesh S. Gaonkar",
    pdfUrl: "https://www.ioenotes.edu.np/media/notes/microprocessor/Chapter-2-Programming-with-8085Microprocessor.pdf",
    sections: [
      {
        heading: "Internal Architecture, Registers & Flags",
        points: [
          "8085A is an 8-bit accumulator-based CPU with 40 pins, +5V supply, 3 MHz internal clock (6 MHz crystal), and 64 KB addressable memory (16-bit address bus).",
          "Registers: Accumulator (A), General Scratchpad (B, C, D, E, H, L — pairable as BC, DE, HL), Temporary (W, Z — inaccessible to user), IR (8-bit), SP (16-bit), PC (16-bit).",
          "5 Status Flags: Sign (S), Zero (Z), Auxiliary Carry (AC — nibble carry for BCD), Parity (P — 1 for even 1s), Carry (CY).",
        ],
      },
      {
        heading: "5 Instruction Groups & 5 Addressing Modes",
        points: [
          "246 implemented instructions (out of 256 possible 8-bit opcodes) in 1-byte (MOV A,B), 2-byte (MVI A,32H), and 3-byte (LXI B,4050H) formats.",
          "Groups: Data Transfer (no flags affected), Arithmetic (2's complement subtraction + DAA for BCD), Logical (ANA sets AC=1, CY=0; ORA/XRA clear both; CMA affects no flags), Branching (JMP/CALL/RET/RST 0–7), Miscellaneous/Stack (PUSH/POP/XTHL/SPHL/PCHL/EI/DI/SIM/RIM).",
          "Addressing Modes: Direct (LDA 9500H), Register Direct (MOV A,B), Register Indirect (MOV A,M / LDAX B), Immediate (MVI A,32H), Implied/Inherent (NOP, HLT, EI, DI).",
        ],
      },
      {
        heading: "Time Delays, Counters & Code Conversions",
        points: [
          "Loop delay: TL = T × (loop T-states) × count, adjusted by subtracting 3 T-states for the final non-taken JNZ (7T instead of 10T).",
          "BCD-to-Binary unpacks nibbles and computes (BCD2 × 10) + BCD1; Binary-to-BCD repeatedly subtracts 100 (64H) and 10 (0AH).",
          "Binary-to-ASCII adds 30H for 0–9 and 37H (30H+07H) for A–F; BCD-to-7-Segment uses Table Lookup Technique (TLT).",
        ],
        codeOrFormula:
          "8085 Delay Formula (2 MHz → T = 0.5 µs):\nTL_adj = (T × Loop_Tstates × Count) - (3 × T)",
      },
    ],
  },
  3: {
    chapter: 3,
    title: "Chapter 3 · Programming with 8086 (Er. Hari Aryal PDF Notes)",
    author: "Er. Hari Aryal",
    reference: "Peter Abel",
    pdfUrl: "https://www.ioenotes.edu.np/media/notes/microprocessor/Chapter-3-Programming-with-8086-Microprocessor.pdf",
    sections: [
      {
        heading: "BIU, EU, Pipelining & Segmented Memory",
        points: [
          "16-bit data bus, 20-bit address bus (1 MB memory divided into 64 KB segments), split into Bus Interface Unit (BIU) and Execution Unit (EU).",
          "BIU prefetches up to 6 instruction bytes into a FIFO queue so fetch overlaps execution (pipelining). Segment registers: CS, DS, SS, ES.",
          "EU holds AX (accumulator), BX (base), CX (counter), DX (data), SP, BP, SI, DI, and 9 flags (6 status: O, S, Z, A, P, C; 3 control: D, I, T).",
        ],
        codeOrFormula:
          "20-bit Physical Address = (Segment × 10H) + Offset\nExample: 038E:0032H → 038E0H + 0032H = 03912H",
      },
      {
        heading: "Directives, Assemblers, Macros & Addressing Modes",
        points: [
          "Data directives: DB (1B), DW (2B), DD (4B), DF (6B), DQ (8B), DT (10B), plus EQU (no storage allocated) and DUP.",
          "Two-pass assembler builds a symbol table in pass 1 (resolving forward references) and generates `.OBJ` in pass 2; Linker produces `.EXE`; `.COM` programs use `.MODEL TINY` and `ORG 100H`.",
          "9 Addressing Modes: Register, Immediate, Direct Memory, Direct Offset, Indirect ([BX]/[SI]), Base Displacement, Base Index ([BX+SI]), Base Index + Displacement, String (DS:SI → ES:DI).",
        ],
      },
      {
        heading: "DOS INT 21H & BIOS INT 10H Services",
        points: [
          "INT 21H: AH=01H (read char w/ echo), 02H (display char in DL), 08H (read w/o echo), 09H (display '$'-terminated string at DX), 0AH (buffered string input), 4CH (exit to DOS).",
          "INT 10H: AH=00H (set video mode; AL=03H is 25×80 color text), 02H (set cursor DH=row, DL=col), 06H (scroll up / clear screen with AL=00H), 09H (write char + attribute in BL).",
        ],
      },
    ],
  },
  4: {
    chapter: 4,
    title: "Chapter 4 · Microprocessor System (Er. Hari Aryal PDF Notes)",
    author: "Er. Hari Aryal",
    reference: "R. S. Gaonkar & D. V. Hall",
    pdfUrl: "https://www.ioenotes.edu.np/media/notes/microprocessor/Chapter-4-Microprocessor-System.pdf",
    sections: [
      {
        heading: "8085/8086 Pinouts, Bus Types & Timing Diagrams",
        points: [
          "8086 operates in Minimum Mode (single CPU: M/IO, INTA, ALE, DT/R, DEN, HOLD/HLDA) or Maximum Mode (multiprocessor: S2–S0, LOCK, RQ/GT0–1).",
          "Synchronous Bus ties all events to a common clock; Asynchronous Bus uses handshake signals (MSYNC and SSYNC).",
          "8085 Timing: Opcode Fetch = 4T (or 6T), Memory Read/Write = 3T, I/O Read/Write = 3T. `STA 526AH` uses 1 OF + 2 MR + 1 MW = 13T.",
        ],
      },
      {
        heading: "Memory Hierarchy & Address Decoding",
        points: [
          "SRAM uses 6-transistor flip-flops (fast, low density, no refresh); DRAM uses MOS capacitor charge (high density, cheap, needs periodic refresh). ROM types: Masked, PROM, EPROM (UV erase 15–20 min), EEPROM (electrical byte erase ~10 ms), Flash (block erase).",
          "I/O-Mapped I/O uses 8-bit address (256 ports, IN/OUT, IO/M=1); Memory-Mapped I/O uses 16-bit address (64K space, LDA/STA, IO/M=0).",
          "8086 resets to FFFF:0000H = FFFF0H (must reside in EPROM). Static RAM splits into Even Bank (selected by A0=0, D0–D7) and Odd Bank (selected by BHE'=0, D8–D15).",
        ],
      },
      {
        heading: "8255A PPI, 8251A USART, RS-232/422 & 8257 DMA",
        points: [
          "8255A PPI: Mode 0 (basic I/O), Mode 1 (strobed I/O with Port C handshaking), Mode 2 (Port A bidirectional bus with Port C handshaking).",
          "8251A USART supports synchronous (clock + SYNC chars) and asynchronous (start/stop/parity bits) serial transfer; Bit Rate (bps) vs. Baud Rate (signal state changes/sec).",
          "RS-232C: Logic 1 = -3V to -15V, Logic 0 = +3V to +15V (typically ±12V), max 20 kBd over 50 ft; MC1488 (TTL→RS232) & MC1485 (RS232→TTL). RS-422A uses differential twisted pair up to 10,000 kBd (40 ft).",
          "DMA uses HOLD/HLDA to bypass the CPU (Burst Mode vs. Cycle Stealing). Intel 8257 has 4 independent channels (up to 64 KB each).",
        ],
      },
    ],
  },
  5: {
    chapter: 5,
    title: "Chapter 5 · Interrupt Operations (Er. Hari Aryal PDF Notes)",
    author: "Er. Hari Aryal",
    reference: "R. S. Gaonkar & D. V. Hall",
    pdfUrl: "https://www.ioenotes.edu.np/media/notes/microprocessor/Chapter-5-Interrupt-Operations.pdf",
    sections: [
      {
        heading: "Polling vs. Interrupts & Daisy-Chain",
        points: [
          "Polling repeatedly checks device status flags (wastes CPU cycles); Interrupts let peripherals notify the CPU only when service is needed (faster response, lower power).",
          "Multiple interrupts use Polled Interrupts (software priority) or Daisy-Chain / Vectored Interrupts (hardware INTA chain supplying vector address).",
        ],
      },
      {
        heading: "8085 Interrupts, 8259A PIC & SIM/RIM",
        points: [
          "5 Hardware Interrupts (highest to lowest priority): TRAP (non-maskable, edge+level, 0024H), RST 7.5 (rising-edge, 003CH), RST 6.5 (level, 0034H), RST 5.5 (level, 002CH), INTR (non-vectored, level). Note: HOLD overrides TRAP.",
          "8 Software Interrupts: RST 0–7, vector = n × 8 (e.g., RST 5 = 40 = 0028H).",
          "8259A PIC handles IR0–IR7 using ICWs and OCWs, sending CALL opcode + low/high address across 3 INTA pulses.",
          "SIM masks RST 7.5/6.5/5.5 and drives SOD; RIM reads masks (bits 0–2), IE flip-flop (bit 3), pending interrupts (bits 4–6), and SID (bit 7).",
        ],
      },
      {
        heading: "8086 Interrupt Vector Table (IVT)",
        points: [
          "IVT occupies the first 1024 bytes of memory (00000H–003FFH): 256 interrupt vectors × 4 bytes each (Offset:Segment at address 4 × type).",
          "Hardware pins: NMI (Type 2, vector at 00008H) and INTR (Types 20H–FFH, controlled by STI/CLI). Dedicated vectors: INT 00 (Divide Error), INT 01 (Single Step / TF), INT 02 (NMI), INT 03 (1-byte Breakpoint), INT 04 (Overflow / INTO).",
        ],
      },
    ],
  },
  6: {
    chapter: 6,
    title: "Chapter 6 · Advanced Topics & IOE Tutorials",
    author: "Er. Hari Aryal / IOE Notes",
    reference: "IOE ENEX 201 / EX 551",
    pdfUrl: IOE_HUB_URL,
    sections: [
      {
        heading: "Advanced Microprocessor Concepts & Tutorial Solutions",
        points: [
          "Covers pipelining hazards, superscalar execution, cache coherence, RISC vs. CISC trade-offs, and multiprocessing architectures.",
          "Use the official IOE Notes hub link below to access the complete downloadable notes bundle, 8086 Tutorial set, and 8085 Solved Tutorial Solutions.",
        ],
      },
    ],
  },
};

export const IOE_RANDOM_QUESTIONS: IoeQuestion[] = [
  // Chapter 1 — 20 questions directly from Chapter-1-Introduction.pdf
  {
    id: "ch1-q1",
    chapter: 1,
    topic: "1.1 Introduction",
    question: "How are microprocessors primarily classified according to Er. Hari Aryal's Chapter 1 notes?",
    options: ["By pin count only", "By their word length (group of bits processed)", "By chassis size", "By power supply wattage"],
    correctIndex: 1,
    explanation: "Each microprocessor recognizes and processes a group of bits called a word, and is classified by word length (e.g., 8-bit, 16-bit, 32-bit).",
  },
  {
    id: "ch1-q2",
    chapter: 1,
    topic: "1.1 Key Terms",
    question: "Which single-chip device integrates an MPU along with memory, I/O interfacing circuits, ADC, and timers?",
    options: ["Microprocessor", "Microcomputer", "Microcontroller", "Multiplexer"],
    correctIndex: 2,
    explanation: "A microcontroller places MPU, memory, I/O interfacing, A/D converter, serial I/O, and timers on a single chip.",
  },
  {
    id: "ch1-q3",
    chapter: 1,
    topic: "1.1 Key Terms",
    question: "What is a computer that uses a microprocessor as its CPU called?",
    options: ["Microcontroller", "Microcomputer", "Mainframe", "Control Unit"],
    correctIndex: 1,
    explanation: "A microcomputer is a computer having a microprocessor as its CPU.",
  },
  {
    id: "ch1-q4",
    chapter: 1,
    topic: "1.2 Block Diagram",
    question: "What are the four traditional components of a computer block diagram?",
    options: [
      "ALU, ROM, Bus, Keyboard",
      "Memory, Input, Output, and CPU (ALU + CU)",
      "CPU, GPU, RAM, Hard Disk",
      "Registers, Multiplexer, Clock, Peripherals",
    ],
    correctIndex: 1,
    explanation: "Traditionally a computer is represented by Memory, Input, Output, and CPU (consisting of ALU and Control Unit).",
  },
  {
    id: "ch1-q5",
    chapter: 1,
    topic: "1.3 System Organization",
    question: "Into which three functional segments is a microprocessor divided?",
    options: [
      "RAM, ROM, and I/O",
      "ALU, Register Array, and Control Unit",
      "Data Bus, Address Bus, and Control Bus",
      "Fetch, Decode, and Write Back",
    ],
    correctIndex: 1,
    explanation: "A microprocessor is divided into three segments: Arithmetic/Logic Unit (ALU), Register Array (B, C, D, E, H, L), and Control Unit.",
  },
  {
    id: "ch1-q6",
    chapter: 1,
    topic: "1.3 Memory",
    question: "Which section of memory is called 'user memory' and can be both read and altered?",
    options: ["ROM", "RAM (Read/Write Memory)", "Control Memory", "Instruction Register"],
    correctIndex: 1,
    explanation: "Read/Write Memory (RAM) is also known as user memory because user programs and data can be easily read and altered.",
  },
  {
    id: "ch1-q7",
    chapter: 1,
    topic: "1.4 Bus Organization",
    question: "What is the easiest hardware way to construct a common bus system connecting multiple registers?",
    options: ["Using analog amplifiers", "Using multiplexers", "Using vacuum tubes", "Using punch cards"],
    correctIndex: 1,
    explanation: "A common bus system is easily constructed with multiplexers that select which source register places its bits onto the bus.",
  },
  {
    id: "ch1-q8",
    chapter: 1,
    topic: "1.4 Bus Organization",
    question: "Which bus group transmits both command signals and timing signals to coordinate shared data and address lines?",
    options: ["Data bus", "Address bus", "Control bus", "Power bus"],
    correctIndex: 2,
    explanation: "Control lines transmit command signals (specifying operations) and timing signals (indicating validity of address and data).",
  },
  {
    id: "ch1-q9",
    chapter: 1,
    topic: "1.5 History",
    question: "In Charles Babbage's Analytical Engine, what were the memory and computation unit called?",
    options: ["RAM and ALU", "The Store and The Mill", "Accumulator and Bus", "Register and Decoder"],
    correctIndex: 1,
    explanation: "The Analytical Engine had four parts: the Store (1000 words of 50 decimal digits), the Mill (computation unit), input (punched cards), and output.",
  },
  {
    id: "ch1-q10",
    chapter: 1,
    topic: "1.5 History",
    question: "What was the main drawback of ENIAC, the world's first general-purpose electronic digital computer?",
    options: [
      "It could only use binary numbers",
      "It had to be programmed manually by setting switches and plugging/unplugging cables",
      "It had no accumulators",
      "It used Harvard architecture",
    ],
    correctIndex: 1,
    explanation: "ENIAC was a decimal vacuum-tube machine whose major drawback was tedious manual programming via switches and patch cables.",
  },
  {
    id: "ch1-q11",
    chapter: 1,
    topic: "1.5 Automated Calculator",
    question: "In an automated calculator, where are standard programs and working data stored respectively?",
    options: ["Programs in RAM, data in ROM", "Programs in ROM, data in RAM", "Both in registers", "Both on magnetic tape"],
    correctIndex: 1,
    explanation: "An automated calculator stores its standard mathematical programs in ROM while user data is stored in RAM.",
  },
  {
    id: "ch1-q12",
    chapter: 1,
    topic: "1.5 Von-Neumann Architecture",
    question: "Which register in the Von-Neumann machine holds the 8-bit opcode of the instruction currently being executed?",
    options: ["MAR", "MBR", "IR (Instruction Register)", "MQ"],
    correctIndex: 2,
    explanation: "IR (Instruction Register) holds the opcode to be executed, MAR holds the memory address, MBR buffers memory words, and PC holds the next instruction address.",
  },
  {
    id: "ch1-q13",
    chapter: 1,
    topic: "1.5 Harvard Architecture",
    question: "Why does Harvard Architecture achieve significantly higher processing speed than Von-Neumann Architecture?",
    options: [
      "It eliminates the ALU",
      "It uses separate memory spaces and buses for instructions and data, allowing concurrent fetching",
      "It removes the Program Counter",
      "It uses vacuum tubes",
    ],
    correctIndex: 1,
    explanation: "Harvard architecture separates program memory and data memory with dedicated buses so instructions and data can be fetched concurrently.",
  },
  {
    id: "ch1-q14",
    chapter: 1,
    topic: "1.5 Intel Evolution",
    question: "What were the data bus width, address bus width, and memory capacity of the Intel 4004 (1971)?",
    options: ["8-bit, 16-bit, 64 KB", "4-bit, 10-bit, 640 Bytes", "16-bit, 20-bit, 1 MB", "8-bit, 14-bit, 16 KB"],
    correctIndex: 1,
    explanation: "Intel 4004 (1971) was a 4-bit microprocessor with a 10-bit address bus and 640 Bytes of addressable memory.",
  },
  {
    id: "ch1-q15",
    chapter: 1,
    topic: "1.5 Intel Evolution",
    question: "Which Intel microprocessor introduced in 1978 featured a 16-bit data bus, 20-bit address bus, and 1 MB memory?",
    options: ["Intel 8085", "Intel 8086", "Intel 8088", "Intel 80286"],
    correctIndex: 1,
    explanation: "Intel 8086 (1978) had a 16-bit data bus and 20-bit address bus (1 MB). Note: 8088 (1979) had an 8-bit external data bus with 20-bit address bus.",
  },
  {
    id: "ch1-q16",
    chapter: 1,
    topic: "1.6 Processing Cycle",
    question: "What is the correct 5-step processing cycle of a stored-program computer listed in Chapter 1?",
    options: [
      "Fetch → Identify → Fetch Data → Process → Write Back",
      "Compile → Link → Load → Run → Halt",
      "Input → Store → Print → Reset → Stop",
      "Decode → Write Back → Fetch → Interrupt → Halt",
    ],
    correctIndex: 0,
    explanation: "Section 1.6 lists the 5 stages: Fetch, Identify, Fetch Data, Process, and Write Back.",
  },
  {
    id: "ch1-q17",
    chapter: 1,
    topic: "1.7 Fetch Sequence",
    question: "In the symbolic RTL fetch sequence, what happens during time slot t1?",
    options: ["IR <- MBR", "MAR <- PC", "PC <- PC + 1", "MBR <- [MAR]"],
    correctIndex: 1,
    explanation: "At t1, the address of the next instruction is transferred from PC to MAR (MAR <- PC); at t2, MBR <- [MAR]; at t3, PC <- PC + 1 and IR <- MBR.",
  },
  {
    id: "ch1-q18",
    chapter: 1,
    topic: "1.7 Control Unit",
    question: "Which statement accurately compares Hardwired and Microprogrammed Control Units?",
    options: [
      "Hardwired is slower and easier to modify",
      "Hardwired is faster (combinational logic) but needs rewiring to modify; Microprogrammed is cheaper/flexible via control memory but slower",
      "Microprogrammed uses no control memory",
      "Both have identical speed and cost",
    ],
    correctIndex: 1,
    explanation: "Hardwired CUs use combinational Boolean circuits (faster, hard to change); Microprogrammed CUs store control sequences in control memory (simpler, cheaper, slower).",
  },
  {
    id: "ch1-q19",
    chapter: 1,
    topic: "1.8 RTL",
    question: "What does Register Transfer Language (RTL) describe?",
    options: [
      "High-level web page layout",
      "Symbolic notation for micro-operation data transfers among registers",
      "Network packet routing",
      "Database SQL schemas",
    ],
    correctIndex: 1,
    explanation: "RTL is a hardware description notation used to describe micro-operation transfers among CPU registers concisely.",
  },
  {
    id: "ch1-q20",
    chapter: 1,
    topic: "1.8 RTL Examples",
    question: "During the execute cycle of `MOV A, B` in RTL, what is the final step t4?",
    options: ["MAR <- PC", "MBR <- [B]", "[MAR] <- MBR (writes MBR into A)", "PC <- PC + 1"],
    correctIndex: 2,
    explanation: "After reading B into MBR (t1–t2) and loading A's address into MAR (t3), t4 writes MBR into [MAR] (location A).",
  },

  // Chapter 2 — 8 questions from Chapter-2-Programming-with-8085Microprocessor.pdf
  {
    id: "ch2-q1",
    chapter: 2,
    topic: "8085 Flags",
    question: "Which 8085 flag is used specifically for BCD arithmetic (such as the DAA instruction)?",
    options: ["Sign (S)", "Parity (P)", "Auxiliary Carry (AC)", "Zero (Z)"],
    correctIndex: 2,
    explanation: "Auxiliary Carry (AC) records a carry from bit D3 to D4 (lower nibble) and is used by DAA for BCD adjustment.",
  },
  {
    id: "ch2-q2",
    chapter: 2,
    topic: "8085 Signals",
    question: "What is the purpose of the ALE (Address Latch Enable) pulse in Intel 8085?",
    options: [
      "To reset the Program Counter",
      "To latch the low-order address (A0–A7) from multiplexed AD0–AD7 at the start of a machine cycle",
      "To enable serial data output",
      "To acknowledge DMA",
    ],
    correctIndex: 1,
    explanation: "ALE goes high during T1 to latch A0–A7 off the multiplexed AD0–AD7 bus into an external latch.",
  },
  {
    id: "ch2-q3",
    chapter: 2,
    topic: "8085 Instructions",
    question: "How do `INR R` / `DCR R` and `INX Rp` / `DCX Rp` affect the 8085 flags?",
    options: [
      "Both affect all 5 flags",
      "INR/DCR affect all flags except CY; INX/DCX affect NO flags",
      "Neither affects any flags",
      "Only CY is affected by both",
    ],
    correctIndex: 1,
    explanation: "INR/DCR modify S, Z, AC, P (preserving CY), whereas 16-bit INX/DCX do not affect any flags.",
  },
  {
    id: "ch2-q4",
    chapter: 2,
    topic: "8085 Logical Group",
    question: "After executing `ANA R` or `ANI 8-bit` in 8085, what are the states of CY and AC?",
    options: ["CY = 1, AC = 0", "CY = 0, AC = 1", "CY = 0, AC = 0", "Both unchanged"],
    correctIndex: 1,
    explanation: "In 8085, ANA/ANI always reset CY = 0 and set AC = 1, while ORA/ORI and XRA/XRI reset both CY = 0 and AC = 0.",
  },
  {
    id: "ch2-q5",
    chapter: 2,
    topic: "8085 Compare",
    question: "When `CMP R` executes in 8085 and `[A] < [R]`, what are CY and Z?",
    options: ["CY = 0, Z = 1", "CY = 1, Z = 0", "CY = 0, Z = 0", "CY = 1, Z = 1"],
    correctIndex: 1,
    explanation: "CMP performs A - R without altering A: if A < R, borrow occurs so CY = 1 and Z = 0.",
  },
  {
    id: "ch2-q6",
    chapter: 2,
    topic: "8085 Stack",
    question: "If `LXI SP, 2099H` is executed followed by `PUSH B`, where are B and C stored?",
    options: ["B at 2099H, C at 209AH", "B at 2098H, C at 2097H", "C at 2098H, B at 2097H", "B at 209AH, C at 209BH"],
    correctIndex: 1,
    explanation: "PUSH decrements SP first, stores high-order register (B) at 2098H, decrements SP again, and stores low-order register (C) at 2097H.",
  },
  {
    id: "ch2-q7",
    chapter: 2,
    topic: "8085 Addressing Modes",
    question: "Which addressing mode is used by `LDAX B` and `MOV A, M`?",
    options: ["Immediate", "Direct", "Register Indirect", "Implied"],
    correctIndex: 2,
    explanation: "Both use a register pair (BC or HL) as a pointer to the memory address holding the operand — Register Indirect addressing.",
  },
  {
    id: "ch2-q8",
    chapter: 2,
    topic: "8085 Code Conversion",
    question: "To convert a hex nibble `0AH`–`0FH` (10–15) to its ASCII character (`A`–`F`), what value is added in 8085?",
    options: ["30H", "37H (30H + 07H)", "07H only", "40H"],
    correctIndex: 1,
    explanation: "Digits 0–9 add 30H (30H–39H), while A–F add 30H + 07H = 37H so 0AH + 37H = 41H ('A').",
  },

  // Chapter 3 — 8 questions from Chapter-3-Programming-with-8086-Microprocessor.pdf
  {
    id: "ch3-q1",
    chapter: 3,
    topic: "8086 BIU",
    question: "How many instruction bytes can the 8086 BIU prefetch into its FIFO queue for pipelining?",
    options: ["2 bytes", "4 bytes", "6 bytes", "16 bytes"],
    correctIndex: 2,
    explanation: "The 8086 BIU prefetches up to 6 instruction bytes in FIFO order so instruction fetch overlaps execution.",
  },
  {
    id: "ch3-q2",
    chapter: 3,
    topic: "8086 Physical Address",
    question: "Given `DS = 038EH` and offset `0032H` in 8086, what is the 20-bit physical address?",
    options: ["03C0H", "03912H", "38E32H", "038E2H"],
    correctIndex: 1,
    explanation: "Physical Address = (038EH × 10H) + 0032H = 038E0H + 0032H = 03912H.",
  },
  {
    id: "ch3-q3",
    chapter: 3,
    topic: "8086 Flags",
    question: "Which three bits in the 8086 Flag Register are Control Flags?",
    options: ["S, Z, C", "D (Direction), I (Interrupt), T (Trap)", "O, A, P", "CS, DS, SS"],
    correctIndex: 1,
    explanation: "8086 has 6 status flags (O, S, Z, A, P, C) and 3 control flags (Direction, Interrupt, Trap).",
  },
  {
    id: "ch3-q4",
    chapter: 3,
    topic: "8086 Registers",
    question: "Which 8086 register is automatically used as the loop counter by `LOOP`, `SHIFT`, and `ROTATE` instructions?",
    options: ["AX", "BX", "CX", "DX"],
    correctIndex: 2,
    explanation: "CX (Count Register) acts as the implicit counter for LOOP and multi-bit shift/rotate (CL) instructions.",
  },
  {
    id: "ch3-q5",
    chapter: 3,
    topic: "8086 Directives",
    question: "Which 8086 directive assigns a symbolic name to a constant without allocating any memory storage?",
    options: ["DB", "DW", "EQU", "DUP"],
    correctIndex: 2,
    explanation: "EQU defines a constant name substituted at assembly time without reserving data memory.",
  },
  {
    id: "ch3-q6",
    chapter: 3,
    topic: "8086 Assemblers",
    question: "What problem does a Two-Pass Assembler solve compared to a One-Pass Assembler?",
    options: [
      "It removes the need for a linker",
      "It resolves forward references by building a symbol table on Pass 1",
      "It runs without a CPU",
      "It eliminates the stack segment",
    ],
    correctIndex: 1,
    explanation: "Pass 1 builds a symbol table of all labels and offsets so Pass 2 can assemble forward jump/data references cleanly.",
  },
  {
    id: "ch3-q7",
    chapter: 3,
    topic: "8086 .COM Programs",
    question: "Which directive is required at the start of a `.COM` program to leave space for the Program Segment Prefix (PSP)?",
    options: ["ORG 0000H", "ORG 100H", "ASSUME CS:DATA", "ENDM"],
    correctIndex: 1,
    explanation: "`.COM` programs use `.MODEL TINY` and `ORG 100H` so execution begins right after the 256-byte PSP.",
  },
  {
    id: "ch3-q8",
    chapter: 3,
    topic: "8086 DOS/BIOS",
    question: "Which `INT 21H` function displays a `$`-terminated string whose offset is in `DX`?",
    options: ["AH = 01H", "AH = 02H", "AH = 09H", "AH = 4CH"],
    correctIndex: 2,
    explanation: "INT 21H with AH = 09H displays the string at DS:DX until it encounters the '$' (24H) terminator.",
  },

  // Chapter 4 — 8 questions from Chapter-4-Microprocessor-System.pdf
  {
    id: "ch4-q1",
    chapter: 4,
    topic: "8085 Clock",
    question: "Why is a 6 MHz external crystal connected to X1 and X2 of an Intel 8085 rated for 3 MHz?",
    options: [
      "Half the clock is lost in the bus",
      "The internal clock generator divides the crystal frequency by 2",
      "3 MHz is reserved for ROM",
      "To double the address bus width",
    ],
    correctIndex: 1,
    explanation: "8085 internally divides the crystal frequency by 2, so a 6 MHz crystal yields a 3 MHz operating clock.",
  },
  {
    id: "ch4-q2",
    chapter: 4,
    topic: "8086 Timing & Modes",
    question: "In 8086 Maximum Mode, which status lines replace Minimum Mode control signals to encode the current bus cycle?",
    options: ["A0 and BHE'", "S2, S1, and S0", "HOLD and HLDA", "SID and SOD"],
    correctIndex: 1,
    explanation: "In Maximum Mode, S2, S1, S0 encode 8 bus states (Interrupt Ack, I/O R/W, Halt, Code Access, Memory R/W, Passive).",
  },
  {
    id: "ch4-q3",
    chapter: 4,
    topic: "8085 Timing Diagrams",
    question: "How many machine cycles and T-states does `STA 526AH` require in Intel 8085?",
    options: ["2 cycles (7T)", "3 cycles (10T)", "4 cycles (1 OF + 2 MR + 1 MW = 13T)", "5 cycles (18T)"],
    correctIndex: 2,
    explanation: "STA 526AH fetches opcode 32H (4T), reads low address 6AH (3T), reads high address 52H (3T), and writes A to 526AH (3T) = 13T.",
  },
  {
    id: "ch4-q4",
    chapter: 4,
    topic: "Memory Devices",
    question: "Why does DRAM require periodic refresh circuitry whereas SRAM does not?",
    options: [
      "DRAM uses 6-transistor flip-flops",
      "DRAM stores each bit as an electrical charge on a MOS capacitor that leaks over milliseconds",
      "DRAM is non-volatile",
      "SRAM uses UV light",
    ],
    correctIndex: 1,
    explanation: "DRAM stores bits as charge on MOS gates which leaks and must be refreshed every few milliseconds; SRAM uses flip-flops.",
  },
  {
    id: "ch4-q5",
    chapter: 4,
    topic: "8086 Memory Interfacing",
    question: "Upon reset, what physical address does Intel 8086 jump to (which must therefore lie in ROM/EPROM)?",
    options: ["00000H", "00100H", "FFFF0H (CS=FFFFH, IP=0000H)", "80000H"],
    correctIndex: 2,
    explanation: "On reset, 8086 initializes CS = FFFFH and IP = 0000H, producing physical address FFFF0H.",
  },
  {
    id: "ch4-q6",
    chapter: 4,
    topic: "8255A PPI",
    question: "In Intel 8255A PPI, which mode configures Port A as a bidirectional 8-bit bus with Port C handshaking?",
    options: ["Mode 0", "Mode 1", "Mode 2", "BSR Mode"],
    correctIndex: 2,
    explanation: "Mode 2 makes Port A bidirectional (both input and output) while Port C pins provide handshake signals.",
  },
  {
    id: "ch4-q7",
    chapter: 4,
    topic: "RS-232C Serial",
    question: "In the RS-232C standard, what voltage range represents a Logic 1 (Mark) and Logic 0 (Space)?",
    options: [
      "Logic 1 = +5V, Logic 0 = 0V",
      "Logic 1 = -3V to -15V, Logic 0 = +3V to +15V",
      "Logic 1 = +12V, Logic 0 = -12V",
      "Logic 1 = 0V, Logic 0 = -5V",
    ],
    correctIndex: 1,
    explanation: "RS-232C uses negative logic: Logic 1 is -3V to -15V and Logic 0 is +3V to +15V (commonly ±12V), converted via MC1488/MC1485.",
  },
  {
    id: "ch4-q8",
    chapter: 4,
    topic: "DMA & 8257",
    question: "In DMA transfer, what is 'Cycle Stealing'?",
    options: [
      "The CPU steals clock cycles from ROM",
      "The DMA controller transfers bytes in parts and returns bus control to the MPU between transfers",
      "The DMA holds the bus until all 64 KB finish without releasing it",
      "Disabling all interrupts permanently",
    ],
    correctIndex: 1,
    explanation: "In Cycle Stealing, DMA transfers data in small parts and yields the bus back to the MPU, unlike Burst/Block mode.",
  },

  // Chapter 5 — 6 questions from Chapter-5-Interrupt-Operations.pdf
  {
    id: "ch5-q1",
    chapter: 5,
    topic: "8085 Interrupts",
    question: "Which signal has HIGHER priority than TRAP in Intel 8085 if both arrive simultaneously?",
    options: ["RST 7.5", "INTR", "HOLD (DMA bus request)", "RST 5.5"],
    correctIndex: 2,
    explanation: "As noted in Chapter 5, HOLD overrides TRAP — if HOLD and TRAP occur simultaneously, HOLD is recognized first.",
  },
  {
    id: "ch5-q2",
    chapter: 5,
    topic: "8085 Vector Addresses",
    question: "What is the vector address of software interrupt `RST 5` in Intel 8085 (using `n × 8`)?",
    options: ["0020H", "0024H", "0028H", "0038H"],
    correctIndex: 2,
    explanation: "For RST 5: 5 × 8 = 40 decimal = 28H, so the vector address is 0028H.",
  },
  {
    id: "ch5-q3",
    chapter: 5,
    topic: "8085 Hardware Interrupts",
    question: "Which 8085 hardware interrupt is strictly rising-edge sensitive (does not need to stay high until acknowledged)?",
    options: ["TRAP", "RST 7.5", "RST 6.5", "INTR"],
    correctIndex: 1,
    explanation: "RST 7.5 is rising-edge triggered (latched in an internal flip-flop); TRAP is edge + level; RST 6.5, RST 5.5, and INTR are level-triggered.",
  },
  {
    id: "ch5-q4",
    chapter: 5,
    topic: "8259A PIC",
    question: "How many active-low `INTA` pulses does 8085 send to an 8259A PIC to receive a full 3-byte `CALL` instruction?",
    options: ["1 pulse", "2 pulses", "3 pulses (CALL opcode, low address, high address)", "4 pulses"],
    correctIndex: 2,
    explanation: "8085 issues 3 INTA pulses: 8259A responds with the CALL opcode, low byte of ISR address, and high byte of ISR address.",
  },
  {
    id: "ch5-q5",
    chapter: 5,
    topic: "8085 RIM Instruction",
    question: "After executing `RIM` in Intel 8085, which accumulator bit contains the Serial Input Data (`SID`) pin value?",
    options: ["Bit 0", "Bit 3", "Bit 6", "Bit 7"],
    correctIndex: 3,
    explanation: "In RIM, bits 0–2 are interrupt masks, bit 3 is IE flip-flop, bits 4–6 are pending interrupts, and bit 7 is SID.",
  },
  {
    id: "ch5-q6",
    chapter: 5,
    topic: "8086 IVT",
    question: "What is the total size and memory range of the Intel 8086 Interrupt Vector Table (IVT)?",
    options: [
      "256 bytes (00000H–000FFH)",
      "512 bytes (00000H–001FFH)",
      "1024 bytes (00000H–003FFH) holding 256 × 4-byte vectors",
      "64 KB (F0000H–FFFFFH)",
    ],
    correctIndex: 2,
    explanation: "The 8086 IVT occupies the first 1024 bytes (00000H–003FFH) with 256 vectors of 4 bytes each (Offset + Segment at 4 × type).",
  },
];
