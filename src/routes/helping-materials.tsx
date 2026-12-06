import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import {
  Download,
  ExternalLink,
  Eye,
  FileText,
  PanelRightOpen,
  Search,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PageHeader, Panel, Tag } from "@/components/LabUi";
import { openVideoSidePanel } from "@/components/VideoSidePanel";
import { HELPING_MATERIALS, type HelpingMaterialItem } from "@/data/helpingMaterials";

export const Route = createFileRoute("/helping-materials")({
  head: () => ({
    meta: [
      { title: "All the Helping Materials · MicroLab" },
      {
        name: "description",
        content:
          "Hosted ENEX 201 Microprocessor notes, slides, lab sheets, and study materials for students.",
      },
    ],
  }),
  component: HelpingMaterialsPage,
});

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function isPreviewable(ext: string): boolean {
  return ["PDF", "PNG", "JPG", "JPEG", "WEBP", "GIF", "SVG", "TXT", "MD", "MP4", "WEBM", "MOV"].includes(ext.toUpperCase());
}

function HelpingMaterialsPage() {
  const [query, setQuery] = useState("");
  const [folder, setFolder] = useState("All");
  const [previewItem, setPreviewItem] = useState<HelpingMaterialItem | null>(
    () => HELPING_MATERIALS.find((item) => isPreviewable(item.ext)) ?? null,
  );

  const folders = useMemo(
    () => ["All", ...Array.from(new Set(HELPING_MATERIALS.map((m) => m.folder)))],
    [],
  );

  const filtered = useMemo(
    () =>
      HELPING_MATERIALS.filter(
        (m) =>
          (folder === "All" || m.folder === folder) &&
          `${m.name} ${m.folder} ${m.ext}`.toLowerCase().includes(query.toLowerCase()),
      ),
    [folder, query],
  );

  return (
    <div className="p-4 md:p-6 lg:p-8">
      <PageHeader
        eyebrow="ENEX 201 · Student Study Hub"
        title="All the Helping Materials"
        description="Browse, preview, and download all hosted Microprocessor notes, lab sheets, and reference documents."
        actions={
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => openVideoSidePanel()}
            className="gap-2"
          >
            <PanelRightOpen className="size-4" />
            Dock Video Side Panel
          </Button>
        }
      />

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
        <Panel
          title={`Course Files (${filtered.length} of ${HELPING_MATERIALS.length})`}
          subtitle="Hosted directly in MicroLab — click Preview to read inline, Open in a new tab, or Download"
        >
          <div className="mb-4 flex flex-wrap gap-2">
            <div className="relative min-w-52 flex-1">
              <Search className="absolute left-3 top-2.5 size-4 text-muted-foreground" />
              <Input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search notes, PDFs, slides, or chapters…"
                className="pl-9"
              />
            </div>
            {folders.length > 2 && (
              <select
                value={folder}
                onChange={(e) => setFolder(e.target.value)}
                className="h-9 rounded-md border bg-background px-3 text-xs"
              >
                {folders.map((f) => (
                  <option key={f} value={f}>
                    {f}
                  </option>
                ))}
              </select>
            )}
          </div>

          {filtered.length === 0 ? (
            <p className="rounded-md border border-dashed p-6 text-center text-xs text-muted-foreground">
              No helping materials match your search.
            </p>
          ) : (
            <div className="space-y-3">
              {filtered.map((item) => {
                const active = previewItem?.id === item.id;
                const canPreview = isPreviewable(item.ext);
                return (
                  <div
                    key={item.id}
                    className={`rounded-md border p-3.5 transition-colors ${
                      active
                        ? "border-primary bg-primary/5"
                        : "bg-muted/30 hover:border-primary/40"
                    }`}
                  >
                    <div className="flex items-start gap-2.5">
                      <FileText className="mt-0.5 size-4 shrink-0 text-primary" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium" title={item.name}>
                          {item.name}
                        </p>
                        <div className="mt-1 flex flex-wrap items-center gap-2 font-mono text-[10px] text-muted-foreground">
                          <Tag tone="cyan">{item.ext}</Tag>
                          <span className="truncate">{item.folder}</span>
                          <span>· {formatBytes(item.size)}</span>
                        </div>
                      </div>
                    </div>

                    <div className="mt-3 flex flex-wrap items-center gap-2">
                      {canPreview && (
                        <Button
                          type="button"
                          size="sm"
                          variant={active ? "default" : "outline"}
                          onClick={() => setPreviewItem(item)}
                          className="h-8 gap-1.5 text-xs"
                        >
                          <Eye className="size-3.5" />
                          Preview
                        </Button>
                      )}
                      <a
                        href={item.url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex h-8 items-center justify-center gap-1.5 rounded-md border bg-card px-3 text-xs font-medium text-foreground transition-colors hover:border-primary/50 hover:text-primary"
                      >
                        <ExternalLink className="size-3.5" />
                        Open
                      </a>
                      <a
                        href={item.url}
                        download={item.name}
                        className="inline-flex h-8 items-center justify-center gap-1.5 rounded-md bg-primary px-3 text-xs font-medium text-primary-foreground transition-opacity hover:opacity-90"
                      >
                        <Download className="size-3.5" />
                        Download
                      </a>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Panel>

        <Panel
          title={previewItem ? previewItem.name : "Document Preview"}
          subtitle={
            previewItem
              ? `${previewItem.ext} · ${formatBytes(previewItem.size)} · ${previewItem.folder}`
              : "Select a PDF, text file, or image on the left to read it here"
          }
          action={
            previewItem && (
              <div className="flex items-center gap-1.5">
                <a
                  href={previewItem.url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex h-8 items-center gap-1 rounded-md border bg-card px-2.5 text-xs font-medium hover:border-primary/50 hover:text-primary"
                >
                  <ExternalLink className="size-3.5" />
                  Full Tab
                </a>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="size-8"
                  onClick={() => setPreviewItem(null)}
                  aria-label="Close document preview"
                >
                  <X className="size-4" />
                </Button>
              </div>
            )
          }
          className="xl:sticky xl:top-20"
        >
          {!previewItem ? (
            <div className="flex h-[520px] items-center justify-center rounded-md border border-dashed text-xs text-muted-foreground">
              Click Preview on any supported file to view it right here.
            </div>
          ) : ["PNG", "JPG", "JPEG", "WEBP", "GIF", "SVG"].includes(previewItem.ext.toUpperCase()) ? (
            <div className="overflow-hidden rounded-md border bg-muted/20 p-2">
              <img
                src={previewItem.url}
                alt={previewItem.name}
                className="max-h-[680px] w-full object-contain"
              />
            </div>
          ) : ["MP4", "WEBM", "MOV"].includes(previewItem.ext.toUpperCase()) ? (
            <video
              key={previewItem.id}
              src={previewItem.url}
              controls
              className="max-h-[680px] w-full rounded-md border bg-black"
            />
          ) : (
            <iframe
              key={previewItem.id}
              src={previewItem.url}
              title={previewItem.name}
              className="h-[680px] w-full rounded-md border bg-background"
            />
          )}
        </Panel>
      </div>
    </div>
  );
}
