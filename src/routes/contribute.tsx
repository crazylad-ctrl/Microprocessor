import { createFileRoute } from "@tanstack/react-router";
import {
  useEffect,
  useMemo,
  useState,
  type ChangeEvent,
  type FormEvent,
  type InputHTMLAttributes,
} from "react";
import {
  ExternalLink,
  FileText,
  FolderUp,
  Plus,
  Search,
  Send,
  Trash2,
  User,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PageHeader, Panel, Tag } from "@/components/LabUi";
import {
  CONTRIBUTED_RESOURCES,
  type ContributionCategory,
  type ContributedResource,
} from "@/data/contributedResources";

export const Route = createFileRoute("/contribute")({
  head: () => ({
    meta: [
      { title: "Contribute Resources · MicroLab" },
      {
        name: "description",
        content:
          "Share ENEX 201 Microprocessor notes, lab sheets, assembly code folders, and study links with fellow IOE students.",
      },
    ],
  }),
  component: ContributeResourcesPage,
});

const CATEGORIES: ContributionCategory[] = [
  "Notes",
  "Lab Sheets",
  "8085/8086 Code",
  "Past Papers",
  "Video / Playlist",
];

const LOCAL_STORAGE_KEY = "microlab:student-contributions";
const GITHUB_REPO = "https://github.com/crazylad-ctrl/Microprocessor";

