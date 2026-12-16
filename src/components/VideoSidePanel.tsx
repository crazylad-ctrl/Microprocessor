import { useCallback, useEffect, useState, type PointerEvent as ReactPointerEvent } from "react";
import { Link } from "@tanstack/react-router";
import {
  BrainCircuit,
  Cpu,
  ExternalLink,
  GripVertical,
  PanelRightClose,
  PanelRightOpen,
  Play,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export type PlaylistKey = "8085" | "8086";

interface PlaylistMeta {
  key: PlaylistKey;
  label: string;
  shortLabel: string;
  summary: string;
  listId: string;
  url: string;
  simulatorTo: "/simulator-8085" | "/simulator-8086";
}

export const ENEX_PLAYLISTS: Record<PlaylistKey, PlaylistMeta> = {
  "8085": {
    key: "8085",
    label: "Intel 8085",
    shortLabel: "8085",
    summary: "Chapter 2 • 12 Hours • 15 Marks",
    listId: "PLfzBO7vcQZ1IMDUDXph5wB9csF-yYD4GC",
    url: "https://www.youtube.com/playlist?list=PLfzBO7vcQZ1IMDUDXph5wB9csF-yYD4GC",
    simulatorTo: "/simulator-8085",
  },
  "8086": {
    key: "8086",
    label: "Intel 8086",
    shortLabel: "8086",
    summary: "Chapter 3 • 14 Hours • 18 Marks",
    listId: "PLfzBO7vcQZ1Kyq7RNPJM5NUP-PWwRVZOX",
    url: "https://www.youtube.com/playlist?list=PLfzBO7vcQZ1Kyq7RNPJM5NUP-PWwRVZOX",
    simulatorTo: "/simulator-8086",
  },
};

const PLAYLIST_LIST: PlaylistMeta[] = [ENEX_PLAYLISTS["8085"], ENEX_PLAYLISTS["8086"]];
const PANEL_EVENT = "microlab:video-side-panel";
const MIN_WIDTH = 340;
const MAX_WIDTH = 760;
const DEFAULT_WIDTH = 440;

interface VideoSidePanelEventDetail {
  action: "open" | "toggle" | "close";
  playlist?: PlaylistKey | undefined;
}

export function openVideoSidePanel(playlist?: PlaylistKey) {
  if (typeof window === "undefined") return;
  window.dispatchEvent(
    new CustomEvent<VideoSidePanelEventDetail>(PANEL_EVENT, {
      detail: { action: "open", playlist },
    }),
  );
}

export function toggleVideoSidePanel(playlist?: PlaylistKey) {
  if (typeof window === "undefined") return;
  window.dispatchEvent(
    new CustomEvent<VideoSidePanelEventDetail>(PANEL_EVENT, {
      detail: { action: "toggle", playlist },
    }),
  );
}

export function VideoSidePanelTrigger({
  className,
  variant = "header",
  collapsed = false,
}: {
  className?: string;
  variant?: "header" | "sidebar";
  collapsed?: boolean;
}) {
  if (variant === "sidebar") {
    return (
      <button
        type="button"
        onClick={() => toggleVideoSidePanel()}
        title={collapsed ? "Lectures" : undefined}
        aria-label="Toggle ENEX 201 lecture video side panel"
        className={cn(
          "mb-0.5 flex h-9 w-full items-center gap-3 rounded-md px-3 text-[13px] text-muted-foreground transition-colors hover:bg-sidebar-accent/70 hover:text-sidebar-foreground",
          collapsed && "justify-center px-0",
          className,
        )}
      >
        <PanelRightOpen className="size-4 shrink-0" />
        {!collapsed && <span className="truncate">Lectures</span>}
      </button>
    );
  }
  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      onClick={() => toggleVideoSidePanel()}
      className={cn("h-9 gap-2 bg-card px-3 text-xs font-medium", className)}
      aria-label="Toggle ENEX 201 lecture video side panel"
    >
      <PanelRightOpen className="size-4 text-primary" />
      <span className="hidden sm:inline">Lectures</span>
    </Button>
  );
}

interface VideoSidePanelProps {
  embedded?: boolean;
  initialPlaylist?: PlaylistKey;
  className?: string;
}

