/** Roadmap companion types, safe to import from client components. */

export type Milestone = {
  id: string;
  title: string;
  /** YYYY-MM-DD, IST */
  due?: string;
  done: boolean;
  doneAt?: string;
};

export type GoalPlan = {
  /** YYYY-MM-DD the goal should be finished by. Defaults to the end of the goal's quarter. */
  targetDate?: string;
  milestones: Milestone[];
};

export type CompanionPlan = {
  goals: Record<string, GoalPlan>;
  /** YYYY-MM-DD the plan was first set up; the pace line starts here. */
  startedOn?: string;
};

export type CheckIn = {
  id: string;
  /** ISO time */
  at: string;
  goalId?: string;
  note: string;
};

export type AlertKind = "daily" | "weekly" | "test";
export type SentAlert = { at: string; kind: AlertKind; text: string; channels: string[]; error?: string };

export type CompanionSettings = { daily: boolean; weekly: boolean };

export type Health = "done" | "on-track" | "behind" | "at-risk" | "stale" | "paused" | "not-started";

export const HEALTH_LABEL: Record<Health, string> = {
  done: "Done",
  "on-track": "On track",
  behind: "Behind",
  "at-risk": "At risk",
  stale: "Gone quiet",
  paused: "Paused",
  "not-started": "Not started",
};

export type GoalReport = {
  id: string;
  title: string;
  quarter: string;
  status: string;
  health: Health;
  /** 0 to 100, from milestones when there are any, else the roadmap number. */
  actual: number;
  /** Where the goal should be by today, 0 to 100. */
  expected: number;
  targetDate: string;
  daysLeft: number;
  milestones: Milestone[];
  overdue: Milestone[];
  next?: Milestone;
  lastActivity?: string;
  reasons: string[];
};
