import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Bot, KeyRound, Loader2, Send, Sparkles, Trash2, User } from "lucide-react";
import { cn } from "@/lib/utils";

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
}

const STARTER_PROMPTS = [
  "How do I assemble and step through an 8085 program in MicroLab?",
  "Explain 8085 hardware interrupts (TRAP, RST 7.5, 6.5, 5.5, INTR)",
  "How does 8086 compute a 20-bit physical address from CS:IP?",
  "Explain 8255A PPI control word format for Mode 0",
];

function answerOffline(q: string): string {
  const s = q.toLowerCase();
  if (s.includes("run") || s.includes("assemble") || s.includes("microlab") || s.includes("step")) {
    return "To run a program in MicroLab:\n1. Open 8085 Simulator (/simulator-8085) or 8086 Simulator (/simulator-8086).\n2. Write or pick an example assembly program in the editor.\n3. Click Assemble to verify opcodes and load memory.\n4. Use Step Forward, Step Back (reverse debug), or Run to inspect registers, flags (S, Z, AC, P, CY), and memory changes live.";
  }
  if (s.includes("interrupt") || s.includes("trap") || s.includes("rst")) {
    return "8085 Hardware Interrupts (highest to lowest priority):\n• TRAP — Non-maskable, edge + level triggered, vector 0024H.\n• RST 7.5 — Maskable, rising-edge triggered, vector 003CH.\n• RST 6.5 — Maskable, high-level triggered, vector 0034H.\n• RST 5.5 — Maskable, high-level triggered, vector 002CH.\n• INTR — Maskable, non-vectored (external hardware supplies opcode via INTA).\nUse EI, DI, SIM, and RIM to manage masks — you can test them interactively in Interrupt Laboratory (/interrupts).";
  }
  if (s.includes("8086") && (s.includes("physical") || s.includes("segment") || s.includes("cs") || s.includes("address"))) {
    return "In Intel 8086, the BIU generates a 20-bit physical address from a 16-bit Segment and 16-bit Offset:\nPhysical Address = (Segment × 16) + Offset  (shift Segment left by 4 bits / 1 hex digit).\nExample: CS = 2000H, IP = 1234H → 20000H + 1234H = 21234H.";
  }
  if (s.includes("8255") || s.includes("ppi") || s.includes("control word")) {
    return "8255A PPI I/O Mode Control Word (D7 = 1):\n• D6–D5: Group A mode (00 = Mode 0, 01 = Mode 1, 1x = Mode 2)\n• D4: Port A direction (1 = Input, 0 = Output)\n• D3: Port C Upper (PC7–PC4) direction\n• D2: Group B mode (0 = Mode 0, 1 = Mode 1)\n• D1: Port B direction\n• D0: Port C Lower (PC3–PC0) direction\nExample: All ports output in Mode 0 → 10000000b = 80H.";
  }
  if (s.includes("flag") || s.includes("register")) {
    return "Intel 8085 Flags (5 active bits in F register): Sign (S), Zero (Z), Auxiliary Carry (AC), Parity (P), Carry (CY). General registers are B, C, D, E, H, L (8-bit, pairable as BC, DE, HL) plus Accumulator (A), Stack Pointer (SP), and Program Counter (PC).";
  }
  return "I'm running in instant offline ENEX 201 mode. Ask about running MicroLab simulators, 8085/8086 instructions, flags, interrupts, timing diagrams, 8086 segmentation, or 8255A interfacing — or add your free Google AI Studio (Gemini) API key on the right for full live AI responses on any topic.";
}

