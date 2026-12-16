import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import {
  Bot,
  GripVertical,
  KeyRound,
  Loader2,
  Send,
  Sparkles,
  Trash2,
  User,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  source?: "live-ai" | "built-in" | undefined;
}

interface AiTutorContextValue {
  open: boolean;
  setOpen: (v: boolean) => void;
  toggle: () => void;
  width: number;
  setWidth: (w: number) => void;
}

const AiTutorContext = createContext<AiTutorContextValue | null>(null);

const KEY_STORAGE = "microlab:ai-api-key";
const PROVIDER_STORAGE = "microlab:ai-provider";

type AiProvider = "gemini" | "openai";

const QUICK_PROMPTS = [
  "How do I run an 8085 program here?",
  "Explain 8085 flags & T-states",
  "How does 8086 physical address work?",
  "Write 8085 code to add two 8-bit numbers",
];

const SYSTEM_PROMPT = `You are MicroLab AI Tutor, a helpful, concise assistant built into MicroLab (microprocessor-red.vercel.app) for Tribhuvan University IOE ENEX 201 (Microprocessors) students.
You help with:
1) Using MicroLab:
- 8085 Simulator (/simulator-8085) & 8086 Simulator (/simulator-8086): pick a sample or write assembly, click Assemble, then Run or Step (or Step back for reverse debugging). Watch registers, flags (S, Z, AC, P, CY), and 64 KB memory live.
- Architecture Explorer (/architecture), Timing Diagram Studio (/timing), Memory & I/O (/interfacing), Interrupts (/interrupts), Virtual Hardware (/hardware).
- Top bar tools: Pomodoro timer, Focus Audio (Brown/Pink noise & Spotify), Lectures side panel (ENEX 201 Ch 2 8085 & Ch 3 8086 YouTube playlists), and this AI Tutor panel.
- Library & Exams: Helping Materials (/helping-materials), Contribute Resources (/contribute), Past Year Questions (/past-questions).
2) Any Intel 8085 / 8086 microprocessor concept, assembly program, addressing mode, timing diagram, 8255A PPI, or IOE exam question.
Keep answers clear, accurate, and easy to read in a narrow side panel.`;

