import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { Headphones, Music2, Radio, Volume2, VolumeX } from "lucide-react";
import { cn } from "@/lib/utils";

type NoiseKind = "brown" | "pink" | "hum";

const SPOTIFY_PRESETS = [
  { label: "Deep Focus", url: "https://open.spotify.com/playlist/37i9dQZF1DWZeKCadgRdKQ" },
  { label: "Lofi Beats", url: "https://open.spotify.com/playlist/37i9dQZF1DWWQRwui0ExPn" },
  { label: "Classical Study", url: "https://open.spotify.com/playlist/37i9dQZF1DX8NTLI2TtZa6" },
  { label: "Instrumental Study", url: "https://open.spotify.com/playlist/37i9dQZF1DX9sIqqvKsjG8" },
];

function toSpotifyEmbed(raw: string): string | null {
  const match = raw.match(/open\.spotify\.com\/(?:embed\/)?(playlist|album|track|episode)\/([a-zA-Z0-9]+)/);
  if (!match) return null;
  return `https://open.spotify.com/embed/${match[1]}/${match[2]}?utm_source=generator&theme=0`;
}

function FocusAudioPage() {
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

  useEffect(() => {
    if (!playing) {
      stopNoise();
      return;
    }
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

    if (noiseKind === "brown") {
      let lastOut = 0;
      for (let i = 0; i < length; i++) {
        const white = Math.random() * 2 - 1;
        lastOut = (lastOut + 0.02 * white) / 1.02;
        data[i] = lastOut * 3.2;
      }
    } else if (noiseKind === "pink") {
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

    stopNoise();
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;

    const gain = ctx.createGain();
    gain.gain.value = volume;

    source.connect(gain);
    gain.connect(ctx.destination);
    source.start();

    sourceRef.current = source;
    gainRef.current = gain;

    return () => stopNoise();
  }, [playing, noiseKind]);

  useEffect(() => {
    if (gainRef.current) gainRef.current.gain.value = volume;
  }, [volume]);

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-8 md:px-8">
      <div className="space-y-1.5 border-b border-border pb-5">
        <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
          Study Tools · Acoustic Environment
        </p>
        <h1 className="font-serif text-3xl font-medium tracking-tight text-foreground">
          Focus Audio Studio
        </h1>
        <p className="text-sm text-muted-foreground">
          Zero-latency synthesized ambient noise and embedded Spotify study playlists.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="space-y-5 rounded-xl border border-border bg-card p-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Radio className="size-4 text-primary" />
              <h2 className="text-sm font-semibold text-foreground">Ambient Noise Generator</h2>
            </div>
            <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
              {playing ? "Playing" : "Standby"}
            </span>
          </div>

          <div className="grid gap-2.5">
            {([
              ["brown", "Brown Noise", "Deep, warm low-frequency masking for assembly coding"],
              ["pink", "Pink Noise", "Balanced acoustic blanket for reading & past papers"],
              ["hum", "Study Hum", "Soft 110 Hz / 114 Hz calm focus drone"],
            ] as const).map(([key, title, desc]) => (
              <button
                key={key}
                type="button"
                onClick={() => setNoiseKind(key)}
                className={cn(
                  "rounded-lg border p-3.5 text-left transition-colors",
                  noiseKind === key
                    ? "border-primary bg-primary/10"
                    : "border-border bg-background hover:border-primary/40",
                )}
              >
                <p className="text-sm font-medium text-foreground">{title}</p>
                <p className="mt-0.5 text-xs text-muted-foreground">{desc}</p>
              </button>
            ))}
          </div>

          <div className="flex items-center gap-3 rounded-lg border border-border bg-background px-4 py-3">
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
              aria-label="Ambient volume"
              className="w-full accent-primary"
            />
            <span className="w-10 text-right font-mono text-xs tabular-nums text-muted-foreground">
              {Math.round(volume * 100)}%
            </span>
          </div>

          <button
            type="button"
            onClick={() => setPlaying((v) => !v)}
            className={cn(
              "flex w-full items-center justify-center gap-2 rounded-lg py-3 text-sm font-medium transition-colors",
              playing
                ? "border border-primary/40 bg-primary/10 text-primary"
                : "bg-primary text-primary-foreground hover:opacity-90",
            )}
          >
            <Headphones className="size-4" />
            {playing ? "Stop Ambient Audio" : "Play Ambient Audio"}
          </button>
        </div>

        <div className="space-y-4 rounded-xl border border-border bg-card p-6">
          <div className="flex items-center gap-2">
            <Music2 className="size-4 text-primary" />
            <h2 className="text-sm font-semibold text-foreground">Spotify Focus Player</h2>
          </div>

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
                className="rounded-md border border-border bg-background px-2.5 py-1.5 text-xs text-muted-foreground hover:border-primary/40 hover:text-foreground"
              >
                {preset.label}
              </button>
            ))}
          </div>

          <div className="flex gap-2">
            <input
              type="url"
              value={spotifyInput}
              onChange={(e) => setSpotifyInput(e.target.value)}
              placeholder="Paste any Spotify playlist, album, or track URL..."
              className="h-9 flex-1 rounded-md border border-border bg-background px-3 text-xs outline-none focus:ring-1 focus:ring-ring"
            />
            <button
              type="button"
              onClick={() => {
                const next = toSpotifyEmbed(spotifyInput);
                if (next) setEmbedUrl(next);
              }}
              className="rounded-md bg-primary px-3.5 text-xs font-medium text-primary-foreground"
            >
              Load
            </button>
          </div>

          {embedUrl && (
            <iframe
              title="Spotify Focus Player"
              src={embedUrl}
              width="100%"
              height="352"
              allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
              loading="lazy"
              className="rounded-xl border border-border"
            />
          )}
        </div>
      </div>
    </div>
  );
}

export const Route = createFileRoute("/focus-audio")({
  component: FocusAudioPage,
});
