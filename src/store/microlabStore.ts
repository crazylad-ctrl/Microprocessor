import { useCallback, useEffect, useState } from "react";

export type ProcessorKind = "8085" | "8086";
export type NumberFormat = "hex" | "dec" | "bin";

export interface SavedProject {
  id: string;
  name: string;
  folder: string;
  processor: ProcessorKind;
  code: string;
  updatedAt: string;
  notes?: string;
}

export interface QuizAttempt {
  id: string;
  title: string;
  chapter: number | "mock";
  score: number;
  total: number;
  weakChapters: number[];
  date: string;
}

export interface CustomQuestion {
  id: string;
  chapter: number;
  marks: number;
  question: string;
  options: [string, string, string, string];
  correctIndex: number;
  explanation: string;
}

export interface AssignmentItem {
  id: string;
  title: string;
  chapter: string;
  processor: ProcessorKind;
  dueDate: string;
  status: "pending" | "submitted" | "graded";
  score?: number;
  prompt: string;
  submittedCode?: string;
}

export interface MicroLabState {
  theme: "dark" | "light";
  numberFormat: NumberFormat;
  simSpeedMs: number;
  classroomMode: boolean;
  completedLessons: string[];
  recentLessons: string[];
  completedLabs: number[];
  solvedChallenges: string[];
  programsExecuted: number;
  executions8085: number;
  executions8086: number;
  streakDays: number;
  lastActiveDate: string;
  projects: SavedProject[];
  quizAttempts: QuizAttempt[];
  customQuestions: CustomQuestion[];
  assignments: AssignmentItem[];
  activeEditor8085: string | null;
  activeEditor8086: string | null;
}

const STORAGE_KEY = "microlab_enex201_state_v1";

const DEFAULT_PROJECTS: SavedProject[] = [
  {
    id: "proj-8085-add",
    name: "8-bit Addition with Carry",
    folder: "Lab 03 – Arithmetic",
    processor: "8085",
    code: "; Add 95H + 8CH and store sum at 2500H, carry at 2501H\nORG 2000H\nMVI A, 95H\nMVI B, 8CH\nMVI C, 00H\nADD B\nJNC SAVE\nINR C\nSAVE: STA 2500H\nMOV A, C\nSTA 2501H\nHLT",
    updatedAt: "2026-12-01",
  },
  {
    id: "proj-8086-hello",
    name: "DOS String Display (INT 21H)",
    folder: "Lab 09 – DOS I/O",
    processor: "8086",
    code: ".MODEL SMALL\n.DATA\nMSG DB 'ENEX 201 MicroLab Ready!$'\n.CODE\nSTART:\n  MOV AX, @DATA\n  MOV DS, AX\n  LEA DX, MSG\n  MOV AH, 09H\n  INT 21H\n  MOV AH, 4CH\n  INT 21H\nEND START",
    updatedAt: "2026-12-01",
  },
  {
    id: "proj-8085-led",
    name: "Port 01H LED Rotating Pattern",
    folder: "Virtual Hardware",
    processor: "8085",
    code: "ORG 2000H\nMVI A, 01H\nMVI C, 08H\nNEXT: OUT 01H\nRLC\nDCR C\nJNZ NEXT\nHLT",
    updatedAt: "2026-12-02",
  },
];

const DEFAULT_ASSIGNMENTS: AssignmentItem[] = [
  {
    id: "asg-1",
    title: "Assignment 1: 8085 Block Transfer & Reversal",
    chapter: "Chapter 2",
    processor: "8085",
    dueDate: "2026-12-10",
    status: "pending",
    prompt: "Write an 8085 assembly program to copy 5 bytes from 2500H–2504H to 2600H–2604H in reverse order.",
  },
  {
    id: "asg-2",
    title: "Assignment 2: 8085 Packed BCD to Binary",
    chapter: "Chapter 2",
    processor: "8085",
    dueDate: "2026-12-14",
    status: "pending",
    prompt: "Convert a packed BCD number stored at 2500H (e.g., 45H) into its binary equivalent (2DH) and store at 2501H.",
  },
  {
    id: "asg-3",
    title: "Assignment 3: 8086 String Uppercase Converter",
    chapter: "Chapter 3",
    processor: "8086",
    dueDate: "2026-12-18",
    status: "pending",
    prompt: "Write an 8086 program using DS:SI and INT 21H (AH=09H) to display a string after converting lowercase letters to uppercase.",
  },
];

