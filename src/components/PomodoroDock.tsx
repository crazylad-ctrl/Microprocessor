import { useEffect, useRef, useState } from "react";
import { Pause, Play, RotateCcw, Timer, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type PomodoroMode = "focus25" | "deep50" | "short5" | "long15";

const MODES: Array<{ id: PomodoroMode; label: string; minutes: number; isBreak: boolean }> = [
  { id: "focus25", label: "Focus 25m", minutes: 25, isBreak: false },
  { id: "deep50", label: "Deep 50m", minutes: 50, isBreak: false },
  { id: "short5", label: "Break 5m", minutes: 5, isBreak: true },
  { id: "long15", label: "Break 15m", minutes: 15, isBreak: true },
];

const SESSIONS_KEY = "microlab:pomodoro-sessions";

function todayKey(): string {
  return new Date().toISOString().slice(0, 10);
}

function formatClock(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

function playGentleChime() {
  if (typeof window === "undefined") return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99]; // soft C5-E5-G5 chord
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, now + i * 0.14);
      gain.gain.setValueAtTime(0.0001, now + i * 0.14);
      gain.gain.exponentialRampToValueAtTime(0.12, now + i * 0.14 + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.14 + 1.1);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + i * 0.14);
      osc.stop(now + i * 0.14 + 1.2);
    });
    window.setTimeout(() => {
      void ctx.close();
    }, 1800);
  } catch {
    // ignore if audio context is unavailable
  }
}

export function PomodoroDock() {
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<PomodoroMode>("focus25");
  const [secondsLeft, setSecondsLeft] = useState(25 * 60);
  const [running, setRunning] = useState(false);
  const [completedToday, setCompletedToday] = useState(0);

  const currentMode = MODES.find((m) => m.id === mode) ?? MODES[0]!;
  const totalSeconds = currentMode.minutes * 60;
  const progress = Math.max(0, Math.min(100, ((totalSeconds - secondsLeft) / totalSeconds) * 100));

  const completedRef = useRef(completedToday);
  completedRef.current = completedToday;

  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      const raw = window.localStorage.getItem(SESSIONS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as { date?: string; count?: number };
        if (parsed.date === todayKey() && typeof parsed.count === "number") {
          setCompletedToday(parsed.count);
        }
      }
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setRunning(false);
          playGentleChime();
          if (!currentMode.isBreak) {
            const nextCount = completedRef.current + 1;
            setCompletedToday(nextCount);
            window.localStorage.setItem(
              SESSIONS_KEY,
              JSON.stringify({ date: todayKey(), count: nextCount }),
            );
            toast.success("Study session complete — time for a short break!");
          } else {
            toast.info("Break finished — ready for your next MicroLab session.");
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [running, currentMode.isBreak]);

  const switchMode = (nextMode: PomodoroMode) => {
    const found = MODES.find((m) => m.id === nextMode) ?? MODES[0]!;
    setMode(nextMode);
    setRunning(false);
    setSecondsLeft(found.minutes * 60);
  };

  const resetTimer = () => {
    setRunning(false);
    setSecondsLeft(currentMode.minutes * 60);
  };

  const toggleRunning = () => {
    if (secondsLeft === 0) {
      setSecondsLeft(currentMode.minutes * 60);
    }
    setRunning((prev) => !prev);
  };

  return (
    <div className="relative">
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={() => setOpen((v) => !v)}
        className={cn(
          "h-9 gap-2 bg-card px-3 text-xs font-medium",
          running && "border-primary/60 text-primary",
        )}
        aria-label="Open Pomodoro study timer"
      >
        <Timer className="size-4 text-primary" />
        <span className="font-mono tabular-nums">
          {running || secondsLeft !== totalSeconds ? formatClock(secondsLeft) : "Pomodoro"}
        </span>
        {running && <span className="size-1.5 rounded-full bg-primary animate-pulse" />}
      </Button>

      <div
        className={cn(
          "fixed right-4 top-20 z-50 w-[310px] max-w-[calc(100vw-2rem)] rounded-lg border bg-popover text-popover-foreground shadow-2xl transition-all duration-150",
          open
            ? "visible translate-y-0 opacity-100"
            : "pointer-events-none invisible -translate-y-1 opacity-0",
        )}
      >
        <div className="flex items-center justify-between border-b px-4 py-3">
          <div>
            <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
              ENEX 201 Study Timer
            </p>
            <h3 className="text-sm font-semibold">Pomodoro</h3>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="size-7"
            onClick={() => setOpen(false)}
            aria-label="Close Pomodoro timer"
          >
            <X className="size-4" />
          </Button>
        </div>

        <div className="space-y-4 p-4">
          <div className="grid grid-cols-2 gap-1.5">
            {MODES.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => switchMode(item.id)}
                className={cn(
                  "rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors",
                  mode === item.id
                    ? "border-primary/60 bg-primary/10 text-primary"
                    : "bg-card text-muted-foreground hover:text-foreground",
                )}
              >
                {item.label}
              </button>
            ))}
          </div>

          <div className="rounded-md border bg-muted/30 px-4 py-5 text-center">
            <p className="font-mono text-4xl font-semibold tracking-tight tabular-nums text-foreground">
              {formatClock(secondsLeft)}
            </p>
            <p className="mt-1 font-mono text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
              {currentMode.isBreak ? "Break Time" : "Focus Block"}
            </p>
            <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-muted">
              <div
                className="h-full bg-primary transition-[width] duration-300"
                style={{ width: `${progress}%` }}
              />
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Button type="button" onClick={toggleRunning} className="flex-1 gap-2 text-xs">
              {running ? (
                <>
                  <Pause className="size-3.5" />
                  Pause
                </>
              ) : (
                <>
                  <Play className="size-3.5" />
                  {secondsLeft === totalSeconds || secondsLeft === 0 ? "Start" : "Resume"}
                </>
              )}
            </Button>
            <Button
              type="button"
              variant="outline"
              size="icon"
              onClick={resetTimer}
              className="size-9"
              aria-label="Reset timer"
            >
              <RotateCcw className="size-4" />
            </Button>
          </div>

          <div className="flex items-center justify-between border-t pt-2.5 font-mono text-[10px] text-muted-foreground">
            <span>COMPLETED TODAY</span>
            <span className="text-foreground">
              {completedToday} {completedToday === 1 ? "session" : "sessions"}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
