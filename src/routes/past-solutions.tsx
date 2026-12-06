import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, BrainCircuit, Clock, Cpu, PanelRightOpen } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageHeader, Panel, Tag } from "@/components/LabUi";
import { openVideoSidePanel } from "@/components/VideoSidePanel";

export const Route = createFileRoute("/past-solutions")({
  head: () => ({
    meta: [
      { title: "Past Year Solutions · MicroLab" },
      {
        name: "description",
        content:
          "Worked solutions to IOE Microprocessor (ENEX 201 & EX 452) past year board exam questions — coming soon.",
      },
    ],
  }),
  component: PastSolutionsPage,
});

const UPCOMING_SOLUTIONS = [
  { exam: "2082 Chaitra · Regular", course: "ENEX 201 (New Course)", marks: "60 Marks" },
  { exam: "2082 Kartik · Back", course: "ENEX 201 (New Course)", marks: "60 Marks" },
  { exam: "2081 Chaitra · Regular", course: "ENEX 201 (New Course)", marks: "60 Marks" },
  { exam: "2081 Chaitra · Back", course: "EX 452 (Old Course)", marks: "80 Marks" },
  { exam: "2080 Chaitra · Regular", course: "EX 452 (Old Course)", marks: "80 Marks" },
  { exam: "2079 Chaitra · Regular", course: "EX 452 (Old Course)", marks: "80 Marks" },
  { exam: "2078 Chaitra · Regular", course: "EX 452 (Old Course)", marks: "80 Marks" },
  { exam: "2077 Chaitra · Regular", course: "EX 452 (Old Course)", marks: "80 Marks" },
] as const;

function PastSolutionsPage() {
  return (
    <div className="p-4 md:p-6 lg:p-8">
      <PageHeader
        eyebrow="IOE Tribhuvan University · Worked Solutions"
        title="Solutions to Past Year Questions"
        description="Step-by-step assembly programs, timing diagrams, address decoding circuits, and theory answers for ENEX 201 & EX 452."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Link
              to="/past-questions"
              className="inline-flex h-9 items-center gap-2 rounded-md border bg-card px-3.5 text-xs font-medium text-foreground transition-colors hover:border-primary/50 hover:text-primary"
            >
              <ArrowLeft className="size-3.5" />
              View Question Papers
            </Link>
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
          </div>
        }
      />

      <Panel
        title="Solutions Coming Soon"
        subtitle="Verified worked solutions and runnable 8085 / 8086 code walkthroughs are being prepared"
        className="mb-6"
      >
        <div className="flex flex-col items-center justify-center rounded-md border border-dashed bg-muted/20 px-6 py-12 text-center">
          <span className="mb-4 grid size-12 place-items-center rounded-full border bg-primary/10 text-primary">
            <Clock className="size-6" />
          </span>
          <h2 className="text-lg font-semibold tracking-tight">Solutions Coming Soon</h2>
          <p className="mt-2 max-w-lg text-sm text-muted-foreground">
            We are compiling complete solutions for every IOE Microprocessor past paper—including
            tested 8085 &amp; 8086 assembly programs, timing diagrams, and address decoding designs.
            In the meantime, you can practice the questions directly in the simulators.
          </p>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
            <Link
              to="/simulator-8085"
              className="inline-flex h-9 items-center gap-2 rounded-md bg-primary px-4 text-xs font-medium text-primary-foreground transition-opacity hover:opacity-90"
            >
              <Cpu className="size-4" />
              Practice in 8085 Simulator
            </Link>
            <Link
              to="/simulator-8086"
              className="inline-flex h-9 items-center gap-2 rounded-md border bg-card px-4 text-xs font-medium text-foreground transition-colors hover:border-primary/50 hover:text-primary"
            >
              <BrainCircuit className="size-4" />
              Practice in 8086 Simulator
            </Link>
          </div>
        </div>
      </Panel>

      <Panel
        title="Planned Solution Roadmap"
        subtitle="Each exam paper below will unlock with step-by-step explanations once published"
      >
        <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-4">
          {UPCOMING_SOLUTIONS.map((item) => (
            <div
              key={`${item.exam}-${item.course}`}
              className="flex flex-col justify-between gap-3 rounded-md border bg-muted/30 p-4"
            >
              <div>
                <p className="text-sm font-medium">{item.exam}</p>
                <p className="mt-1 font-mono text-[11px] text-muted-foreground">
                  {item.course} · {item.marks}
                </p>
              </div>
              <div>
                <Tag tone="amber">Coming Soon</Tag>
              </div>
            </div>
          ))}
        </div>
      </Panel>
    </div>
  );
}
