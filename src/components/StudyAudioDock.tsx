import { useEffect, useRef, useState } from "react";
import {
  Headphones,
  Link2,
  Music,
  Pause,
  Play,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

type FocusSoundMode = "brown" | "pink" | "hum";
type AudioTab = "noise" | "spotify";

const FOCUS_MODES: Array<{ id: FocusSoundMode; label: string; hint: string }> = [
  { id: "brown", label: "Brown Noise", hint: "Deep, warm low-frequency focus bed" },
  { id: "pink", label: "Pink Noise", hint: "Balanced, soft rainfall texture" },
  { id: "hum", label: "Study Hum", hint: "Gentle ambient low-pass drone" },
];

const SPOTIFY_PRESETS: Array<{ label: string; url: string }> = [
  { label: "Deep Focus", url: "https://open.spotify.com/playlist/37i9dQZF1DWZeKCadgRdKQ" },
  { label: "Lofi Beats", url: "https://open.spotify.com/playlist/37i9dQZF1DWWQRwui0ExPn" },
  { label: "Classical Study", url: "https://open.spotify.com/playlist/37i9dQZF1DWWEJlAGA9gs0" },
];

const STORAGE_KEY = "microlab:spotify-url";

function toSpotifyEmbedUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const match = trimmed.match(
    /open\.spotify\.com\/(?:intl-[a-z]{2}\/)?(?:embed\/)?(playlist|album|track|episode|show)\/([A-Za-z0-9]+)/i,
  );
  if (!match) return null;
  const [, kind, id] = match;
  return `https://open.spotify.com/embed/${kind!.toLowerCase()}/${id}?utm_source=generator&theme=0`;
}

function createNoiseBuffer(ctx: AudioContext, mode: FocusSoundMode): AudioBuffer {
  const seconds = 4;
  const length = ctx.sampleRate * seconds;
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);

  if (mode === "brown") {
    let lastOut = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      lastOut = (lastOut + 0.02 * white) / 1.02;
      data[i] = Math.max(-1, Math.min(1, lastOut * 3.2));
    }
  } else if (mode === "pink") {
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.96900 * b2 + white * 0.1538520;
      b3 = 0.86650 * b3 + white * 0.3104856;
      b4 = 0.55000 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.0168980;
      const out = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.11;
      b6 = white * 0.115926;
      data[i] = Math.max(-1, Math.min(1, out));
    }
  } else {
    // Soft warm harmonic hum + faint air
    let lastOut = 0;
    for (let i = 0; i < length; i++) {
      const t = i / ctx.sampleRate;
      const white = Math.random() * 2 - 1;
      lastOut = (lastOut + 0.015 * white) / 1.015;
      const tone = Math.sin(2 * Math.PI * 110 * t) * 0.14 + Math.sin(2 * Math.PI * 165 * t) * 0.07;
      data[i] = Math.max(-1, Math.min(1, tone + lastOut * 1.4));
    }
  }

  return buffer;
}

