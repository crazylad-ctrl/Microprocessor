import { useMemo, useRef } from "react";
import { cn } from "@/lib/utils";

export function CodeEditor({ value, onChange, errorLines = [], label = "Assembly source", className }: { value: string; onChange: (value: string) => void; errorLines?: number[]; label?: string; className?: string }) {
  const lines = useMemo(() => value.split("\n"), [value]);
  const gutter = useRef<HTMLDivElement>(null);
  return <div className={cn("relative flex min-h-72 overflow-hidden rounded-md border bg-background font-mono text-xs leading-6", className)}>
    <div ref={gutter} aria-hidden="true" className="w-11 shrink-0 overflow-hidden border-r bg-muted/40 py-3 text-right text-muted-foreground">
      {lines.map((_, i) => <div key={i} className={cn("px-2", errorLines.includes(i + 1) && "bg-destructive/15 text-destructive")}>{i + 1}</div>)}
    </div>
    <textarea aria-label={label} spellCheck={false} value={value} onChange={(e) => onChange(e.target.value)} onScroll={(e) => { if (gutter.current) gutter.current.scrollTop = e.currentTarget.scrollTop; }} className="min-h-72 flex-1 resize-none overflow-auto bg-transparent px-3 py-3 font-mono text-xs leading-6 text-foreground outline-none placeholder:text-muted-foreground" placeholder="; Write assembly here…" />
  </div>;
}
