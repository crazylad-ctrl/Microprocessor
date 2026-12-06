import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useMemo, useState, type ChangeEvent, type InputHTMLAttributes } from "react";
import {
  Download,
  ExternalLink,
  FileCode2,
  FileText,
  FolderUp,
  PanelRightOpen,
  Search,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PageHeader, Panel, Tag } from "@/components/LabUi";
import { VideoSidePanel, openVideoSidePanel } from "@/components/VideoSidePanel";
import { HELPING_MATERIALS } from "@/data/helpingMaterials";
import { useMicroLabStore } from "@/store/microlabStore";

export const Route = createFileRoute("/reference")({
  head: () => ({
    meta: [
      { title: "Instruction & Resource Library · MicroLab" },
      {
        name: "description",
        content:
          "Search common Intel 8085 and 8086 instructions, browse hosted ENEX 201 helping materials, import local course files, and explore curated microprocessor learning resources.",
      },
      { property: "og:title", content: "Microprocessor Reference Library" },
      { property: "og:description", content: "Instruction behavior, opcodes, flags and curated learning resources." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Reference,
});

interface LocalCourseFile {
  id: string;
  name: string;
  path: string;
  size: number;
  textPreview?: string | undefined;
}

const INSTRUCTIONS = [
  ["8085", "MOV A, B", "Data transfer", "78H", "1 byte · 4T", "A ← B; no flags affected"],
  ["8085", "MVI A, d8", "Data transfer", "3EH", "2 bytes · 7T", "A ← immediate byte; no flags"],
  ["8085", "LXI H, d16", "Data transfer", "21H", "3 bytes · 10T", "HL ← immediate word, little-endian"],
  ["8085", "LDA addr", "Data transfer", "3AH", "3 bytes · 13T", "A ← memory[addr]; no flags"],
  ["8085", "STA addr", "Data transfer", "32H", "3 bytes · 13T", "memory[addr] ← A; no flags"],
  ["8085", "ADD B", "Arithmetic", "80H", "1 byte · 4T", "A ← A+B; S,Z,AC,P,CY updated"],
  ["8085", "INR A", "Arithmetic", "3CH", "1 byte · 4T", "A ← A+1; CY preserved"],
  ["8085", "DAD D", "Arithmetic", "19H", "1 byte · 10T", "HL ← HL+DE; only CY affected"],
  ["8085", "DAA", "Arithmetic", "27H", "1 byte · 4T", "Decimal adjust after packed-BCD addition"],
  ["8085", "ANA B", "Logical", "A0H", "1 byte · 4T", "A ← A AND B; CY=0, AC=1"],
  ["8085", "XRA A", "Logical", "AFH", "1 byte · 4T", "A=00H; Z=1, P=1, CY=0"],
  ["8085", "CMP M", "Arithmetic", "BEH", "1 byte · 7T", "Compare A with [HL]; result discarded"],
  ["8085", "JNZ addr", "Branching", "C2H", "3 bytes · 10T/7T", "Jump when Z=0"],
  ["8085", "CALL addr", "Stack", "CDH", "3 bytes · 18T", "Push return PC, then jump"],
  ["8085", "RET", "Stack", "C9H", "1 byte · 10T", "Pop return address into PC"],
  ["8085", "IN port", "I/O", "DBH", "2 bytes · 10T", "A ← input port"],
  ["8085", "OUT port", "I/O", "D3H", "2 bytes · 10T", "Output port ← A"],
  ["8085", "HLT", "Machine control", "76H", "1 byte · 7T", "Enter halt state"],
  ["8086", "MOV AX, d16", "Data transfer", "B8H", "3 bytes", "AX ← immediate word; no flags"],
  ["8086", "ADD AX, BX", "Arithmetic", "03H / modrm", "2 bytes", "AX ← AX+BX; status flags updated"],
  ["8086", "INC AX", "Arithmetic", "40H", "1 byte", "AX ← AX+1; CF preserved"],
  ["8086", "LOOP label", "Branching", "E2H", "2 bytes", "CX ← CX−1; jump if CX≠0"],
  ["8086", "INT 21H", "Interrupt", "CDH 21H", "2 bytes", "Invoke DOS service selected by AH"],
  ["8086", "IRET", "Interrupt", "CFH", "1 byte", "Restore IP, CS and FLAGS"],
] as const;

const RESOURCES = [
  ["Sim8085 Documentation", "Online 8085 simulator reference and examples", "https://www.sim8085.com/docs/en/"],
  ["8085 Simulator", "Open-source educational simulator project", "https://8085simulator.github.io/"],
  ["emu8086-web", "Browser-based 8086 emulator reference", "https://emu8086.sergiulefter.com/"],
  ["8086 Online IDE", "Another environment for comparing x86 assembly exercises", "https://vgath-8086.github.io/"],
  ["EasyCPU", "Educational CPU architecture visualization", "https://easycpu.ioblako.com/"],
  ["Micro-EMU", "Open-source microprocessor emulation project", "https://github.com/KailasMahavarkar/micro-emu"],
] as const;

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function Reference() {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("All");
  const [materialQuery, setMaterialQuery] = useState("");
  const [materialFolder, setMaterialFolder] = useState("All");
  const [localFiles, setLocalFiles] = useState<LocalCourseFile[]>([]);
  const { update } = useMicroLabStore();
  const navigate = useNavigate();

  const materialFolders = useMemo(
    () => ["All", ...Array.from(new Set(HELPING_MATERIALS.map((m) => m.folder)))],
    [],
  );

  const filteredMaterials = useMemo(
    () =>
      HELPING_MATERIALS.filter(
        (m) =>
          (materialFolder === "All" || m.folder === materialFolder) &&
          `${m.name} ${m.folder} ${m.ext}`.toLowerCase().includes(materialQuery.toLowerCase()),
      ),
    [materialFolder, materialQuery],
  );

  const rows = INSTRUCTIONS.filter(
    (r) =>
      (category === "All" || r[2] === category) &&
      `${r[0]} ${r[1]} ${r[5]}`.toLowerCase().includes(query.toLowerCase()),
  );

  const handleFolderImport = async (e: ChangeEvent<HTMLInputElement>) => {
    const fileList = e.target.files;
    if (!fileList) return;
    const imported: LocalCourseFile[] = [];
    for (let i = 0; i < fileList.length; i++) {
      const f = fileList[i];
      if (!f) continue;
      let textPreview: string | undefined;
      if (/\.(asm|txt|md|inc|s)$/i.test(f.name) && f.size < 120_000) {
        textPreview = await f.text();
      }
      imported.push({
        id: `${f.name}-${f.size}-${i}`,
        name: f.name,
        path: (f as File & { webkitRelativePath?: string }).webkitRelativePath || f.name,
        size: f.size,
        textPreview,
      });
    }
    setLocalFiles((prev) => [...imported, ...prev]);
  };

  const openInSimulator = (code: string, target: "8085" | "8086") => {
    update((s) =>
      target === "8085" ? { ...s, activeEditor8085: code } : { ...s, activeEditor8086: code },
    );
    void navigate({ to: target === "8085" ? "/simulator-8085" : "/simulator-8086" });
  };

  return (
    <div className="p-4 md:p-6 lg:p-8">
      <PageHeader
        eyebrow="Searchable instruction set & curated resources"
        title="Reference Library"
        description="Inspect instruction encodings, access hosted ENEX 201 helping materials, import your local course folder, and explore curated microprocessor references."
        actions={
          <div className="flex flex-wrap items-center gap-2">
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
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-sm bg-primary px-4 py-2 text-xs font-medium uppercase tracking-[0.14em] text-primary-foreground transition-opacity hover:opacity-90">
              <FolderUp className="size-4" />
              Import Course Folder
              <input
                type="file"
                multiple
                {...({ webkitdirectory: "", directory: "" } as InputHTMLAttributes<HTMLInputElement>)}
                onChange={handleFolderImport}
                className="hidden"
              />
            </label>
          </div>
        }
      />

      {localFiles.length > 0 && (
        <Panel
          title={`My Course Resources (${localFiles.length})`}
          subtitle="Imported locally in your browser — load any .asm or .txt file straight into the 8085 or 8086 simulator"
          action={
            <Button variant="ghost" size="sm" onClick={() => setLocalFiles([])}>
              <Trash2 className="mr-1.5 size-3.5" /> Clear
            </Button>
          }
          className="mb-6"
        >
          <div className="grid gap-3 md:grid-cols-2">
            {localFiles.map((f) => (
              <div
                key={f.id}
                className="flex items-center justify-between gap-3 rounded-md border bg-muted/40 p-3"
              >
                <div className="min-w-0">
                  <p className="flex items-center gap-1.5 truncate text-sm font-medium">
                    <FileCode2 className="size-3.5 shrink-0 text-primary" />
                    {f.name}
                  </p>
                  <p className="truncate font-mono text-[11px] text-muted-foreground">{f.path}</p>
                </div>
                {f.textPreview && (
                  <div className="flex shrink-0 gap-1.5">
                    <Button size="sm" variant="outline" onClick={() => openInSimulator(f.textPreview!, "8085")}>
                      8085
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => openInSimulator(f.textPreview!, "8086")}>
                      8086
                    </Button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </Panel>
      )}

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_420px]">
        <div className="min-w-0 space-y-6">
          <Panel
            title={`All the Helping Materials (${HELPING_MATERIALS.length})`}
            subtitle="Hosted ENEX 201 Microprocessor notes, slides, lab sheets, and reference documents for students"
          >
            <div className="mb-4 flex flex-wrap gap-2">
              <div className="relative min-w-56 flex-1">
                <Search className="absolute left-3 top-2.5 size-4 text-muted-foreground" />
                <Input
                  value={materialQuery}
                  onChange={(e) => setMaterialQuery(e.target.value)}
                  placeholder="Search notes, PDFs, slides, or chapters…"
                  className="pl-9"
                />
              </div>
              {materialFolders.length > 2 && (
                <select
                  value={materialFolder}
                  onChange={(e) => setMaterialFolder(e.target.value)}
                  className="h-9 rounded-md border bg-background px-3 text-xs"
                >
                  {materialFolders.map((folder) => (
                    <option key={folder} value={folder}>
                      {folder}
                    </option>
                  ))}
                </select>
              )}
            </div>

            {filteredMaterials.length === 0 ? (
              <p className="rounded-md border border-dashed p-6 text-center text-xs text-muted-foreground">
                No helping materials match your filter.
              </p>
            ) : (
              <div className="grid gap-3 md:grid-cols-2">
                {filteredMaterials.map((item) => (
                  <div
                    key={item.id}
                    className="flex flex-col justify-between gap-3 rounded-md border bg-muted/30 p-3.5 transition-colors hover:border-primary/40"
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
                    <div className="flex items-center gap-2">
                      <a
                        href={item.url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-md border bg-card px-2.5 py-1.5 text-xs font-medium text-foreground transition-colors hover:border-primary/50 hover:text-primary"
                      >
                        <ExternalLink className="size-3.5" />
                        Open
                      </a>
                      <a
                        href={item.url}
                        download={item.name}
                        className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-md bg-primary px-2.5 py-1.5 text-xs font-medium text-primary-foreground transition-opacity hover:opacity-90"
                      >
                        <Download className="size-3.5" />
                        Download
                      </a>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Panel>

          <Panel
            title="Instruction reference"
            subtitle="Common ENEX 201 instructions · verify exact execution inside the simulators"
          >
            <div className="mb-4 flex flex-wrap gap-2">
              <div className="relative min-w-64 flex-1">
                <Search className="absolute left-3 top-2.5 size-4 text-muted-foreground" />
                <Input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search mnemonic, behavior or opcode…"
                  className="pl-9"
                />
              </div>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="h-9 rounded-md border bg-background px-3 text-xs"
              >
                {[
                  "All",
                  "Data transfer",
                  "Arithmetic",
                  "Logical",
                  "Branching",
                  "Stack",
                  "I/O",
                  "Machine control",
                  "Interrupt",
                ].map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b text-muted-foreground">
                    <th className="p-3">CPU</th>
                    <th className="p-3">Syntax</th>
                    <th className="p-3">Category</th>
                    <th className="p-3">Opcode</th>
                    <th className="p-3">Length / timing</th>
                    <th className="p-3">Behavior & flags</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={`${r[0]}${r[1]}`} className="border-b">
                      <td className="p-3">
                        <Tag tone="cyan">{r[0]}</Tag>
                      </td>
                      <td className="p-3 font-mono text-primary">{r[1]}</td>
                      <td className="p-3">{r[2]}</td>
                      <td className="p-3 font-mono">{r[3]}</td>
                      <td className="p-3">{r[4]}</td>
                      <td className="p-3 text-muted-foreground">{r[5]}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Panel>

          <Panel
            title="External learning resources"
            subtitle="Independent resources; no affiliation or endorsement is implied"
          >
            <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
              {RESOURCES.map((r) => (
                <a
                  key={r[0]}
                  href={r[2]}
                  target="_blank"
                  rel="noreferrer"
                  className="rounded-md border p-4 transition-colors hover:border-primary/50"
                >
                  <ExternalLink className="mb-3 size-4 text-primary" />
                  <p className="text-sm font-medium">{r[0]}</p>
                  <p className="mt-2 text-xs leading-5 text-muted-foreground">{r[1]}</p>
                </a>
              ))}
            </div>
          </Panel>
        </div>

        <div className="xl:sticky xl:top-20">
          <VideoSidePanel embedded />
        </div>
      </div>
    </div>
  );
}