export function StudyAudioDock() {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<AudioTab>("noise");
  const [mode, setMode] = useState<FocusSoundMode>("brown");
  const [playing, setPlaying] = useState(false);
  const [volume, setVolume] = useState(0.35);

  const [spotifyInput, setSpotifyInput] = useState("");
  const [spotifyEmbed, setSpotifyEmbed] = useState<string | null>(null);
  const [spotifyError, setSpotifyError] = useState<string | null>(null);

  const ctxRef = useRef<AudioContext | null>(null);
  const sourceRef = useRef<AudioBufferSourceNode | null>(null);
  const gainRef = useRef<GainNode | null>(null);

  // Restore saved Spotify playlist on client mount
  useEffect(() => {
    if (typeof window === "undefined") return;
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved) {
      const embed = toSpotifyEmbedUrl(saved);
      if (embed) {
        setSpotifyInput(saved);
        setSpotifyEmbed(embed);
      }
    }
  }, []);

  const stopNoise = () => {
    const ctx = ctxRef.current;
    const gain = gainRef.current;
    const src = sourceRef.current;
    if (ctx && gain) {
      gain.gain.setTargetAtTime(0, ctx.currentTime, 0.08);
    }
    if (src) {
      try {
        src.stop(ctx ? ctx.currentTime + 0.25 : 0);
      } catch {
        // already stopped
      }
      sourceRef.current = null;
    }
    setPlaying(false);
  };

  const startNoise = (targetMode: FocusSoundMode) => {
    if (typeof window === "undefined") return;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = ctxRef.current ?? new AudioCtx();
    ctxRef.current = ctx;
    if (ctx.state === "suspended") {
      void ctx.resume();
    }

    if (sourceRef.current) {
      try {
        sourceRef.current.stop();
      } catch {
        // ignore
      }
      sourceRef.current = null;
    }

    const src = ctx.createBufferSource();
    src.buffer = createNoiseBuffer(ctx, targetMode);
    src.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = targetMode === "brown" ? 420 : targetMode === "hum" ? 320 : 1200;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, ctx.currentTime);
    gain.gain.setTargetAtTime(volume * 0.45, ctx.currentTime, 0.12);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start();

    sourceRef.current = src;
    gainRef.current = gain;
    setPlaying(true);
  };

  const toggleNoise = () => {
    if (playing) stopNoise();
    else startNoise(mode);
  };

  const selectMode = (nextMode: FocusSoundMode) => {
    setMode(nextMode);
    if (playing) startNoise(nextMode);
  };

  useEffect(() => {
    const ctx = ctxRef.current;
    const gain = gainRef.current;
    if (ctx && gain && playing) {
      gain.gain.setTargetAtTime(volume * 0.45, ctx.currentTime, 0.06);
    }
  }, [volume, playing]);

  useEffect(() => {
    return () => {
      if (sourceRef.current) {
        try {
          sourceRef.current.stop();
        } catch {
          // ignore
        }
      }
      if (ctxRef.current) {
        void ctxRef.current.close();
      }
    };
  }, []);

  const connectSpotify = (rawUrl: string) => {
    const embed = toSpotifyEmbedUrl(rawUrl);
    if (!embed) {
      setSpotifyError("Paste a valid open.spotify.com playlist, album, or track link.");
      return;
    }
    setSpotifyError(null);
    setSpotifyInput(rawUrl);
    setSpotifyEmbed(embed);
    if (typeof window !== "undefined") {
      window.localStorage.setItem(STORAGE_KEY, rawUrl);
    }
  };

  const disconnectSpotify = () => {
    setSpotifyEmbed(null);
    setSpotifyInput("");
    setSpotifyError(null);
    if (typeof window !== "undefined") {
      window.localStorage.removeItem(STORAGE_KEY);
    }
  };

  const isAnyActive = playing || Boolean(spotifyEmbed);

  return (
    <div className="relative">
      <div className="flex items-center gap-1">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => setOpen((v) => !v)}
          className={cn(
            "h-9 gap-2 bg-card px-3 text-xs font-medium",
            isAnyActive && "border-primary/60 text-primary",
          )}
          aria-label="Open Focus Sound and Spotify audio panel"
        >
          <Headphones className="size-4 text-primary" />
          <span className="hidden md:inline">Focus Audio</span>
          {playing && <span className="size-1.5 rounded-full bg-primary animate-pulse" />}
        </Button>

        {playing && (
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={stopNoise}
            className="size-9 text-muted-foreground hover:text-foreground"
            title="Turn off focus sound"
            aria-label="Turn off focus sound"
          >
            <VolumeX className="size-4" />
          </Button>
        )}
      </div>

      {/* Kept mounted while hidden so Spotify & Brown Noise keep playing across routes */}
      <div
        className={cn(
          "fixed right-4 top-20 z-50 w-[340px] max-w-[calc(100vw-2rem)] rounded-lg border bg-popover text-popover-foreground shadow-2xl transition-all duration-150",
          open ? "visible translate-y-0 opacity-100" : "pointer-events-none invisible -translate-y-1 opacity-0",
        )}
      >
        <div className="flex items-center justify-between border-b px-4 py-3">
          <div>
            <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
              Study Soundscape
            </p>
            <h3 className="text-sm font-semibold">Focus Noise &amp; Spotify</h3>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="size-7"
            onClick={() => setOpen(false)}
            aria-label="Close focus audio panel"
          >
            <X className="size-4" />
          </Button>
        </div>

        <div className="p-4">
          <div className="mb-4 grid grid-cols-2 gap-1.5 rounded-md border bg-muted/40 p-1">
            <button
              type="button"
              onClick={() => setTab("noise")}
              className={cn(
                "flex items-center justify-center gap-1.5 rounded-sm px-2.5 py-1.5 text-xs font-medium transition-colors",
                tab === "noise"
                  ? "bg-primary text-primary-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              <Volume2 className="size-3.5" />
              Focus Sound
            </button>
            <button
              type="button"
              onClick={() => setTab("spotify")}
              className={cn(
                "flex items-center justify-center gap-1.5 rounded-sm px-2.5 py-1.5 text-xs font-medium transition-colors",
                tab === "spotify"
                  ? "bg-primary text-primary-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              <Music className="size-3.5" />
              Spotify
            </button>
          </div>

          <div className={cn(tab !== "noise" && "hidden", "space-y-3.5")}>
            <div className="space-y-2">
              {FOCUS_MODES.map((item) => {
                const selected = mode === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => selectMode(item.id)}
                    className={cn(
                      "flex w-full items-center justify-between rounded-md border px-3 py-2 text-left transition-colors",
                      selected
                        ? "border-primary/60 bg-primary/10"
                        : "bg-card hover:border-primary/30",
                    )}
                  >
                    <div>
                      <p className="text-xs font-medium text-foreground">{item.label}</p>
                      <p className="text-[11px] text-muted-foreground">{item.hint}</p>
                    </div>
                    <span
                      className={cn(
                        "size-2 rounded-full",
                        selected && playing ? "bg-primary animate-pulse" : selected ? "bg-primary/50" : "bg-muted",
                      )}
                    />
                  </button>
                );
              })}
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between font-mono text-[10px] text-muted-foreground">
                <span>VOLUME</span>
                <span>{Math.round(volume * 100)}%</span>
              </div>
              <input
                type="range"
                min={0.05}
                max={1}
                step={0.01}
                value={volume}
                onChange={(e) => setVolume(Number(e.target.value))}
                aria-label="Focus sound volume"
                className="h-1.5 w-full cursor-pointer accent-primary"
              />
            </div>

            <Button
              type="button"
              onClick={toggleNoise}
              variant={playing ? "outline" : "default"}
              className="w-full gap-2 text-xs"
            >
              {playing ? (
                <>
                  <Pause className="size-3.5" />
                  Turn Off Focus Sound
                </>
              ) : (
                <>
                  <Play className="size-3.5" />
                  Play {FOCUS_MODES.find((m) => m.id === mode)?.label}
                </>
              )}
            </Button>
          </div>

          <div className={cn(tab !== "spotify" && "hidden", "space-y-3")}>
            <p className="text-[11px] leading-relaxed text-muted-foreground">
              Paste any Spotify playlist, album, or track link to listen while coding 8085/8086. Stay signed into Spotify in your browser for full tracks.
            </p>

            <div className="flex gap-1.5">
              <Input
                value={spotifyInput}
                onChange={(e) => setSpotifyInput(e.target.value)}
                placeholder="https://open.spotify.com/playlist/…"
                className="h-8 text-xs"
              />
              <Button
                type="button"
                size="sm"
                onClick={() => connectSpotify(spotifyInput)}
                className="h-8 shrink-0 gap-1 px-2.5 text-xs"
              >
                <Link2 className="size-3.5" />
                Load
              </Button>
            </div>

            {spotifyError && <p className="text-[11px] text-destructive">{spotifyError}</p>}

            <div className="flex flex-wrap gap-1.5">
              {SPOTIFY_PRESETS.map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => connectSpotify(preset.url)}
                  className="rounded-md border bg-muted/40 px-2.5 py-1 text-[11px] text-muted-foreground transition-colors hover:border-primary/40 hover:text-foreground"
                >
                  {preset.label}
                </button>
              ))}
            </div>

            {spotifyEmbed ? (
              <div className="space-y-2">
                <iframe
                  key={spotifyEmbed}
                  src={spotifyEmbed}
                  width="100%"
                  height="152"
                  allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
                  loading="lazy"
                  title="Spotify study music player"
                  className="rounded-md border"
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={disconnectSpotify}
                  className="h-7 w-full text-[11px] text-muted-foreground hover:text-foreground"
                >
                  Disconnect Spotify
                </Button>
              </div>
            ) : (
              <div className="rounded-md border border-dashed p-4 text-center text-[11px] text-muted-foreground">
                Pick a study preset above or paste your Spotify link to start listening.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
