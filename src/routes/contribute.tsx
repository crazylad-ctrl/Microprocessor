import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useState, type ChangeEvent, type FormEvent } from "react";
import {
  Download,
  ExternalLink,
  FileText,
  Loader2,
  RefreshCw,
  Search,
  Send,
  Upload,
  User,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PageHeader, Panel, Tag } from "@/components/LabUi";
import {
  CONTRIBUTED_RESOURCES,
  type ContributionCategory,
  type ContributedResource,
} from "@/data/contributedResources";
import { isSupabaseConfigured, supabase } from "@/lib/supabase";

export const Route = createFileRoute("/contribute")({
  head: () => ({
    meta: [
      { title: "Contribute Resources · MicroLab" },
      {
        name: "description",
        content:
          "Share ENEX 201 Microprocessor notes, lab sheets, assembly files, and study links with fellow IOE students.",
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

const MAX_FILE_BYTES = 25 * 1024 * 1024; // 25 MB

interface SupabaseRow {
  id: string;
  title: string;
  contributor: string;
  category: ContributionCategory;
  description: string;
  url: string;
  kind: "folder" | "file" | "link";
  file_name: string | null;
  created_at: string;
}

function ContributeResourcesPage() {
  const [remoteItems, setRemoteItems] = useState<ContributedResource[]>([]);
  const [loadingList, setLoadingList] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [query, setQuery] = useState("");
  const [filterCategory, setFilterCategory] = useState<string>("All");

  const [contributor, setContributor] = useState("");
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<ContributionCategory>("Notes");
  const [url, setUrl] = useState("");
  const [description, setDescription] = useState("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);

  const fetchResources = useCallback(async () => {
    setLoadingList(true);
    const { data, error } = await supabase
      .from("contributed_resources")
      .select("id, title, contributor, category, description, url, kind, file_name, created_at")
      .order("created_at", { ascending: false })
      .limit(100);
    setLoadingList(false);

    if (error) {
      toast.error(`Could not load community resources: ${error.message}`);
      return;
    }

    const mapped: ContributedResource[] = ((data ?? []) as SupabaseRow[]).map((row) => ({
      id: row.id,
      title: row.title,
      contributor: row.contributor,
      category: row.category,
      description: row.description,
      url: row.url,
      kind: row.kind,
      fileName: row.file_name ?? undefined,
      addedAt: row.created_at.slice(0, 10),
    }));
    setRemoteItems(mapped);
  }, []);

  useEffect(() => {
    void fetchResources();
  }, [fetchResources]);

  const allItems = useMemo(
    () => [...remoteItems, ...CONTRIBUTED_RESOURCES],
    [remoteItems],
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

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] ?? null;
    if (!file) {
      setSelectedFile(null);
      return;
    }
    if (file.size > MAX_FILE_BYTES) {
      toast.error("File must be under 25 MB. For larger folders, paste a Google Drive link instead.");
      e.target.value = "";
      return;
    }
    setSelectedFile(file);
    if (!title.trim()) {
      setTitle(file.name.replace(/\.[^.]+$/, ""));
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const cleanName = contributor.trim() || "IOE Student";
    const cleanTitle = title.trim();
    const cleanUrl = url.trim();

    if (cleanTitle.length < 2) {
      toast.error("Please enter a resource title.");
      return;
    }
    if (!selectedFile && !/^https?:\/\//i.test(cleanUrl)) {
      toast.error("Paste a valid https:// link or upload a file (up to 25 MB).");
      return;
    }

    setSubmitting(true);
    try {
      let finalUrl = cleanUrl;
      let finalKind: "folder" | "file" | "link" =
        cleanUrl.includes("/folders/") || cleanUrl.includes("/tree/") ? "folder" : "link";
      let uploadedFileName: string | null = null;

      if (selectedFile) {
        const safeName = selectedFile.name.replace(/[^A-Za-z0-9._-]/g, "_");
        const storagePath = `${Date.now()}-${safeName}`;
        const { error: uploadErr } = await supabase.storage
          .from("student-resources")
          .upload(storagePath, selectedFile, { upsert: false });

        if (uploadErr) {
          throw new Error(`Upload failed: ${uploadErr.message}`);
        }

        const { data: pub } = supabase.storage
          .from("student-resources")
          .getPublicUrl(storagePath);

        finalUrl = pub.publicUrl;
        finalKind = "file";
        uploadedFileName = selectedFile.name;
      }

      const { data: inserted, error: insertErr } = await supabase
        .from("contributed_resources")
        .insert({
          title: cleanTitle,
          contributor: cleanName,
          category,
          description: description.trim() || "Student-contributed ENEX 201 resource.",
          url: finalUrl,
          kind: finalKind,
          file_name: uploadedFileName,
        })
        .select("id, title, contributor, category, description, url, kind, file_name, created_at")
        .single();

      if (insertErr) {
        throw new Error(insertErr.message);
      }

      const row = inserted as SupabaseRow;
      const nextItem: ContributedResource = {
        id: row.id,
        title: row.title,
        contributor: row.contributor,
        category: row.category,
        description: row.description,
        url: row.url,
        kind: row.kind,
        fileName: row.file_name ?? undefined,
        addedAt: row.created_at.slice(0, 10),
      };

      setRemoteItems((prev) => [nextItem, ...prev]);
      setTitle("");
      setUrl("");
      setDescription("");
      setSelectedFile(null);
      toast.success("Published! Your resource is now live for all students.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not submit resource.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="p-4 md:p-6 lg:p-8">
      <PageHeader
        eyebrow="Community Study Hub · ENEX 201"
        title="Contribute Resources"
        description="Share your notes, lab sheets, 8085/8086 assembly files, or Google Drive links—published instantly for every IOE student."
      />

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,430px)_minmax(0,1fr)]">
        <Panel
          title="Publish a Resource"
          subtitle="Paste a link (Drive, IOE Notes, GitHub, YouTube) or upload a PDF/file up to 25 MB"
          className="xl:sticky xl:top-20"
        >
          <form onSubmit={handleSubmit} className="space-y-3.5">
            <div className="space-y-1.5">
              <label className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
                Your Name / Batch
              </label>
              <Input
                value={contributor}
                onChange={(e) => setContributor(e.target.value)}
                placeholder="e.g. Ujjwal · BEI 082"
              />
            </div>

            <div className="space-y-1.5">
              <label className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
                Resource or Folder Title
              </label>
              <Input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Chapter 1 Notes"
                required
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
                Shareable Link (Google Drive, IOE Notes, GitHub, YouTube)
              </label>
              <Input
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder="https://drive.google.com/drive/folders/…"
                disabled={Boolean(selectedFile)}
              />
            </div>

            <div className="space-y-1.5">
              <label className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
                Or Upload a File Directly (PDF, ZIP, ASM, Image · Max 25 MB)
              </label>
              <label className="flex cursor-pointer items-center justify-center gap-2 rounded-md border border-dashed bg-muted/30 px-3 py-3 text-xs font-medium text-muted-foreground transition-colors hover:border-primary/50 hover:text-foreground">
                <Upload className="size-4 text-primary" />
                {selectedFile ? selectedFile.name : "Choose a file to host directly"}
                <input type="file" onChange={handleFileChange} className="hidden" />
              </label>
              {selectedFile && (
                <button
                  type="button"
                  onClick={() => setSelectedFile(null)}
                  className="text-[11px] text-muted-foreground underline hover:text-foreground"
                >
                  Clear selected file
                </button>
              )}
            </div>

            <div className="space-y-1.5">
              <label className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
                Short Description
              </label>
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows={3}
                placeholder="What's inside? Which chapter or exam does it cover?"
                className="w-full rounded-md border bg-background px-3 py-2 text-xs outline-none focus:ring-1 focus:ring-ring"
              />
            </div>

            <Button type="submit" disabled={submitting} className="w-full gap-2 text-xs">
              {submitting ? (
                <>
                  <Loader2 className="size-3.5 animate-spin" />
                  Publishing…
                </>
              ) : (
                <>
                  <Send className="size-3.5" />
                  Publish for Everyone
                </>
              )}
            </Button>
          </form>
        </Panel>

        <Panel
          title={`Contributed Resources (${filtered.length})`}
          subtitle="Live student-shared notes, lab sheets, links, and hosted files"
          action={
            isSupabaseConfigured && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => void fetchResources()}
                disabled={loadingList}
                className="h-8 gap-1.5 text-xs"
              >
                <RefreshCw className={`size-3.5 ${loadingList ? "animate-spin" : ""}`} />
                Refresh
              </Button>
            )
          }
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
                    <div className="flex items-start gap-2">
                      <FileText className="mt-0.5 size-4 shrink-0 text-primary" />
                      <p className="text-sm font-medium leading-snug">{item.title}</p>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 font-mono text-[10px] text-muted-foreground">
                      <Tag tone="cyan">{item.category}</Tag>
                      <span className="inline-flex items-center gap-1">
                        <User className="size-3" />
                        {item.contributor}
                      </span>
                      <span>· {item.addedAt}</span>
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
                      Open
                    </a>
                    {item.kind === "file" && (
                      <a
                        href={item.url}
                        download={item.fileName ?? true}
                        className="inline-flex h-8 items-center justify-center gap-1.5 rounded-md bg-primary px-3 text-xs font-medium text-primary-foreground transition-opacity hover:opacity-90"
                      >
                        <Download className="size-3.5" />
                        Download
                      </a>
                    )}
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
