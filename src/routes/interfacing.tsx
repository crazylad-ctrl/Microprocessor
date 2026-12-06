import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { ArrowRight, Cable, MemoryStick, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { BitRow, PageHeader, Panel, Tag } from "@/components/LabUi";

export const Route = createFileRoute("/interfacing")({ head: () => ({ meta: [
  { title: "Memory & I/O Laboratory · MicroLab" }, { name: "description", content: "Experiment with address decoding, 8255 PPI ports, handshaking and asynchronous serial framing." },
  { property: "og:title", content: "Memory and I/O Interfacing Laboratory" }, { property: "og:description", content: "Interactive ENEX 201 address-decoding and peripheral-interface experiments." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" },
] }), component: InterfacingLab });

function InterfacingLab() {
  const [base, setBase] = useState("2000");
  const [sizeKb, setSizeKb] = useState(4);
  const [unique, setUnique] = useState(true);
  const [testAddress, setTestAddress] = useState("2450");
  const [control, setControl] = useState("80");
  const [ports, setPorts] = useState({ A: 0x55, B: 0, C: 0x0f });
  const [handshakeStep, setHandshakeStep] = useState(0);
  const [serialText, setSerialText] = useState("A");
  const [baud, setBaud] = useState(9600);
  const baseAddress = Number.parseInt(base, 16);
  const size = sizeKb * 1024;
  const validBase = Number.isFinite(baseAddress) && baseAddress >= 0 && baseAddress + size <= 65536 && baseAddress % size === 0;
  const end = validBase ? baseAddress + size - 1 : 0;
  const lowLines = Math.log2(size);
  const address = Number.parseInt(testAddress, 16);
  const selected = validBase && Number.isFinite(address) && address >= baseAddress && address <= end;
  const aliases = unique ? 1 : 65536 / size;
  const cw = Number.parseInt(control, 16) & 0xff;
  const bsrMode = (cw & 0x80) === 0;
  const direction = { A: cw & 0x10 ? "Input" : "Output", B: cw & 0x02 ? "Input" : "Output", CU: cw & 0x08 ? "Input" : "Output", CL: cw & 0x01 ? "Input" : "Output" };
  const handshake = ["Idle: sender and receiver ready","STB' asserted: sender places valid data","IBF set: input buffer is full","ACK' asserted: receiver accepts data","Transfer complete: signals return idle"];
  const serialChar = serialText.charAt(0) || "A";
  const dataBits = serialChar.charCodeAt(0).toString(2).padStart(8, "0").split("").reverse();
  const frame = ["0", ...dataBits, "1"];
  const frameTime = useMemo(() => frame.length / Math.max(1, baud) * 1000, [baud]);

  return <div className="p-4 md:p-6 lg:p-8"><PageHeader eyebrow="Chapter 4 · Microprocessor systems" title="Memory & I/O Laboratory" description="Derive chip-select ranges, program an 8255 control register, and inspect real parallel and asynchronous serial transfers." />
    <div className="grid gap-6 xl:grid-cols-2">
      <Panel title="Address decoding workbench" subtitle="Memory base must be naturally aligned to chip size" action={<MemoryStick className="size-4 text-primary" />}>
        <div className="grid grid-cols-3 gap-3"><label className="text-xs text-muted-foreground">Base address<Input value={base} onChange={(e) => setBase(e.target.value)} className="mt-1 font-mono" /></label><label className="text-xs text-muted-foreground">Chip size<select value={sizeKb} onChange={(e) => setSizeKb(Number(e.target.value))} className="mt-1 h-9 w-full rounded-md border bg-background px-2 text-sm">{[1,2,4,8,16,32].map((n) => <option key={n} value={n}>{n} KB</option>)}</select></label><label className="text-xs text-muted-foreground">Probe address<Input value={testAddress} onChange={(e) => setTestAddress(e.target.value)} className="mt-1 font-mono" /></label></div>
        <div className="mt-4 flex gap-2"><Button size="sm" variant={unique ? "default" : "outline"} onClick={() => setUnique(true)}>Unique / absolute</Button><Button size="sm" variant={!unique ? "default" : "outline"} onClick={() => setUnique(false)}>Partial decoding</Button></div>
        {validBase ? <><div className="mt-5 grid grid-cols-[1fr_auto_1fr] items-center gap-3 rounded-lg border lab-grid-bg p-5"><div className="rounded border bg-card p-3 text-center"><p className="font-mono text-xs text-primary">8085 A15–A0</p><p className="mt-2 text-[10px] text-muted-foreground">A{lowLines - 1}–A0 → chip address</p><p className="text-[10px] text-muted-foreground">A15–A{lowLines} → decode</p></div><ArrowRight className="size-5 text-primary" /><div className="rounded border bg-card p-3 text-center"><p className="font-mono text-xs">{sizeKb} KB RAM</p><p className={`mt-2 font-mono text-xs ${selected ? "text-signal-emerald" : "text-muted-foreground"}`}>CS' = {selected ? "0 · ENABLED" : "1 · DISABLED"}</p></div></div>
          <div className="mt-4 grid grid-cols-2 gap-3 text-xs"><div className="rounded border p-3"><p className="text-muted-foreground">Decoded range</p><p className="mt-1 font-mono text-primary">{baseAddress.toString(16).toUpperCase().padStart(4,"0")}H–{end.toString(16).toUpperCase().padStart(4,"0")}H</p></div><div className="rounded border p-3"><p className="text-muted-foreground">Foldback aliases</p><p className="mt-1 font-mono">{aliases} range{aliases === 1 ? "" : "s"}</p></div></div></> : <p className="mt-4 rounded border border-destructive/30 bg-destructive/5 p-3 text-xs text-destructive">Choose an aligned base with enough room in the 64 KB space (for example 2000H for 4 KB).</p>}
        <p className="mt-4 text-[11px] leading-5 text-muted-foreground">Unique decoding evaluates every upper address line, producing one range. This partial-decoding model intentionally treats upper lines as don't-care to demonstrate foldback.</p>
      </Panel>
      <Panel title="Intel 8255 PPI" subtitle="Mode 0 direction control · D7=1 I/O, D7=0 BSR" action={<Cable className="size-4 text-primary" />}>
        <div className="flex items-end gap-3"><label className="w-40 text-xs text-muted-foreground">Control word (hex)<Input value={control} onChange={(e) => setControl(e.target.value)} className="mt-1 font-mono text-lg" /></label><div className="flex-1"><BitRow value={cw} /><p className="mt-1 text-center font-mono text-[9px] text-muted-foreground">D7 D6 D5 D4 D3 D2 D1 D0</p></div><Tag tone={bsrMode ? "amber" : "cyan"}>{bsrMode ? "BSR" : "I/O mode"}</Tag></div>
        <div className="mt-5 grid grid-cols-3 gap-3">{(["A","B","C"] as const).map((port) => <div key={port} className="rounded-lg border lab-grid-bg p-3"><div className="mb-3 flex justify-between"><span className="font-mono text-xs">PORT {port}</span><span className="text-[9px] text-muted-foreground">{port === "C" ? `${direction.CU} / ${direction.CL}` : direction[port]}</span></div><Input aria-label={`8255 Port ${port}`} value={ports[port].toString(16).toUpperCase().padStart(2,"0")} onChange={(e) => { const v = Number.parseInt(e.target.value,16); if (Number.isFinite(v)) setPorts((p) => ({ ...p, [port]: v & 0xff })); }} className="mb-3 text-center font-mono" /><BitRow value={ports[port]} /></div>)}</div>
        <div className="mt-4 rounded border bg-muted/30 p-3 text-xs leading-5"><span className="font-mono text-primary">{cw.toString(16).toUpperCase().padStart(2,"0")}H</span> configures Port A as {direction.A.toLowerCase()}, Port B as {direction.B.toLowerCase()}, Port C upper as {direction.CU.toLowerCase()}, and Port C lower as {direction.CL.toLowerCase()}. Mode 0 is shown; Mode 1/2 handshake pins are covered below.</div>
      </Panel>
      <Panel title="Parallel handshaking" subtitle="8255 Mode 1 conceptual signal sequence">
        <div className="flex items-center justify-between gap-2">{["STB'","DATA","IBF","ACK'"].map((s, i) => <div key={s} className="flex flex-1 items-center gap-2"><div className={`grid size-12 flex-1 place-items-center rounded border font-mono text-[10px] ${i <= handshakeStep - 1 || (handshakeStep === 0 && i === 1) ? "border-primary bg-primary/10 text-primary" : "text-muted-foreground"}`}>{s}</div>{i < 3 && <ArrowRight className="size-3 text-muted-foreground" />}</div>)}</div><p className="my-4 min-h-10 rounded border bg-background p-3 text-xs text-muted-foreground">{handshake[handshakeStep]}</p><Button onClick={() => setHandshakeStep((s) => (s + 1) % handshake.length)}>Advance transfer <ArrowRight /></Button>
      </Panel>
      <Panel title="8251 USART · asynchronous 8N1" subtitle="One start bit, 8 data bits LSB first, one stop bit" action={<Send className="size-4 text-primary" />}>
        <div className="flex gap-3"><label className="flex-1 text-xs text-muted-foreground">Character<Input value={serialText} maxLength={1} onChange={(e) => setSerialText(e.target.value)} className="mt-1 text-center font-mono text-lg" /></label><label className="flex-1 text-xs text-muted-foreground">Baud rate<select value={baud} onChange={(e) => setBaud(Number(e.target.value))} className="mt-1 h-9 w-full rounded-md border bg-background px-2 text-sm">{[1200,2400,4800,9600,19200].map((b) => <option key={b}>{b}</option>)}</select></label></div>
        <div className="mt-5 grid grid-cols-10 gap-1">{frame.map((bit, i) => <div key={i} className={`rounded border py-3 text-center font-mono text-sm ${bit === "1" ? "border-primary/40 bg-primary/10 text-primary" : "text-muted-foreground"}`}><p>{bit}</p><p className="mt-1 text-[8px]">{i === 0 ? "ST" : i === 9 ? "SP" : `D${i-1}`}</p></div>)}</div><p className="mt-4 text-xs text-muted-foreground">ASCII {serialChar.charCodeAt(0)} · frame duration {frameTime.toFixed(3)} ms · throughput {Math.floor(baud / 10)} bytes/s at 8N1.</p><p className="mt-2 text-[10px] text-muted-foreground">USB is a packet-based bus protocol, not a drop-in asynchronous USART frame; no full USB hardware emulation is claimed here.</p>
      </Panel>
    </div>
  </div>;
}