function AiTutorPage() {
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: "welcome",
      role: "assistant",
      content:
        "Welcome to the MicroLab AI Tutor. Ask how to use any simulator or laboratory on this site, or ask any Intel 8085 / 8086 / ENEX 201 microprocessor question.",
    },
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [apiKey, setApiKey] = useState("");
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem("microlab_ai_key") ?? "";
      if (saved) setApiKey(saved);
    } catch {
      // Ignore storage errors
    }
  }, []);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  const sendQuestion = async (rawText: string) => {
    const text = rawText.trim();
    if (!text || loading) return;

    const userMsg: ChatMessage = { id: String(Date.now()), role: "user", content: text };
    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setLoading(true);

    const activeKey = apiKey.trim() || import.meta.env["VITE_GEMINI_API_KEY"] || "";

    try {
      if (activeKey) {
        const res = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(activeKey)}`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              systemInstruction: {
                parts: [
                  {
                    text: "You are MicroLab AI Tutor for Tribhuvan University IOE ENEX 201 (Microprocessors — Intel 8085 and 8086). Help students run MicroLab (/simulator-8085, /simulator-8086, /timing, /interfacing, /interrupts, /labs, /past-questions, /contribute) and explain microprocessor concepts clearly and concisely.",
                  },
                ],
              },
              contents: [{ role: "user", parts: [{ text }] }],
            }),
          },
        );
        if (res.ok) {
          const data = (await res.json()) as {
            candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
          };
          const reply = data.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
          if (reply) {
            setMessages((prev) => [
              ...prev,
              { id: String(Date.now() + 1), role: "assistant", content: reply },
            ]);
            setLoading(false);
            return;
          }
        }
      }
      const fallback = answerOffline(text);
      setMessages((prev) => [
        ...prev,
        { id: String(Date.now() + 1), role: "assistant", content: fallback },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        { id: String(Date.now() + 1), role: "assistant", content: answerOffline(text) },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void sendQuestion(input);
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-8 md:px-8">
      <div className="space-y-1.5 border-b border-border pb-5">
        <p className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
          <Sparkles className="size-3.5 text-primary" />
          Study Tools · ENEX 201 Assistant
        </p>
        <h1 className="font-serif text-3xl font-medium tracking-tight text-foreground">
          MicroLab AI Tutor
        </h1>
        <p className="text-sm text-muted-foreground">
          Full-page workspace for debugging 8085/8086 assembly, understanding timing diagrams, and navigating MicroLab.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="flex h-[620px] flex-col rounded-xl border border-border bg-card lg:col-span-2">
          <div className="flex items-center justify-between border-b border-border px-5 py-3">
            <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
              {apiKey.trim() || import.meta.env["VITE_GEMINI_API_KEY"] ? "Gemini Live Mode" : "Built-in ENEX 201 Mode"}
            </span>
            <button
              type="button"
              onClick={() =>
                setMessages([
                  {
                    id: "welcome",
                    role: "assistant",
                    content:
                      "Conversation cleared. Ask any MicroLab or Intel 8085 / 8086 question.",
                  },
                ])
              }
              className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-xs text-muted-foreground hover:bg-accent hover:text-foreground"
            >
              <Trash2 className="size-3.5" />
              Clear
            </button>
          </div>

          <div className="flex-1 space-y-4 overflow-y-auto p-5">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={cn(
                  "flex gap-3",
                  msg.role === "user" ? "justify-end" : "justify-start",
                )}
              >
                {msg.role === "assistant" && (
                  <span className="mt-0.5 grid size-7 shrink-0 place-items-center rounded-md border border-border bg-background text-primary">
                    <Bot className="size-4" />
                  </span>
                )}
                <div
                  className={cn(
                    "max-w-[82%] whitespace-pre-wrap rounded-xl px-4 py-3 text-sm leading-relaxed",
                    msg.role === "user"
                      ? "bg-primary text-primary-foreground"
                      : "border border-border bg-background text-foreground",
                  )}
                >
                  {msg.content}
                </div>
                {msg.role === "user" && (
                  <span className="mt-0.5 grid size-7 shrink-0 place-items-center rounded-md border border-border bg-background text-muted-foreground">
                    <User className="size-4" />
                  </span>
                )}
              </div>
            ))}
            {loading && (
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <Loader2 className="size-4 animate-spin text-primary" />
                Thinking...
              </div>
            )}
            <div ref={endRef} />
          </div>

          <form onSubmit={handleSubmit} className="flex gap-2 border-t border-border p-4">
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask how to run MicroLab or any 8085 / 8086 question..."
              className="h-10 flex-1 rounded-lg border border-border bg-background px-3.5 text-sm outline-none focus:ring-1 focus:ring-ring"
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              className="inline-flex h-10 items-center gap-2 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground disabled:opacity-50"
            >
              <Send className="size-4" />
              Send
            </button>
          </form>
        </div>

        <div className="space-y-4">
          <div className="space-y-2.5 rounded-xl border border-border bg-card p-5">
            <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
              Quick Prompts
            </p>
            {STARTER_PROMPTS.map((prompt) => (
              <button
                key={prompt}
                type="button"
                onClick={() => void sendQuestion(prompt)}
                className="w-full rounded-lg border border-border bg-background p-3 text-left text-xs leading-relaxed text-muted-foreground transition-colors hover:border-primary/40 hover:text-foreground"
              >
                {prompt}
              </button>
            ))}
          </div>

          <div className="space-y-2.5 rounded-xl border border-border bg-card p-5">
            <div className="flex items-center gap-2 text-xs font-medium text-foreground">
              <KeyRound className="size-4 text-primary" />
              Optional Gemini API Key
            </div>
            <p className="text-xs text-muted-foreground">
              Stored locally in your browser for live Gemini responses. Leave blank to use built-in ENEX 201 knowledge.
            </p>
            <input
              type="password"
              value={apiKey}
              onChange={(e) => {
                setApiKey(e.target.value);
                try {
                  window.localStorage.setItem("microlab_ai_key", e.target.value);
                } catch {
                  // Ignore storage errors
                }
              }}
              placeholder="AIza..."
              className="h-9 w-full rounded-md border border-border bg-background px-3 font-mono text-xs outline-none focus:ring-1 focus:ring-ring"
            />
          </div>
        </div>
      </div>
    </div>
  );
}

export const Route = createFileRoute("/ai-tutor")({
  component: AiTutorPage,
});
