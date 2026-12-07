export type ContributionCategory =
  | "Notes"
  | "Lab Sheets"
  | "8085/8086 Code"
  | "Past Papers"
  | "Video / Playlist";

export interface ContributedResource {
  id: string;
  title: string;
  contributor: string;
  category: ContributionCategory;
  description: string;
  url: string;
  kind: "folder" | "file" | "link";
  addedAt: string;
  fileName?: string | undefined;
  localOnly?: boolean | undefined;
}

export const CONTRIBUTED_RESOURCES: ContributedResource[] = [
  {
    id: "seed-8085-tutorials",
    title: "8085 Tutorial Problem Solutions (PDF)",
    contributor: "Ujjwal · BEI",
    category: "Notes",
    description: "Complete 8085 tutorial problem set solutions for ENEX 201 exam prep.",
    url: "/helping-materials/Assignments/8085/Tutorial%20Problem%20Solns/8085%20Tutorial%20Solutions.pdf",
    kind: "file",
    fileName: "8085 Tutorial Solutions.pdf",
    addedAt: "2026-12-06",
  },
  {
    id: "seed-8085-lab2",
    title: "8085 Lab 2 Final Sheet",
    contributor: "Ujjwal · BEI",
    category: "Lab Sheets",
    description: "Practical laboratory 2 write-up and assembly exercises for Intel 8085.",
    url: "/helping-materials/Lab/8085/Lab%202/Lab%202%20final.pdf",
    kind: "file",
    fileName: "Lab 2 final.pdf",
    addedAt: "2026-12-06",
  },
];