export const INITIAL_STATE: MicroLabState = {
  theme: "light",
  numberFormat: "hex",
  simSpeedMs: 350,
  classroomMode: false,
  completedLessons: [],
  recentLessons: [],
  completedLabs: [],
  solvedChallenges: [],
  programsExecuted: 0,
  executions8085: 0,
  executions8086: 0,
  streakDays: 1,
  lastActiveDate: new Date().toISOString().slice(0, 10),
  projects: DEFAULT_PROJECTS,
  quizAttempts: [],
  customQuestions: [],
  assignments: DEFAULT_ASSIGNMENTS,
  activeEditor8085: null,
  activeEditor8086: null,
};

const listeners = new Set<() => void>();
let cachedState: MicroLabState = INITIAL_STATE;
let hydratedFromStorage = false;

function applyThemeClass(theme: "dark" | "light"): void {
  if (typeof document !== "undefined") {
    document.documentElement.classList.toggle("dark", theme === "dark");
  }
}

function loadFromStorage(): MicroLabState {
  if (typeof window === "undefined") return INITIAL_STATE;
  if (hydratedFromStorage) return cachedState;
  hydratedFromStorage = true;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<MicroLabState>;
      cachedState = { ...INITIAL_STATE, ...parsed };
    }
  } catch {
    cachedState = INITIAL_STATE;
  }
  applyThemeClass(cachedState.theme);
  return cachedState;
}

export function updateMicroLabState(updater: (prev: MicroLabState) => MicroLabState): void {
  const prev = loadFromStorage();
  const next = updater(prev);
  cachedState = next;
  applyThemeClass(next.theme);
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore quota errors
    }
  }
  listeners.forEach((fn) => fn());
}

export function useMicroLabStore() {
  const [state, setState] = useState<MicroLabState>(() => (hydratedFromStorage ? cachedState : INITIAL_STATE));

  useEffect(() => {
    setState(loadFromStorage());
    const listener = () => setState(loadFromStorage());
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  }, []);

  const recordExecution = useCallback((processor: ProcessorKind) => {
    const today = new Date().toISOString().slice(0, 10);
    updateMicroLabState((s) => ({
      ...s,
      programsExecuted: s.programsExecuted + 1,
      executions8085: processor === "8085" ? s.executions8085 + 1 : s.executions8085,
      executions8086: processor === "8086" ? s.executions8086 + 1 : s.executions8086,
      lastActiveDate: today,
    }));
  }, []);

  const toggleLessonComplete = useCallback((topicId: string) => {
    updateMicroLabState((s) => {
      const exists = s.completedLessons.includes(topicId);
      return {
        ...s,
        completedLessons: exists
          ? s.completedLessons.filter((id) => id !== topicId)
          : [...s.completedLessons, topicId],
      };
    });
  }, []);

  const markLessonViewed = useCallback((topicId: string) => {
    updateMicroLabState((s) => ({
      ...s,
      recentLessons: [topicId, ...s.recentLessons.filter((id) => id !== topicId)].slice(0, 6),
    }));
  }, []);

  const markLabComplete = useCallback((labNumber: number) => {
    updateMicroLabState((s) => ({
      ...s,
      completedLabs: s.completedLabs.includes(labNumber) ? s.completedLabs : [...s.completedLabs, labNumber],
    }));
  }, []);

  const markChallengeSolved = useCallback((challengeId: string) => {
    updateMicroLabState((s) => ({
      ...s,
      solvedChallenges: s.solvedChallenges.includes(challengeId) ? s.solvedChallenges : [...s.solvedChallenges, challengeId],
    }));
  }, []);

  const saveQuizAttempt = useCallback((attempt: QuizAttempt) => {
    updateMicroLabState((s) => ({
      ...s,
      quizAttempts: [attempt, ...s.quizAttempts].slice(0, 30),
    }));
  }, []);

  const resetAllProgress = useCallback(() => {
    updateMicroLabState(() => ({ ...INITIAL_STATE, theme: cachedState.theme }));
  }, []);

  return {
    state,
    update: updateMicroLabState,
    recordExecution,
    toggleLessonComplete,
    markLessonViewed,
    markLabComplete,
    markChallengeSolved,
    saveQuizAttempt,
    resetAllProgress,
  };
}