import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import {
  ArrowRight,
  Download,
  ExternalLink,
  Eye,
  FileText,
  PanelRightOpen,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageHeader, Panel, Tag } from "@/components/LabUi";
import { openVideoSidePanel } from "@/components/VideoSidePanel";

export const Route = createFileRoute("/past-questions")({
  head: () => ({
    meta: [
      { title: "Past Year Questions · MicroLab" },
      {
        name: "description",
        content:
          "IOE Tribhuvan University Microprocessor (ENEX 201 & EX 452) past year board exam question papers.",
      },
    ],
  }),
  component: PastQuestionsPage,
});

interface QuestionPaperPack {
  id: string;
  title: string;
  courseCode: string;
  curriculum: string;
  programme: string;
  marks: string;
  pages: number;
  sessions: string[];
  fileName: string;
  url: string;
}

const QUESTION_PACKS: QuestionPaperPack[] = [
  {
    id: "enex-201-new-course",
    title: "Microprocessor (New Course) — Board Question Bank",
    courseCode: "ENEX 201",
    curriculum: "New Course",
    programme: "BEI, BCT · II / I",
    marks: "Full Marks 60 · Pass 24",
    pages: 3,
    sessions: ["2082 Chaitra (Regular)", "2082 Kartik (Back)", "2081 Chaitra (Regular)"],
    fileName: "Microprocessor (New Course).pdf",
    url: "/past-questions/Microprocessor%20(New%20Course).pdf",
  },
  {
    id: "ex-452-old-course",
    title: "Microprocessor (Old Course) — BEI Board Question Bank",
    courseCode: "EX 452",
    curriculum: "Old Course",
    programme: "BEI · I / II",
    marks: "Full Marks 80 · Pass 32",
    pages: 5,
    sessions: [
      "2081 Chaitra (Back)",
      "2080 Chaitra (Regular)",
      "2079 Chaitra (Regular)",
      "2078 Chaitra (Regular)",
      "2077 Chaitra (Regular)",
    ],
    fileName: "1.2beimicro.pdf",
    url: "/past-questions/1.2beimicro.pdf",
  },
];

function PastQuestionsPage() {
  const [selected, setSelected] = useState<QuestionPaperPack>(QUESTION_PACKS[0]!);

  return (
    <div className="p-4 md:p-6 lg:p-8">
      <PageHeader
        eyebrow="IOE Tribhuvan University · Exam Archive"
        title="Past Year Questions"
        description="Official IOE Microprocessor board question papers for ENEX 201 (New Course) and EX 452 (Old Course). Preview inline or download PDFs."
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
            <Link
              to="/past-solutions"
              className="inline-flex h-9 items-center gap-2 rounded-md bg-primary px-3.5 text-xs font-medium text-primary-foreground transition-opacity hover:opacity-90"
            >
              Past Year Solutions
              <ArrowRight className="size-3.5" />
            </Link>
          </div>
        }
      />

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,420px)_minmax(0,1fr)]">
        <Panel
          title={`Question Paper PDFs (${QUESTION_PACKS.length})`}
          subtitle="Select a PDF pack to read it in the inline viewer"
        >
          <div className="space-y-4">
            {QUESTION_PACKS.map((pack) => {
              const active = selected.id === pack.id;
              return (
                <div
                  key={pack.id}
                  className={`rounded-md border p-4 transition-colors ${
                    active
                      ? "border-primary bg-primary/5"
                      : "bg-muted/30 hover:border-primary/40"
                  }`}
                >
                  <div className="flex items-start gap-2.5">
                    <FileText className="mt-0.5 size-4 shrink-0 text-primary" />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium leading-snug">{pack.title}</p>
                      <div className="mt-1.5 flex flex-wrap items-center gap-1.5 font-mono text-[10px] text-muted-foreground">
                        <Tag tone="cyan">{pack.courseCode}</Tag>
                        <span>{pack.curriculum}</span>
                        <span>· {pack.pages} pages</span>
                      </div>
                      <p className="mt-1 font-mono text-[11px] text-muted-foreground">
                        {pack.programme} · {pack.marks}
                      </p>
                    </div>
                  </div>

                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {pack.sessions.map((session) => (
                      <span
                        key={session}
                        className="rounded border bg-background px-2 py-0.5 font-mono text-[10px] text-muted-foreground"
                      >
                        {session}
                      </span>
                    ))}
                  </div>

                  <div className="mt-3.5 flex flex-wrap items-center gap-2">
                    <Button
                      type="button"
                      size="sm"
                      variant={active ? "default" : "outline"}
                      onClick={() => setSelected(pack)}
                      className="h-8 gap-1.5 text-xs"
                    >
                      <Eye className="size-3.5" />
                      Preview
                    </Button>
                    <a
                      href={pack.url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex h-8 items-center gap-1.5 rounded-md border bg-card px-3 text-xs font-medium text-foreground transition-colors hover:border-primary/50 hover:text-primary"
                    >
                      <ExternalLink className="size-3.5" />
                      Open
                    </a>
                    <a
                      href={pack.url}
                      download={pack.fileName}
                      className="inline-flex h-8 items-center gap-1.5 rounded-md bg-primary px-3 text-xs font-medium text-primary-foreground transition-opacity hover:opacity-90"
                    >
                      <Download className="size-3.5" />
                      Download
                    </a>
                  </div>
                </div>
              );
            })}
          </div>
        </Panel>

        <Panel
          title={selected.title}
          subtitle={`${selected.courseCode} · ${selected.programme} · ${selected.pages} pages`}
          action={
            <div className="flex items-center gap-2">
              <a
                href={selected.url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex h-8 items-center gap-1.5 rounded-md border bg-card px-3 text-xs font-medium hover:border-primary/50 hover:text-primary"
              >
                <ExternalLink className="size-3.5" />
                Full Tab
              </a>
              <a
                href={selected.url}
                download={selected.fileName}
                className="inline-flex h-8 items-center gap-1.5 rounded-md bg-primary px-3 text-xs font-medium text-primary-foreground hover:opacity-90"
              >
                <Download className="size-3.5" />
                Download PDF
              </a>
            </div>
          }
          className="xl:sticky xl:top-20"
        >
          <iframe
            key={selected.id}
            src={selected.url}
            title={selected.title}
            className="h-[740px] w-full rounded-md border bg-background"
          />
        </Panel>
      </div>
    </div>
  );
}