function answerBuiltIn(question: string): string {
  const q = question.toLowerCase();

  if (q.includes("how") && (q.includes("run") || q.includes("use") || q.includes("website") || q.includes("microlab") || q.includes("simulator"))) {
    return [
      "To run a program in MicroLab:",
      "1. Open **8085 Simulator** or **8086 Simulator** from the left sidebar.",
      "2. Pick an example from the dropdown (or type your own assembly code with `ORG 2000H`).",
      "3. Click **Assemble** to compile opcodes into memory.",
      "4. Click **Run** for full execution, **Step** to execute one instruction at a time, or **Step back** to reverse-debug.",
      "5. Watch registers, flags (`S Z AC P CY`), machine cycles, and the 64 KB memory table update live.",
      "",
      "Tip: Use **Lectures**, **Focus Audio** (Brown Noise / Spotify), and **Pomodoro** in the top bar while you practice.",
    ].join("\n");
  }

  if (q.includes("flag")) {
    return [
      "Intel 8085 has 5 flags in its 8-bit Flag Register (`D7..D0`):",
      "• **S (Sign, D7):** 1 if result MSB (bit 7) is 1 (negative in 2's complement).",
      "• **Z (Zero, D6):** 1 if ALU result is `00H`.",
      "• **AC (Auxiliary Carry, D4):** 1 if carry out of bit 3 into bit 4 (used by `DAA` for BCD).",
      "• **P (Parity, D2):** 1 if result has an even number of 1-bits.",
      "• **CY (Carry, D0):** 1 if carry/borrow out of MSB (bit 7).",
      "",
      "In 8086, there are 9 flags: 6 status flags (`CF, PF, AF, ZF, SF, OF`) and 3 control flags (`TF, IF, DF`).",
    ].join("\n");
  }

  if (q.includes("physical address") || (q.includes("8086") && (q.includes("segment") || q.includes("offset")))) {
    return [
      "Intel 8086 has a 20-bit address bus (1 MB memory) using 16-bit Segment and Offset registers:",
      "",
      "**Physical Address = (Segment × 16) + Offset**",
      "(Shift Segment left by 4 bits / append one `0` in hex, then add Offset.)",
      "",
      "Example: `CS = 2000H`, `IP = 0450H`",
      "`20000H + 0450H = 20450H`.",
    ].join("\n");
  }

  if (q.includes("t-state") || q.includes("timing") || q.includes("machine cycle")) {
    return [
      "8085 Timing & Machine Cycles:",
      "• **1 T-state** = 1 clock period (`T = 1 / f`). At 3 MHz, `1 T ≈ 0.333 µs`.",
      "• **Opcode Fetch (OF):** 4 T-states (6 T for `CALL`, `PUSH`, `DCX`, `INX`, `SPHL`).",
      "• **Memory Read (MR) / Memory Write (MW):** 3 T-states each.",
      "• **I/O Read (IOR) / I/O Write (IOW):** 3 T-states each.",
      "",
      "Common totals: `MOV r1,r2` = 4T · `MVI r,data` = 7T (OF+MR) · `LXI rp,16b` = 10T · `LDA/STA` = 13T.",
      "Open **Timing Diagram Studio** in the sidebar to see waveforms interactively.",
    ].join("\n");
  }

  if (q.includes("8255") || q.includes("ppi") || q.includes("control word")) {
    return [
      "8255A PPI Control Word (I/O Mode, `D7 = 1`):",
      "• `D7 = 1` (I/O mode) · `D7 = 0` (BSR mode for Port C bit set/reset).",
      "• `D6 D5`: Group A mode (`00`=Mode 0, `01`=Mode 1, `1x`=Mode 2).",
      "• `D4`: Port A (`1`=Input, `0`=Output).",
      "• `D3`: Port C Upper (`1`=Input, `0`=Output).",
      "• `D2`: Group B mode (`0`=Mode 0, `1`=Mode 1).",
      "• `D1`: Port B (`1`=Input, `0`=Output).",
      "• `D0`: Port C Lower (`1`=Input, `0`=Output).",
      "",
      "Example: All ports Mode 0 Output = `1000 0000B = 80H`.",
    ].join("\n");
  }

  if (q.includes("add") && (q.includes("8085") || q.includes("code") || q.includes("program") || q.includes("8-bit"))) {
    return [
      "8085 Assembly — Add Two 8-Bit Numbers with Carry (paste into **8085 Simulator**):",
      "```asm",
      "ORG 2000H",
      "MVI A, 95H    ; First number",
      "MVI B, 8CH    ; Second number",
      "MVI C, 00H    ; Carry counter",
      "ADD B         ; A = A + B",
      "JNC STORE",
      "INR C         ; Record carry",
      "STORE: STA 2500H",
      "MOV A, C",
      "STA 2501H",
      "HLT",
      "```",
      "Click **Assemble** then **Step** to watch `A`, `CY`, and `2500H–2501H` update.",
    ].join("\n");
  }

  if (q.includes("interrupt") || q.includes("trap") || q.includes("rst")) {
    return [
      "Intel 8085 Hardware Interrupts (highest → lowest priority):",
      "1. **TRAP** — Vector `0024H` (Non-maskable, edge + level triggered)",
      "2. **RST 7.5** — Vector `003CH` (Maskable, rising-edge triggered)",
      "3. **RST 6.5** — Vector `0034H` (Maskable, high-level triggered)",
      "4. **RST 5.5** — Vector `002CH` (Maskable, high-level triggered)",
      "5. **INTR** — Non-vectored (lowest priority, acknowledged via `INTA`).",
      "",
      "Try **Interrupt Laboratory** in the left sidebar to test `EI`, `DI`, and `SIM` masks.",
    ].join("\n");
  }

  if (q.includes("8085") && q.includes("8086") && (q.includes("diff") || q.includes("vs") || q.includes("compare"))) {
    return [
      "Key differences — Intel 8085 vs. Intel 8086:",
      "• **Data Bus:** 8085 is 8-bit · 8086 is 16-bit.",
      "• **Address Bus:** 8085 is 16-bit (64 KB) · 8086 is 20-bit (1 MB segmented).",
      "• **Pipelining:** 8085 has none · 8086 has a 6-byte instruction queue (BIU + EU).",
      "• **Multiply/Divide:** 8085 has no `MUL`/`DIV` instructions · 8086 supports hardware `MUL`/`DIV`.",
      "• **Memory Segmentation:** Only in 8086 (`CS, DS, SS, ES`).",
    ].join("\n");
  }

  return [
    "I can help with MicroLab usage (8085/8086 simulators, Timing Studio, Lectures, Focus Audio, Past Papers) and core ENEX 201 topics (flags, T-states, 8086 physical addresses, 8255A, interrupts, and assembly programs).",
    "",
    "For open-ended AI answers to **any** custom microprocessor or code question, click the **key icon** at the top of this panel and paste a free **Google Gemini API key** (or OpenAI key)—it stays stored only in your browser.",
  ].join("\n");
}