function ContributeResourcesPage() {
  const [localItems, setLocalItems] = useState<ContributedResource[]>([]);
  const [query, setQuery] = useState("");
  const [filterCategory, setFilterCategory] = useState<string>("All");

  const [contributor, setContributor] = useState("");
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<ContributionCategory>("Notes");
  const [url, setUrl] = useState("");
  const [description, setDescription] = useState("");
  const [pickedFileNames, setPickedFileNames] = useState<string[]>([]);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      const raw = window.localStorage.getItem(LOCAL_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as ContributedResource[];
        if (Array.isArray(parsed)) setLocalItems(parsed);
      }
    } catch {
      // ignore malformed local storage
    }
  }, []);

  const persistLocal = (next: ContributedResource[]) => {
    setLocalItems(next);
    if (typeof window !== "undefined") {
      window.localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(next));
    }
  };

  const allItems = useMemo(
    () => [...localItems, ...CONTRIBUTED_RESOURCES],
    [localItems],
  );

  const filtered = useMemo(
    () =>
      allItems.filter(
        (item) =>
          (filterCategory === "All" || item.category === filterCategory) &&
          `${item.title} ${item.contributor} ${item.description} ${item.category}`
            .toLowerCase()
            .includes(query.toLowerCase()),
      ),
    [allItems, filterCategory, query],
  );

  const handleFolderPick = (e: ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    const names: string[] = [];
    for (let i = 0; i < files.length; i++) {
      const f = files[i];
      if (!f || f.name.startsWith(".")) continue;
      const rel = (f as File & { webkitRelativePath?: string }).webkitRelativePath || f.name;
      names.push(rel);
    }
    setPickedFileNames(names);
    if (!title && names[0]) {
      const folderPart = names[0].includes("/") ? names[0].split("/")[0] : names[0];
      if (folderPart) setTitle(folderPart);
    }
  };

  const buildEntry = (): ContributedResource => {
    const cleanUrl = url.trim();
    const isFolder =
      pickedFileNames.length > 1 ||
      cleanUrl.includes("/folders/") ||
      cleanUrl.includes("/tree/");
    return {
      id: `contrib-${Date.now()}`,
      title: title.trim() || "Untitled ENEX 201 Resource",
      contributor: contributor.trim() || "IOE Student",
      category,
      description:
        description.trim() ||
        (pickedFileNames.length > 0
          ? `Includes ${pickedFileNames.length} file(s): ${pickedFileNames.slice(0, 4).join(", ")}${
              pickedFileNames.length > 4 ? "…" : ""
            }`
          : "Student-contributed ENEX 201 study resource."),
      url: cleanUrl || `${GITHUB_REPO}/issues`,
      kind: isFolder ? "folder" : cleanUrl ? "link" : "file",
      addedAt: new Date().toISOString().slice(0, 10),
      localOnly: true,
    };
  };

  const handleSaveLocal = (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim() && pickedFileNames.length === 0) {
      setStatusMessage("Please add a resource title or select a folder/file first.");
      return;
    }
    const entry = buildEntry();
    persistLocal([entry, ...localItems]);
    setStatusMessage("Added to your local list. Click 'Submit for Everyone' to publish it for all students.");
  };

  const handleSubmitPublic = () => {
    if (!title.trim() && pickedFileNames.length === 0) {
      setStatusMessage("Please fill in a title and shareable link (or select a folder) first.");
      return;
    }
    const entry = buildEntry();
    const { localOnly: _ignored, ...publicEntry } = entry;
    void _ignored;

    const issueTitle = `[Resource] ${entry.title} (${entry.category})`;
    const fileListNote =
      pickedFileNames.length > 0
        ? `\n\n### Files Selected (${pickedFileNames.length})\n${pickedFileNames
            .slice(0, 20)
            .map((n) => `- \`${n}\``)
            .join("\n")}\n*(Drag and drop your PDFs/zip directly into this GitHub issue box if you don't have a Drive link.)*`
        : "";

    const issueBody = `### Student Resource Submission\n- **Contributor:** ${entry.contributor}\n- **Category:** ${entry.category}\n- **Link:** ${url.trim() || "(Attach file below)"}\n- **Notes:** ${entry.description}${fileListNote}\n\n### Ready-to-add entry for \`src/data/contributedResources.ts\`\n\`\`\`json\n${JSON.stringify(publicEntry, null, 2)}\n\`\`\``;

    const issueUrl = `${GITHUB_REPO}/issues/new?title=${encodeURIComponent(
      issueTitle,
    )}&body=${encodeURIComponent(issueBody)}`;

    if (typeof window !== "undefined") {
      window.open(issueUrl, "_blank", "noopener,noreferrer");
    }
    setStatusMessage("Opened a pre-filled GitHub submission page—click 'Submit new issue' to publish it for review!");
  };

  const removeLocalItem = (id: string) => {
    persistLocal(localItems.filter((item) => item.id !== id));
  };

  return (
    <div className="p-4 md:p-6 lg:p-8">
      <PageHeader
        eyebrow="Community Study Hub · ENEX 201"
        title="Contribute Resources"
        description="Share your notes, lab sheets, 8085/8086 assembly folders, or Drive links so every IOE student can access them in one place."
      />

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,430px)_minmax(0,1fr)]">
        <Panel
          title="Share a Folder or File"
          subtitle="Paste a Google Drive / GitHub / PDF link or pick a local folder to prepare a submission"
          className="xl:sticky xl:top-20"
        >
          <form onSubmit={handleSaveLocal} className="space-y-3.5">
            <div className="space-y-1.5">
              <label className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
                Your Name / Batch
              </label>
              <Input
                value={contributor}
                onChange={(e) => setContributor(e.target.value)}
                placeholder="e.g. Aarav · BCT 081"
              />
            </div>

            <div className="space-y-1.5">
              <label className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
                Resource or Folder Title
              </label>
              <Input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Chapter 4 Timing Diagrams & 8255 Notes"
              />
            </div>

            <div className="space-y-1.5">
              <label className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
                Category
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as ContributionCategory)}
                className="h-9 w-full rounded-md border bg-background px-3 text-xs"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
                Shareable Folder or File Link (Google Drive, GitHub, YouTube)
              </label>
              <Input
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder="https://drive.google.com/drive/folders/…"
              />
            </div>

            <div className="space-y-1.5">
              <label className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
                Or Pick a Local Folder / Files (Optional)
              </label>
              <label className="flex cursor-pointer items-center justify-center gap-2 rounded-md border border-dashed bg-muted/30 px-3 py-3 text-xs font-medium text-muted-foreground transition-colors hover:border-primary/50 hover:text-foreground">
                <FolderUp className="size-4 text-primary" />
                {pickedFileNames.length > 0
                  ? `${pickedFileNames.length} file(s) selected`
                  : "Choose a local folder to include its file list"}
                <input
                  type="file"
                  multiple
                  {...({ webkitdirectory: "", directory: "" } as InputHTMLAttributes<HTMLInputElement>)}
                  onChange={handleFolderPick}
                  className="hidden"
                />
              </label>
            </div>

            <div className="space-y-1.5">
              <label className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
                Short Description
              </label>
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows={3}
                placeholder="What's inside? Which chapter or exam does it help with?"
                className="w-full rounded-md border bg-background px-3 py-2 text-xs outline-none focus:ring-1 focus:ring-ring"
              />
            </div>

            {statusMessage && (
              <p className="rounded-md border bg-primary/10 px-3 py-2 text-xs text-primary">
                {statusMessage}
              </p>
            )}

            <div className="flex flex-col gap-2 pt-1 sm:flex-row">
              <Button
                type="button"
                onClick={handleSubmitPublic}
                className="flex-1 gap-2 text-xs"
              >
                <Send className="size-3.5" />
                Submit for Everyone
              </Button>
              <Button type="submit" variant="outline" className="gap-2 text-xs">
                <Plus className="size-3.5" />
                Preview Locally
              </Button>
            </div>
          </form>
        </Panel>

        <Panel
          title={`Contributed Resources (${filtered.length})`}
          subtitle="Verified student folders, notes, lab sheets, and code packs hosted for everyone"
        >
          <div className="mb-4 flex flex-wrap gap-2">
            <div className="relative min-w-52 flex-1">
              <Search className="absolute left-3 top-2.5 size-4 text-muted-foreground" />
              <Input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search contributed notes, folders, or authors…"
                className="pl-9"
              />
            </div>
            <select
              value={filterCategory}
              onChange={(e) => setFilterCategory(e.target.value)}
              className="h-9 rounded-md border bg-background px-3 text-xs"
            >
              <option value="All">All Categories</option>
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          {filtered.length === 0 ? (
            <p className="rounded-md border border-dashed p-6 text-center text-xs text-muted-foreground">
              No contributed resources match your filter yet.
            </p>
          ) : (
            <div className="grid gap-3 md:grid-cols-2">
              {filtered.map((item) => (
                <div
                  key={item.id}
                  className="flex flex-col justify-between gap-3 rounded-md border bg-muted/30 p-4 transition-colors hover:border-primary/40"
                >
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-start gap-2 min-w-0">
                        <FileText className="mt-0.5 size-4 shrink-0 text-primary" />
                        <p className="text-sm font-medium leading-snug">{item.title}</p>
                      </div>
                      {item.localOnly && (
                        <button
                          type="button"
                          onClick={() => removeLocalItem(item.id)}
                          className="text-muted-foreground hover:text-destructive"
                          aria-label="Remove local preview item"
                        >
                          <Trash2 className="size-3.5" />
                        </button>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 font-mono text-[10px] text-muted-foreground">
                      <Tag tone={item.localOnly ? "amber" : "cyan"}>{item.category}</Tag>
                      <span className="inline-flex items-center gap-1">
                        <User className="size-3" />
                        {item.contributor}
                      </span>
                      <span>· {item.addedAt}</span>
                      {item.localOnly && <Tag tone="amber">Local Preview</Tag>}
                    </div>

                    <p className="text-xs leading-relaxed text-muted-foreground">
                      {item.description}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 pt-1">
                    <a
                      href={item.url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex h-8 flex-1 items-center justify-center gap-1.5 rounded-md border bg-card px-3 text-xs font-medium text-foreground transition-colors hover:border-primary/50 hover:text-primary"
                    >
                      <ExternalLink className="size-3.5" />
                      Open Resource
                    </a>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Panel>
      </div>
    </div>
  );
}
