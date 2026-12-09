import { useEffect, useRef, useState } from "react";
import { Headphones, Music2, Radio, Volume2, VolumeX, X } from "lucide-react";
import { cn } from "@/lib/utils";

type NoiseKind = "brown" | "pink" | "hum";
type TabKind = "noise" | "spotify";

const SPOTIFY_PRESETS = [
  { label: "Deep Focus", url: "https://open.spotify.com/playlist/37i9dQZF1DWZeKCadgRdKQ" },
  { label: "Lofi Beats", url: "https://open.spotify.com/playlist/37i9dQZF1DWWQRwui0ExPn" },
  { label: "Classical Study", url: "https://open.spotify.com/playlist/37i9dQZF1DX8NTLI2TtZa6" },
];

function toSpotifyEmbed(raw: string): string | null {
  const match = raw.match(/open\.spotify\.com\/(?:embed\/)?(playlist|album|track|episode)\/([a-zA-Z0-9]+)/);
  if (!match) return null;
  return `https://open.spotify.com/embed/${match[1]}/${match[2]}?utm_source=generator&theme=0`;
}

export function StudyAudioDock({
  variant = "header",
  collapsed = false,
}: {
  variant?: "header" | "sidebar";
  collapsed?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<TabKind>("noise");
  const [noiseKind, setNoiseKind] = useState<NoiseKind>("brown");
  const [playing, setPlaying] = useState(false);
  const [volume, setVolume] = useState(0.35);
  const [spotifyInput, setSpotifyInput] = useState(SPOTIFY_PRESETS[0]?.url ?? "");
  const [embedUrl, setEmbedUrl] = useState(toSpotifyEmbed(SPOTIFY_PRESETS[0]?.url ?? "") ?? "");

  const ctxRef = useRef<AudioContext | null>(null);
  const sourceRef = useRef<AudioBufferSourceNode | null>(null);
  const gainRef = useRef<GainNode | null>(null);

  const stopNoise = () => {
    try {
      sourceRef.current?.stop();
      sourceRef.current?.disconnect();
    } catch {
      // Ignore already stopped source
    }
    sourceRef.current = null;
  };

  const startNoise = (kind: NoiseKind, vol: number) => {
    stopNoise();
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!ctxRef.current) ctxRef.current = new AudioCtx();
    const ctx = ctxRef.current;
    if (ctx.state === "suspended") void ctx.resume();

    const sampleRate = ctx.sampleRate;
    const length = sampleRate * 4;
    const buffer = ctx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);

    if (kind === "brown") {
      let lastOut = 0;
      for (let i = 0; i < length; i++) {
        const white = Math.random() * 2 - 1;
        lastOut = (lastOut + 0.02 * white) / 1.02;
        data[i] = lastOut * 3.2;
      }
    } else if (kind === "pink") {
      let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
      for (let i = 0; i < length; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.99886 * b0 + white * 0.0555179;
        b1 = 0.99332 * b1 + white * 0.0750759;
        b2 = 0.96900 * b2 + white * 0.1538520;
        b3 = 0.86650 * b3 + white * 0.3104856;
        b4 = 0.55000 * b4 + white * 0.5329522;
        b5 = -0.7616 * b5 - white * 0.0168980;
        data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.08;
        b6 = white * 0.115926;
      }
    } else {
      for (let i = 0; i < length; i++) {
        const t = i / sampleRate;
        data[i] = (Math.sin(2 * Math.PI * 110 * t) + Math.sin(2 * Math.PI * 114 * t)) * 0.18;
      }
    }

    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;

    const gain = ctx.createGain();
    gain.gain.value = vol;

    source.connect(gain);
    gain.connect(ctx.destination);
    source.start();

    sourceRef.current = source;
    gainRef.current = gain;
  };

  useEffect(() => {
    if (playing) {
      startNoise(noiseKind, volume);
    } else {
      stopNoise();
    }
    return () => stopNoise();
  }, [playing, noiseKind]);

  useEffect(() => {
    if (gainRef.current) {
      gainRef.current.gain.value = volume;
    }
  }, [volume]);

  const isSidebar = variant === "sidebar";

  return (
    <div className={cn(!isSidebar && "relative")}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        title={isSidebar && collapsed ? "Focus Audio" : undefined}
        aria-label="Toggle Focus Audio dock"
        className={
          isSidebar
            ? cn(
                "mb-0.5 flex h-9 w-full items-center gap-3 rounded-md px-3 text-[13px] transition-colors",
                open || playing
                  ? "bg-sidebar-accent text-primary"
                  : "text-muted-foreground hover:bg-sidebar-accent/70 hover:text-sidebar-foreground",
                collapsed && "justify-center px-0",
              )
            : cn(
                "flex h-9 items-center gap-2 rounded-md border bg-card px-3 text-xs font-medium transition-colors hover:bg-accent",
                playing && "border-primary/50 text-primary",
              )
        }
      >
        <Headphones className={cn("size-4 shrink-0", (open || playing) && "text-primary")} />
        {isSidebar ? (
          !collapsed && (
            <>
              <span className="truncate">Focus Audio</span>
              {playing && <span className="ml-auto size-1.5 rounded-full bg-primary" />}
            </>
          )
        ) : (
          <span className="hidden sm:inline">Focus Audio</span>
        )}
      </button>

      {open && (
        <div
          className={cn(
            "rounded-xl border border-border bg-card p-4 shadow-2xl",
            isSidebar
              ? cn(
                  "fixed bottom-4 left-4 right-4 z-[60] sm:right-auto sm:w-[340px]",
                  collapsed ? "lg:left-[76px]" : "lg:left-[268px]",
                )
              : "absolute right-0 top-11 z-50 w-[340px]",
          )}
        >
          <div className="mb-3 flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold tracking-tight text-foreground">Focus Audio</p>
              <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
                Ambient Noise &amp; Spotify
              </p>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="rounded-md p-1 text-muted-foreground hover:bg-accent hover:text-foreground"
              aria-label="Close Focus Audio"
            >
              <X className="size-4" />
            </button>
          </div>

          <div className="mb-3 grid grid-cols-2 gap-1 rounded-lg border border-border bg-background p-1">
            <button
              type="button"
              onClick={() => setTab("noise")}
              className={cn(
                "flex items-center justify-center gap-1.5 rounded-md py-1.5 text-xs font-medium transition-colors",
                tab === "noise" ? "bg-card text-foreground shadow-sm" : "text-muted-foreground",
              )}
            >
              <Radio className="size-3.5" />
              Ambient
            </button>
            <button
              type="button"
              onClick={() => setTab("spotify")}
              className={cn(
                "flex items-center justify-center gap-1.5 rounded-md py-1.5 text-xs font-medium transition-colors",
                tab === "spotify" ? "bg-card text-foreground shadow-sm" : "text-muted-foreground",
              )}
            >
              <Music2 className="size-3.5" />
              Spotify
            </button>
          </div>

          {tab === "noise" ? (
            <div className="space-y-3">
              <div className="grid grid-cols-3 gap-1.5">
                {([
                  ["brown", "Brown Noise"],
                  ["pink", "Pink Noise"],
                  ["hum", "Study Hum"],
                ] as const).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setNoiseKind(key)}
                    className={cn(
                      "rounded-md border px-2 py-2 text-[11px] font-medium transition-colors",
                      noiseKind === key
                        ? "border-primary bg-primary/10 text-primary"
                        : "border-border bg-background text-muted-foreground hover:text-foreground",
                    )}
                  >
                    {label}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-2 rounded-lg border border-border bg-background px-3 py-2">
                {volume === 0 ? (
                  <VolumeX className="size-4 text-muted-foreground" />
                ) : (
                  <Volume2 className="size-4 text-primary" />
                )}
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={volume}
                  onChange={(e) => setVolume(Number(e.target.value))}
                  aria-label="Ambient noise volume"
                  className="w-full accent-primary"
                />
                <span className="w-8 text-right font-mono text-[11px] tabular-nums text-muted-foreground">
                  {Math.round(volume * 100)}%
                </span>
              </div>

              <button
                type="button"
                onClick={() => setPlaying((v) => !v)}
                className={cn(
                  "w-full rounded-md py-2 text-xs font-medium transition-colors",
                  playing
                    ? "border border-primary/40 bg-primary/10 text-primary"
                    : "bg-primary text-primary-foreground hover:opacity-90",
                )}
              >
                {playing ? "Stop Ambient Audio" : "Play Ambient Audio"}
              </button>
            </div>
          ) : (
            <div className="space-y-2.5">
              <div className="flex flex-wrap gap-1.5">
                {SPOTIFY_PRESETS.map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => {
                      setSpotifyInput(preset.url);
                      const next = toSpotifyEmbed(preset.url);
                      if (next) setEmbedUrl(next);
                    }}
                    className="rounded-md border border-border bg-background px-2 py-1 text-[11px] text-muted-foreground hover:border-primary/40 hover:text-foreground"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>

              <div className="flex gap-1.5">
                <input
                  type="url"
                  value={spotifyInput}
                  onChange={(e) => setSpotifyInput(e.target.value)}
                  placeholder="Paste Spotify playlist or track URL..."
                  className="h-8 flex-1 rounded-md border border-border bg-background px-2.5 text-xs outline-none focus:ring-1 focus:ring-ring"
                />
                <button
                  type="button"
                  onClick={() => {
                    const next = toSpotifyEmbed(spotifyInput);
                    if (next) setEmbedUrl(next);
                  }}
                  className="rounded-md bg-primary px-2.5 text-xs font-medium text-primary-foreground"
                >
                  Load
                </button>
              </div>

              {embedUrl && (
                <iframe
                  title="Spotify Focus Player"
                  src={embedUrl}
                  width="100%"
                  height="152"
                  allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
                  loading="lazy"
                  className="rounded-lg border border-border"
                />
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