export function VideoSidePanel({
  embedded = false,
  initialPlaylist = "8085",
  className,
}: VideoSidePanelProps) {
  const [open, setOpen] = useState(false);
  const [activeKey, setActiveKey] = useState<PlaylistKey>(initialPlaylist);
  const [width, setWidth] = useState(DEFAULT_WIDTH);
  const [resizing, setResizing] = useState(false);

  const active = ENEX_PLAYLISTS[activeKey];

  useEffect(() => {
    if (embedded) return;

    const handlePanelEvent = (event: Event) => {
      const detail = (event as CustomEvent<VideoSidePanelEventDetail>).detail;
      if (!detail) return;
      if (detail.playlist) setActiveKey(detail.playlist);
      if (detail.action === "open") setOpen(true);
      else if (detail.action === "close") setOpen(false);
      else if (detail.action === "toggle") setOpen((prev) => !prev);
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };

    window.addEventListener(PANEL_EVENT, handlePanelEvent);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener(PANEL_EVENT, handlePanelEvent);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [embedded]);

  const startResize = useCallback(
    (event: ReactPointerEvent<HTMLDivElement>) => {
      if (embedded) return;
      event.preventDefault();
      const startX = event.clientX;
      const startWidth = width;
      setResizing(true);

      const onMove = (moveEvent: PointerEvent) => {
        const delta = startX - moveEvent.clientX;
        const maxAllowed = Math.min(MAX_WIDTH, window.innerWidth - 32);
        const nextWidth = Math.max(MIN_WIDTH, Math.min(maxAllowed, startWidth + delta));
        setWidth(nextWidth);
      };

      const onUp = () => {
        setResizing(false);
        window.removeEventListener("pointermove", onMove);
        window.removeEventListener("pointerup", onUp);
      };

      window.addEventListener("pointermove", onMove);
      window.addEventListener("pointerup", onUp);
    },
    [embedded, width],
  );

  const panelBody = (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between gap-2 border-b px-4 py-3">
        <div className="min-w-0">
          <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
            ENEX 201 Video Lectures
          </p>
          <h3 className="truncate text-sm font-semibold tracking-tight">{active.label} Playlist</h3>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          {embedded ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => openVideoSidePanel(activeKey)}
              className="h-8 gap-1.5 text-xs"
            >
              <PanelRightOpen className="size-3.5" />
              Float
            </Button>
          ) : (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => setOpen(false)}
              className="size-8"
              aria-label="Close lecture video side panel"
            >
              <X className="size-4" />
            </Button>
          )}
        </div>
      </div>

      <div className="flex-1 space-y-4 overflow-y-auto p-4">
        <div className="grid grid-cols-2 gap-1.5 rounded-md border bg-muted/40 p-1" role="tablist">
          {PLAYLIST_LIST.map((playlist) => {
            const selected = playlist.key === activeKey;
            return (
              <button
                key={playlist.key}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => setActiveKey(playlist.key)}
                className={cn(
                  "flex items-center justify-center gap-1.5 rounded-sm px-3 py-1.5 text-xs font-medium transition-colors",
                  selected
                    ? "bg-primary text-primary-foreground shadow-sm"
                    : "text-muted-foreground hover:bg-accent hover:text-foreground",
                )}
              >
                <Play className="size-3" />
                {playlist.label}
              </button>
            );
          })}
        </div>

        <div className="overflow-hidden rounded-md border bg-black">
          <div className="relative aspect-video w-full">
            <iframe
              key={active.listId}
              src={`https://www.youtube.com/embed/videoseries?list=${active.listId}`}
              title={`${active.label} ENEX 201 Lecture Playlist`}
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
              allowFullScreen
              className={cn("h-full w-full border-0", resizing && "pointer-events-none")}
            />
          </div>
        </div>

        <div className="rounded-md border bg-muted/30 p-3">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-medium text-foreground">{active.label} Course Syllabus</p>
              <p className="mt-1 font-mono text-[11px] text-primary">{active.summary}</p>
            </div>
            <a
              href={active.url}
              target="_blank"
              rel="noreferrer"
              className="inline-flex shrink-0 items-center gap-1.5 rounded-md border bg-card px-2.5 py-1.5 text-[11px] font-medium text-foreground transition-colors hover:border-primary/50 hover:text-primary"
            >
              YouTube
              <ExternalLink className="size-3" />
            </a>
          </div>
        </div>

        <div className="space-y-2">
          <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
            Open Simulator Alongside Lectures
          </p>
          <div className="grid grid-cols-2 gap-2">
            <Link
              to="/simulator-8085"
              className={cn(
                "flex items-center justify-center gap-2 rounded-md border px-3 py-2 text-xs font-medium transition-colors",
                activeKey === "8085"
                  ? "border-primary/60 bg-primary/10 text-primary"
                  : "bg-card text-muted-foreground hover:border-primary/40 hover:text-foreground",
              )}
            >
              <Cpu className="size-3.5" />
              8085 Simulator
            </Link>
            <Link
              to="/simulator-8086"
              className={cn(
                "flex items-center justify-center gap-2 rounded-md border px-3 py-2 text-xs font-medium transition-colors",
                activeKey === "8086"
                  ? "border-primary/60 bg-primary/10 text-primary"
                  : "bg-card text-muted-foreground hover:border-primary/40 hover:text-foreground",
              )}
            >
              <BrainCircuit className="size-3.5" />
              8086 Simulator
            </Link>
          </div>
        </div>
      </div>

      {!embedded && (
        <div className="flex items-center justify-between border-t px-4 py-2 font-mono text-[10px] text-muted-foreground">
          <span>Drag left edge to resize ({Math.round(width)}px)</span>
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="inline-flex items-center gap-1 hover:text-foreground"
          >
            <PanelRightClose className="size-3.5" />
            Hide
          </button>
        </div>
      )}
    </div>
  );

  if (embedded) {
    return (
      <section className={cn("overflow-hidden rounded-lg border bg-card", className)}>
        {panelBody}
      </section>
    );
  }

  if (!open) return null;

  return (
    <aside
      style={{ width: `${width}px`, maxWidth: "calc(100vw - 16px)" }}
      className={cn(
        "fixed inset-y-0 right-0 max-w-[100vw] z-50 flex border-l bg-background/95 shadow-2xl backdrop-blur-xl",
        className,
      )}
      aria-label="ENEX 201 Lecture Video Side Panel"
    >
      <div
        role="separator"
        aria-orientation="vertical"
        aria-label="Resize video side panel"
        onPointerDown={startResize}
        className={cn(
          "group flex w-2.5 shrink-0 cursor-ew-resize items-center justify-center border-r bg-muted/40 transition-colors hover:bg-primary/15",
          resizing && "bg-primary/25",
        )}
      >
        <GripVertical className="size-3 text-muted-foreground group-hover:text-primary" />
      </div>
      <div className="min-w-0 flex-1">{panelBody}</div>
    </aside>
  );
}
