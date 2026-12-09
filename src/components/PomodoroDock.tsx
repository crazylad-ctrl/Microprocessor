import { useEffect, useRef, useState } from "react";
import { Pause, Play, RotateCcw, Timer, X } from "lucide-react";
import { cn } from "@/lib/utils";

type ModeKey = "focus" | "deep" | "short" | "long";

const MODES: Record<ModeKey, { label: string; minutes: number }> = {
  focus: { label: "25m Focus", minutes: 25 },
  deep: { label: "50m Deep", minutes: 50 },
  short: { label: "5m Break", minutes: 5 },
  long: { label: "15m Break", minutes: 15 },
};

function playGentleChime() {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    [523.25, 659.25, 783.99].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, now + idx * 0.14);
      gain.gain.setValueAtTime(0.0001, now + idx * 0.14);
      gain.gain.exponentialRampToValueAtTime(0.08, now + idx * 0.14 + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.14 + 0.65);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.14);
      osc.stop(now + idx * 0.14 + 0.7);
    });
  } catch {
    // Ignore audio context restriction errors
  }
}

export function PomodoroDock({
  variant = "header",
  collapsed = false,
}: {
  variant?: "header" | "sidebar";
  collapsed?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<ModeKey>("focus");
  const [secondsLeft, setSecondsLeft] = useState(MODES.focus.minutes * 60);
  const [running, setRunning] = useState(false);
  const [sessionsToday, setSessionsToday] = useState(0);
  const intervalRef = useRef<number | null>(null);

  useEffect(() => {
    try {
      const key = `microlab_pomo_${new Date().toISOString().slice(0, 10)}`;
      const saved = Number(window.localStorage.getItem(key) ?? "0");
      if (!Number.isNaN(saved)) setSessionsToday(saved);
    } catch {
      // Ignore storage errors
    }
  }, []);

  useEffect(() => {
    if (!running) {
      if (intervalRef.current !== null) {
        window.clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
      return;
    }
    intervalRef.current = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setRunning(false);
          playGentleChime();
          if (mode === "focus" || mode === "deep") {
            setSessionsToday((count) => {
              const next = count + 1;
              try {
                const key = `microlab_pomo_${new Date().toISOString().slice(0, 10)}`;
                window.localStorage.setItem(key, String(next));
              } catch {
                // Ignore storage errors
              }
              return next;
            });
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => {
      if (intervalRef.current !== null) {
        window.clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
    };
  }, [running, mode]);

  const selectMode = (nextMode: ModeKey) => {
    setMode(nextMode);
    setRunning(false);
    setSecondsLeft(MODES[nextMode].minutes * 60);
  };

  const resetTimer = () => {
    setRunning(false);
    setSecondsLeft(MODES[mode].minutes * 60);
  };

  const mins = String(Math.floor(secondsLeft / 60)).padStart(2, "0");
  const secs = String(secondsLeft % 60).padStart(2, "0");
  const formatted = `${mins}:${secs}`;
  const isSidebar = variant === "sidebar";

  return (
    <div className={cn(!isSidebar && "relative")}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        title={isSidebar && collapsed ? `Pomodoro (${formatted})` : undefined}
        aria-label="Toggle Pomodoro study timer"
        className={
          isSidebar
            ? cn(
                "mb-0.5 flex h-9 w-full items-center gap-3 rounded-md px-3 text-[13px] transition-colors",
                open || running
                  ? "bg-sidebar-accent text-primary"
                  : "text-muted-foreground hover:bg-sidebar-accent/70 hover:text-sidebar-foreground",
                collapsed && "justify-center px-0",
              )
            : cn(
                "flex h-9 items-center gap-2 rounded-md border bg-card px-3 text-xs font-medium transition-colors hover:bg-accent",
                running && "border-primary/50 text-primary",
              )
        }
      >
        <Timer className={cn("size-4 shrink-0", (open || running) && "text-primary")} />
        {isSidebar ? (
          !collapsed && (
            <>
              <span className="truncate">Pomodoro</span>
              {running && (
                <span className="ml-auto font-mono text-[11px] tabular-nums text-primary">
                  {formatted}
                </span>
              )}
            </>
          )
        ) : (
          <span className="hidden font-mono tabular-nums sm:inline">
            {running ? formatted : "Pomodoro"}
          </span>
        )}
      </button>

      {open && (
        <div
          className={cn(
            "rounded-xl border border-border bg-card p-4 shadow-2xl",
            isSidebar
              ? cn(
                  "fixed bottom-4 left-4 right-4 z-[60] sm:right-auto sm:w-80",
                  collapsed ? "lg:left-[76px]" : "lg:left-[268px]",
                )
              : "absolute right-0 top-11 z-50 w-80",
          )}
        >
          <div className="mb-3 flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold tracking-tight text-foreground">Pomodoro Timer</p>
              <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
                {sessionsToday} {sessionsToday === 1 ? "session" : "sessions"} today
              </p>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="rounded-md p-1 text-muted-foreground hover:bg-accent hover:text-foreground"
              aria-label="Close Pomodoro timer"
            >
              <X className="size-4" />
            </button>
          </div>

          <div className="mb-3 grid grid-cols-2 gap-1.5">
            {(Object.keys(MODES) as ModeKey[]).map((key) => (
              <button
                key={key}
                type="button"
                onClick={() => selectMode(key)}
                className={cn(
                  "rounded-md border px-2.5 py-1.5 text-xs transition-colors",
                  mode === key
                    ? "border-primary bg-primary/10 font-medium text-primary"
                    : "border-border bg-background text-muted-foreground hover:text-foreground",
                )}
              >
                {MODES[key].label}
              </button>
            ))}
          </div>

          <div className="mb-4 rounded-lg border border-border bg-background py-4 text-center">
            <p className="font-mono text-4xl font-semibold tracking-tight tabular-nums text-foreground">
              {formatted}
            </p>
            <p className="mt-1 font-mono text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
              {MODES[mode].label}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                if (secondsLeft === 0) setSecondsLeft(MODES[mode].minutes * 60);
                setRunning((v) => !v);
              }}
              className="flex flex-1 items-center justify-center gap-2 rounded-md bg-primary px-3 py-2 text-xs font-medium text-primary-foreground transition-opacity hover:opacity-90"
            >
              {running ? <Pause className="size-3.5" /> : <Play className="size-3.5" />}
              {running ? "Pause" : "Start"}
            </button>
            <button
              type="button"
              onClick={resetTimer}
              className="flex items-center justify-center rounded-md border border-border bg-background px-3 py-2 text-xs text-muted-foreground hover:bg-accent hover:text-foreground"
              aria-label="Reset timer"
            >
              <RotateCcw className="size-3.5" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
