import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { CheckCircle2, Pause, Play, RotateCcw, Target, Timer } from "lucide-react";
import { cn } from "@/lib/utils";

type ModeKey = "focus" | "deep" | "short" | "long";

const MODES: Record<ModeKey, { label: string; minutes: number; note: string }> = {
  focus: { label: "25m Focus", minutes: 25, note: "Standard ENEX 201 problem-solving sprint" },
  deep: { label: "50m Deep Work", minutes: 50, note: "Full assembly lab & timing diagram session" },
  short: { label: "5m Short Break", minutes: 5, note: "Step away and rest your eyes" },
  long: { label: "15m Long Break", minutes: 15, note: "Recharge after 3–4 completed sprints" },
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

function PomodoroPage() {
  const [mode, setMode] = useState<ModeKey>("focus");
  const [secondsLeft, setSecondsLeft] = useState(MODES.focus.minutes * 60);
  const [running, setRunning] = useState(false);
  const [sessionsToday, setSessionsToday] = useState(0);
  const [goal, setGoal] = useState("Finish 8085 addressing modes & lab exercises");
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

  const totalSeconds = MODES[mode].minutes * 60;
  const progress = Math.max(0, Math.min(100, ((totalSeconds - secondsLeft) / totalSeconds) * 100));
  const mins = String(Math.floor(secondsLeft / 60)).padStart(2, "0");
  const secs = String(secondsLeft % 60).padStart(2, "0");

  const selectMode = (nextMode: ModeKey) => {
    setMode(nextMode);
    setRunning(false);
    setSecondsLeft(MODES[nextMode].minutes * 60);
  };

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-8 md:px-8">
      <div className="space-y-1.5 border-b border-border pb-5">
        <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
          Study Tools · Focus Cadence
        </p>
        <h1 className="font-serif text-3xl font-medium tracking-tight text-foreground">
          Pomodoro Focus Studio
        </h1>
        <p className="text-sm text-muted-foreground">
          Structured study sprints with gentle completion chimes for ENEX 201 lab work and exam prep.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 rounded-xl border border-border bg-card p-6 lg:col-span-2">
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {(Object.keys(MODES) as ModeKey[]).map((key) => (
              <button
                key={key}
                type="button"
                onClick={() => selectMode(key)}
                className={cn(
                  "rounded-lg border px-3 py-2 text-xs font-medium transition-colors",
                  mode === key
                    ? "border-primary bg-primary/10 text-primary"
                    : "border-border bg-background text-muted-foreground hover:text-foreground",
                )}
              >
                {MODES[key].label}
              </button>
            ))}
          </div>

          <div className="rounded-xl border border-border bg-background px-6 py-10 text-center">
            <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-border bg-card px-3 py-1 font-mono text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
              <Timer className="size-3.5 text-primary" />
              {MODES[mode].label}
            </div>
            <p className="font-mono text-6xl font-semibold tracking-tight tabular-nums text-foreground sm:text-7xl">
              {mins}:{secs}
            </p>
            <p className="mt-3 text-xs text-muted-foreground">{MODES[mode].note}</p>
            <div className="mx-auto mt-6 h-1.5 max-w-md overflow-hidden rounded-full bg-muted">
              <div
                className="h-full bg-primary transition-[width] duration-500"
                style={{ width: `${progress}%` }}
              />
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => {
                if (secondsLeft === 0) setSecondsLeft(MODES[mode].minutes * 60);
                setRunning((v) => !v);
              }}
              className="flex flex-1 items-center justify-center gap-2 rounded-lg bg-primary px-5 py-3 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90"
            >
              {running ? <Pause className="size-4" /> : <Play className="size-4" />}
              {running ? "Pause Sprint" : "Start Sprint"}
            </button>
            <button
              type="button"
              onClick={() => {
                setRunning(false);
                setSecondsLeft(MODES[mode].minutes * 60);
              }}
              className="flex items-center justify-center gap-2 rounded-lg border border-border bg-background px-4 py-3 text-sm text-muted-foreground hover:bg-accent hover:text-foreground"
            >
              <RotateCcw className="size-4" />
              Reset
            </button>
          </div>
        </div>

        <div className="space-y-4">
          <div className="rounded-xl border border-border bg-card p-5">
            <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
              <CheckCircle2 className="size-4 text-primary" />
              Completed Today
            </div>
            <p className="mt-2 font-mono text-4xl font-semibold tabular-nums text-foreground">
              {sessionsToday}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              {sessionsToday === 1 ? "Focus sprint finished" : "Focus sprints finished"}
            </p>
          </div>

          <div className="rounded-xl border border-border bg-card p-5">
            <div className="mb-2 flex items-center gap-2 text-xs font-medium text-muted-foreground">
              <Target className="size-4 text-primary" />
              Current Session Goal
            </div>
            <textarea
              rows={3}
              value={goal}
              onChange={(e) => setGoal(e.target.value)}
              placeholder="What are you mastering this sprint?"
              className="w-full resize-none rounded-lg border border-border bg-background p-3 text-sm text-foreground outline-none focus:ring-1 focus:ring-ring"
            />
          </div>
        </div>
      </div>
    </div>
  );
}

export const Route = createFileRoute("/pomodoro")({
  component: PomodoroPage,
});
