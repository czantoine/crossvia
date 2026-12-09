export type Locale = "en" | "fr";
export type View = "notes" | "projects" | "calendar" | "graph" | "statistics" | "budget";
export type BudgetHorizonUnit = "month" | "year";
export type BudgetGranularity = "day" | "month";
export type BudgetTaxMode = "ht" | "ttc";
export type Theme = "light" | "dark";

export type Space = { id: string; name: string; icon: string };
export type Note = {
  id: string;
  title: string;
  folder: string;
  content: string;
  updated: string;
  color: string;
  date?: string;
  filePath?: string;
};
export type CalendarRecurrence = "none" | "daily" | "weekly" | "monthly" | "yearly";
export type CalendarEvent = {
  id: string;
  title: string;
  date: string;
  endDate?: string;
  startTime: string;
  endTime: string;
  timeZone: string;
  recurrence: CalendarRecurrence;
  recurrenceUntil?: string;
};
export type Entry = {
  id: string;
  label: string;
  amount: number;
  kind: "expense" | "revenue";
  frequency?: "one-time" | "monthly" | "annual";
  sourceNoteId?: string;
};
export type ParsedEntry = Entry & { projectName?: string };
export type NoteFinanceKind = "expense" | "revenue" | "investment" | "debt";
export type Investment = {
  id: string;
  label: string;
  amount: number;
  usefulLifeMonths: number;
  startMonth: string;
  sourceNoteId?: string;
  projectName?: string;
};
export type Liability = {
  id: string;
  label: string;
  balance: number;
  monthlyPayment: number;
  annualRate?: number;
  sourceNoteId?: string;
  linkedNoteId?: string;
};
export type ParsedLiability = Liability & { projectName?: string };
export type BudgetCategory = "revenue" | "expense" | "salary" | "bonus" | "asset" | "liability";
export type Task = {
  id: string;
  text: string;
  done: boolean;
  dueDate?: string;
  priority?: "low" | "medium" | "high";
  assignee?: string;
};
export type MemberDetails = {
  role: string;
  salaryAmount: number;
  salaryFrequency: "monthly" | "annual";
  bonusAmount: number;
  bonusMonth: string;
  noteIds: string[];
  color: string;
};
export type MemberEditDraft = {
  name: string;
  role: string;
  salaryAmount: string;
  salaryFrequency: "monthly" | "annual";
  bonusAmount: string;
  bonusMonth: string;
  noteIds: string[];
  color: string;
};
export type CompletionItem = { id: string; label: string; detail: string; value: string; search?: string; kind?: "folder" };
export type CompletionState = { kind: "person" | "note" | "finance"; query: string; start: number; selectedIndex: number };
export type GraphPoint = { x: number; y: number };
export type Project = {
  id: string;
  name: string;
  description: string;
  status: string;
  members: string[];
  memberDetails?: MemberDetails[];
  entries: Entry[];
  investments?: Investment[];
  liabilities?: Liability[];
  tasks: Task[];
  icon?: string;
  noteIds?: string[];
  sourceNoteId?: string;
};
export type TaggedPerson = {
  id: string;
  name: string;
  memberIndex: number;
  project: Project;
  details: MemberDetails;
};
export type Workspace = {
  revision?: number;
  notes: Note[];
  events: CalendarEvent[];
  projects: Project[];
  folders: string[];
  folderColors: Record<string, string>;
  graphPositions: Record<string, GraphPoint>;
  workspaceName: string;
  workspaceIcon?: string;
  settings: { locale: Locale; theme: Theme; currency: string; openingBalance: number; vatRate: number };
};
export type UpdateStatus = {
  enabled: boolean;
  latestVersion: string | null;
  updateAvailable: boolean;
  currentVersion?: string;
};
