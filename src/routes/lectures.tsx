import { createFileRoute } from "@tanstack/react-router";
import { PanelRightOpen } from "lucide-react";
import { VideoSidePanel } from "@/components/VideoSidePanel";

function LecturesPage() {
  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-8 md:px-8">
      <div className="space-y-1.5 border-b border-border pb-5">
        <p className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
          <PanelRightOpen className="size-3.5 text-primary" />
          Study Tools · ENEX 201 Video Archive
        </p>
        <h1 className="font-serif text-3xl font-medium tracking-tight text-foreground">
          Video Lectures Theater
        </h1>
        <p className="text-sm text-muted-foreground">
          Full-screen 8085 and 8086 lecture playlists aligned with the IOE ENEX 201 syllabus.
        </p>
      </div>

      <div className="overflow-hidden rounded-xl border border-border bg-card">
        <VideoSidePanel embedded className="min-h-[680px] w-full" />
      </div>
    </div>
  );
}

export const Route = createFileRoute("/lectures")({
  component: LecturesPage,
});