async function askLiveAi(
  provider: AiProvider,
  apiKey: string,
  history: ChatMessage[],
  userText: string,
): Promise<string> {
  if (provider === "gemini") {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(
      apiKey,
    )}`;
    const contents = [
      ...history.slice(-8).map((m) => ({
        role: m.role === "assistant" ? "model" : "user",
        parts: [{ text: m.content }],
      })),
      { role: "user", parts: [{ text: userText }] },
    ];
    const res = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
        contents,
      }),
    });
    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`Gemini API error (${res.status}): ${errText.slice(0, 140)}`);
    }
    const json = (await res.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const reply = json.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
    if (!reply) throw new Error("Empty response from Gemini.");
    return reply;
  }

  const res = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: "gpt-4o-mini",
      messages: [
        { role: "system", content: SYSTEM_PROMPT },
        ...history.slice(-8).map((m) => ({ role: m.role, content: m.content })),
        { role: "user", content: userText },
      ],
    }),
  });
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`OpenAI API error (${res.status}): ${errText.slice(0, 140)}`);
  }
  const json = (await res.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const reply = json.choices?.[0]?.message?.content?.trim();
  if (!reply) throw new Error("Empty response from OpenAI.");
  return reply;
}

export function AiTutorPanelProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const [width, setWidth] = useState(400);
  const toggle = useCallback(() => setOpen((v) => !v), []);

  return (
    <AiTutorContext.Provider value={{ open, setOpen, toggle, width, setWidth }}>
      {children}
    </AiTutorContext.Provider>
  );
}

export function useAiTutorPanel() {
  const ctx = useContext(AiTutorContext);
  if (!ctx) {
    throw new Error("useAiTutorPanel must be used inside AiTutorPanelProvider");
  }
  return ctx;
}

export function AiTutorPanelTrigger({ variant = "header", collapsed = false }: { variant?: "header" | "sidebar"; collapsed?: boolean }) {
  const { open, toggle } = useAiTutorPanel();
  
  if (variant === "sidebar") {
    return (
      <button
        type="button"
        onClick={toggle}
        title={collapsed ? "AI Tutor" : undefined}
        aria-label="Toggle MicroLab AI Tutor side panel"
        className={`mb-0.5 flex h-9 w-full items-center gap-3 rounded-md px-3 text-[13px] transition-colors ${open ? "bg-sidebar-accent text-primary" : "text-muted-foreground hover:bg-sidebar-accent/70 hover:text-sidebar-foreground"} ${collapsed ? "justify-center px-0" : ""}`}
      >
        <Sparkles className={`size-4 shrink-0 ${open ? "text-primary" : ""}`} />
        {!collapsed && <span className="truncate">AI Tutor</span>}
        {open && !collapsed && <span className="ml-auto size-1.5 rounded-full bg-primary" />}
      </button>
    );
  }
  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      onClick={toggle}
      className={cn(
        "h-9 gap-2 bg-card px-3 text-xs font-medium",
        open && "border-primary/60 text-primary",
      )}
      aria-label="Toggle AI Tutor side panel"
    >
      <Sparkles className="size-4 text-primary" />
      <span className="hidden sm:inline">AI Tutor</span>
    </Button>
  );
}

export function AiTutorPanel() {
  const { open, setOpen, width, setWidth } = useAiTutorPanel();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);

  const [showKeyConfig, setShowKeyConfig] = useState(false);
  const [provider, setProvider] = useState<AiProvider>("gemini");
  const [apiKey, setApiKey] = useState("");

  const scrollRef = useRef<HTMLDivElement | null>(null);
  const draggingRef = useRef(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const envGemini = import.meta.env["VITE_GEMINI_API_KEY"] as string | undefined;
    const envOpenAi = import.meta.env["VITE_OPENAI_API_KEY"] as string | undefined;
    const savedKey = window.localStorage.getItem(KEY_STORAGE);
    const savedProvider = window.localStorage.getItem(PROVIDER_STORAGE) as AiProvider | null;

    if (savedProvider === "gemini" || savedProvider === "openai") {
      setProvider(savedProvider);
    }
    if (savedKey) {
      setApiKey(savedKey);
    } else if (envGemini) {
      setProvider("gemini");
      setApiKey(envGemini);
    } else if (envOpenAi) {
      setProvider("openai");
      setApiKey(envOpenAi);
    }
  }, []);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, loading]);

  useEffect(() => {
    const onMove = (e: MouseEvent) => {
      if (!draggingRef.current) return;
      const next = Math.max(320, Math.min(680, window.innerWidth - e.clientX));
      setWidth(next);
    };
    const onUp = () => {
      draggingRef.current = false;
      document.body.style.userSelect = "";
    };
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
    return () => {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
    };
  }, [setWidth]);

  const saveKeySettings = () => {
    if (typeof window !== "undefined") {
      if (apiKey.trim()) {
        window.localStorage.setItem(KEY_STORAGE, apiKey.trim());
      } else {
        window.localStorage.removeItem(KEY_STORAGE);
      }
      window.localStorage.setItem(PROVIDER_STORAGE, provider);
    }
    setShowKeyConfig(false);
  };

  const sendQuestion = async (rawText: string) => {
    const text = rawText.trim();
    if (!text || loading) return;

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: "user",
      content: text,
    };
    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setInput("");
    setLoading(true);

    try {
      const cleanKey = apiKey.trim();
      let replyText: string;
      let source: "live-ai" | "built-in";

      if (cleanKey) {
        replyText = await askLiveAi(provider, cleanKey, messages, text);
        source = "live-ai";
      } else {
        replyText = answerBuiltIn(text);
        source = "built-in";
      }

      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: "assistant",
          content: replyText,
          source,
        },
      ]);
    } catch (err) {
      const fallback = answerBuiltIn(text);
      const errMsg = err instanceof Error ? err.message : "Live AI request failed";
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: "assistant",
          content: `${errMsg}\n\n---\n${fallback}`,
          source: "built-in",
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void sendQuestion(input);
  };

  if (!open) return null;

  return (
    <aside
      style={{ width }}
      className="fixed inset-y-0 right-0 max-w-[100vw] z-50 flex max-w-[95vw] flex-col border-l bg-background shadow-2xl"
    >
      <div
        onMouseDown={() => {
          draggingRef.current = true;
          document.body.style.userSelect = "none";
        }}
        title="Drag to resize AI panel"
        className="absolute inset-y-0 -left-1.5 flex w-3 cursor-col-resize items-center justify-center hover:bg-primary/15"
      >
        <GripVertical className="size-3 text-muted-foreground/60" />
      </div>

      <div className="flex items-center justify-between border-b px-4 py-3">
        <div className="flex items-center gap-2">
          <div className="flex size-7 items-center justify-center rounded-md border bg-primary/10 text-primary">
            <Sparkles className="size-4" />
          </div>
          <div>
            <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
              {apiKey.trim() ? `Live ${provider === "gemini" ? "Gemini" : "OpenAI"}` : "Built-in ENEX 201"}
            </p>
            <h2 className="text-sm font-semibold leading-tight">MicroLab AI Tutor</h2>
          </div>
        </div>

        <div className="flex items-center gap-1">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className={cn("size-7", showKeyConfig && "text-primary")}
            onClick={() => setShowKeyConfig((v) => !v)}
            title="Configure live Gemini or OpenAI API key"
            aria-label="Configure AI API key"
          >
            <KeyRound className="size-3.5" />
          </Button>
          {messages.length > 0 && (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="size-7"
              onClick={() => setMessages([])}
              title="Clear chat"
              aria-label="Clear chat"
            >
              <Trash2 className="size-3.5" />
            </Button>
          )}
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="size-7"
            onClick={() => setOpen(false)}
            aria-label="Close AI Tutor panel"
          >
            <X className="size-4" />
          </Button>
        </div>
      </div>

      {showKeyConfig && (
        <div className="space-y-2.5 border-b bg-muted/30 p-3.5 text-xs">
          <p className="text-[11px] text-muted-foreground">
            Optional: Connect a free <strong>Google Gemini</strong> or <strong>OpenAI</strong> API key for unlimited custom answers (saved only in your browser).
          </p>
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={() => setProvider("gemini")}
              className={cn(
                "rounded-md border px-2 py-1 text-xs font-medium",
                provider === "gemini"
                  ? "border-primary/60 bg-primary/10 text-primary"
                  : "bg-card text-muted-foreground",
              )}
            >
              Google Gemini
            </button>
            <button
              type="button"
              onClick={() => setProvider("openai")}
              className={cn(
                "rounded-md border px-2 py-1 text-xs font-medium",
                provider === "openai"
                  ? "border-primary/60 bg-primary/10 text-primary"
                  : "bg-card text-muted-foreground",
              )}
            >
              OpenAI
            </button>
          </div>
          <Input
            type="password"
            value={apiKey}
            onChange={(e) => setApiKey(e.target.value)}
            placeholder={provider === "gemini" ? "Paste AIza… Gemini key" : "Paste sk-… OpenAI key"}
            className="h-8 text-xs"
          />
          <Button type="button" size="sm" onClick={saveKeySettings} className="h-7 w-full text-xs">
            Save API Settings
          </Button>
        </div>
      )}

      <div ref={scrollRef} className="flex-1 space-y-3 overflow-y-auto p-4">
        {messages.length === 0 ? (
          <div className="space-y-4 py-4">
            <div className="rounded-md border bg-muted/30 p-3.5">
              <p className="text-xs font-medium text-foreground">
                Ask anything about MicroLab or ENEX 201
              </p>
              <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">
                Ask how to run 8085/8086 programs on this website, debug assembly instructions, check flags, T-states, 8255A control words, or IOE exam questions.
              </p>
            </div>

            <div className="space-y-1.5">
              <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
                Try asking
              </p>
              {QUICK_PROMPTS.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  onClick={() => void sendQuestion(prompt)}
                  className="block w-full rounded-md border bg-card px-3 py-2 text-left text-xs text-foreground transition-colors hover:border-primary/50 hover:text-primary"
                >
                  {prompt}
                </button>
              ))}
            </div>
          </div>
        ) : (
          messages.map((msg) => (
            <div
              key={msg.id}
              className={cn(
                "flex gap-2.5",
                msg.role === "user" ? "justify-end" : "justify-start",
              )}
            >
              {msg.role === "assistant" && (
                <div className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-md border bg-primary/10 text-primary">
                  <Bot className="size-3.5" />
                </div>
              )}
              <div
                className={cn(
                  "max-w-[85%] whitespace-pre-wrap rounded-lg px-3 py-2 text-xs leading-relaxed",
                  msg.role === "user"
                    ? "bg-primary text-primary-foreground"
                    : "border bg-muted/40 text-foreground",
                )}
              >
                {msg.content}
              </div>
              {msg.role === "user" && (
                <div className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-md border bg-muted text-muted-foreground">
                  <User className="size-3.5" />
                </div>
              )}
            </div>
          ))
        )}

        {loading && (
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <Loader2 className="size-3.5 animate-spin text-primary" />
            Thinking…
          </div>
        )}
      </div>

      <form onSubmit={handleSubmit} className="border-t p-3">
        <div className="flex gap-2">
          <Input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask how to run code or any 8085/8086 question…"
            className="h-9 text-xs"
            disabled={loading}
          />
          <Button
            type="submit"
            size="icon"
            className="size-9 shrink-0"
            disabled={loading || !input.trim()}
            aria-label="Send question"
          >
            <Send className="size-3.5" />
          </Button>
        </div>
      </form>
    </aside>
  );
}
