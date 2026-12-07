import GraphCanvas from './GraphCanvas'
import {
  Fragment,
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type DragEvent,
  type MouseEvent,
} from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import rehypeRaw from "rehype-raw";
import rehypeSanitize, { defaultSchema } from "rehype-sanitize";
import {
  ArrowDownRight,
  ArrowUpRight,
  BarChart3,
  CalendarDays,
  Check,
  ChevronDown,
  ChevronRight,
  CircleHelp,
  Download,
  Eye,
  FilePlus2,
  FileText,
  Folder,
  FolderKanban,
  FolderPlus,
  GitFork,
  Menu,
  Moon,
  Network,
  Palette,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Sun,
  Tag,
  Trash2,
  Upload,
  Users,
  WalletCards,
  X,
} from "lucide-react";
import "./App.css";

const markdownSanitizeSchema = {
  ...defaultSchema,
  tagNames: [...new Set([
    ...(defaultSchema.tagNames ?? []),
    "abbr",
    "article",
    "address",
    "aside",
    "b",
    "bdi",
    "bdo",
    "center",
    "cite",
    "data",
    "details",
    "dfn",
    "figcaption",
    "figure",
    "footer",
    "header",
    "hgroup",
    "i",
    "ins",
    "kbd",
    "main",
    "mark",
    "nav",
    "q",
    "rp",
    "rt",
    "ruby",
    "s",
    "samp",
    "section",
    "small",
    "summary",
    "time",
    "u",
    "var",
    "wbr",
  ])],
};

type Locale = "en" | "fr";
type View = "notes" | "projects" | "graph" | "statistics" | "budget";
type BudgetHorizonUnit = "month" | "year";
type BudgetGranularity = "day" | "month";
type BudgetTaxMode = "ht" | "ttc";
type Theme = "light" | "dark";
type Space = { id: string; name: string; icon: string };
type Note = {
  id: string;
  title: string;
  folder: string;
  content: string;
  updated: string;
  color: string;
  filePath?: string;
};
type Entry = {
  id: string;
  label: string;
  amount: number;
  kind: "expense" | "revenue";
  frequency?: "one-time" | "monthly" | "annual";
  sourceNoteId?: string;
};
type ParsedEntry = Entry & { projectName?: string };
type NoteFinanceKind = "expense" | "revenue" | "investment" | "debt";
type Investment = {
  id: string;
  label: string;
  amount: number;
  usefulLifeMonths: number;
  startMonth: string;
  sourceNoteId?: string;
  projectName?: string;
};
type Liability = {
  id: string;
  label: string;
  balance: number;
  monthlyPayment: number;
  annualRate?: number;
  sourceNoteId?: string;
  linkedNoteId?: string;
};
type ParsedLiability = Liability & { projectName?: string };
type BudgetCategory = "revenue" | "expense" | "salary" | "bonus" | "asset" | "liability";
type Task = { id: string; text: string; done: boolean };
type MemberDetails = {
  role: string;
  salaryAmount: number;
  salaryFrequency: "monthly" | "annual";
  bonusAmount: number;
  bonusMonth: string;
  noteIds: string[];
  color: string;
};
type MemberEditDraft = {
  name: string;
  role: string;
  salaryAmount: string;
  salaryFrequency: "monthly" | "annual";
  bonusAmount: string;
  bonusMonth: string;
  noteIds: string[];
  color: string;
};
type CompletionItem = { id: string; label: string; detail: string; value: string; search?: string; kind?: "folder" };
type CompletionState = { kind: "person" | "note" | "finance"; query: string; start: number; selectedIndex: number };
type GraphPoint = { x: number; y: number };
type Project = {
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
type TaggedPerson = {
  id: string;
  name: string;
  memberIndex: number;
  project: Project;
  details: MemberDetails;
};
type Workspace = {
  notes: Note[];
  projects: Project[];
  folders: string[];
  folderColors: Record<string, string>;
  graphPositions: Record<string, GraphPoint>;
  workspaceName: string;
  workspaceIcon?: string;
  settings: { locale: Locale; theme: Theme; currency: string; openingBalance: number; vatRate: number };
};
type UpdateStatus = {
  enabled: boolean;
  latestVersion: string | null;
  updateAvailable: boolean;
};

const updateCheckIntervalMs = 24 * 60 * 60 * 1000;
const dismissedUpdateStorageKey = "crossvia-dismissed-update";

const emojiOptions = [
  "📁", "🗂️", "🧭", "🧠", "💡", "✨", "🎯", "📌", "📝", "📚", "📖", "🔖",
  "🚀", "🛰️", "🛠️", "⚙️", "💻", "📱", "🔬", "🧪", "🧬", "📊", "📈", "💰",
  "🎨", "🖌️", "🎭", "🎬", "🎵", "🎧", "📷", "🎤", "🎹", "🧩", "🕹️", "🎮",
  "🌱", "🍃", "🌍", "🌊", "🌤️", "🔥", "🌙", "🌻", "🏡", "🏗️", "🤝", "🏆",
];
const noteColorOptions = [
  { value: "mint", hex: "#79818a", english: "Graphite", french: "Gris graphite" },
  { value: "blue", hex: "#7195bd", english: "Blue", french: "Bleu" },
  { value: "coral", hex: "#d78a72", english: "Coral", french: "Corail" },
  { value: "yellow", hex: "#c6a755", english: "Yellow", french: "Jaune" },
  { value: "violet", hex: "#9b8cb5", english: "Violet", french: "Violet" },
  { value: "pink", hex: "#c7809e", english: "Pink", french: "Rose" },
] as const;

function noteColorHex(value: string) {
  return noteColorOptions.find((option) => option.value === value)?.hex ?? noteColorOptions[0].hex;
}

function normalizedLinkTarget(value: string) {
  let decoded = value.split("|")[0].split("#")[0].trim().replace(/\\/g, "/");
  try {
    decoded = decodeURIComponent(decoded);
  } catch {
    // Keep malformed percent-encoding as literal link text.
  }
  return decoded.replace(/\.md$/i, "").toLocaleLowerCase();
}

function resolveNoteLink(target: string, notes: Note[]) {
  const normalized = normalizedLinkTarget(target);
  const basename = normalized.split("/").pop()?.replace(/[-_]+/g, " ") ?? normalized;
  return notes.find((note) => normalizedLinkTarget(note.filePath ?? "") === normalized)
    ?? notes.find((note) => note.title.toLocaleLowerCase() === normalized)
    ?? notes.find((note) => note.title.toLocaleLowerCase() === basename);
}

function resolveFolderLink(target: string, folders: string[]) {
  const normalized = normalizedLinkTarget(target).replace(/^folder:/i, "").replace(/\/+$/, "");
  const basename = normalized.split("/").pop()?.replace(/[-_]+/g, " ") ?? normalized;
  return folders.find((folder) => folder.toLocaleLowerCase() === normalized)
    ?? folders.find((folder) => folder.toLocaleLowerCase() === basename);
}

const starter: Workspace = {
  workspaceName: "My workspace",
  folders: [],
  folderColors: {},
  graphPositions: {},
  settings: { locale: "en", theme: "light", currency: "USD", openingBalance: 0, vatRate: 20 },
  notes: [],
  projects: [],
};

const words = {
  en: {
    notes: "Notes",
    projects: "Projects",
    graph: "Graph",
    statistics: "Statistics",
    budget: "Budget",
    search: "Search notes...",
    yourNotes: "YOUR NOTES",
    projectPages: "PROJECT PAGES",
    noProjectNotes: "No pages linked to this project yet",
    noNotesYet: "No notes yet",
    newNote: "New note",
    newProjectNote: "New project note",
    untitled: "Untitled note",
    saved: "Saved on this device",
    today: "Today",
    markdown: "Markdown",
    livePreview: "Live preview",
    connections: "Connections",
    noConnections: "No linked notes yet",
    updated: "Updated",
    newProject: "New project",
    overview: "Project overview",
    team: "Team",
    addPerson: "Add a person",
      memberName: "Name",
      memberRole: "Role",
      salaryAmount: "Salary",
      salaryFrequency: "Salary frequency",
      bonusAmount: "Planned bonus",
      bonusMonth: "Bonus payout month",
      teamSalary: "Team salary",
    finances: "Finances",
    projectedRevenue: "Projected revenue",
    costs: "Total costs",
    net: "Net projection",
    addLine: "Add line item",
    lineName: "Expense or revenue name",
    amount: "Amount",
    expense: "Expense",
    revenue: "Revenue",
    emptyProject: "Create a project to bring a plan to life.",
    notesCount: "notes",
    linksCount: "links",
    graphHint: "Select a page to open it",
    titlePlaceholder: "Give this page a title...",
    contentPlaceholder: "Start writing in Markdown...",
    peopleSuggestions: "People",
    noteSuggestions: "Pages",
    financeExpense: "Add an expense",
    financeRevenue: "Add revenue",
    financeCommands: "Budget commands",
    financeCommandButton: "Add financial command",
    financeCommandType: "Command type",
    financeCommandLabel: "Description",
    financeCommandSubmit: "Insert command",
    financeSyntax: "amount [monthly/annual/one-time] label",
    financeInvestment: "Add an investment",
    financeInvestmentSyntax: "amount months name · montant mois nom",
    financeLiability: "Add a liability",
    financeLiabilitySyntax: "balance monthly payment name · solde mensualité nom",
    financeProjectHint: "Link this note to a project, or convert it into one first.",
    investmentCommandButton: "Add investment from note",
    investmentCreateProject: "Create a project from this note",
    editInNote: "Edit in source note",
    taggedPeople: "Tagged people",
    projectPlaceholder: "Project name",
    descriptionPlaceholder: "What is this project about?",
    memberPlaceholder: "Name or email",
    linePlaceholder: "What is this for?",
    noResults: "No notes found",
    remove: "Delete note",
    projectStatus: "Project status",
    planningStatus: "Planning",
    progressStatus: "In progress",
    completedStatus: "Completed",
    onHoldStatus: "On hold",
    deleteProject: "Delete project",
    confirmDeleteProject: "Delete this project? Its linked notes will be kept.",
    editTask: "Edit task",
    removeTask: "Remove task",
    editEntry: "Edit line item",
    removeEntry: "Remove line item",
    editMember: "Edit member",
    memberColor: "Member color",
    removeMember: "Remove member",
    unlinkNote: "Unlink note",
    hideMenu: "Close navigation",
    showMenu: "Open navigation",
    collapseNavigation: "Collapse sidebar",
    expandNavigation: "Expand sidebar",
    collapsePageNavigation: "Compact navigation to icons",
    expandPageNavigation: "Show navigation labels",
    light: "Light mode",
    dark: "Dark mode",
    language: "Language",
    noEntries: "Add a cost or revenue to see your projection.",
    workspace: "Workspace",
    newSpace: "New space",
    spaceName: "Space name",
    createSpace: "Create space",
    startHere: "Your second brain, in good company.",
    toProject: "Turn into project",
    tasks: "Tasks",
    addTask: "Add task",
    taskPlaceholder: "Add a task or milestone...",
    sourceNote: "Source note",
    projectionPeriod: "12-month projection",
    frequency: "Frequency",
    oneTime: "One-time",
    monthly: "Monthly",
    annual: "Annual",
    forecast: "12-month forecast",
    plannedCosts: "One-time + recurring",
    mainNavigation: "Main navigation",
    clearSearch: "Clear search",
    graphEyebrow: "YOUR IDEAS, IN CONTEXT",
    statisticsEyebrow: "WORKSPACE AT A GLANCE",
    projectEyebrow: "FROM IDEA TO DELIVERY",
    tasksEyebrow: "MAKE IT HAPPEN",
    teamEyebrow: "WORKING TOGETHER",
    selectedPage: "Selected page",
    linkedPage: "Linked page",
    folderHierarchy: "Folder hierarchy",
    statisticsNoteLinks: "Note links",
    statisticsLinkedNotes: "Linked notes",
    statisticsFolders: "Folders",
    statisticsTopConnected: "Most connected notes",
    statisticsFolderBreakdown: "Folder activity",
    statisticsNoConnected: "No linked notes yet",
    statisticsOpenGraph: "Open graph",
    statisticsNoFolders: "No folders yet",
    statisticsNoteSingular: "note",
    statisticsLinkSingular: "link",
    statisticsLinks: "links",
    budgetEyebrow: "WORKSPACE CASH FLOW",
    budgetSubtitle: "A forecast of planned income and spending across your projects.",
    budgetRevenue: "Projected revenue",
    budgetSpending: "Projected spending",
    budgetNet: "Net forecast",
    budgetProjects: "Projects with budgets",
    budgetMonthly: "Monthly cash flow",
    budgetMonthlyNote: "One-time amounts appear in month 1; asset purchases appear in their start month. Amortization is shown separately. The cumulative line starts with opening treasury.",
    budgetFilterCategory: "Category",
    budgetFilterFolder: "Folder or subfolder",
    budgetFilterNote: "Source note",
    budgetAllFolders: "All folders",
    budgetAllNotes: "All notes",
    budgetTaxMode: "Tax display",
    budgetTaxRate: "VAT rate (%)",
    budgetTaxBasis: "Amount entered as",
    budgetHt: "HT",
    budgetTtc: "TTC",
    budgetTaxNote: "TTC estimates apply the configured rate to revenue, expenses, and assets; payroll and debt are unchanged.",
    budgetHorizon: "Forecast period",
    budgetUnit: "Unit",
    budgetGranularity: "Chart interval",
    budgetDailyOption: "Daily",
    budgetMonthsUnit: "Months",
    budgetYears: "Years",
    budgetDaily: "Daily cash flow",
    budgetDailyNote: "Recurring amounts are spread evenly over each calendar month; one-time items appear on the first forecast day.",
    budgetFlowAxis: "Cash flow per period",
    budgetChartHoverHint: "Hover over or focus a period to inspect its values.",
    budgetCumulativeNet: "Cumulative net",
    budgetRevenueSeries: "Revenue",
    budgetSpendingSeries: "Spending",
    budgetAmortization: "Amortization",
    budgetByProject: "Budget by project",
    budgetNoProjects: "Create a project and add budget lines to see your forecast.",
    budgetNoBudget: "No budget lines yet",
      budgetFilterProject: "All projects",
      budgetFilterType: "All categories",
      budgetRegister: "Financial register",
      budgetPayroll: "Payroll",
      budgetOpeningBalance: "Opening treasury",
      budgetClosingBalance: "Projected closing treasury",
      budgetTreasuryNote: "Opening cash plus forecast movements for the selected period and filters.",
      budgetBonus: "Bonus",
      budgetAssets: "Assets",
      budgetLiabilities: "Liabilities",
      budgetNetAssets: "Net assets",
      budgetDebtPayment: "Monthly payment",
      budgetDebtRate: "Annual rate (%)",
      budgetAddDebt: "Add liability",
      budgetEditDebt: "Update liability",
      budgetDebtName: "Liability name",
      budgetDebtBalance: "Outstanding balance",
      budgetLinkNote: "Linked note (optional)",
      budgetNoRows: "No financial items match these filters.",
      budgetOpenSource: "Open source note",
      budgetRevenueCategory: "Income",
      budgetExpenseCategory: "Expense",
      budgetSalaryCategory: "Salary",
      budgetAssetCategory: "Asset",
      budgetLiabilityCategory: "Liability",
      budgetBonusCategory: "Bonus",
    initialInvestment: "Initial investment",
    investmentLabel: "Asset or investment name",
    investmentAmount: "Initial amount",
    usefulLife: "Useful life (months)",
    investmentStart: "Start month",
    addInvestment: "Add investment",
    investments: "Investments",
    investmentProject: "Project",
    monthlyAmortization: "Monthly amortization",
    remainingValue: "Remaining value",
    amortizedValue: "Amortized",
    investmentTotal: "Capital invested",
    noInvestments: "No investments added yet",
    investmentNote: "Straight-line amortization starts in the selected month; the chart separates depreciation from operating expenses.",
    removeInvestment: "Remove investment",
    folderDirection: "Folder link direction",
    towardRoot: "Toward root",
    towardNotes: "Toward notes",
    graphDescription: "Connected notes graph",
    projectLead: "Project lead",
    contributor: "Contributor",
    word: "words",
    loading: "Opening workspace...",
    saving: "Saving to Markdown files...",
    saveError: "Could not save changes.",
    updateAvailable: "Crossvia {version} is available.",
    updateInstructions: "Update instructions",
    dismissUpdate: "Dismiss update notice",
    createFolder: "New folder",
    folderName: "Folder name",
    renameFolder: "Rename folder",
      renameNote: "Rename note",
    deleteFolder: "Delete empty folder",
    importMarkdown: "Import Markdown file",
    exportNote: "Export note",
    exportMarkdown: "Markdown (.md)",
    exportHtml: "HTML (.html)",
    exportPdf: "PDF (print)",
    save: "Save",
    cancel: "Cancel",
    workspaceName: "Workspace name",
    renameWorkspace: "Rename workspace",
    currency: "Currency",
    moveToFolder: "Move to folder",
    unfiled: "Root",
    folderColor: "Folder color",
    resetFolderColor: "Use automatic folder color",
    noteColor: "Note color",
    deleteWorkspace: "Delete workspace",
    confirmDeleteWorkspace: "Delete workspace \"{name}\" and all of its notes? This cannot be undone.",
    zoomIn: "Zoom in",
    zoomOut: "Zoom out",
    resetGraph: "Reset graph view",
    refreshGraph: "Refresh graph layout",
    filterNotes: "Filter graph notes",
    filterPlaceholder: "Filter pages or folders...",
    playTimeline: "Play visual timeline",
    pauseTimeline: "Pause visual timeline",
    resetTimeline: "Reset visual timeline",
    fullscreen: "Open graph fullscreen",
    exitFullscreen: "Exit fullscreen",
    filters: "Filters",
    resetFilters: "Reset filters",
    closeFilters: "Close filters",
    keywords: "Keywords",
    attachments: "Attachments",
    collaborators: "Collaborators",
    orphans: "Orphans",
    noGraphResults: "No notes match these filters.",
    showAllNotes: "Show all notes",
    groups: "Groups",
    newGroup: "New group",
    removeGroup: "Remove group",
    groupName: "Group name",
    groupQuery: "Search query",
    filterGroup: "Filter to group",
    display: "Display",
    arrows: "Arrows",
    textFade: "Text fade threshold",
    nodeSize: "Node size",
    linkThickness: "Link thickness",
    forces: "Forces",
    centralForce: "Central force",
    repulsionForce: "Repulsion force",
    linkForce: "Link force",
    linkDistance: "Link distance",
    projectIcon: "Project icon",
    workspaceIcon: "Workspace icon",
    chooseEmoji: "Choose an emoji",
    resetEmoji: "Use default icon",
    switchProject: "Switch project",
    linkedPages: "Linked pages",
    attachNote: "Link a page",
    noLinkedPages: "No pages linked yet",
    linkedProjects: "Related projects",
    openProject: "Open project",
  },
  fr: {
    notes: "Notes",
    projects: "Projets",
    graph: "Graphe",
    statistics: "Statistiques",
    budget: "Budget",
    search: "Rechercher des notes...",
    yourNotes: "VOS NOTES",
    projectPages: "PAGES DU PROJET",
    noProjectNotes: "Aucune page liée à ce projet pour le moment",
    noNotesYet: "Aucune note pour le moment",
    newNote: "Nouvelle note",
    newProjectNote: "Nouvelle note du projet",
    untitled: "Note sans titre",
    saved: "Enregistré sur cet appareil",
    today: "Aujourd’hui",
    markdown: "Markdown",
    livePreview: "Aperçu en direct",
    connections: "Connexions",
    noConnections: "Aucune note liée pour le moment",
    updated: "Modifié",
    newProject: "Nouveau projet",
    overview: "Vue du projet",
    team: "Équipe",
    addPerson: "Ajouter une personne",
      memberName: "Nom",
      memberRole: "Rôle",
      salaryAmount: "Salaire",
      salaryFrequency: "Période du salaire",
      bonusAmount: "Montant de la prime",
      bonusMonth: "Mois de versement",
      teamSalary: "Salaires de l’équipe",
    finances: "Finances",
    projectedRevenue: "Revenus prévus",
    costs: "Coûts totaux",
    net: "Prévision nette",
    addLine: "Ajouter une ligne",
    lineName: "Nom de la dépense ou du revenu",
    amount: "Montant",
    expense: "Dépense",
    revenue: "Revenu",
    emptyProject: "Créez un projet pour donner vie à une idée.",
    notesCount: "notes",
    linksCount: "liens",
    graphHint: "Sélectionnez une page pour l’ouvrir",
    titlePlaceholder: "Donnez un titre à cette page...",
    contentPlaceholder: "Commencez à écrire en Markdown...",
    peopleSuggestions: "Personnes",
    noteSuggestions: "Pages",
    financeExpense: "Ajouter une dépense",
    financeRevenue: "Ajouter un revenu",
    financeCommands: "Commandes financières",
    financeCommandButton: "Ajouter une commande financière",
    financeCommandType: "Type de commande",
    financeCommandLabel: "Libellé",
    financeCommandSubmit: "Insérer la commande",
    financeSyntax: "montant [mensuel/annuel/ponctuel] libellé",
    financeInvestment: "Ajouter un investissement",
    financeInvestmentSyntax: "montant mois nom · amount months name",
    financeLiability: "Ajouter une dette",
    financeLiabilitySyntax: "solde mensualité nom · balance monthly payment name",
    financeProjectHint: "Liez cette note à un projet ou convertissez-la d’abord en projet.",
    investmentCommandButton: "Ajouter un investissement depuis cette note",
    investmentCreateProject: "Créer un projet depuis cette note",
    editInNote: "Modifier dans la note source",
    taggedPeople: "Personnes mentionnées",
    projectPlaceholder: "Nom du projet",
    descriptionPlaceholder: "Quel est l’objectif de ce projet ?",
    memberPlaceholder: "Nom ou e-mail",
    linePlaceholder: "À quoi correspond cette ligne ?",
    noResults: "Aucune note trouvée",
    remove: "Supprimer la note",
    projectStatus: "Statut du projet",
    planningStatus: "Planification",
    progressStatus: "En cours",
    completedStatus: "Terminé",
    onHoldStatus: "En pause",
    deleteProject: "Supprimer le projet",
    confirmDeleteProject: "Supprimer ce projet ? Les notes associées seront conservées.",
    editTask: "Modifier la tâche",
    removeTask: "Supprimer la tâche",
    editEntry: "Modifier la ligne",
    removeEntry: "Supprimer la ligne",
    editMember: "Modifier le membre",
    memberColor: "Couleur du collaborateur",
    removeMember: "Retirer le membre",
    unlinkNote: "Délier la note",
    hideMenu: "Fermer la navigation",
    showMenu: "Ouvrir la navigation",
    collapseNavigation: "Réduire le menu",
    expandNavigation: "Développer le menu",
    collapsePageNavigation: "Réduire aux icônes",
    expandPageNavigation: "Afficher les libellés de navigation",
    light: "Mode clair",
    dark: "Mode sombre",
    language: "Langue",
    noEntries: "Ajoutez un coût ou un revenu pour voir votre prévision.",
    workspace: "Espace",
    newSpace: "Nouvel espace",
    spaceName: "Nom de l’espace",
    createSpace: "Créer l’espace",
    startHere: "Vos idées, enfin reliées entre elles.",
    toProject: "Créer un projet depuis cette note",
    tasks: "Tâches",
    addTask: "Ajouter une tâche",
    taskPlaceholder: "Ajouter une tâche ou une étape...",
    sourceNote: "Note source",
    projectionPeriod: "Prévision sur 12 mois",
    frequency: "Fréquence",
    oneTime: "Ponctuel",
    monthly: "Mensuel",
    annual: "Annuel",
    forecast: "Prévision 12 mois",
    plannedCosts: "Ponctuel + récurrent",
    mainNavigation: "Navigation principale",
    clearSearch: "Effacer la recherche",
    graphEyebrow: "VOS IDÉES, EN CONTEXTE",
    statisticsEyebrow: "VUE D’ENSEMBLE DE L’ESPACE",
    projectEyebrow: "DE L’IDÉE À LA RÉALISATION",
    tasksEyebrow: "PASSER À L’ACTION",
    teamEyebrow: "COLLABORATION",
    selectedPage: "Page sélectionnée",
    linkedPage: "Page liée",
    folderHierarchy: "Hiérarchie des dossiers",
    statisticsNoteLinks: "Liens entre notes",
    statisticsLinkedNotes: "Notes reliées",
    statisticsFolders: "Dossiers",
    statisticsTopConnected: "Notes les plus liées",
    statisticsFolderBreakdown: "Activité des dossiers",
    statisticsNoConnected: "Aucun lien entre notes",
    statisticsOpenGraph: "Ouvrir le graphe",
    statisticsNoFolders: "Aucun dossier",
    statisticsNoteSingular: "note",
    statisticsLinkSingular: "lien",
    statisticsLinks: "liens",
    budgetEyebrow: "FLUX DE TRÉSORERIE DE L’ESPACE",
    budgetSubtitle: "Prévision des revenus et dépenses de vos projets.",
    budgetRevenue: "Revenus prévus",
    budgetSpending: "Dépenses prévues",
    budgetNet: "Prévision nette",
    budgetProjects: "Projets budgétés",
    budgetMonthly: "Flux mensuel",
    budgetMonthlyNote: "Les montants ponctuels sont comptés au premier mois; les achats d’actifs au mois choisi. L’amortissement est affiché à part. La courbe cumulée part de la trésorerie initiale.",
    budgetFilterCategory: "Catégorie",
    budgetFilterFolder: "Dossier ou sous-dossier",
    budgetFilterNote: "Note source",
    budgetAllFolders: "Tous les dossiers",
    budgetAllNotes: "Toutes les notes",
    budgetTaxMode: "Affichage TVA",
    budgetTaxRate: "Taux de TVA (%)",
    budgetTaxBasis: "Montant saisi en",
    budgetHt: "HT",
    budgetTtc: "TTC",
    budgetTaxNote: "Le TTC estimé applique le taux choisi aux revenus, dépenses et actifs; salaires et dettes restent inchangés.",
    budgetHorizon: "Période de prévision",
    budgetUnit: "Unité",
    budgetGranularity: "Détail du graphique",
    budgetDailyOption: "Par jour",
    budgetMonthsUnit: "Mois",
    budgetYears: "Années",
    budgetDaily: "Flux quotidien",
    budgetDailyNote: "Les montants récurrents sont répartis sur les jours du mois; les éléments ponctuels sont comptés le premier jour de la période.",
    budgetFlowAxis: "Flux par période",
    budgetChartHoverHint: "Survolez une période ou placez-y le focus pour voir ses valeurs.",
    budgetCumulativeNet: "Net cumulé",
    budgetRevenueSeries: "Revenus",
    budgetSpendingSeries: "Dépenses",
    budgetAmortization: "Amortissement",
    budgetByProject: "Budget par projet",
    budgetNoProjects: "Créez un projet et ajoutez des lignes budgétaires pour afficher vos prévisions.",
    budgetNoBudget: "Aucune ligne budgétaire pour le moment",
      budgetFilterProject: "Tous les projets",
      budgetFilterType: "Toutes les catégories",
      budgetRegister: "Registre financier",
      budgetPayroll: "Salaires",
      budgetOpeningBalance: "Trésorerie de départ",
      budgetClosingBalance: "Trésorerie prévue en fin de période",
      budgetTreasuryNote: "Solde de départ plus les flux prévus sur la période et selon les filtres choisis.",
      budgetBonus: "Prime",
      budgetAssets: "Actifs",
      budgetLiabilities: "Passifs et dettes",
      budgetNetAssets: "Actif net",
      budgetDebtPayment: "Mensualité",
      budgetDebtRate: "Taux annuel (%)",
      budgetAddDebt: "Ajouter une dette",
      budgetEditDebt: "Modifier la dette",
      budgetDebtName: "Nom de la dette",
      budgetDebtBalance: "Solde restant dû",
      budgetLinkNote: "Note liée (facultatif)",
      budgetNoRows: "Aucune donnée financière ne correspond à ces filtres.",
      budgetOpenSource: "Ouvrir la note source",
      budgetRevenueCategory: "Revenu",
      budgetExpenseCategory: "Dépense",
      budgetSalaryCategory: "Salaire",
      budgetAssetCategory: "Actif",
      budgetLiabilityCategory: "Passif",
      budgetBonusCategory: "Prime",
    initialInvestment: "Investissement initial",
    investmentLabel: "Nom de l’actif ou de l’investissement",
    investmentAmount: "Montant initial",
    usefulLife: "Durée d’utilité (mois)",
    investmentStart: "Mois de départ",
    addInvestment: "Ajouter l’investissement",
    investments: "Investissements",
    investmentProject: "Projet",
    monthlyAmortization: "Amortissement mensuel",
    remainingValue: "Valeur restante",
    amortizedValue: "Amorti",
    investmentTotal: "Capital investi",
    noInvestments: "Aucun investissement pour le moment",
    investmentNote: "L’amortissement linéaire commence au mois choisi; le graphique distingue l’amortissement des dépenses courantes.",
    removeInvestment: "Supprimer l’investissement",
    folderDirection: "Sens des liens de dossier",
    towardRoot: "Vers la racine",
    towardNotes: "Vers les notes",
    graphDescription: "Graphe des notes reliées",
    projectLead: "Responsable du projet",
    contributor: "Contributeur",
    word: "mots",
    loading: "Ouverture de l’espace...",
    saving: "Enregistrement des fichiers Markdown...",
    saveError: "Impossible d’enregistrer les modifications.",
    updateAvailable: "Crossvia {version} est disponible.",
    updateInstructions: "Instructions de mise à jour",
    dismissUpdate: "Masquer la notification de mise à jour",
    createFolder: "Nouveau dossier",
    folderName: "Nom du dossier",
    renameFolder: "Renommer le dossier",
      renameNote: "Renommer la note",
    deleteFolder: "Supprimer le dossier vide",
    importMarkdown: "Importer un fichier Markdown",
    exportNote: "Exporter la note",
    exportMarkdown: "Markdown (.md)",
    exportHtml: "HTML (.html)",
    exportPdf: "PDF (imprimer)",
    save: "Enregistrer",
    cancel: "Annuler",
    workspaceName: "Nom de l’espace",
    renameWorkspace: "Renommer l’espace",
    currency: "Devise",
    moveToFolder: "Déplacer vers",
    unfiled: "Racine",
    folderColor: "Couleur du dossier",
    resetFolderColor: "Utiliser la couleur automatique",
    noteColor: "Couleur de la note",
    deleteWorkspace: "Supprimer l’espace",
    confirmDeleteWorkspace: "Supprimer l’espace « {name} » et toutes ses notes ? Cette action est irréversible.",
    zoomIn: "Zoom avant",
    zoomOut: "Zoom arrière",
    resetGraph: "Réinitialiser la vue",
    refreshGraph: "Réorganiser le graphe",
    filterNotes: "Filtrer le graphe",
    filterPlaceholder: "Filtrer les pages ou dossiers...",
    playTimeline: "Démarrer le time-lapse visuel",
    pauseTimeline: "Mettre le time-lapse en pause",
    resetTimeline: "Réinitialiser le time-lapse",
    fullscreen: "Afficher le graphe en plein écran",
    exitFullscreen: "Quitter le plein écran",
    filters: "Filtres",
    resetFilters: "Réinitialiser les filtres",
    closeFilters: "Fermer les filtres",
    keywords: "Mots-clés",
    attachments: "Pièces jointes",
    collaborators: "Collaborateurs",
    orphans: "Orphelins",
    noGraphResults: "Aucune note ne correspond à ces filtres.",
    showAllNotes: "Afficher toutes les notes",
    groups: "Groupes",
    newGroup: "Nouveau groupe",
    removeGroup: "Supprimer le groupe",
    groupName: "Nom du groupe",
    groupQuery: "Recherche du groupe",
    filterGroup: "Filtrer par groupe",
    display: "Afficher",
    arrows: "Flèches",
    textFade: "Seuil de fondu du texte",
    nodeSize: "Taille des nœuds",
    linkThickness: "Épaisseur des liens",
    forces: "Forces",
    centralForce: "Force centrale",
    repulsionForce: "Force de répulsion",
    linkForce: "Force de liaison",
    linkDistance: "Distance des liens",
    projectIcon: "Icône du projet",
    workspaceIcon: "Icône de l’espace",
    chooseEmoji: "Choisir un emoji",
    resetEmoji: "Utiliser l’icône par défaut",
    switchProject: "Changer de projet",
    linkedPages: "Pages liées",
    attachNote: "Lier une page",
    noLinkedPages: "Aucune page liée pour le moment",
    linkedProjects: "Projets associés",
    openProject: "Ouvrir le projet",
  },
};

const graphPositions = [
  { x: 430, y: 280 },
  { x: 280, y: 180 },
  { x: 600, y: 180 },
  { x: 190, y: 350 },
  { x: 500, y: 430 },
  { x: 690, y: 350 },
];

function projectTotal(entries: Entry[], kind: Entry["kind"]) {
  return entries
    .filter((entry) => entry.kind === kind)
    .reduce(
      (total, entry) =>
        total + entry.amount * (entry.frequency === "monthly" ? 12 : 1),
      0,
    );
}

function normalizedMonthlyAmount(amount: number, frequency?: Entry["frequency"]) {
  if (frequency === "monthly") return amount;
  if (frequency === "annual") return amount / 12;
  return 0;
}

function parseFinanceAmount(value: string) {
  const amountText = value.trim().replace(/\s/g, "");
  const normalizedAmount = amountText.includes(",") && amountText.includes(".")
    ? amountText.lastIndexOf(",") > amountText.lastIndexOf(".")
      ? amountText.replace(/\./g, "").replace(",", ".")
      : amountText.replace(/,/g, "")
    : amountText.replace(",", ".");
  return Number(normalizedAmount);
}

function parseFinanceFrequency(value: string): Entry["frequency"] | null {
  const frequency = value.trim().toLocaleLowerCase();
  if (["monthly", "mensuel", "mensuelle"].includes(frequency)) return "monthly";
  if (["annual", "annuel", "annuelle", "yearly"].includes(frequency)) return "annual";
  if (["one-time", "one time", "once", "ponctuel", "ponctuelle", "unique"].includes(frequency)) return "one-time";
  return null;
}

function defaultMemberDetails(index: number): MemberDetails {
  return {
    role: index === 0 ? "Project lead" : "Contributor",
    salaryAmount: 0,
    salaryFrequency: "annual",
    bonusAmount: 0,
    bonusMonth: "",
    noteIds: [],
    color: noteColorOptions[index % noteColorOptions.length].value,
  };
}

function projectMemberDetails(project: Project, index: number): MemberDetails {
  return { ...defaultMemberDetails(index), ...(project.memberDetails?.[index] ?? {}) };
}

function normalizeProject(project: Project): Project {
  const members = Array.isArray(project.members) ? project.members : [];
  return {
    ...project,
    members,
    investments: Array.isArray(project.investments)
      ? project.investments.filter((investment) => investment
        && typeof investment.id === "string"
        && typeof investment.label === "string"
        && Number.isFinite(investment.amount)
        && investment.amount > 0
        && Number.isInteger(investment.usefulLifeMonths)
        && investment.usefulLifeMonths > 0
        && /^\d{4}-(0[1-9]|1[0-2])$/.test(investment.startMonth))
      : [],
    liabilities: Array.isArray(project.liabilities)
      ? project.liabilities.filter((liability) => liability
        && typeof liability.id === "string"
        && typeof liability.label === "string"
        && Number.isFinite(liability.balance)
        && liability.balance > 0
        && Number.isFinite(liability.monthlyPayment)
        && liability.monthlyPayment >= 0)
      : [],
    memberDetails: members.map((_, index) => {
      const details = project.memberDetails?.[index];
      const bonusMonth = typeof details?.bonusMonth === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(details.bonusMonth)
        ? details.bonusMonth
        : "";
      const bonusAmount = bonusMonth && typeof details?.bonusAmount === "number"
        && Number.isFinite(details.bonusAmount) && details.bonusAmount >= 0
        ? details.bonusAmount
        : 0;
      return {
        ...defaultMemberDetails(index),
        ...details,
        bonusAmount,
        bonusMonth,
        noteIds: Array.isArray(details?.noteIds) ? details.noteIds : [],
      };
    }),
  };
}

function monthOffset(startMonth: string, targetMonth: string) {
  const [startYear, startNumber] = startMonth.split("-").map(Number);
  const [targetYear, targetNumber] = targetMonth.split("-").map(Number);
  if (!startYear || !startNumber || !targetYear || !targetNumber) return -1;
  return (targetYear - startYear) * 12 + targetNumber - startNumber;
}

function monthKeyOffset(offset: number) {
  const date = new Date();
  date.setDate(1);
  date.setMonth(date.getMonth() + offset);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

function projectMemberSalaryTotal(project: Project) {
  return project.members.reduce((total, _member, index) => {
    const details = projectMemberDetails(project, index);
    const bonusOffset = details.bonusMonth ? monthOffset(monthKeyOffset(0), details.bonusMonth) : -1;
    const projectedBonus = bonusOffset >= 0 && bonusOffset < 12 ? details.bonusAmount : 0;
    return total + details.salaryAmount * (details.salaryFrequency === "monthly" ? 12 : 1) + projectedBonus;
  }, 0);
}

function projectNoteIds(project: Project) {
  return Array.from(new Set([...(project.noteIds ?? []), ...(project.sourceNoteId ? [project.sourceNoteId] : [])]));
}

function escapeRegex(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function taggedPeopleInContent(content: string, projects: Project[]): TaggedPerson[] {
  const names = Array.from(new Set(projects.flatMap((project) => project.members.filter(Boolean))))
    .sort((left, right) => right.length - left.length);
  if (!names.length) return [];
  const pattern = new RegExp(`(^|[^\\p{L}\\p{N}_@])@(${names.map(escapeRegex).join("|")})(?=$|[^\\p{L}\\p{N}_])`, "giu");
  const mentionedNames = new Set(Array.from(content.matchAll(pattern), (match) => match[2].toLocaleLowerCase()));
  return projects.flatMap((project) => project.members.flatMap((name, memberIndex) =>
    mentionedNames.has(name.toLocaleLowerCase())
      ? [{ id: `team:${project.id}:${memberIndex}`, name, memberIndex, project, details: projectMemberDetails(project, memberIndex) }]
      : [],
  ));
}

function notePreviewMarkdown(noteId: string, content: string, notes: Note[], folders: string[], projects: Project[], locale: Locale, currency: string) {
  const investmentByLine = new Map(noteFinanceInvestments(noteId, content).map((investment) => [
    Number(investment.id.split(":").pop()), investment,
  ]));
  const entryByLine = new Map(noteFinanceEntries(noteId, content).map((entry) => [
    Number(entry.id.split(":").pop()), entry,
  ]));
  const liabilityByLine = new Map(noteFinanceLiabilities(noteId, content).map((liability) => [
    Number(liability.id.split(":").pop()), liability,
  ]));
  const money = new Intl.NumberFormat(locale === "fr" ? "fr-FR" : "en-US", { style: "currency", currency });
  const previewContent = content.split("\n").map((line, index) => {
    const investment = investmentByLine.get(index);
    if (investment) {
      const project = investment.projectName
        ? projects.find((candidate) => candidate.id === investment.projectName || candidate.name.toLocaleLowerCase() === investment.projectName?.toLocaleLowerCase())
        : projects.find((candidate) => projectNoteIds(candidate).includes(noteId));
      const elapsedMonths = monthOffset(investment.startMonth, monthKeyOffset(0));
      const amortizedMonths = Math.max(0, Math.min(investment.usefulLifeMonths, elapsedMonths + 1));
      const remainingValue = investment.amount - investment.amount / investment.usefulLifeMonths * amortizedMonths;
      const [year, month] = investment.startMonth.split("-").map(Number);
      const startLabel = new Intl.DateTimeFormat(locale === "fr" ? "fr-FR" : "en-US", { month: "short", year: "numeric" })
        .format(new Date(year, month - 1, 1));
      const projectLabel = project
        ? ` · ${locale === "fr" ? "Projet" : "Project"} ${project.name}`
        : "";
      return locale === "fr"
        ? `> **Investissement initial · ${investment.label}** · ${money.format(investment.amount)} · ${money.format(investment.amount / investment.usefulLifeMonths)} / mois · ${investment.usefulLifeMonths} mois · valeur restante ${money.format(remainingValue)} · départ ${startLabel}${projectLabel}`
        : `> **Initial investment · ${investment.label}** · ${money.format(investment.amount)} · ${money.format(investment.amount / investment.usefulLifeMonths)} / month · ${investment.usefulLifeMonths} months · ${money.format(remainingValue)} remaining · starting ${startLabel}${projectLabel}`;
    }
    const entry = entryByLine.get(index);
    if (entry) {
      const label = entry.kind === "revenue"
        ? locale === "fr" ? "Revenu" : "Revenue"
        : locale === "fr" ? "Dépense" : "Expense";
      const frequency = entry.frequency === "monthly"
        ? locale === "fr" ? "Mensuel" : "Monthly"
        : entry.frequency === "annual"
          ? locale === "fr" ? "Annuel" : "Annual"
          : locale === "fr" ? "Ponctuel" : "One-time";
      return `> **${label} · ${entry.label}** · ${money.format(entry.amount)} · ${frequency}`;
    }
    const liability = liabilityByLine.get(index);
    if (liability) {
      const rate = liability.annualRate === undefined ? "" : ` · ${liability.annualRate}%`;
      return locale === "fr"
        ? `> **Dette · ${liability.label}** · solde ${money.format(liability.balance)} · mensualité ${money.format(liability.monthlyPayment)}${rate}`
        : `> **Debt · ${liability.label}** · balance ${money.format(liability.balance)} · monthly payment ${money.format(liability.monthlyPayment)}${rate}`;
    }
    return line;
  }).join("\n");
  const markdown = previewContent.replace(/\[\[([^\]]+)\]\]/g, (_match, reference: string) => {
    const note = resolveNoteLink(reference, notes);
    const alias = reference.split("|")[1]?.trim();
    if (!note) {
      const folder = resolveFolderLink(reference, folders);
      if (!folder) return alias || reference.split("#")[0];
      return `[${alias || folder.split("/").pop() || folder}](https://crossvia.local/folder/${encodeURIComponent(folder)})`;
    }
    return `[${alias || note.title}](https://crossvia.local/note/${encodeURIComponent(note.title)})`;
  });
  const taggedPeople = taggedPeopleInContent(content, projects);
  const names = Array.from(new Set(taggedPeople.map((person) => person.name)))
    .sort((left, right) => right.length - left.length);
  if (!names.length) return markdown;
  const pattern = new RegExp(`(^|[^\\p{L}\\p{N}_@])@(${names.map(escapeRegex).join("|")})(?=$|[^\\p{L}\\p{N}_])`, "giu");
  return markdown.replace(pattern, (match, prefix: string, name: string) => {
    const person = taggedPeople.find((candidate) => candidate.name.toLocaleLowerCase() === name.toLocaleLowerCase());
    if (!person) return match;
    const href = `https://crossvia.local/team/${encodeURIComponent(person.project.id)}/${person.memberIndex}`;
    return `${prefix}[@${name}](${href})`;
  });
}

function markdownImageWidth(title?: string) {
  const width = title?.match(/(?:^|\s)crossvia-width=(\d{1,3})%?(?=\s|$)/)?.[1];
  return width ? Math.max(25, Math.min(100, Number(width))) : 100;
}

function resizeMarkdownImage(content: string, source: string, width: number) {
  return content.replace(/!\[([^\]]*)\]\((<[^>]+>|[^\s)]+)(?:\s+"([^"]*)")?\)/g, (match, alt: string, destination: string, title?: string) => {
    const normalizedSource = destination.startsWith("<") && destination.endsWith(">")
      ? destination.slice(1, -1)
      : destination;
    if (normalizedSource !== source) return match;
    const titleParts = (title ?? "").split(/\s+/).filter(Boolean).filter((part) => !/^crossvia-width=\d{1,3}%?$/.test(part));
    titleParts.push(`crossvia-width=${width}`);
    return `![${alt}](${destination} "${titleParts.join(" ")}")`;
  });
}

function noteFinanceEntries(noteId: string, content: string): ParsedEntry[] {
  return content.split("\n").flatMap((line, index) => {
    const legacyMatch = line.match(/^\s*\/(expense|depense|dépense|revenue|revenu)\s+(.+?)\s*\|\s*([^|]+?)(?:\s*\|\s*([^|]+?))?\s*$/i);
    const simpleMatch = line.match(/^\s*\/(expense|depense|dépense|revenue|revenu)\s+([+-]?(?:\d+(?:[.,]\d+)?|[.,]\d+))(?:\s+(monthly|mensuel|mensuelle|annual|annuel|annuelle|yearly|one-time|one\s+time|once|ponctuel|ponctuelle|unique))?\s+(.+?)(?:\s*\|\s*([^|]+?))?\s*$/i);
    const labelFirstMatch = line.match(/^\s*\/(expense|depense|dépense|revenue|revenu)\s+(.+?)\s+([+-]?(?:\d+(?:[.,]\d+)?|[.,]\d+))(?:\s+(monthly|mensuel|mensuelle|annual|annuel|annuelle|yearly|one-time|one\s+time|once|ponctuel|ponctuelle|unique))?(?:\s*\|\s*([^|]+?))?(?:\s*\|\s*([^|]+?))?\s*$/i);
    if (!legacyMatch && !simpleMatch && !labelFirstMatch) return [];
    const label = (simpleMatch ? simpleMatch[4] : labelFirstMatch?.[2] ?? legacyMatch?.[2] ?? "").trim();
    const amount = parseFinanceAmount(simpleMatch ? simpleMatch[2] : labelFirstMatch?.[3] ?? legacyMatch?.[3] ?? "");
    if (!label || !Number.isFinite(amount) || amount <= 0) return [];

    const frequencyText = simpleMatch?.[3] ?? labelFirstMatch?.[4] ?? legacyMatch?.[4] ?? "one-time";
    const frequency = parseFinanceFrequency(frequencyText)
      ?? (labelFirstMatch && !labelFirstMatch[4] ? "one-time" : null);
    if (!frequency) return [];

    return [{
      id: `note-entry:${noteId}:${index}`,
      label,
      amount,
      kind: ["revenue", "revenu"].includes((simpleMatch?.[1] ?? labelFirstMatch?.[1] ?? legacyMatch?.[1] ?? "").toLocaleLowerCase()) ? "revenue" as const : "expense" as const,
      frequency,
      sourceNoteId: noteId,
      ...((simpleMatch?.[5] ?? labelFirstMatch?.[5] ?? labelFirstMatch?.[6])?.trim()
        ? { projectName: (simpleMatch?.[5] ?? labelFirstMatch?.[5] ?? labelFirstMatch?.[6])!.trim() }
        : {}),
    }];
  });
}

function noteFinanceInvestments(noteId: string, content: string): Investment[] {
  return content.split("\n").flatMap((line, index) => {
    const legacyMatch = line.match(/^\s*\/(investment|investissement)\s+([^|]+?)\s*\|\s*([^|]+?)\s*\|\s*(\d+)(?:\s*\|\s*([^|]+?))?(?:\s*\|\s*([^|]+?))?\s*$/i);
    const simpleMatch = line.match(/^\s*\/(investment|investissement)\s+([^\s|]+)\s+(\d+)\s+(.+?)\s*$/i);
    if (!legacyMatch && !simpleMatch) return [];
    const label = (simpleMatch ? simpleMatch[4] : legacyMatch?.[2] ?? "").trim();
    const amount = parseFinanceAmount(simpleMatch ? simpleMatch[2] : legacyMatch?.[3] ?? "");
    const usefulLifeMonths = Number(simpleMatch ? simpleMatch[3] : legacyMatch?.[4]);
    const possibleStartMonth = simpleMatch ? "" : legacyMatch?.[5]?.trim() ?? "";
    const hasStartMonth = /^\d{4}-(0[1-9]|1[0-2])$/.test(possibleStartMonth);
    const startMonth = hasStartMonth ? possibleStartMonth : monthKeyOffset(0);
    const projectName = simpleMatch ? "" : (legacyMatch?.[6] ?? (possibleStartMonth && !hasStartMonth ? possibleStartMonth : "")).trim();
    if (!label || !Number.isFinite(amount) || amount <= 0 || !Number.isInteger(usefulLifeMonths) || usefulLifeMonths < 1) return [];
    return [{
      id: `note-investment:${noteId}:${index}`,
      label,
      amount,
      usefulLifeMonths,
      startMonth,
      sourceNoteId: noteId,
      ...(projectName ? { projectName } : {}),
    }];
  });
}

function noteFinanceLiabilities(noteId: string, content: string): ParsedLiability[] {
  return content.split("\n").flatMap((line, index) => {
    const legacyMatch = line.match(/^\s*\/(debt|dette)\s+([^|]+?)\s*\|\s*([^|]+?)\s*\|\s*([^|]+?)(?:\s*\|\s*([^|]+?))?(?:\s*\|\s*(.+?))?\s*$/i);
    const simpleMatch = line.match(/^\s*\/(debt|dette)\s+([^\s|]+)\s+([^\s|]+)\s+(.+?)\s*$/i);
    if (!legacyMatch && !simpleMatch) return [];
    const label = (simpleMatch ? simpleMatch[4] : legacyMatch?.[2] ?? "").trim();
    const balance = parseFinanceAmount(simpleMatch ? simpleMatch[2] : legacyMatch?.[3] ?? "");
    const monthlyPayment = parseFinanceAmount(simpleMatch ? simpleMatch[3] : legacyMatch?.[4] ?? "");
    const annualRate = !simpleMatch && legacyMatch?.[5]?.trim() ? parseFinanceAmount(legacyMatch[5]) : undefined;
    if (!label || !Number.isFinite(balance) || balance <= 0
      || !Number.isFinite(monthlyPayment) || monthlyPayment < 0
      || (annualRate !== undefined && (!Number.isFinite(annualRate) || annualRate < 0))) return [];
    return [{
      id: `note-liability:${noteId}:${index}`,
      label,
      balance,
      monthlyPayment,
      ...(annualRate === undefined ? {} : { annualRate }),
      sourceNoteId: noteId,
      ...(!simpleMatch && legacyMatch?.[6]?.trim() ? { projectName: legacyMatch[6].trim() } : {}),
    }];
  });
}

function syncProjectNoteFinance(project: Project, noteId: string, content: string): Project {
  return {
    ...project,
    entries: [
      ...project.entries.filter((entry) => entry.sourceNoteId !== noteId),
      ...noteFinanceEntries(noteId, content)
        .filter((entry) => !entry.projectName
          || entry.projectName.toLocaleLowerCase() === project.name.toLocaleLowerCase()
          || entry.projectName === project.id)
        .map((entry) => {
          const projectEntry = { ...entry };
          delete projectEntry.projectName;
          return projectEntry;
        }),
    ],
    investments: [
      ...(project.investments ?? []).filter((investment) => investment.sourceNoteId !== noteId),
      ...noteFinanceInvestments(noteId, content).filter((investment) =>
        !investment.projectName
        || investment.projectName.toLocaleLowerCase() === project.name.toLocaleLowerCase()
        || investment.projectName === project.id,
      ).map((investment) => investment.projectName ? { ...investment, projectName: project.id } : investment),
    ],
    liabilities: [
      ...(project.liabilities ?? []).filter((liability) => liability.sourceNoteId !== noteId),
      ...noteFinanceLiabilities(noteId, content).filter((liability) =>
        !liability.projectName
        || liability.projectName.toLocaleLowerCase() === project.name.toLocaleLowerCase()
        || liability.projectName === project.id,
      ).map((liability) => ({
        id: liability.id,
        label: liability.label,
        balance: liability.balance,
        monthlyPayment: liability.monthlyPayment,
        ...(liability.annualRate === undefined ? {} : { annualRate: liability.annualRate }),
        sourceNoteId: liability.sourceNoteId,
      })),
    ],
  };
}

function projectFolderPath(project: Project) {
  const slug = project.name
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9 _-]/g, "")
    .trim()
    .replace(/[\s_]+/g, "-") || "project";
  return `Projects/${slug}-${project.id.slice(-6)}`;
}

function isRootFolder(folder: string) {
  return folder === "Unfiled" || folder === "Sans dossier";
}

async function apiRequest<T>(url: string, options?: RequestInit): Promise<T> {
  const response = await fetch(url, options);
  const payload = await response.json().catch(() => ({}));
  if (!response.ok)
    throw new Error(payload.error || `Request failed (${response.status})`);
  return payload as T;
}

function spaceApiUrl(url: string, spaceId: string) {
  const separator = url.includes("?") ? "&" : "?";
  return `${url}${separator}space=${encodeURIComponent(spaceId)}`;
}

function spaceApiRequest<T>(url: string, spaceId: string, options?: RequestInit) {
  return apiRequest<T>(spaceApiUrl(url, spaceId), options);
}

function App() {
  const [workspace, setWorkspace] = useState<Workspace>(() => ({
    ...starter,
  }));
  const [spaces, setSpaces] = useState<Space[]>([]);
  const [selectedSpaceId, setSelectedSpaceId] = useState("");
  const [spacesLoaded, setSpacesLoaded] = useState(false);
  const [spaceFormOpen, setSpaceFormOpen] = useState(false);
  const [spaceNameDraft, setSpaceNameDraft] = useState("");
  const [locale, setLocale] = useState<Locale>(starter.settings.locale);
  const [theme, setTheme] = useState<Theme>(starter.settings.theme);
  const [view, setView] = useState<View>(() => {
    try {
      const saved = window.localStorage.getItem("crossvia-view");
      return saved === "notes" || saved === "projects" || saved === "graph" || saved === "statistics" || saved === "budget" ? saved : "notes";
    } catch {
      return "notes";
    }
  });
  const [markdownPaneView, setMarkdownPaneView] = useState<"preview" | "graph">("preview");
  const [selectedNoteId, setSelectedNoteId] = useState("welcome");
  const [selectedProjectId, setSelectedProjectId] = useState(() => {
    try {
      return window.localStorage.getItem("crossvia-project") ?? "studio-launch";
    } catch {
      return "studio-launch";
    }
  });
  const [loaded, setLoaded] = useState(false);
  const [saveState, setSaveState] = useState<"saved" | "saving" | "error">(
    "saved",
  );
  const [dirtyNoteIds, setDirtyNoteIds] = useState<string[]>([]);
  const [retryToken, setRetryToken] = useState(0);
  const [installedVersion, setInstalledVersion] = useState<string | null>(null);
  const [availableVersion, setAvailableVersion] = useState<string | null>(null);
  const [dismissedUpdateVersion, setDismissedUpdateVersion] = useState(() => {
    try {
      return window.localStorage.getItem(dismissedUpdateStorageKey) ?? "";
    } catch {
      return "";
    }
  });
  const [query, setQuery] = useState("");
  const [budgetProjectFilter, setBudgetProjectFilter] = useState("all");
  const [budgetCategoryFilter, setBudgetCategoryFilter] = useState("all");
  const [budgetTaxMode, setBudgetTaxMode] = useState<BudgetTaxMode>("ht");
  const [budgetFolderFilter, setBudgetFolderFilter] = useState("all");
  const [budgetNoteFilter, setBudgetNoteFilter] = useState("all");
  const [budgetHorizon, setBudgetHorizon] = useState(12);
  const [budgetHorizonUnit, setBudgetHorizonUnit] = useState<BudgetHorizonUnit>("month");
  const [budgetGranularity, setBudgetGranularity] = useState<BudgetGranularity>("month");
  const [budgetHoveredIndex, setBudgetHoveredIndex] = useState<number | null>(null);
  const [editingLiabilityId, setEditingLiabilityId] = useState("");
  const [liabilityDraft, setLiabilityDraft] = useState({
    projectId: "",
    label: "",
    balance: "",
    monthlyPayment: "",
    annualRate: "",
    linkedNoteId: "",
  });
    const [editingNoteId, setEditingNoteId] = useState("");
    const [noteTitleDraft, setNoteTitleDraft] = useState("");
    const [dragOverFolder, setDragOverFolder] = useState<string | null>(null);
  const [attachmentDropActive, setAttachmentDropActive] = useState(false);
  const [attachmentMessage, setAttachmentMessage] = useState("");
  const [selectedMarkdownImage, setSelectedMarkdownImage] = useState("");
  const [mobileOpen, setMobileOpen] = useState(false);
    const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
    const [pageNavigationCompact, setPageNavigationCompact] = useState(true);
    useEffect(() => {
      const resetSidebarOnMobile = () => {
        if (window.matchMedia("(max-width: 620px)").matches) setSidebarCollapsed(false);
      };
      resetSidebarOnMobile();
      window.addEventListener("resize", resetSidebarOnMobile);
      return () => window.removeEventListener("resize", resetSidebarOnMobile);
    }, []);
  const [folderFormOpen, setFolderFormOpen] = useState(false);
  const [folderNameDraft, setFolderNameDraft] = useState("");
  const [folderParent, setFolderParent] = useState("");
  const [editingFolder, setEditingFolder] = useState("");
  const [folderRenameDraft, setFolderRenameDraft] = useState("");
  const [colorFolder, setColorFolder] = useState("Unfiled");
  const [editingWorkspaceName, setEditingWorkspaceName] = useState(false);
  const [openEmojiPickerFor, setOpenEmojiPickerFor] = useState<string | null>(null);
  const [workspaceNameDraft, setWorkspaceNameDraft] = useState(
    starter.workspaceName,
  );
  const [collapsedFolders, setCollapsedFolders] = useState<string[]>([]);
  const importInput = useRef<HTMLInputElement>(null);
  const markdownInput = useRef<HTMLTextAreaElement>(null);
  const markdownOutputPane = useRef<HTMLElement>(null);
  const [completion, setCompletion] = useState<CompletionState | null>(null);
  const [noteFinanceFormOpen, setNoteFinanceFormOpen] = useState(false);
  const [noteFinanceDraft, setNoteFinanceDraft] = useState(() => ({
    kind: "revenue" as NoteFinanceKind,
    projectId: "",
    label: "",
    amount: "",
    amountBasis: "ht" as BudgetTaxMode,
    frequency: "monthly" as NonNullable<Entry["frequency"]>,
    usefulLifeMonths: "36",
    startMonth: monthKeyOffset(0),
    monthlyPayment: "",
    annualRate: "",
  }));
  const [personDraft, setPersonDraft] = useState("");
  const [entryDraft, setEntryDraft] = useState({
    label: "",
    amount: "",
    kind: "expense" as Entry["kind"],
    frequency: "one-time" as NonNullable<Entry["frequency"]>,
  });
  const [investmentDraft, setInvestmentDraft] = useState(() => ({
    projectId: "",
    label: "",
    amount: "",
    usefulLifeMonths: "36",
    startMonth: monthKeyOffset(0),
  }));
  const [taskDraft, setTaskDraft] = useState("");
  const [editingTaskId, setEditingTaskId] = useState("");
  const [taskEditDraft, setTaskEditDraft] = useState("");
  const [editingEntryId, setEditingEntryId] = useState("");
  const [entryEditDraft, setEntryEditDraft] = useState({
    label: "",
    amount: "",
    kind: "expense" as Entry["kind"],
    frequency: "one-time" as NonNullable<Entry["frequency"]>,
  });
  const [editingMemberIndex, setEditingMemberIndex] = useState<number | null>(null);
  const [memberEditDraft, setMemberEditDraft] = useState<MemberEditDraft>({
    name: "",
    role: "",
    salaryAmount: "",
    salaryFrequency: "annual",
    bonusAmount: "",
    bonusMonth: "",
    noteIds: [],
    color: "mint",
  });
  const t = {
    ...words[locale],
    saved: locale === "fr" ? "Fichiers enregistrés" : "Saved to Markdown files",
    graphHint:
      locale === "fr"
        ? "Glisser pour explorer, nœuds déplaçables"
        : "Drag to explore, nodes can be moved",
  };
  const selectedNote =
    workspace.notes.find((note) => note.id === selectedNoteId) ??
    workspace.notes[0];
  const selectedProject =
    workspace.projects.find((project) => project.id === selectedProjectId) ??
    workspace.projects[0];
  const folders = Array.from(
    new Set([
      ...workspace.folders,
      ...workspace.notes.map((note) => note.folder),
    ].filter((folder) => folder && !isRootFolder(folder))),
  ).sort((left, right) => left.localeCompare(right));
  const folderPaths = Array.from(new Set(folders.flatMap((folder) => {
    const segments = folder.split("/");
    return segments.map((_segment, index) => segments.slice(0, index + 1).join("/"));
  }))).sort((left, right) => left.localeCompare(right));
  const noteTaggedPeople = selectedNote
    ? taggedPeopleInContent(selectedNote.content, workspace.projects)
    : [];
  const noteInvestmentNeedsProject = selectedNote
    ? noteFinanceInvestments(selectedNote.id, selectedNote.content).some((investment) =>
        !workspace.projects.some((project) => investment.projectName
          ? investment.projectName.toLocaleLowerCase() === project.name.toLocaleLowerCase() || investment.projectName === project.id
          : projectNoteIds(project).includes(selectedNote.id)),
      )
    : false;
  const completionItems: CompletionItem[] = completion
    ? (completion.kind === "finance"
        ? [
            { id: "expense-en", label: `${t.financeExpense} · /expense`, detail: t.financeSyntax, value: "/expense ", search: "expense" },
            { id: "expense-fr", label: `${t.financeExpense} · /depense`, detail: t.financeSyntax, value: "/depense ", search: "depense dépense" },
            { id: "revenue-en", label: `${t.financeRevenue} · /revenue`, detail: t.financeSyntax, value: "/revenue ", search: "revenue" },
            { id: "revenue-fr", label: `${t.financeRevenue} · /revenu`, detail: t.financeSyntax, value: "/revenu ", search: "revenu" },
            { id: "investment-en", label: `${t.financeInvestment} · /investment`, detail: t.financeInvestmentSyntax, value: "/investment ", search: "investment" },
            { id: "investment-fr", label: `${t.financeInvestment} · /investissement`, detail: t.financeInvestmentSyntax, value: "/investissement ", search: "investissement" },
            { id: "debt-en", label: `${t.financeLiability} · /debt`, detail: t.financeLiabilitySyntax, value: "/debt ", search: "debt liability" },
            { id: "debt-fr", label: `${t.financeLiability} · /dette`, detail: t.financeLiabilitySyntax, value: "/dette ", search: "dette passif" },
          ]
        : completion.kind === "person"
        ? Array.from(new Set(workspace.projects.flatMap((project) => project.members)))
            .map((name) => ({
              id: name,
              label: name,
              detail: workspace.projects.find((project) => project.members.includes(name))?.name ?? "",
              value: `@${name} `,
            }))
        : [
            ...workspace.notes
            .filter((note) => note.id !== selectedNote?.id)
            .map((note) => ({
              id: note.id,
              label: note.title,
              detail: note.filePath ?? note.folder,
              value: `[[${note.filePath ?? note.title}]]`,
            })),
            ...folderPaths.map((folder) => ({
              id: `folder:${folder}`,
              label: folder.split("/").pop() ?? folder,
              detail: `${t.folderName}: ${folder}`,
              value: `[[folder:${folder}]]`,
              kind: "folder" as const,
            })),
          ])
        .filter((item) => `${item.label} ${item.detail} ${(item as CompletionItem).search ?? ""}`.toLocaleLowerCase().includes(completion.query.toLocaleLowerCase()))
        .slice(0, 7)
    : [];
  const sidebarNotes = view === "projects" && selectedProject
    ? workspace.notes.filter((note) => projectNoteIds(selectedProject).includes(note.id))
    : workspace.notes;
  const filteredNotes = sidebarNotes.filter((note) =>
    `${note.title} ${note.folder} ${note.content}`
      .toLowerCase()
      .includes(query.toLowerCase()),
  );
  const sidebarFolders = view === "projects" && selectedProject
    ? Array.from(new Set(sidebarNotes.flatMap((note) => {
        if (isRootFolder(note.folder)) return [];
        const segments = note.folder.split("/");
        return segments.map((_segment, index) => segments.slice(0, index + 1).join("/"));
      }))).sort((left, right) => left.localeCompare(right))
    : folders;
  const rootNotes = filteredNotes.filter((note) => isRootFolder(note.folder));
  const formatMoney = (amount: number) =>
    new Intl.NumberFormat(locale === "fr" ? "fr-FR" : "en-US", {
      style: "currency",
      currency: workspace.settings.currency,
    }).format(amount);
  const formatBudgetMonth = (month: string) => {
    const [year, monthNumber] = month.split("-").map(Number);
    return new Intl.DateTimeFormat(locale === "fr" ? "fr-FR" : "en-US", { month: "short", year: "numeric" })
      .format(new Date(year, monthNumber - 1, 1));
  };
  const openingBalance = Number(workspace.settings.openingBalance ?? 0);
  const vatRate = Number(workspace.settings.vatRate ?? 20);
  const vatMultiplier = 1 + vatRate / 100;
  const budgetNotesInFolder = workspace.notes.filter((note) =>
    budgetFolderFilter === "all"
    || (budgetFolderFilter === "__unfiled__"
      ? isRootFolder(note.folder)
      : note.folder === budgetFolderFilter || note.folder.startsWith(`${budgetFolderFilter}/`)),
  );
  const budgetSourceNoteIds = new Set((budgetNoteFilter === "all"
    ? budgetNotesInFolder
    : budgetNotesInFolder.filter((note) => note.id === budgetNoteFilter)).map((note) => note.id));
  const budgetSourceFilterActive = budgetFolderFilter !== "all" || budgetNoteFilter !== "all";
  const budgetProjectHasSource = (project: Project) => projectNoteIds(project).some((noteId) => budgetSourceNoteIds.has(noteId))
    || project.entries.some((entry) => Boolean(entry.sourceNoteId && budgetSourceNoteIds.has(entry.sourceNoteId)))
    || (project.investments ?? []).some((investment) => Boolean(investment.sourceNoteId && budgetSourceNoteIds.has(investment.sourceNoteId)))
    || (project.liabilities ?? []).some((liability) => Boolean((liability.sourceNoteId ?? liability.linkedNoteId) && budgetSourceNoteIds.has((liability.sourceNoteId ?? liability.linkedNoteId)!)))
    || (project.memberDetails ?? []).some((details) => details.noteIds.some((noteId) => budgetSourceNoteIds.has(noteId)));
  const budgetSourceMatches = (noteId: string | undefined, project: Project) => {
    if (!budgetSourceFilterActive) return true;
    const sourceNoteId = noteId ?? projectNoteIds(project).find((projectNoteId) => budgetSourceNoteIds.has(projectNoteId));
    return sourceNoteId ? budgetSourceNoteIds.has(sourceNoteId) : false;
  };
  const budgetScopeProjects = workspace.projects.filter((project) =>
    (budgetProjectFilter === "all" || project.id === budgetProjectFilter)
    && (!budgetSourceFilterActive || budgetProjectHasSource(project)),
  );
  const budgetDaily = budgetGranularity === "day";
  const budgetHorizonMonths = budgetHorizon * (budgetHorizonUnit === "year" ? 12 : 1);
  const budgetStartDate = new Date();
  budgetStartDate.setHours(0, 0, 0, 0);
  const budgetPeriodStartDate = new Date(budgetStartDate);
  if (!budgetDaily) budgetPeriodStartDate.setDate(1);
  const budgetEndDate = new Date(budgetPeriodStartDate);
  const startDay = budgetPeriodStartDate.getDate();
  budgetEndDate.setDate(1);
  budgetEndDate.setMonth(budgetEndDate.getMonth() + budgetHorizonMonths);
  budgetEndDate.setDate(Math.min(startDay, new Date(budgetEndDate.getFullYear(), budgetEndDate.getMonth() + 1, 0).getDate()));
  const budgetDailyDayCount = Math.max(1, Math.floor((budgetEndDate.getTime() - budgetStartDate.getTime()) / 86400000));
  const budgetForecastLength = budgetDaily ? budgetDailyDayCount : budgetHorizonMonths;
  const budgetForecast = Array.from({ length: budgetForecastLength }, (_period, monthIndex) => {
    const month = {
      label: "",
      revenue: 0,
      spending: 0,
      amortization: 0,
      categories: { revenue: 0, expense: 0, salary: 0, bonus: 0, asset: 0, liability: 0 } as Record<BudgetCategory, number>,
      projectCategories: {} as Record<string, Record<BudgetCategory, number>>,
    };
    const targetDate = new Date(budgetStartDate);
    if (budgetDaily) {
      targetDate.setDate(targetDate.getDate() + monthIndex);
    } else {
      targetDate.setDate(1);
      targetDate.setMonth(targetDate.getMonth() + monthIndex);
    }
    const targetMonth = `${targetDate.getFullYear()}-${String(targetDate.getMonth() + 1).padStart(2, "0")}`;
    const daysInMonth = new Date(targetDate.getFullYear(), targetDate.getMonth() + 1, 0).getDate();
    const recurringAmountDivisor = budgetDaily ? daysInMonth : 1;
    month.label = budgetDaily
      ? new Intl.DateTimeFormat(locale === "fr" ? "fr-FR" : "en-US", { month: "numeric", day: "numeric", year: "2-digit" }).format(targetDate)
      : new Intl.DateTimeFormat(locale === "fr" ? "fr-FR" : "en-US", { month: "short", year: "2-digit" }).format(targetDate);
    budgetScopeProjects.forEach((project) => {
      const projectCategories = month.projectCategories[project.id]
        ?? (month.projectCategories[project.id] = { revenue: 0, expense: 0, salary: 0, bonus: 0, asset: 0, liability: 0 });
      project.entries.forEach((entry) => {
        if (!budgetSourceMatches(entry.sourceNoteId, project)) return;
        const amount = entry.frequency === "monthly"
          ? entry.amount / recurringAmountDivisor
          : entry.frequency === "annual"
            ? entry.amount / 12 / recurringAmountDivisor
            : monthIndex === 0 ? entry.amount : 0;
        month.categories[entry.kind] += amount;
        projectCategories[entry.kind] += amount;
        if (entry.kind === "revenue") month.revenue += amount;
        else month.spending += amount;
      });
      project.members.forEach((_member, memberIndex) => {
        const details = projectMemberDetails(project, memberIndex);
        const memberNoteId = details.noteIds[0] ?? project.sourceNoteId ?? projectNoteIds(project)[0];
        if (!budgetSourceMatches(memberNoteId, project)) return;
        const amount = normalizedMonthlyAmount(details.salaryAmount, details.salaryFrequency) / recurringAmountDivisor;
        month.spending += amount;
        month.categories.salary += amount;
        projectCategories.salary += amount;
        if (details.bonusAmount > 0 && details.bonusMonth === targetMonth && (!budgetDaily || targetDate.getDate() === 1)) {
          month.spending += details.bonusAmount;
          month.categories.bonus += details.bonusAmount;
          projectCategories.bonus += details.bonusAmount;
        }
      });
      (project.liabilities ?? []).forEach((liability) => {
        if (!budgetSourceMatches(liability.sourceNoteId ?? liability.linkedNoteId, project)) return;
        const amount = liability.monthlyPayment / recurringAmountDivisor;
        month.spending += amount;
        month.categories.liability += amount;
        projectCategories.liability += amount;
      });
      (project.investments ?? []).forEach((investment) => {
        if (!budgetSourceMatches(investment.sourceNoteId, project)) return;
        if (targetMonth === investment.startMonth && (!budgetDaily || targetDate.getDate() === 1)) {
          month.spending += investment.amount;
          month.categories.asset += investment.amount;
          projectCategories.asset += investment.amount;
        }
        const elapsedMonths = monthOffset(investment.startMonth, targetMonth);
        if (elapsedMonths < 0 || elapsedMonths >= investment.usefulLifeMonths) return;
        month.amortization += investment.amount / investment.usefulLifeMonths / recurringAmountDivisor;
      });
    });
    return month;
  });
  const selectedBudgetCategories: BudgetCategory[] = budgetCategoryFilter === "all"
    ? ["revenue", "expense", "salary", "bonus", "asset", "liability"]
    : [budgetCategoryFilter as BudgetCategory];
  const budgetTaxFactor = (category: BudgetCategory) => budgetTaxMode === "ttc"
    && (category === "revenue" || category === "expense" || category === "asset")
    ? vatMultiplier
    : 1;
  const budgetViewForecast = budgetForecast.map((month) => {
    const revenue = selectedBudgetCategories.includes("revenue")
      ? month.categories.revenue * budgetTaxFactor("revenue")
      : 0;
    const spending = selectedBudgetCategories
      .filter((category) => category !== "revenue")
      .reduce((total, category) => total + month.categories[category] * budgetTaxFactor(category), 0);
    return {
      ...month,
      revenue,
      spending,
      amortization: selectedBudgetCategories.includes("asset") ? month.amortization * budgetTaxFactor("asset") : 0,
    };
  });
  const budgetTotals = budgetViewForecast.reduce((totals, month) => ({
    revenue: totals.revenue + month.revenue,
    spending: totals.spending + month.spending,
  }), { revenue: 0, spending: 0 });
  const budgetClosingBalance = openingBalance + budgetTotals.revenue - budgetTotals.spending;
  const investmentRows = budgetScopeProjects.flatMap((project) =>
    (project.investments ?? []).filter((investment) => budgetSourceMatches(investment.sourceNoteId, project)).map((investment) => {
      const monthlyAmount = investment.amount / investment.usefulLifeMonths;
      const elapsedMonths = monthOffset(investment.startMonth, monthKeyOffset(0));
      const amortizedMonths = Math.max(0, Math.min(investment.usefulLifeMonths, elapsedMonths + 1));
      const amortizedAmount = Math.min(investment.amount, monthlyAmount * amortizedMonths);
      return {
        project,
        investment,
        monthlyAmount,
        amortizedAmount,
        remainingValue: investment.amount - amortizedAmount,
      };
    }),
  );
  const budgetRemainingValue = investmentRows.reduce((total, row) => total + row.remainingValue, 0) * budgetTaxFactor("asset");
  const budgetProjects = budgetScopeProjects.map((project) => {
    const revenue = budgetViewForecast.reduce((total, month) => total
      + (selectedBudgetCategories.includes("revenue") ? (month.projectCategories[project.id]?.revenue ?? 0) * budgetTaxFactor("revenue") : 0), 0);
    const spending = budgetViewForecast.reduce((total, month) => total + selectedBudgetCategories
      .filter((category) => category !== "revenue")
      .reduce((categoryTotal, category) => categoryTotal + (month.projectCategories[project.id]?.[category] ?? 0) * budgetTaxFactor(category), 0), 0);
    return { project, revenue, spending, net: revenue - spending };
  }).sort((left, right) => (right.revenue + right.spending) - (left.revenue + left.spending));
  const budgetLiabilityTotal = budgetScopeProjects.reduce((total, project) => total + (project.liabilities ?? [])
    .filter((liability) => budgetSourceMatches(liability.sourceNoteId ?? liability.linkedNoteId, project))
    .reduce((sum, liability) => sum + liability.balance, 0), 0);
  const budgetPayrollTotal = budgetViewForecast.reduce((total, month) => total
    + (selectedBudgetCategories.includes("salary") ? month.categories.salary : 0)
    + (selectedBudgetCategories.includes("bonus") ? month.categories.bonus : 0), 0);
  const budgetRows: { id: string; label: string; category: BudgetCategory; amount: number; detail: string; project: Project; noteId?: string }[] = [
    ...budgetScopeProjects.flatMap((project) => project.entries.map((entry) => ({
      id: entry.id,
      label: entry.label,
      category: entry.kind,
      amount: entry.amount * budgetTaxFactor(entry.kind),
      detail: locale === "fr"
        ? entry.frequency === "monthly" ? "Mensuel" : entry.frequency === "annual" ? "Annuel" : "Ponctuel"
        : entry.frequency === "monthly" ? "Monthly" : entry.frequency === "annual" ? "Annual" : "One-time",
      project,
      noteId: entry.sourceNoteId,
    }))),
    ...budgetScopeProjects.flatMap((project) => project.members.flatMap((member, index) => {
      const details = projectMemberDetails(project, index);
      const noteId = details.noteIds[0] ?? project.sourceNoteId ?? projectNoteIds(project)[0];
      return [
        ...(details.salaryAmount > 0 ? [{
          id: `salary:${project.id}:${index}`,
          label: member,
          category: "salary" as const,
          amount: details.salaryAmount,
          detail: locale === "fr"
            ? details.salaryFrequency === "monthly" ? "Mensuel" : "Annuel"
            : details.salaryFrequency,
          project,
          noteId,
        }] : []),
        ...(details.bonusAmount > 0 && details.bonusMonth ? [{
          id: `bonus:${project.id}:${index}`,
          label: `${member} · ${t.budgetBonus}`,
          category: "bonus" as const,
          amount: details.bonusAmount,
          detail: formatBudgetMonth(details.bonusMonth),
          project,
          noteId,
        }] : []),
      ];
    })),
    ...investmentRows.map(({ project, investment, monthlyAmount, remainingValue }) => ({
      id: investment.id,
      label: investment.label,
      category: "asset" as const,
      amount: remainingValue * budgetTaxFactor("asset"),
      detail: `${formatMoney(monthlyAmount)} / ${locale === "fr" ? "mois" : "month"}`,
      project,
      noteId: investment.sourceNoteId ?? project.sourceNoteId ?? projectNoteIds(project)[0],
    })),
    ...budgetScopeProjects.flatMap((project) => (project.liabilities ?? []).map((liability) => ({
      id: liability.id,
      label: liability.label,
      category: "liability" as const,
      amount: liability.balance,
      detail: `${formatMoney(liability.monthlyPayment)} / ${locale === "fr" ? "mois" : "month"}${liability.annualRate === undefined ? "" : ` · ${liability.annualRate}%`}`,
      project,
      noteId: liability.sourceNoteId ?? liability.linkedNoteId,
    }))),
  ].filter((row) => (budgetCategoryFilter === "all" || row.category === budgetCategoryFilter)
    && budgetSourceMatches(row.noteId, row.project));
  const budgetCategoryLabel: Record<BudgetCategory, string> = {
    revenue: t.budgetRevenueCategory,
    expense: t.budgetExpenseCategory,
    salary: t.budgetSalaryCategory,
    bonus: t.budgetBonusCategory,
    asset: t.budgetAssetCategory,
    liability: t.budgetLiabilityCategory,
  };
  const budgetActiveProjects = budgetProjects.filter((item) => item.revenue > 0 || item.spending > 0
    || budgetRows.some((row) => row.project.id === item.project.id)).length;
  const budgetMaxMonthly = Math.max(1, ...budgetViewForecast.flatMap((month) => [month.revenue, month.spending, month.amortization]));
  const budgetMaxProject = Math.max(1, ...budgetProjects.map((item) => item.revenue + item.spending));
  const budgetMonths = budgetViewForecast.map((month) => month.label);
  const budgetChartTargetStep = budgetDaily ? budgetViewForecast.length <= 30 ? 24 : 8 : 64;
  const budgetChartWidth = Math.max(840, budgetViewForecast.length * budgetChartTargetStep + 104);
  const budgetChartLeft = 52;
  const budgetChartRight = budgetChartWidth - 52;
  const budgetChartStep = (budgetChartWidth - budgetChartLeft - 52) / budgetViewForecast.length;
  const budgetChartBarWidth = Math.min(22, Math.max(1, (budgetChartStep - 2) / 3));
  const budgetChartGroupWidth = budgetChartBarWidth * 3 + 2;
  const budgetChartLabelEvery = Math.max(1, Math.ceil(48 / budgetChartStep));
  const formatAxisMoney = (amount: number) => new Intl.NumberFormat(locale === "fr" ? "fr-FR" : "en-US", {
    style: "currency",
    currency: workspace.settings.currency,
    notation: "compact",
    maximumFractionDigits: 1,
  }).format(amount);
  const budgetFlowTicks = Array.from({ length: 5 }, (_tick, index) => ({
    y: 32 + index * 135 / 4,
    value: budgetMaxMonthly * (1 - index / 4),
  }));
  const budgetCumulativePoints = budgetViewForecast.reduce<{ value: number; x: number; monthIndex: number }[]>((points, month, monthIndex) => {
    const previousValue = points[points.length - 1]?.value ?? openingBalance;
    points.push({
      value: previousValue + month.revenue - month.spending,
      x: budgetChartLeft + (monthIndex + 1) * budgetChartStep,
      monthIndex,
    });
    return points;
  }, []);
  const budgetCumulativeMin = Math.min(0, openingBalance, ...budgetCumulativePoints.map((point) => point.value));
  const budgetCumulativeMax = Math.max(0, openingBalance, ...budgetCumulativePoints.map((point) => point.value));
  const budgetCumulativeRange = Math.max(1, budgetCumulativeMax - budgetCumulativeMin);
  const budgetCumulativeY = (value: number) => 167 - (value - budgetCumulativeMin) / budgetCumulativeRange * 135;
  const budgetCumulativeTicks = Array.from({ length: 5 }, (_tick, index) => ({
    y: 32 + index * 135 / 4,
    value: budgetCumulativeMax - budgetCumulativeRange * index / 4,
  }));
  const budgetCumulativePath = budgetCumulativePoints.length
    ? `M ${budgetChartLeft} ${budgetCumulativeY(openingBalance)} ${budgetCumulativePoints.map((point) => `L ${point.x} ${budgetCumulativeY(point.value)}`).join(" ")}`
    : "";
  const budgetLastDate = new Date(budgetEndDate);
  budgetLastDate.setDate(budgetLastDate.getDate() - 1);
  const budgetRangeFormatter = new Intl.DateTimeFormat(locale === "fr" ? "fr-FR" : "en-US", { year: "numeric", month: "short", day: "numeric" });
  const budgetDateRange = `${budgetRangeFormatter.format(budgetPeriodStartDate)} – ${budgetRangeFormatter.format(budgetLastDate)}`;
  const budgetHoveredMonth = budgetHoveredIndex === null ? undefined : budgetViewForecast[budgetHoveredIndex];
  const budgetHoveredCumulative = budgetHoveredIndex === null ? undefined : budgetCumulativePoints[budgetHoveredIndex]?.value;
  const projectStatus = (status: string) => {
    if (locale !== "fr") return status;
    const frenchStatuses: Record<string, string> = {
      "In progress": "En cours",
      Planning: "Planification",
      Completed: "Terminé",
      "On hold": "En pause",
    };
    return frenchStatuses[status] ?? status;
  };
  const defaultFolderColors: Record<string, string> = {
    "Getting started": "#79818a",
    Operations: "#747d87",
    Personal: "#818790",
    Studio: "#6d7886",
  };
  const assignedFolderColor = (folder: string) => workspace.folderColors[folder];
  const nestedFolderColors = ["#667588", "#ad776a", "#a18b5c", "#718a9a", "#8c7c97"];
  const folderColor = (folder: string): string => {
    const assigned = assignedFolderColor(folder);
    if (assigned) return assigned;
    const separator = folder.lastIndexOf("/");
    if (separator < 0) return defaultFolderColors[folder] ?? "#79818a";
    const parentPath = folder.slice(0, separator);
    const parentColor = folderColor(parentPath);
    const siblingFolders = folders
      .filter((candidate) => candidate.slice(0, candidate.lastIndexOf("/")) === parentPath)
      .sort((left, right) => left.localeCompare(right));
    const siblingIndex = Math.max(0, siblingFolders.indexOf(folder));
    for (let offset = 0; offset < nestedFolderColors.length; offset += 1) {
      const color = nestedFolderColors[(siblingIndex + offset) % nestedFolderColors.length];
      if (color !== parentColor) return color;
    }
    return nestedFolderColors[siblingIndex % nestedFolderColors.length];
  };
  const noteUsesFolderColor = (note: Note) =>
    !isRootFolder(note.folder) || Boolean(assignedFolderColor(note.folder));
  const noteDisplayColor = (note: Note) =>
    noteUsesFolderColor(note)
      ? folderColor(note.folder)
      : noteColorHex(note.color);

  useEffect(() => {
    let cancelled = false;
    async function loadInstalledVersion() {
      try {
        const status = await apiRequest<{ currentVersion: string }>("/api/version");
        if (!cancelled) setInstalledVersion(status.currentVersion);
      } catch {
        // Version display is best-effort and must not interrupt workspace use.
      }
    }
    async function checkForUpdates() {
      try {
        const status = await apiRequest<UpdateStatus>("/api/update");
        if (cancelled || !status.enabled || !status.updateAvailable || !status.latestVersion) return;
        setAvailableVersion(status.latestVersion);
      } catch {
        // Update checks are best-effort and must not interrupt workspace use.
      }
    }
    void loadInstalledVersion();
    void checkForUpdates();
    const interval = window.setInterval(() => void checkForUpdates(), updateCheckIntervalMs);
    return () => {
      cancelled = true;
      window.clearInterval(interval);
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function loadSpaces() {
      try {
        const availableSpaces = await apiRequest<Space[]>("/api/workspaces");
        if (cancelled) return;
        const savedSpaceId = window.localStorage.getItem("crossvia-space");
        const activeSpaceId = availableSpaces.some((space) => space.id === savedSpaceId)
          ? savedSpaceId!
          : availableSpaces.find((space) => space.id === "atelier")?.id
            ?? availableSpaces[0]?.id
            ?? "";
        setSpaces(availableSpaces);
        setSelectedSpaceId(activeSpaceId);
        setSpacesLoaded(true);
      } catch {
        if (!cancelled) setSaveState("error");
      }
    }
    void loadSpaces();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!spacesLoaded || !selectedSpaceId) return;
    let cancelled = false;
    setLoaded(false);
    async function loadWorkspace() {
      try {
        const data = await spaceApiRequest<Workspace>("/api/workspace", selectedSpaceId);
        if (cancelled) return;
        const loadedNotes = data.notes ?? [];
        const loadedProjects = (data.projects ?? []).map(normalizeProject).map((project) =>
          projectNoteIds(project).reduce((currentProject, noteId) => {
            const note = loadedNotes.find((candidate) => candidate.id === noteId);
            return note ? syncProjectNoteFinance(currentProject, note.id, note.content) : currentProject;
          }, project),
        );
        const hydrated = {
          ...starter,
          ...data,
          notes: loadedNotes,
          projects: loadedProjects,
          workspaceIcon: data.workspaceIcon ?? "",
          settings: { ...starter.settings, ...data.settings },
          folders: data.folders ?? [],
          folderColors: data.folderColors ?? {},
          graphPositions: data.graphPositions ?? {},
        };
        setWorkspace(hydrated);
        setLocale(hydrated.settings.locale);
        setTheme(hydrated.settings.theme);
        setWorkspaceNameDraft(hydrated.workspaceName);
        setColorFolder(hydrated.folders[0] ?? "Unfiled");
        setSelectedNoteId((currentId) =>
          hydrated.notes.some((note) => note.id === currentId)
            ? currentId
            : (hydrated.notes[0]?.id ?? ""),
        );
      } catch {
        if (!cancelled) setSaveState("error");
      } finally {
        if (!cancelled) setLoaded(true);
      }
    }
    void loadWorkspace();
    return () => {
      cancelled = true;
    };
  }, [spacesLoaded, selectedSpaceId]);

  useEffect(() => {
    if (!selectedSpaceId) return;
    window.localStorage.setItem("crossvia-space", selectedSpaceId);
  }, [selectedSpaceId]);

  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  useEffect(() => {
    window.localStorage.setItem("crossvia-view", view);
  }, [view]);

  useEffect(() => {
    window.localStorage.setItem("crossvia-project", selectedProjectId);
  }, [selectedProjectId]);

  useEffect(() => {
    if (!loaded) return;
    const timer = window.setTimeout(async () => {
      setSaveState("saving");
      try {
        await spaceApiRequest("/api/workspace", selectedSpaceId, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            workspaceName: workspace.workspaceName,
            workspaceIcon: workspace.workspaceIcon,
            projects: workspace.projects,
            folderColors: workspace.folderColors,
            graphPositions: workspace.graphPositions,
            settings: { ...workspace.settings, locale, theme },
          }),
        });
        setSaveState("saved");
      } catch {
        setSaveState("error");
      }
    }, 250);
    return () => window.clearTimeout(timer);
  }, [
    loaded,
    workspace.workspaceName,
    workspace.workspaceIcon,
    workspace.projects,
    workspace.folderColors,
    workspace.graphPositions,
    workspace.settings,
    locale,
    theme,
    retryToken,
    selectedSpaceId,
  ]);

  useEffect(() => {
    if (!loaded || !dirtyNoteIds.length) return;
    const timer = window.setTimeout(async () => {
      setSaveState("saving");
      const notesToSave = workspace.notes.filter((note) =>
        dirtyNoteIds.includes(note.id),
      );
      try {
        const savedNotes = await Promise.all(
          notesToSave.map((note) =>
            spaceApiRequest<Note>(`/api/notes/${encodeURIComponent(note.id)}`, selectedSpaceId, {
              method: "PUT",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(note),
            }),
          ),
        );
        setWorkspace((current) => ({
          ...current,
          notes: current.notes.map(
            (note) => savedNotes.find((saved) => saved.id === note.id) ?? note,
          ),
        }));
        setDirtyNoteIds((current) =>
          current.filter((id) => !savedNotes.some((saved) => saved.id === id)),
        );
        setSaveState("saved");
      } catch {
        setSaveState("error");
      }
    }, 450);
    return () => window.clearTimeout(timer);
  }, [loaded, dirtyNoteIds, workspace.notes, selectedSpaceId]);

  useEffect(() => {
    if (!loaded || !dirtyNoteIds.length) return;
    const savePendingNotes = () => {
      workspace.notes
        .filter((note) => dirtyNoteIds.includes(note.id))
        .forEach((note) => {
          void fetch(spaceApiUrl(`/api/notes/${encodeURIComponent(note.id)}`, selectedSpaceId), {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(note),
            keepalive: true,
          });
        });
    };
    window.addEventListener("pagehide", savePendingNotes);
    return () => window.removeEventListener("pagehide", savePendingNotes);
  }, [loaded, dirtyNoteIds, workspace.notes, selectedSpaceId]);

  async function createNote(
    folderOrEvent?: string | MouseEvent<HTMLButtonElement>,
    projectId?: string,
  ) {
    const folder =
      typeof folderOrEvent === "string" ? folderOrEvent : "Unfiled";
    try {
      const note = await spaceApiRequest<Note>("/api/notes", selectedSpaceId, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: t.untitled,
          folder,
          color: "mint",
          content: "",
        }),
      });
      setWorkspace((current) => ({
        ...current,
        notes: [note, ...current.notes],
        folders: Array.from(new Set([
          ...current.folders,
          ...(projectId ? ["Projects"] : []),
          note.folder,
        ])),
        projects: projectId
          ? current.projects.map((project) => project.id === projectId
            ? { ...project, noteIds: Array.from(new Set([...projectNoteIds(project), note.id])) }
            : project)
          : current.projects,
      }));
      setSelectedNoteId(note.id);
      setView("notes");
      setMobileOpen(false);
      setSaveState("saved");
    } catch {
      setSaveState("error");
    }
  }

  function createProjectNote() {
    if (!selectedProject) return;
    void createNote(projectFolderPath(selectedProject), selectedProject.id);
  }

  async function createSpace(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const name = spaceNameDraft.trim();
    if (!name) return;
    try {
      const created = await apiRequest<Space>("/api/workspaces", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name }),
      });
      setSpaces((current) => [...current, created]);
      setSpaceNameDraft("");
      setSpaceFormOpen(false);
      setSelectedSpaceId(created.id);
    } catch {
      setSaveState("error");
    }
  }

  async function deleteCurrentWorkspace() {
    const currentSpace = spaces.find((space) => space.id === selectedSpaceId);
    if (!currentSpace || currentSpace.id === "camping" || spaces.length < 2) return;
    if (!window.confirm(t.confirmDeleteWorkspace.replace("{name}", currentSpace.name))) return;
    try {
      const remainingSpaces = await apiRequest<Space[]>(
        `/api/workspaces/${encodeURIComponent(currentSpace.id)}`,
        { method: "DELETE" },
      );
      setSpaces(remainingSpaces);
      setSelectedSpaceId(remainingSpaces[0]?.id ?? "");
      setSpaceFormOpen(false);
      setMobileOpen(false);
    } catch {
      setSaveState("error");
    }
  }

  async function addFolder(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!folderNameDraft.trim()) return;
    try {
      const next = await spaceApiRequest<Workspace>("/api/folders", selectedSpaceId, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: folderNameDraft.trim(),
          parent: folderParent,
        }),
      });
      setWorkspace((current) => ({ ...current, folders: next.folders }));
      setFolderNameDraft("");
      setFolderParent("");
      setFolderFormOpen(false);
    } catch {
      setSaveState("error");
    }
  }

  async function renameFolder(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editingFolder || !folderRenameDraft.trim()) return;
    try {
      const parent = editingFolder.includes("/")
        ? editingFolder.slice(0, editingFolder.lastIndexOf("/"))
        : "";
      const target = [parent, folderRenameDraft.trim()]
        .filter(Boolean)
        .join("/");
      const next = await spaceApiRequest<Workspace>("/api/folders", selectedSpaceId, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ from: editingFolder, to: target }),
      });
      const movedColors = Object.entries(workspace.folderColors)
        .filter(([folder]) => folder === editingFolder || folder.startsWith(`${editingFolder}/`))
        .map(([folder, color]) => [`${target}${folder.slice(editingFolder.length)}`, color] as const);
      const folderColors = Object.fromEntries(Object.entries(workspace.folderColors)
        .filter(([folder]) => folder !== editingFolder && !folder.startsWith(`${editingFolder}/`)));
      movedColors.forEach(([folder, color]) => { folderColors[folder] = color; });
      setWorkspace({ ...next, folderColors });
      setEditingFolder("");
      setFolderRenameDraft("");
    } catch {
      setSaveState("error");
    }
  }

  async function moveFolderToParent(folder: string, parent: string) {
    const name = folder.split("/").pop() ?? folder;
    const target = [parent, name].filter(Boolean).join("/");
    if (target === folder || parent.startsWith(`${folder}/`)) return;
    try {
      const next = await spaceApiRequest<Workspace>("/api/folders", selectedSpaceId, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ from: folder, to: target }),
      });
      setWorkspace(next);
    } catch {
      setSaveState("error");
    }
  }

  function saveWorkspaceName(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const name = workspaceNameDraft.trim();
    if (!name) return;
    setWorkspace((current) => ({ ...current, workspaceName: name }));
    setSpaces((current) => current.map((space) => space.id === selectedSpaceId ? { ...space, name } : space));
    setEditingWorkspaceName(false);
  }

  function assignFolderColor(color: string) {
    if (!colorFolder) return;
    setWorkspace((current) => ({
      ...current,
      folderColors: { ...current.folderColors, [colorFolder]: color },
    }));
  }

  function resetFolderColor() {
    if (!colorFolder) return;
    setWorkspace((current) => {
      const folderColors = { ...current.folderColors };
      delete folderColors[colorFolder];
      return { ...current, folderColors };
    });
  }

  async function deleteFolder(folder: string) {
    try {
      const next = await spaceApiRequest<Workspace>(
        `/api/folders?path=${encodeURIComponent(folder)}`,
        selectedSpaceId,
        { method: "DELETE" },
      );
      const folderColors = Object.fromEntries(Object.entries(workspace.folderColors)
        .filter(([path]) => path !== folder && !path.startsWith(`${folder}/`)));
      setWorkspace({ ...next, folderColors });
    } catch {
      setSaveState("error");
    }
  }

  async function importMarkdown(file: File) {
    const title = file.name.replace(/\.md$/i, "") || t.untitled;
    try {
      const note = await spaceApiRequest<Note>("/api/notes", selectedSpaceId, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          folder: "Unfiled",
          content: await file.text(),
          color: "mint",
        }),
      });
      setWorkspace((current) => ({
        ...current,
        notes: [note, ...current.notes],
      }));
      setSelectedNoteId(note.id);
      setView("notes");
    } catch {
      setSaveState("error");
    }
  }

  async function downloadNote(format: "markdown" | "html" | "pdf") {
    if (!selectedNote) return;
    if (format === "markdown") {
      window.location.assign(
        spaceApiUrl(`/api/notes/${encodeURIComponent(selectedNote.id)}/export`, selectedSpaceId),
      );
      return;
    }

    const printWindow = format === "pdf" ? window.open("", "_blank") : null;
    const { renderToStaticMarkup } = await import("react-dom/server");
    const title = selectedNote.title.replace(/[&<>"']/g, (character) => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    })[character] ?? character);
    const body = renderToStaticMarkup(
      <article className="export-document">
        <h1>{selectedNote.title}</h1>
        <ReactMarkdown remarkPlugins={[remarkGfm]}>{selectedNote.content}</ReactMarkdown>
      </article>,
    );
    const html = `<!doctype html>
<html lang="${locale === "fr" ? "fr" : "en"}">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><base href="${window.location.origin}/"><title>${title}</title>
<style>body{max-width:780px;margin:48px auto;padding:0 24px;color:#242b28;font:16px/1.7 system-ui,sans-serif}h1,h2,h3{line-height:1.25}h1{font-size:2em}a{color:#286b58}img{max-width:100%;height:auto}pre{overflow:auto;padding:14px;background:#f2f4f2}blockquote{margin-left:0;padding-left:16px;border-left:3px solid #aeb8b1;color:#58635c}table{border-collapse:collapse}th,td{padding:7px 10px;border:1px solid #cbd2cd}@media print{body{max-width:none;margin:0;padding:0}}</style>
</head><body>${body}${format === "pdf" ? "<script>window.addEventListener('load',()=>window.print())</script>" : ""}</body></html>`;
    const safeFilename = selectedNote.title.replace(/[\\/:*?"<>|]/g, "-") || t.untitled;

    if (format === "pdf") {
      if (!printWindow) return;
      printWindow.document.open();
      printWindow.document.write(html);
      printWindow.document.close();
      return;
    }

    const url = URL.createObjectURL(new Blob([html], { type: "text/html;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `${safeFilename}.html`;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function updateNote(patch: Partial<Note>) {
    if (!selectedNote) return;
    updateNoteById(selectedNote.id, patch);
  }

  function resizeNoteImage(source: string, width: number) {
    if (!selectedNote) return;
    updateNote({ content: resizeMarkdownImage(selectedNote.content, source, width) });
  }

  async function uploadNoteAttachments(files: FileList | File[], noteId: string) {
    const input = markdownInput.current;
    let cursor = input?.selectionStart ?? selectedNote?.content.length ?? 0;
    setAttachmentMessage("");
    for (const file of Array.from(files)) {
      try {
        const attachment = await spaceApiRequest<{ markdown: string }>(
          `/api/notes/${encodeURIComponent(noteId)}/attachments?filename=${encodeURIComponent(file.name)}`,
          selectedSpaceId,
          {
            method: "POST",
            headers: { "Content-Type": file.type || "application/octet-stream" },
            body: file,
          },
        );
        const currentContent = markdownInput.current?.value
          ?? workspace.notes.find((note) => note.id === noteId)?.content
          ?? "";
        cursor = Math.min(cursor, currentContent.length);
        const before = currentContent.slice(0, cursor);
        const after = currentContent.slice(cursor);
        const prefix = before && !before.endsWith("\n") ? "\n\n" : "";
        const suffix = after && !after.startsWith("\n") ? "\n\n" : "";
        const insertion = `${prefix}${attachment.markdown}${suffix}`;
        const content = `${before}${insertion}${after}`;
        cursor += insertion.length;
        updateNoteById(noteId, { content });
        setAttachmentMessage(locale === "fr" ? "Pièce jointe ajoutée." : "Attachment added.");
      } catch (error) {
        setAttachmentMessage(error instanceof Error ? error.message : (locale === "fr" ? "Échec de l’envoi." : "Upload failed."));
      }
    }
    requestAnimationFrame(() => {
      if (markdownInput.current) {
        markdownInput.current.focus();
        markdownInput.current.setSelectionRange(cursor, cursor);
      }
    });
  }

  function handleNoteDragOver(event: DragEvent<HTMLDivElement>) {
    if (!selectedNote || !event.dataTransfer.types.includes("Files")) return;
    event.preventDefault();
    setAttachmentDropActive(true);
  }

  function handleAttachmentDrop(event: DragEvent<HTMLDivElement>) {
    if (!selectedNote || !event.dataTransfer.files.length) return;
    event.preventDefault();
    setAttachmentDropActive(false);
    void uploadNoteAttachments(event.dataTransfer.files, selectedNote.id);
  }

  function updateCompletion(value: string, cursor: number) {
    const beforeCursor = value.slice(0, cursor);
    const personMatch = beforeCursor.match(/(?:^|\s)@([^\n]*)$/);
    const noteMatch = beforeCursor.match(/\[\[([^\]\n]*)$/);
    const financeMatch = beforeCursor.match(/(?:^|\n)[ \t]*\/([^\n]*)$/);
    const personIndex = personMatch ? beforeCursor.lastIndexOf("@") : -1;
    const noteIndex = noteMatch ? beforeCursor.lastIndexOf("[[") : -1;
    const financeIndex = financeMatch ? beforeCursor.lastIndexOf("/") : -1;
    if (financeIndex > personIndex && financeIndex > noteIndex && financeMatch) {
      setCompletion({
        kind: "finance",
        query: financeMatch[1],
        start: financeIndex,
        selectedIndex: 0,
      });
    } else if (personIndex > noteIndex && personMatch) {
      setCompletion({
        kind: "person",
        query: personMatch[1],
        start: personIndex,
        selectedIndex: 0,
      });
    } else if (noteMatch) {
      setCompletion({
        kind: "note",
        query: noteMatch[1],
        start: noteIndex,
        selectedIndex: 0,
      });
    } else {
      setCompletion(null);
    }
  }

  function insertCompletion(item: CompletionItem) {
    const input = markdownInput.current;
    if (!input || !completion || !selectedNote) return;
    const content = selectedNote.content;
    const caret = input.selectionStart;
    const nextContent = `${content.slice(0, completion.start)}${item.value}${content.slice(caret)}`;
    const nextCaret = completion.start + item.value.length;
    updateNote({ content: nextContent });
    setCompletion(null);
    requestAnimationFrame(() => {
      input.focus();
      input.setSelectionRange(nextCaret, nextCaret);
    });
  }

  function updateNoteById(noteId: string, patch: Partial<Note>) {
    setDirtyNoteIds((current) =>
      current.includes(noteId)
        ? current
        : [...current, noteId],
    );
    setWorkspace((current) => {
      const notes = current.notes.map((note) =>
        note.id === noteId
          ? { ...note, ...patch, updated: t.today }
          : note,
      );
      const updatedNote = notes.find((note) => note.id === noteId);
      const noteEntries = patch.content !== undefined && updatedNote
        ? noteFinanceEntries(noteId, updatedNote.content)
        : [];
      const noteInvestments = patch.content !== undefined && updatedNote
        ? noteFinanceInvestments(noteId, updatedNote.content)
        : [];
      const noteLiabilities = patch.content !== undefined && updatedNote
        ? noteFinanceLiabilities(noteId, updatedNote.content)
        : [];
      const requestedProjectName = [...noteEntries, ...noteInvestments, ...noteLiabilities].find((item) =>
        item.projectName?.toLocaleLowerCase() === updatedNote?.title.toLocaleLowerCase()
        && !current.projects.some((project) => project.name.toLocaleLowerCase() === item.projectName?.toLocaleLowerCase()),
      )?.projectName;
      const createdProject: Project | undefined = requestedProjectName && updatedNote
        ? {
            id: `project-${Date.now()}`,
            name: requestedProjectName,
            description: "",
            status: locale === "fr" ? "Planification" : "Planning",
            members: [],
            memberDetails: [],
            entries: [],
            investments: [],
            liabilities: [],
            tasks: [],
            noteIds: [noteId],
            sourceNoteId: noteId,
          }
        : undefined;
      const projectsToUpdate = createdProject ? [...current.projects, createdProject] : current.projects;
      const projects = patch.content !== undefined && updatedNote
        ? projectsToUpdate.map((project) => {
            const linked = projectNoteIds(project).includes(noteId);
            const entryTargeted = noteEntries.some((entry) => entry.projectName
              && (entry.projectName.toLocaleLowerCase() === project.name.toLocaleLowerCase() || entry.projectName === project.id));
            const targeted = noteInvestments.some((investment) => investment.projectName
              && (investment.projectName.toLocaleLowerCase() === project.name.toLocaleLowerCase() || investment.projectName === project.id));
            const debtTargeted = noteLiabilities.some((liability) => liability.projectName
              && (liability.projectName.toLocaleLowerCase() === project.name.toLocaleLowerCase() || liability.projectName === project.id));
            if (!linked && !entryTargeted && !targeted && !debtTargeted) return project;
            const nextProject = (entryTargeted || targeted || debtTargeted) && !linked
              ? { ...project, noteIds: [...projectNoteIds(project), noteId] }
              : project;
            return syncProjectNoteFinance(nextProject, noteId, updatedNote.content);
          })
        : current.projects;
      return {
        ...current,
        notes,
        ...(patch.content !== undefined && updatedNote ? { projects } : {}),
      };
    });
  }

  function saveSidebarNoteTitle(event: FormEvent<HTMLFormElement>, note: Note) {
    event.preventDefault();
    const title = noteTitleDraft.trim();
    if (!title) return;
    if (title !== note.title) updateNoteById(note.id, { title });
    setEditingNoteId("");
    setNoteTitleDraft("");
  }

  function moveNoteToFolder(noteId: string, folder: string) {
    const note = workspace.notes.find((item) => item.id === noteId);
    if (!note || note.folder === folder) return;
    updateNoteById(noteId, { folder });
  }

  function handleNoteDrop(event: DragEvent<HTMLElement>, folder: string) {
    event.preventDefault();
    event.stopPropagation();
    const draggedFolder = event.dataTransfer.getData("application/x-crossvia-folder");
    if (draggedFolder && folder !== "Unfiled") {
      void moveFolderToParent(draggedFolder, folder);
    } else if (!draggedFolder) {
      moveNoteToFolder(event.dataTransfer.getData("text/plain"), folder);
    }
    setDragOverFolder(null);
  }

  function renderNoteRow(note: Note) {
    const active = selectedNote?.id === note.id && view === "notes";
    const editing = editingNoteId === note.id;
    return (
      <div
        key={note.id}
        className={`note-row ${active ? "note-row-active" : ""} ${dragOverFolder === note.folder ? "note-row-drop-target" : ""}`}
        draggable={!editing}
        onDragStart={(event) => {
          event.dataTransfer.setData("text/plain", note.id);
          event.dataTransfer.effectAllowed = "move";
        }}
        onDragEnd={() => setDragOverFolder(null)}
      >
        {editing ? (
          <form
            className="note-row-rename-form"
            onSubmit={(event) => saveSidebarNoteTitle(event, note)}
            onClick={(event) => event.stopPropagation()}
          >
            <input
              autoFocus
              value={noteTitleDraft}
              onChange={(event) => setNoteTitleDraft(event.target.value)}
              aria-label={t.renameNote}
              onKeyDown={(event) => {
                if (event.key === "Escape") setEditingNoteId("");
              }}
            />
            <span>.md</span>
            <button type="submit" className="icon-button mini-icon" title={t.save} aria-label={t.save}><Check size={13} /></button>
            <button type="button" className="icon-button mini-icon" title={t.cancel} aria-label={t.cancel} onClick={() => setEditingNoteId("")}><X size={13} /></button>
          </form>
        ) : (
          <>
            <button
              type="button"
              className="note-row-open"
              onClick={() => {
                setSelectedNoteId(note.id);
                setView("notes");
                setMobileOpen(false);
              }}
            >
              <FileText size={13} className="markdown-file-icon" style={{ color: noteDisplayColor(note) }} />
              <span className="note-row-title">{note.title}.md</span>
            </button>
            <button
              type="button"
              className="icon-button mini-icon note-row-rename"
              title={`${t.renameNote}: ${note.title}`}
              aria-label={`${t.renameNote}: ${note.title}`}
              onClick={() => {
                setEditingNoteId(note.id);
                setNoteTitleDraft(note.title);
              }}
            >
              <Pencil size={12} />
            </button>
          </>
        )}
      </div>
    );
  }

  function openLinkedNote(title: string) {
    const match = resolveNoteLink(title, workspace.notes);
    if (match) {
      setSelectedNoteId(match.id);
      setView("notes");
    }
  }

  function openLinkedFolder(folderPath: string) {
    const match = workspace.notes.find((note) =>
      note.folder === folderPath || note.folder.startsWith(`${folderPath}/`),
    );
    if (match) {
      setSelectedNoteId(match.id);
      setView("notes");
    }
  }

  function createProject() {
    const id = `project-${Date.now()}`;
    const project: Project = {
      id,
      name: locale === "fr" ? "Nouveau projet" : "New project",
      description: "",
      status: locale === "fr" ? "Planification" : "Planning",
      members: [],
      memberDetails: [],
      entries: [],
      tasks: [],
    };
    setWorkspace((current) => ({
      ...current,
      projects: [project, ...current.projects],
    }));
    setSelectedProjectId(id);
    setView("projects");
    setMobileOpen(false);
  }

  function deleteProject() {
    if (!selectedProject || !window.confirm(t.confirmDeleteProject)) return;
    const remaining = workspace.projects.filter((project) => project.id !== selectedProject.id);
    setWorkspace((current) => ({ ...current, projects: remaining }));
    setSelectedProjectId(remaining[0]?.id ?? "");
    setEditingTaskId("");
    setEditingEntryId("");
    setEditingMemberIndex(null);
  }

  function createProjectFromNote() {
    if (!selectedNote) return;
    const existing = workspace.projects.find(
      (project) => projectNoteIds(project).includes(selectedNote.id),
    );
    if (existing) {
      setSelectedProjectId(existing.id);
      setView("projects");
      return;
    }
    const tasks = Array.from(
      selectedNote.content.matchAll(/^\s*[-*]\s+\[([ x])\]\s+(.+)$/gim),
      (match, index) => ({
        id: `task-${Date.now()}-${index}`,
        text: match[2].trim(),
        done: match[1].toLowerCase() === "x",
      }),
    );
    const summary = selectedNote.content
      .split("\n")
      .find((line) => line.trim() && !line.trim().startsWith("#"));
    const projectId = `project-${Date.now()}`;
    const project: Project = {
      id: projectId,
      name: selectedNote.title || t.untitled,
      description:
        summary
          ?.replace(/\[\[([^\]]+)\]\]/g, "$1")
          .replace(/[*_`]/g, "")
          .slice(0, 180) ?? "",
      status: locale === "fr" ? "Planification" : "Planning",
      members: [],
      memberDetails: [],
      entries: noteFinanceEntries(selectedNote.id, selectedNote.content)
        .filter((entry) => !entry.projectName
          || entry.projectName.toLocaleLowerCase() === selectedNote.title.toLocaleLowerCase()
          || entry.projectName === projectId)
        .map((entry) => {
          const projectEntry = { ...entry };
          delete projectEntry.projectName;
          return projectEntry;
        }),
      investments: noteFinanceInvestments(selectedNote.id, selectedNote.content).filter((investment) =>
        !investment.projectName
        || investment.projectName.toLocaleLowerCase() === selectedNote.title.toLocaleLowerCase()
        || investment.projectName === projectId,
      ).map((investment) => investment.projectName ? { ...investment, projectName: projectId } : investment),
      liabilities: noteFinanceLiabilities(selectedNote.id, selectedNote.content).filter((liability) =>
        !liability.projectName
        || liability.projectName.toLocaleLowerCase() === selectedNote.title.toLocaleLowerCase()
        || liability.projectName === projectId,
      ).map((liability) => ({
        id: liability.id,
        label: liability.label,
        balance: liability.balance,
        monthlyPayment: liability.monthlyPayment,
        ...(liability.annualRate === undefined ? {} : { annualRate: liability.annualRate }),
        sourceNoteId: liability.sourceNoteId,
      })),
      tasks,
      noteIds: [selectedNote.id],
      sourceNoteId: selectedNote.id,
    };
    setWorkspace((current) => ({
      ...current,
      projects: [project, ...current.projects],
    }));
    setSelectedProjectId(project.id);
    setView("projects");
  }

  function addPerson(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const name = personDraft.trim();
    if (!name || !selectedProject) return;
    setWorkspace((current) => ({
      ...current,
      projects: current.projects.map((project) =>
        project.id === selectedProject.id
          ? {
              ...project,
              members: [...project.members, name],
              memberDetails: [...(project.memberDetails ?? []), defaultMemberDetails(project.members.length)],
            }
          : project,
      ),
    }));
    setPersonDraft("");
  }

  function addEntry(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedProject || !entryDraft.label.trim()) return;
    const amount = Number(entryDraft.amount);
    if (!Number.isFinite(amount) || amount <= 0) return;
    const entry: Entry = {
      id: `entry-${Date.now()}`,
      label: entryDraft.label.trim(),
      amount,
      kind: entryDraft.kind,
      frequency: entryDraft.frequency,
    };
    setWorkspace((current) => ({
      ...current,
      projects: current.projects.map((project) =>
        project.id === selectedProject.id
          ? { ...project, entries: [entry, ...project.entries] }
          : project,
      ),
    }));
    setEntryDraft({
      label: "",
      amount: "",
      kind: "expense",
      frequency: "one-time",
    });
  }

  function addInvestment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const amount = Number(investmentDraft.amount);
    const usefulLifeMonths = Number(investmentDraft.usefulLifeMonths);
    const validStartMonth = /^\d{4}-(0[1-9]|1[0-2])$/.test(investmentDraft.startMonth);
    if (!investmentDraft.label.trim() || !Number.isFinite(amount) || amount <= 0
      || !Number.isInteger(usefulLifeMonths) || usefulLifeMonths < 1
      || !validStartMonth || !workspace.projects.some((project) => project.id === investmentDraft.projectId)) return;
    const investment: Investment = {
      id: `investment-${Date.now()}`,
      label: investmentDraft.label.trim(),
      amount,
      usefulLifeMonths,
      startMonth: investmentDraft.startMonth,
    };
    setWorkspace((current) => ({
      ...current,
      projects: current.projects.map((project) => project.id === investmentDraft.projectId
        ? { ...project, investments: [...(project.investments ?? []), investment] }
        : project),
    }));
    setInvestmentDraft((current) => ({ ...current, label: "", amount: "" }));
  }

  function addLiability(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const balance = Number(liabilityDraft.balance);
    const monthlyPayment = liabilityDraft.monthlyPayment.trim() ? Number(liabilityDraft.monthlyPayment) : 0;
    const annualRate = liabilityDraft.annualRate.trim() ? Number(liabilityDraft.annualRate) : undefined;
    if (!liabilityDraft.label.trim() || !Number.isFinite(balance) || balance <= 0
      || !Number.isFinite(monthlyPayment) || monthlyPayment < 0
      || (annualRate !== undefined && (!Number.isFinite(annualRate) || annualRate < 0))
      || !workspace.projects.some((project) => project.id === liabilityDraft.projectId)) return;
    const liability: Liability = {
      id: editingLiabilityId || `liability-${Date.now()}`,
      label: liabilityDraft.label.trim(),
      balance,
      monthlyPayment,
      ...(annualRate === undefined ? {} : { annualRate }),
      ...(liabilityDraft.linkedNoteId ? { linkedNoteId: liabilityDraft.linkedNoteId } : {}),
    };
    setWorkspace((current) => ({
      ...current,
      projects: current.projects.map((project) => project.id === liabilityDraft.projectId
        ? {
            ...project,
            liabilities: editingLiabilityId
              ? (project.liabilities ?? []).map((item) => item.id === editingLiabilityId ? liability : item)
              : [...(project.liabilities ?? []), liability],
          }
        : project),
    }));
    setEditingLiabilityId("");
    setLiabilityDraft((current) => ({ ...current, label: "", balance: "", monthlyPayment: "", annualRate: "", linkedNoteId: "" }));
  }

  function beginLiabilityEdit(projectId: string, liability: Liability) {
    setEditingLiabilityId(liability.id);
    setLiabilityDraft({
      projectId,
      label: liability.label,
      balance: String(liability.balance),
      monthlyPayment: String(liability.monthlyPayment),
      annualRate: liability.annualRate === undefined ? "" : String(liability.annualRate),
      linkedNoteId: liability.linkedNoteId ?? "",
    });
  }

  function removeLiability(projectId: string, liabilityId: string) {
    setWorkspace((current) => ({
      ...current,
      projects: current.projects.map((project) => project.id === projectId
        ? { ...project, liabilities: (project.liabilities ?? []).filter((liability) => liability.id !== liabilityId) }
        : project),
    }));
    if (editingLiabilityId === liabilityId) {
      setEditingLiabilityId("");
      setLiabilityDraft((current) => ({ ...current, label: "", balance: "", monthlyPayment: "", annualRate: "", linkedNoteId: "" }));
    }
  }

  function addNoteFinanceCommand(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedNote) return;
    const label = noteFinanceDraft.label.trim().replace(/\|/g, "/").replace(/\s*\n\s*/g, " ");
    const enteredAmount = parseFinanceAmount(noteFinanceDraft.amount);
    const amount = noteFinanceDraft.kind !== "debt" && noteFinanceDraft.amountBasis === "ttc"
      ? Math.round((enteredAmount / vatMultiplier + Number.EPSILON) * 100) / 100
      : enteredAmount;
    const project = workspace.projects.find((item) => item.id === noteFinanceDraft.projectId);
    const projectName = noteFinanceDraft.projectId === "__create_from_note__"
      ? selectedNote.title.trim() || t.untitled
      : project?.name;
    if (!label || !projectName) return;
    let command = "";
    if (noteFinanceDraft.kind === "revenue" || noteFinanceDraft.kind === "expense") {
      if (!Number.isFinite(amount) || amount <= 0) return;
      const commandType = noteFinanceDraft.kind === "revenue"
        ? locale === "fr" ? "revenu" : "revenue"
        : locale === "fr" ? "depense" : "expense";
      const frequency = noteFinanceDraft.frequency === "monthly"
        ? locale === "fr" ? "mensuel" : "monthly"
        : noteFinanceDraft.frequency === "annual"
          ? locale === "fr" ? "annuel" : "annual"
          : locale === "fr" ? "ponctuel" : "one-time";
      command = `/${commandType} ${amount} ${frequency} ${label} | ${projectName}`;
    } else if (noteFinanceDraft.kind === "investment") {
      const usefulLifeMonths = Number(noteFinanceDraft.usefulLifeMonths);
      const validStartMonth = /^\d{4}-(0[1-9]|1[0-2])$/.test(noteFinanceDraft.startMonth);
      if (!Number.isFinite(amount) || amount <= 0 || !Number.isInteger(usefulLifeMonths)
        || usefulLifeMonths < 1 || !validStartMonth) return;
      const commandType = locale === "fr" ? "investissement" : "investment";
      command = `/${commandType} ${label} | ${amount} | ${usefulLifeMonths} | ${noteFinanceDraft.startMonth} | ${projectName}`;
    } else {
      const monthlyPayment = noteFinanceDraft.monthlyPayment.trim()
        ? parseFinanceAmount(noteFinanceDraft.monthlyPayment)
        : 0;
      const annualRate = noteFinanceDraft.annualRate.trim()
        ? parseFinanceAmount(noteFinanceDraft.annualRate)
        : 0;
      if (!Number.isFinite(amount) || amount <= 0 || !Number.isFinite(monthlyPayment) || monthlyPayment < 0
        || !Number.isFinite(annualRate) || annualRate < 0) return;
      const commandType = locale === "fr" ? "dette" : "debt";
      command = `/${commandType} ${label} | ${amount} | ${monthlyPayment} | ${annualRate} | ${projectName}`;
    }
    const content = selectedNote.content.trim()
      ? `${selectedNote.content.trim()}\n\n${command}`
      : command;
    updateNote({ content });
    setNoteFinanceFormOpen(false);
    setNoteFinanceDraft({ kind: "revenue", projectId: "", label: "", amount: "", amountBasis: "ht", frequency: "monthly", usefulLifeMonths: "36", startMonth: monthKeyOffset(0), monthlyPayment: "", annualRate: "" });
  }

  function removeInvestment(projectId: string, investmentId: string) {
    setWorkspace((current) => ({
      ...current,
      projects: current.projects.map((project) => project.id === projectId
        ? { ...project, investments: (project.investments ?? []).filter((investment) => investment.id !== investmentId) }
        : project),
    }));
  }

  function addTask(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedProject || !taskDraft.trim()) return;
    const task: Task = {
      id: `task-${Date.now()}`,
      text: taskDraft.trim(),
      done: false,
    };
    setWorkspace((current) => ({
      ...current,
      projects: current.projects.map((project) =>
        project.id === selectedProject.id
          ? { ...project, tasks: [...(project.tasks ?? []), task] }
          : project,
      ),
    }));
    setTaskDraft("");
  }

  function toggleTask(taskId: string) {
    if (!selectedProject) return;
    setWorkspace((current) => ({
      ...current,
      projects: current.projects.map((project) =>
        project.id === selectedProject.id
          ? {
              ...project,
              tasks: (project.tasks ?? []).map((task) =>
                task.id === taskId ? { ...task, done: !task.done } : task,
              ),
            }
          : project,
      ),
    }));
  }

  function saveTaskEdit() {
    if (!selectedProject || !editingTaskId || !taskEditDraft.trim()) return;
    setWorkspace((current) => ({
      ...current,
      projects: current.projects.map((project) => project.id === selectedProject.id
        ? { ...project, tasks: (project.tasks ?? []).map((task) => task.id === editingTaskId ? { ...task, text: taskEditDraft.trim() } : task) }
        : project),
    }));
    setEditingTaskId("");
    setTaskEditDraft("");
  }

  function removeTask(taskId: string) {
    if (!selectedProject) return;
    setWorkspace((current) => ({
      ...current,
      projects: current.projects.map((project) => project.id === selectedProject.id
        ? { ...project, tasks: (project.tasks ?? []).filter((task) => task.id !== taskId) }
        : project),
    }));
    if (editingTaskId === taskId) setEditingTaskId("");
  }

  function beginEntryEdit(entry: Entry) {
    setEditingEntryId(entry.id);
    setEntryEditDraft({
      label: entry.label,
      amount: String(entry.amount),
      kind: entry.kind,
      frequency: entry.frequency ?? "one-time",
    });
  }

  function saveEntryEdit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedProject || !editingEntryId || !entryEditDraft.label.trim()) return;
    const amount = Number(entryEditDraft.amount);
    if (!Number.isFinite(amount) || amount <= 0) return;
    setWorkspace((current) => ({
      ...current,
      projects: current.projects.map((project) => project.id === selectedProject.id
        ? { ...project, entries: project.entries.map((entry) => entry.id === editingEntryId ? { ...entry, ...entryEditDraft, label: entryEditDraft.label.trim(), amount } : entry) }
        : project),
    }));
    setEditingEntryId("");
  }

  function removeEntry(entryId: string) {
    if (!selectedProject) return;
    setWorkspace((current) => ({
      ...current,
      projects: current.projects.map((project) => project.id === selectedProject.id
        ? { ...project, entries: project.entries.filter((entry) => entry.id !== entryId) }
        : project),
    }));
    if (editingEntryId === entryId) setEditingEntryId("");
  }

  function saveMemberEdit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedProject || editingMemberIndex === null || !memberEditDraft.name.trim()) return;
    const salaryAmount = memberEditDraft.salaryAmount.trim() ? Number(memberEditDraft.salaryAmount) : 0;
    const bonusAmount = memberEditDraft.bonusAmount.trim() ? Number(memberEditDraft.bonusAmount) : 0;
    const bonusMonthIsValid = /^\d{4}-(0[1-9]|1[0-2])$/.test(memberEditDraft.bonusMonth);
    if (!Number.isFinite(salaryAmount) || salaryAmount < 0
      || !Number.isFinite(bonusAmount) || bonusAmount < 0
      || (bonusAmount > 0 && !bonusMonthIsValid)) return;
    const details: MemberDetails = {
      role: memberEditDraft.role.trim() || defaultMemberDetails(editingMemberIndex).role,
      salaryAmount,
      salaryFrequency: memberEditDraft.salaryFrequency,
      bonusAmount,
      bonusMonth: bonusAmount > 0 ? memberEditDraft.bonusMonth : "",
      noteIds: memberEditDraft.noteIds,
      color: memberEditDraft.color,
    };
    setWorkspace((current) => ({
      ...current,
      projects: current.projects.map((project) => project.id === selectedProject.id
        ? {
            ...project,
            members: project.members.map((member, index) => index === editingMemberIndex ? memberEditDraft.name.trim() : member),
            memberDetails: project.members.map((_member, index) => index === editingMemberIndex ? details : projectMemberDetails(project, index)),
          }
        : project),
    }));
    setEditingMemberIndex(null);
    setMemberEditDraft({ name: "", role: "", salaryAmount: "", salaryFrequency: "annual", bonusAmount: "", bonusMonth: "", noteIds: [], color: "mint" });
  }

  function removeMember(memberIndex: number) {
    if (!selectedProject) return;
    setWorkspace((current) => ({
      ...current,
      projects: current.projects.map((project) => project.id === selectedProject.id
        ? {
            ...project,
            members: project.members.filter((_member, index) => index !== memberIndex),
            memberDetails: project.members.filter((_member, index) => index !== memberIndex).map((_member, index) => {
              const originalIndex = index < memberIndex ? index : index + 1;
              return projectMemberDetails(project, originalIndex);
            }),
          }
        : project),
    }));
    if (editingMemberIndex === memberIndex) setEditingMemberIndex(null);
  }

  function attachNoteToProject(noteId: string) {
    if (!selectedProject || !noteId) return;
    setWorkspace((current) => ({
      ...current,
      projects: current.projects.map((project) =>
        project.id === selectedProject.id
          ? syncProjectNoteFinance(
              { ...project, noteIds: Array.from(new Set([...projectNoteIds(project), noteId])) },
              noteId,
              current.notes.find((note) => note.id === noteId)?.content ?? "",
            )
          : project,
      ),
    }));
  }

  function unlinkNoteFromProject(noteId: string) {
    if (!selectedProject) return;
    setWorkspace((current) => ({
      ...current,
      projects: current.projects.map((project) => project.id === selectedProject.id
        ? syncProjectNoteFinance(
            { ...project, noteIds: projectNoteIds(project).filter((id) => id !== noteId), sourceNoteId: project.sourceNoteId === noteId ? undefined : project.sourceNoteId },
            noteId,
            "",
          )
        : project),
    }));
  }

  async function removeNote(noteId: string) {
    try {
      await spaceApiRequest(`/api/notes/${encodeURIComponent(noteId)}`, selectedSpaceId, {
        method: "DELETE",
      });
    } catch {
      setSaveState("error");
      return;
    }
    const remaining = workspace.notes.filter((note) => note.id !== noteId);
    setWorkspace((current) => ({
      ...current,
      notes: remaining,
      projects: current.projects.map((project) => syncProjectNoteFinance({
          ...project,
          noteIds: projectNoteIds(project).filter((id) => id !== noteId),
          sourceNoteId: project.sourceNoteId === noteId ? undefined : project.sourceNoteId,
        }, noteId, "")),
      graphPositions: Object.fromEntries(Object.entries(current.graphPositions).filter(([id]) => id !== noteId)),
    }));
    setSelectedNoteId(remaining[0]?.id ?? "");
  }

  const noteLinks = selectedNote
    ? Array.from(
        selectedNote.content.matchAll(/\[\[([^\]]+)\]\]/g),
        (match) => match[1],
      )
        .map((title) => resolveNoteLink(title, workspace.notes))
        .filter((note): note is Note => Boolean(note))
    : [];
  const linkedProjects = selectedNote
    ? workspace.projects.filter((project) => projectNoteIds(project).includes(selectedNote.id))
    : [];
  const statisticsLinks = new Map<string, { source: Note; target: Note }>();
  workspace.notes.forEach((source) => {
    Array.from(source.content.matchAll(/\[\[([^\]]+)\]\]/g), (match) => match[1]).forEach((reference) => {
      const target = resolveNoteLink(reference, workspace.notes);
      if (!target || target.id === source.id) return;
      statisticsLinks.set([source.id, target.id].sort().join("::"), { source, target });
    });
  });
  const noteConnectionCounts = new Map(workspace.notes.map((note) => [note.id, 0]));
  statisticsLinks.forEach(({ source, target }) => {
    noteConnectionCounts.set(source.id, (noteConnectionCounts.get(source.id) ?? 0) + 1);
    noteConnectionCounts.set(target.id, (noteConnectionCounts.get(target.id) ?? 0) + 1);
  });
  const connectedNoteCount = Array.from(noteConnectionCounts.values()).filter((count) => count > 0).length;
  const mostConnectedNotes = workspace.notes
    .map((note) => ({ note, connections: noteConnectionCounts.get(note.id) ?? 0 }))
    .filter((entry) => entry.connections > 0)
    .sort((left, right) => right.connections - left.connections || left.note.title.localeCompare(right.note.title))
    .slice(0, 5);
  const maxNoteConnections = mostConnectedNotes[0]?.connections ?? 1
  const rootNoteCount = workspace.notes.filter((note) => isRootFolder(note.folder)).length;
  const folderStatistics = folderPaths.map((folderPath) => ({
    folderPath,
    depth: folderPath.split("/").length,
    noteCount: workspace.notes.filter((note) => note.folder === folderPath || note.folder.startsWith(`${folderPath}/`)).length,
  }));
  const noteGraphNodes = workspace.notes.map((note, index) => {
    const mentionLinks = taggedPeopleInContent(note.content, workspace.projects)
      .map((person) => `[[${person.id}]]`)
      .join("\n");
    return {
      ...note,
      content: [note.content, mentionLinks].filter(Boolean).join("\n"),
      color: noteDisplayColor(note),
      positionSaved: Boolean(workspace.graphPositions[note.id]),
      ...(workspace.graphPositions[note.id] ??
        graphPositions[index] ?? {
          x: 430 + Math.cos(index * 2.4) * 230,
          y: 300 + Math.sin(index * 2.4) * 190,
        }),
    };
  });
  const teamGraphNodes = workspace.projects.flatMap((project, projectIndex) =>
    project.members.map((member, index) => {
      const id = `team:${project.id}:${index}`;
      const details = projectMemberDetails(project, index);
      const content = details.noteIds
        .map((noteId) => workspace.notes.find((note) => note.id === noteId))
        .filter((note): note is Note => Boolean(note))
        .map((note) => `[[${note.filePath ?? note.title}]]`)
        .join("\n");
      const fallbackIndex = workspace.notes.length + projectIndex * 5 + index;
      return {
        id,
        title: member,
        folder: `${t.team} · ${project.name}`,
        content,
        color: noteColorHex(details.color),
        kind: "team" as const,
        projectId: project.id,
        positionSaved: Boolean(workspace.graphPositions[id]),
        ...(workspace.graphPositions[id] ?? graphPositions[fallbackIndex] ?? {
          x: 430 + Math.cos(fallbackIndex * 2.4) * 230,
          y: 300 + Math.sin(fallbackIndex * 2.4) * 190,
        }),
      };
    }),
  );
  const teamNodeCount = workspace.projects.reduce((total, project) => total + project.members.length, 0);
  const folderGraphNodes = folderPaths.map((folderPath, index) => {
    const id = `folder:${folderPath}`;
    const separator = folderPath.lastIndexOf("/");
    const parentPath = separator < 0 ? "" : folderPath.slice(0, separator);
    const fallbackIndex = workspace.notes.length + teamNodeCount + index;
    return {
      id,
      title: folderPath.slice(separator + 1),
      folder: parentPath,
      folderPath,
      content: "",
      color: folderColor(folderPath),
      kind: "folder" as const,
      positionSaved: Boolean(workspace.graphPositions[id]),
      ...(workspace.graphPositions[id] ?? graphPositions[fallbackIndex] ?? {
        x: 430 + Math.cos(fallbackIndex * 2.4) * 230,
        y: 300 + Math.sin(fallbackIndex * 2.4) * 190,
      }),
    };
  });
  const graphNodes = [...noteGraphNodes, ...teamGraphNodes, ...folderGraphNodes];

    function dismissUpdateNotice() {
      if (!availableVersion) return;
      setDismissedUpdateVersion(availableVersion);
      try {
        window.localStorage.setItem(dismissedUpdateStorageKey, availableVersion);
      } catch {
        // The notice remains dismissible even when browser storage is unavailable.
      }
    }

  return (
    <div className={`app-shell ${theme === "dark" ? "theme-dark" : ""}`}>
      <aside className={`sidebar ${mobileOpen ? "sidebar-open" : ""} ${sidebarCollapsed ? "sidebar-collapsed" : ""}`}>
        <div className="brand-row">
          <div className="brand-mark" aria-hidden="true">
            <span />
            <span />
            <span />
          </div>
          <span className="brand-name">crossvia</span>
          <button
            type="button"
            className="icon-button sidebar-navigation-toggle"
            title={sidebarCollapsed ? t.expandNavigation : t.collapseNavigation}
            aria-label={sidebarCollapsed ? t.expandNavigation : t.collapseNavigation}
            aria-pressed={sidebarCollapsed}
            aria-controls="main-nav"
            onClick={() => setSidebarCollapsed((collapsed) => !collapsed)}
          >
            <ChevronDown className="sidebar-navigation-toggle-icon" size={17} />
          </button>
          <button
            className="icon-button sidebar-close"
            aria-label={t.hideMenu}
            onClick={() => setMobileOpen(false)}
          >
            <X size={18} />
          </button>
        </div>
        <div className="workspace-switcher">
          <div className="emoji-picker-anchor workspace-emoji-anchor">
            <button
              type="button"
              className="workspace-avatar"
              title={t.workspaceIcon}
              aria-label={t.workspaceIcon}
              onClick={() => setOpenEmojiPickerFor((current) => current === "workspace" ? null : "workspace")}
            >
              {workspace.workspaceIcon || "A"}
            </button>
            {openEmojiPickerFor === "workspace" && (
              <div className="emoji-picker" role="group" aria-label={t.chooseEmoji}>
                {emojiOptions.map((emoji) => (
                  <button
                    type="button"
                    key={emoji}
                    title={`${t.chooseEmoji}: ${emoji}`}
                    aria-label={`${t.chooseEmoji}: ${emoji}`}
                    onClick={() => {
                      setWorkspace((current) => ({ ...current, workspaceIcon: emoji }));
                      setOpenEmojiPickerFor(null);
                    }}
                  >{emoji}</button>
                ))}
                <button
                  type="button"
                  className="emoji-reset"
                  onClick={() => {
                    setWorkspace((current) => ({ ...current, workspaceIcon: "" }));
                    setOpenEmojiPickerFor(null);
                  }}
                ><RotateCcw size={14} />{t.resetEmoji}</button>
              </div>
            )}
          </div>
          {editingWorkspaceName ? (
            <form className="workspace-name-form" onSubmit={saveWorkspaceName}>
              <input
                autoFocus
                value={workspaceNameDraft}
                onChange={(event) => setWorkspaceNameDraft(event.target.value)}
                aria-label={t.workspaceName}
              />
              <button
                className="icon-button mini-icon"
                type="submit"
                title={t.save}
              >
                <Check size={14} />
              </button>
              <button
                className="icon-button mini-icon"
                type="button"
                title={t.cancel}
                onClick={() => {
                  setWorkspaceNameDraft(workspace.workspaceName);
                  setEditingWorkspaceName(false);
                }}
              >
                <X size={14} />
              </button>
            </form>
          ) : (
            <div className="workspace-meta">
              <select
                className="workspace-select"
                value={selectedSpaceId}
                aria-label={t.workspace}
                disabled={!loaded || dirtyNoteIds.length > 0}
                onChange={(event) => setSelectedSpaceId(event.target.value)}
              >
                {spaces.map((space) => (
                  <option key={space.id} value={space.id}>
                    {space.icon ? `${space.icon} ${space.name}` : space.name}
                  </option>
                ))}
              </select>
              <span>{t.workspace}</span>
            </div>
          )}
          <button
            className="icon-button mini-icon workspace-add"
            title={t.newSpace}
            aria-label={t.newSpace}
            onClick={() => setSpaceFormOpen((open) => !open)}
          >
            <Plus size={14} />
          </button>
          <button
            className="icon-button mini-icon workspace-rename"
            title={t.renameWorkspace}
            aria-label={t.renameWorkspace}
            onClick={() => {
              setWorkspaceNameDraft(workspace.workspaceName);
              setEditingWorkspaceName(true);
            }}
          >
            <Pencil size={13} />
          </button>
          {selectedSpaceId !== "camping" && spaces.length > 1 && (
            <button
              className="icon-button mini-icon workspace-delete"
              type="button"
              title={t.deleteWorkspace}
              aria-label={`${t.deleteWorkspace}: ${spaces.find((space) => space.id === selectedSpaceId)?.name ?? ""}`}
              disabled={!loaded || dirtyNoteIds.length > 0}
              onClick={() => void deleteCurrentWorkspace()}
            >
              <Trash2 size={13} />
            </button>
          )}
        </div>
        {spaceFormOpen && (
          <form className="space-create-form" onSubmit={createSpace}>
            <input
              autoFocus
              value={spaceNameDraft}
              onChange={(event) => setSpaceNameDraft(event.target.value)}
              placeholder={t.spaceName}
              aria-label={t.spaceName}
            />
            <button className="icon-button mini-icon" type="submit" title={t.createSpace}>
              <Check size={14} />
            </button>
            <button
              className="icon-button mini-icon"
              type="button"
              title={t.cancel}
              onClick={() => setSpaceFormOpen(false)}
            >
              <X size={14} />
            </button>
          </form>
        )}
        <div className={`main-nav-section${pageNavigationCompact ? " main-nav-section-compact" : ""}`}>
          <div className="main-nav-heading">
            <span>{t.mainNavigation}</span>
            <button
              type="button"
              className="icon-button main-nav-toggle"
              title={pageNavigationCompact ? t.expandPageNavigation : t.collapsePageNavigation}
              aria-label={pageNavigationCompact ? t.expandPageNavigation : t.collapsePageNavigation}
              aria-pressed={pageNavigationCompact}
              aria-controls="main-nav"
              onClick={() => setPageNavigationCompact((compact) => !compact)}
            >
              <ChevronDown className={`main-nav-toggle-icon${pageNavigationCompact ? " is-collapsed" : ""}`} size={15} />
            </button>
          </div>
          <nav className={`main-nav${pageNavigationCompact ? " main-nav-compact" : ""}`} id="main-nav" aria-label={t.mainNavigation}>
          <button
            className={`nav-item ${view === "notes" ? "nav-active" : ""}`}
            title={t.notes}
            aria-label={t.notes}
            onClick={() => {
              setView("notes");
              setMobileOpen(false);
            }}
          >
            <FilePlus2 size={17} />
            <span>{t.notes}</span>
            <span className="nav-count">{workspace.notes.length}</span>
          </button>
          <button
            className={`nav-item ${view === "projects" ? "nav-active" : ""}`}
            title={t.projects}
            aria-label={t.projects}
            onClick={() => {
              setView("projects");
              setMobileOpen(false);
            }}
          >
            <FolderKanban size={17} />
            <span>{t.projects}</span>
            <span className="nav-count">{workspace.projects.length}</span>
          </button>
          <button
            className={`nav-item ${view === "graph" ? "nav-active" : ""}`}
            title={t.graph}
            aria-label={t.graph}
            onClick={() => {
              setView("graph");
              setMobileOpen(false);
            }}
          >
            <Network size={17} />
            <span>{t.graph}</span>
          </button>
          <button
            className={`nav-item ${view === "statistics" ? "nav-active" : ""}`}
            title={t.statistics}
            aria-label={t.statistics}
            onClick={() => {
              setView("statistics");
              setMobileOpen(false);
            }}
          >
            <BarChart3 size={17} />
            <span>{t.statistics}</span>
          </button>
          <button
            className={`nav-item ${view === "budget" ? "nav-active" : ""}`}
            title={t.budget}
            aria-label={t.budget}
            onClick={() => {
              setView("budget");
              setMobileOpen(false);
            }}
          >
            <WalletCards size={17} />
            <span>{t.budget}</span>
          </button>
          </nav>
        </div>
        <div className="sidebar-divider" />
        <div className="sidebar-section-heading">
          <div className="tree-heading-label">
            <span>{view === "projects" && selectedProject ? t.projectPages : t.yourNotes}</span>
            <span className="tree-count">{sidebarNotes.length}</span>
          </div>
          <div className="tree-actions">
            {view !== "projects" && (
              <>
                <button
                  className="icon-button mini-icon"
                  title={t.importMarkdown}
                  aria-label={t.importMarkdown}
                  onClick={() => importInput.current?.click()}
                >
                  <Upload size={14} />
                </button>
                <button
                  className="icon-button mini-icon"
                  title={t.createFolder}
                  aria-label={t.createFolder}
                  onClick={() => {
                    setFolderParent("");
                    setFolderFormOpen((open) => !open);
                  }}
                >
                  <FolderPlus size={14} />
                </button>
              </>
            )}
            <button
              className="icon-button mini-icon"
              title={view === "projects" && selectedProject ? t.newProjectNote : t.newNote}
              aria-label={view === "projects" && selectedProject ? t.newProjectNote : t.newNote}
              onClick={() => view === "projects" && selectedProject ? createProjectNote() : void createNote()}
            >
              <Plus size={15} />
            </button>
          </div>
        </div>
        <input
          ref={importInput}
          className="hidden-file-input"
          type="file"
          accept=".md,text/markdown"
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (file) void importMarkdown(file);
            event.currentTarget.value = "";
          }}
        />
        {folderFormOpen && !folderParent && (
          <form className="folder-inline-form" onSubmit={addFolder}>
            <input
              autoFocus
              value={folderNameDraft}
              onChange={(event) => setFolderNameDraft(event.target.value)}
              placeholder={t.folderName}
              aria-label={t.folderName}
            />
            <button
              className="icon-button mini-icon"
              type="submit"
              title={t.save}
            >
              <Check size={14} />
            </button>
            <button
              className="icon-button mini-icon"
              type="button"
              title={t.cancel}
              onClick={() => setFolderFormOpen(false)}
            >
              <X size={14} />
            </button>
          </form>
        )}
        <label className="sidebar-search">
          <Search size={14} />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={t.search}
          />
          {query && (
            <button
              className="search-clear"
              aria-label={t.clearSearch}
              onClick={() => setQuery("")}
            >
              <X size={13} />
            </button>
          )}
        </label>
        <details className="folder-color-panel">
          <summary><Palette size={14} />{t.folderColor}</summary>
          <div className="folder-color-controls">
            <select value={colorFolder} aria-label={t.folderColor} onChange={(event) => setColorFolder(event.target.value)}>
              {Array.from(new Set(["Unfiled", ...folders])).map((folder) => <option value={folder} key={folder}>{isRootFolder(folder) ? t.unfiled : folder}</option>)}
            </select>
            <label className="folder-color-input" title={t.folderColor}>
              <span style={{ backgroundColor: folderColor(colorFolder) }} />
              <input type="color" value={folderColor(colorFolder)} aria-label={`${t.folderColor}: ${colorFolder}`} onChange={(event) => assignFolderColor(event.target.value)} />
            </label>
            <button className="icon-button mini-icon" type="button" title={t.resetFolderColor} aria-label={t.resetFolderColor} disabled={!workspace.folderColors[colorFolder]} onClick={resetFolderColor}><X size={13} /></button>
          </div>
        </details>
        <div
          className="notes-scroll"
          onDragOver={(event) => {
            event.preventDefault();
            if (!(event.target as HTMLElement).closest(".folder-group")) setDragOverFolder("Unfiled");
          }}
          onDrop={(event) => handleNoteDrop(event, "Unfiled")}
        >
          {rootNotes.length > 0 && (
            <section
              className={`root-note-list ${dragOverFolder === "Unfiled" ? "folder-drop-target" : ""}`}
              onDragOver={(event) => {
                event.preventDefault();
                setDragOverFolder("Unfiled");
              }}
              onDrop={(event) => handleNoteDrop(event, "Unfiled")}
            >
              {rootNotes.map(renderNoteRow)}
            </section>
          )}
          {sidebarFolders.map((folder) => {
            const segments = folder.split("/");
            const depth = segments.length - 1;
            const hasCollapsedAncestor = segments
              .slice(0, -1)
              .some((_segment, index) => collapsedFolders.includes(segments.slice(0, index + 1).join("/")));
            if (hasCollapsedAncestor) return null;
            const folderNotes = filteredNotes.filter(
              (note) => note.folder === folder,
            );
            if (!folderNotes.length && query) return null;
            const collapsed = collapsedFolders.includes(folder);
            const hasContents =
              sidebarNotes.some(
                (note) =>
                  note.folder === folder ||
                  note.folder.startsWith(`${folder}/`),
              ) || sidebarFolders.some((child) => child.startsWith(`${folder}/`));
            return (
              <section
                className={`folder-group ${dragOverFolder === folder ? "folder-drop-target" : ""}`}
                key={folder}
                style={{ paddingLeft: `${Math.min(depth, 5) * 12}px` }}
                onDragOver={(event) => {
                  event.preventDefault();
                  event.stopPropagation();
                  setDragOverFolder(folder);
                }}
                onDrop={(event) => handleNoteDrop(event, folder)}
              >
                <div className="folder-heading">
                  <button
                    className="folder-label"
                    aria-expanded={!collapsed}
                    draggable={folder !== "Unfiled" && folder !== "Sans dossier"}
                    onDragStart={(event) => {
                      event.stopPropagation();
                      event.dataTransfer.setData("application/x-crossvia-folder", folder);
                      event.dataTransfer.effectAllowed = "move";
                    }}
                    onDragEnd={() => setDragOverFolder(null)}
                    onClick={() =>
                      setCollapsedFolders((current) =>
                        collapsed
                          ? current.filter((value) => value !== folder)
                          : [...current, folder],
                      )
                    }
                  >
                    <ChevronRight
                      className={`folder-chevron ${collapsed ? "" : "folder-chevron-open"}`}
                      size={13}
                    />
                    <Folder size={14} style={{ color: folderColor(folder) }} />
                    <span>{folder}</span>
                    <span className="folder-count">{folderNotes.length}</span>
                  </button>
                  <div className="folder-actions">
                    <button
                      className="icon-button mini-icon"
                      title={view === "projects" ? t.newProjectNote : t.newNote}
                      aria-label={`${view === "projects" ? t.newProjectNote : t.newNote}: ${folder}`}
                      onClick={() => void createNote(folder, view === "projects" ? selectedProject?.id : undefined)}
                    >
                      <FilePlus2 size={13} />
                    </button>
                    {view !== "projects" && folder !== "Unfiled" && folder !== "Sans dossier" && (
                      <>
                        <button
                          className="icon-button mini-icon"
                          title={t.createFolder}
                          aria-label={`${t.createFolder}: ${folder}`}
                          onClick={() => {
                            setFolderParent(folder);
                            setFolderFormOpen(true);
                          }}
                        >
                          <FolderPlus size={13} />
                        </button>
                        <button
                          className="icon-button mini-icon"
                          title={t.renameFolder}
                          aria-label={`${t.renameFolder}: ${folder}`}
                          onClick={() => {
                            setEditingFolder(folder);
                            setFolderRenameDraft(folder.split("/").pop() ?? folder);
                          }}
                        >
                          <Pencil size={12} />
                        </button>
                        <button
                          className="icon-button mini-icon folder-delete"
                          title={t.deleteFolder}
                          aria-label={`${t.deleteFolder}: ${folder}`}
                          disabled={hasContents}
                          onClick={() => void deleteFolder(folder)}
                        >
                          <Trash2 size={12} />
                        </button>
                      </>
                    )}
                  </div>
                </div>
                {folderFormOpen && folderParent === folder && (
                  <form className="folder-inline-form" onSubmit={addFolder}>
                    <input
                      autoFocus
                      value={folderNameDraft}
                      onChange={(event) =>
                        setFolderNameDraft(event.target.value)
                      }
                      placeholder={t.folderName}
                      aria-label={t.folderName}
                    />
                    <button
                      className="icon-button mini-icon"
                      type="submit"
                      title={t.save}
                    >
                      <Check size={14} />
                    </button>
                    <button
                      className="icon-button mini-icon"
                      type="button"
                      title={t.cancel}
                      onClick={() => setFolderFormOpen(false)}
                    >
                      <X size={14} />
                    </button>
                  </form>
                )}
                {editingFolder === folder && (
                  <form className="folder-inline-form" onSubmit={renameFolder}>
                    <input
                      autoFocus
                      value={folderRenameDraft}
                      onChange={(event) =>
                        setFolderRenameDraft(event.target.value)
                      }
                      aria-label={t.renameFolder}
                    />
                    <button
                      className="icon-button mini-icon"
                      type="submit"
                      title={t.save}
                    >
                      <Check size={14} />
                    </button>
                    <button
                      className="icon-button mini-icon"
                      type="button"
                      title={t.cancel}
                      onClick={() => setEditingFolder("")}
                    >
                      <X size={14} />
                    </button>
                  </form>
                )}
                {!collapsed && folderNotes.map(renderNoteRow)}
              </section>
            );
          })}
          {filteredNotes.length === 0 && (query ? (
            <p className="empty-search">{t.noResults}</p>
          ) : (
            <div className="tree-empty-state">
              <FileText size={17} />
              <p>{view === "projects" && selectedProject ? t.noProjectNotes : t.noNotesYet}</p>
              {view === "projects" && selectedProject ? (
                <button type="button" onClick={() => void createProjectNote()}>
                  <Plus size={13} />{t.newProjectNote}
                </button>
              ) : view !== "projects" ? (
                <button type="button" onClick={() => void createNote()}>
                  <Plus size={13} />{t.newNote}
                </button>
              ) : null}
            </div>
          ))}
        </div>
        <div className="sidebar-bottom">
          <div className="appearance-row">
            <button
              className="appearance-button"
              title={theme === "light" ? t.dark : t.light}
              aria-label={theme === "light" ? t.dark : t.light}
              onClick={() => setTheme(theme === "light" ? "dark" : "light")}
            >
              {theme === "light" ? <Moon size={16} /> : <Sun size={16} />}
              <span>{theme === "light" ? t.dark : t.light}</span>
            </button>
            <div className="language-switch" aria-label={t.language}>
              <button
                className={locale === "en" ? "language-active" : ""}
                onClick={() => setLocale("en")}
              >
                EN
              </button>
              <button
                className={locale === "fr" ? "language-active" : ""}
                onClick={() => setLocale("fr")}
              >
                FR
              </button>
            </div>
          </div>
          <div className="installed-version">
            {installedVersion && <span>Crossvia {installedVersion}</span>}
            <a href="https://github.com/czantoine/crossvia" target="_blank" rel="noreferrer">GitHub</a>
            <a href="https://czantoine.github.io/crossvia/operations/" target="_blank" rel="noreferrer">Docs</a>
          </div>
        </div>
      </aside>
      {mobileOpen && (
        <button
          className="mobile-scrim"
          aria-label={t.hideMenu}
          onClick={() => setMobileOpen(false)}
        />
      )}
      <section className="main-shell">
        {availableVersion && availableVersion !== dismissedUpdateVersion && (
          <div className="update-notice" role="status" aria-live="polite">
            <div className="update-notice-copy">
              <strong>{t.updateAvailable.replace("{version}", availableVersion)}</strong>
            </div>
            <a
              href="https://czantoine.github.io/crossvia/operations/#update-an-installation"
              target="_blank"
              rel="noreferrer"
            >
              {t.updateInstructions}
            </a>
            <button
              type="button"
              className="icon-button update-notice-dismiss"
              aria-label={t.dismissUpdate}
              title={t.dismissUpdate}
              onClick={dismissUpdateNotice}
            >
              <X size={16} />
            </button>
          </div>
        )}
        <header className="topbar">
          <button
            className="icon-button mobile-menu"
            aria-label={t.showMenu}
            onClick={() => setMobileOpen(true)}
          >
            <Menu size={19} />
          </button>
          <div className="breadcrumbs">
            <span>{workspace.workspaceName}</span>
            <ChevronRight size={14} />
            <strong>
              {view === "notes"
                ? t.notes
                : view === "projects"
                  ? t.projects
                  : view === "graph"
                    ? t.graph
                    : view === "statistics"
                      ? t.statistics
                      : t.budget}
            </strong>
          </div>
          <div className="topbar-actions">
            {(view === "projects" || view === "budget") && (
              <label className="currency-control">
                <span>{t.currency}</span>
                <select
                  value={workspace.settings.currency}
                  aria-label={t.currency}
                  onChange={(event) =>
                    setWorkspace((current) => ({
                      ...current,
                      settings: {
                        ...current.settings,
                        currency: event.target.value,
                      },
                    }))
                  }
                >
                  <option value="USD">USD</option>
                  <option value="EUR">EUR</option>
                  <option value="CAD">CAD</option>
                  <option value="GBP">GBP</option>
                </select>
              </label>
            )}
            <button
              className={`save-indicator save-${saveState}`}
              disabled={saveState !== "error"}
              onClick={() => {
                setRetryToken((current) => current + 1);
                setDirtyNoteIds([...dirtyNoteIds]);
              }}
            >
              <span className={`save-dot ${saveState}`} />
              {saveState === "saving"
                ? t.saving
                : saveState === "error"
                  ? t.saveError
                  : t.saved}
            </button>
            {view === "notes" && (
              <button
                className="primary-button top-new-note"
                onClick={createNote}
              >
                <Plus size={16} />
                {t.newNote}
              </button>
            )}
          </div>
        </header>
        <main className="page-content">
          {view === "notes" && selectedNote && (
            <div className="note-workspace page-enter">
              <div className="document-column">
                <div className="document-toolbar">
                  <div className="document-path">
                    <span>{selectedNote.filePath ?? selectedNote.folder}</span>
                    <ChevronRight size={13} />
                    <span>
                      {t.updated} {selectedNote.updated}
                    </span>
                  </div>
                  <select
                    className="folder-select"
                    value={selectedNote.folder}
                    aria-label={t.moveToFolder}
                    onChange={(event) =>
                      updateNote({ folder: event.target.value })
                    }
                  >
                    {Array.from(new Set(["Unfiled", ...folders])).map(
                      (folder) => (
                        <option value={folder} key={folder}>
                          {folder === "Unfiled" ? t.unfiled : folder}
                        </option>
                      ),
                    )}
                  </select>
                  <div className="document-actions">
                    <button
                      className="convert-project-button"
                      onClick={createProjectFromNote}
                    >
                      <FolderKanban size={14} />
                      {t.toProject}
                    </button>
                    <label className="export-format-control">
                      <Download size={14} aria-hidden="true" />
                      <select
                        aria-label={t.exportNote}
                        value=""
                        onChange={(event) => {
                          const format = event.target.value as "markdown" | "html" | "pdf";
                          if (format) downloadNote(format);
                        }}
                      >
                        <option value="">{t.exportNote}</option>
                        <option value="markdown">{t.exportMarkdown}</option>
                        <option value="html">{t.exportHtml}</option>
                        <option value="pdf">{t.exportPdf}</option>
                      </select>
                    </label>
                    <button
                      className="icon-button delete-note"
                      title={t.remove}
                      aria-label={t.remove}
                      onClick={() => void removeNote(selectedNote.id)}
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                </div>
                <article className="document">
                  <input
                    className="title-input"
                    value={selectedNote.title}
                    onChange={(event) =>
                      updateNote({ title: event.target.value })
                    }
                    placeholder={t.titlePlaceholder}
                    aria-label={t.titlePlaceholder}
                  />
                  <div className="document-meta">
                    {!isRootFolder(selectedNote.folder) && (
                      <>
                        <span className="document-tag">
                          <Tag size={13} />
                          {selectedNote.folder}
                        </span>
                        <span className="meta-separator">·</span>
                      </>
                    )}
                    <span>{t.updated} {selectedNote.updated}</span>
                    {!noteUsesFolderColor(selectedNote) && <div className="note-color-picker" role="group" aria-label={t.noteColor}>
                      {noteColorOptions.map((option) => {
                        const label = locale === "fr" ? option.french : option.english;
                        return (
                          <button
                            type="button"
                            className="note-color-option"
                            key={option.value}
                            title={`${t.noteColor}: ${label}`}
                            aria-label={`${t.noteColor}: ${label}`}
                            aria-pressed={selectedNote.color === option.value}
                            onClick={() => updateNote({ color: option.value })}
                          >
                            <span style={{ backgroundColor: option.hex }} />
                          </button>
                        );
                      })}
                    </div>}
                  </div>
                  <div className={`markdown-workbench${markdownPaneView === "graph" ? " markdown-workbench-graph" : ""}`}>
                    <section className="markdown-source-pane">
                      <div className="markdown-source-toolbar">
                        <label className="markdown-pane-label" htmlFor={`markdown-${selectedNote.id}`}>
                          {t.markdown}
                        </label>
                        <button
                          type="button"
                          className="note-investment-trigger"
                          aria-expanded={noteFinanceFormOpen}
                          onClick={() => {
                            const linkedProject = workspace.projects.find((project) => projectNoteIds(project).includes(selectedNote.id));
                            const titleProject = workspace.projects.find((project) => project.name.toLocaleLowerCase() === selectedNote.title.toLocaleLowerCase());
                            setNoteFinanceDraft((current) => ({
                              ...current,
                              projectId: linkedProject?.id ?? titleProject?.id ?? "__create_from_note__",
                              startMonth: monthKeyOffset(0),
                            }));
                            setNoteFinanceFormOpen((open) => !open);
                          }}
                        >
                          <WalletCards size={13} />
                          {t.financeCommandButton}
                        </button>
                      </div>
                      {noteFinanceFormOpen && (
                        <form className="note-investment-form" onSubmit={addNoteFinanceCommand}>
                          <label>
                            <span>{t.financeCommandType}</span>
                            <select value={noteFinanceDraft.kind} onChange={(event) => setNoteFinanceDraft((current) => ({ ...current, kind: event.target.value as NoteFinanceKind }))}>
                              <option value="revenue">{t.financeRevenue}</option>
                              <option value="expense">{t.financeExpense}</option>
                              <option value="investment">{t.financeInvestment}</option>
                              <option value="debt">{t.financeLiability}</option>
                            </select>
                          </label>
                          <label>
                            <span>{t.investmentProject}</span>
                            <select value={noteFinanceDraft.projectId} onChange={(event) => setNoteFinanceDraft((current) => ({ ...current, projectId: event.target.value }))} required>
                              {!workspace.projects.some((project) => project.name.toLocaleLowerCase() === selectedNote.title.toLocaleLowerCase()) && (
                                <option value="__create_from_note__">{t.investmentCreateProject}: {selectedNote.title || t.untitled}</option>
                              )}
                              {workspace.projects.map((project) => <option key={project.id} value={project.id}>{project.name}</option>)}
                            </select>
                          </label>
                          <label>
                            <span>{t.financeCommandLabel}</span>
                            <input value={noteFinanceDraft.label} onChange={(event) => setNoteFinanceDraft((current) => ({ ...current, label: event.target.value }))} required />
                          </label>
                          <label>
                            <span>{noteFinanceDraft.kind === "investment" ? t.investmentAmount : noteFinanceDraft.kind === "debt" ? t.budgetDebtBalance : t.amount}</span>
                            <input type="number" min="0.01" step="0.01" value={noteFinanceDraft.amount} onChange={(event) => setNoteFinanceDraft((current) => ({ ...current, amount: event.target.value }))} required />
                          </label>
                          {noteFinanceDraft.kind !== "debt" && <label>
                            <span>{t.budgetTaxBasis}</span>
                            <select value={noteFinanceDraft.amountBasis} onChange={(event) => setNoteFinanceDraft((current) => ({ ...current, amountBasis: event.target.value as BudgetTaxMode }))}>
                              <option value="ht">{t.budgetHt}</option>
                              <option value="ttc">{t.budgetTtc} ({vatRate}%)</option>
                            </select>
                          </label>}
                          {(noteFinanceDraft.kind === "expense" || noteFinanceDraft.kind === "revenue") && <label>
                            <span>{t.frequency}</span>
                            <select value={noteFinanceDraft.frequency} onChange={(event) => setNoteFinanceDraft((current) => ({ ...current, frequency: event.target.value as NonNullable<Entry["frequency"]> }))}>
                              <option value="one-time">{t.oneTime}</option>
                              <option value="monthly">{t.monthly}</option>
                              <option value="annual">{t.annual}</option>
                            </select>
                          </label>}
                          {noteFinanceDraft.kind === "investment" && <>
                            <label><span>{t.usefulLife}</span><input type="number" min="1" step="1" value={noteFinanceDraft.usefulLifeMonths} onChange={(event) => setNoteFinanceDraft((current) => ({ ...current, usefulLifeMonths: event.target.value }))} required /></label>
                            <label><span>{t.investmentStart}</span><input type="month" value={noteFinanceDraft.startMonth} onChange={(event) => setNoteFinanceDraft((current) => ({ ...current, startMonth: event.target.value }))} required /></label>
                          </>}
                          {noteFinanceDraft.kind === "debt" && <>
                            <label><span>{t.budgetDebtPayment}</span><input type="number" min="0" step="0.01" value={noteFinanceDraft.monthlyPayment} onChange={(event) => setNoteFinanceDraft((current) => ({ ...current, monthlyPayment: event.target.value }))} /></label>
                            <label><span>{t.budgetDebtRate}</span><input type="number" min="0" step="0.01" value={noteFinanceDraft.annualRate} onChange={(event) => setNoteFinanceDraft((current) => ({ ...current, annualRate: event.target.value }))} /></label>
                          </>}
                          <div className="note-investment-form-actions">
                            <button className="secondary-button" type="button" onClick={() => setNoteFinanceFormOpen(false)}>{t.cancel}</button>
                            <button className="primary-button" type="submit"><Plus size={14} />{t.financeCommandSubmit}</button>
                          </div>
                        </form>
                      )}
                      <div
                        className={`markdown-input-wrap${attachmentDropActive ? " markdown-input-wrap-drop-active" : ""}`}
                        onDragEnter={handleNoteDragOver}
                        onDragOver={handleNoteDragOver}
                        onDragLeave={(event) => {
                          if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setAttachmentDropActive(false);
                        }}
                        onDrop={handleAttachmentDrop}
                      >
                        <textarea
                          ref={markdownInput}
                          id={`markdown-${selectedNote.id}`}
                          className="markdown-input"
                          value={selectedNote.content}
                          onChange={(event) => {
                            updateNote({ content: event.target.value });
                            updateCompletion(event.target.value, event.target.selectionStart);
                          }}
                          onClick={(event) => updateCompletion(event.currentTarget.value, event.currentTarget.selectionStart)}
                          onKeyUp={(event) => {
                            if (!["ArrowUp", "ArrowDown", "Enter", "Escape"].includes(event.key)) {
                              updateCompletion(event.currentTarget.value, event.currentTarget.selectionStart);
                            }
                          }}
                          onKeyDown={(event) => {
                            if (!completion || !completionItems.length) return;
                            if (event.key === "ArrowDown" || event.key === "ArrowUp") {
                              event.preventDefault();
                              const direction = event.key === "ArrowDown" ? 1 : -1;
                              setCompletion({
                                ...completion,
                                selectedIndex: (completion.selectedIndex + direction + completionItems.length) % completionItems.length,
                              });
                            } else if (event.key === "Enter") {
                              event.preventDefault();
                              insertCompletion(completionItems[completion.selectedIndex]);
                            } else if (event.key === "Escape") {
                              setCompletion(null);
                            }
                          }}
                          onBlur={() => setCompletion(null)}
                          aria-autocomplete="list"
                          aria-expanded={Boolean(completion && completionItems.length)}
                          aria-controls="markdown-completions"
                          aria-activedescendant={completionItems[completion?.selectedIndex ?? -1] ? `completion-${completionItems[completion?.selectedIndex ?? 0].id}` : undefined}
                          placeholder={t.contentPlaceholder}
                          aria-label={t.contentPlaceholder}
                          spellCheck
                        />
                        {attachmentDropActive && (
                          <div className="markdown-drop-overlay" aria-hidden="true">
                            <Upload size={19} />
                            <span>{locale === "fr" ? "Déposez les images ou documents" : "Drop images or documents"}</span>
                          </div>
                        )}
                        {completion && completionItems.length > 0 && (
                          <div className={`markdown-completions${completion.kind === "finance" ? " markdown-completions-finance" : ""}`} id="markdown-completions" role="listbox" aria-label={completion.kind === "person" ? t.peopleSuggestions : completion.kind === "finance" ? t.financeCommands : t.noteSuggestions}>
                            <span className="markdown-completions-heading">{completion.kind === "person" ? t.peopleSuggestions : completion.kind === "finance" ? t.financeCommands : t.noteSuggestions}</span>
                            {completionItems.map((item, index) => (
                              <button
                                type="button"
                                id={`completion-${item.id}`}
                                className={`markdown-completion-option${completion.selectedIndex === index ? " is-active" : ""}`}
                                key={item.id}
                                role="option"
                                aria-selected={completion.selectedIndex === index}
                                onMouseDown={(event) => event.preventDefault()}
                                onClick={() => insertCompletion(item)}
                              >
                                {completion.kind === "person" ? <Users size={14} /> : completion.kind === "finance" ? <WalletCards size={14} /> : item.kind === "folder" ? <Folder size={14} /> : <FileText size={14} />}
                                <span>{item.label}</span>
                                <small>{item.detail}</small>
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                      {attachmentMessage && <p className="attachment-status" role="status">{attachmentMessage}</p>}
                    </section>
                    <section ref={markdownOutputPane} className="markdown-output-pane" aria-live="polite">
                      <div className="markdown-output-toolbar">
                        <span className="markdown-pane-label">{markdownPaneView === "graph" ? t.graph : t.livePreview}</span>
                        <div className="markdown-view-switch" role="group" aria-label={locale === "fr" ? "Affichage du panneau" : "Panel view"}>
                          <button type="button" className={`markdown-view-option${markdownPaneView === "preview" ? " is-active" : ""}`} aria-pressed={markdownPaneView === "preview"} onClick={() => setMarkdownPaneView("preview")}>
                            <Eye size={13} />{t.livePreview}
                          </button>
                          <button type="button" className={`markdown-view-option${markdownPaneView === "graph" ? " is-active" : ""}`} aria-pressed={markdownPaneView === "graph"} onClick={() => setMarkdownPaneView("graph")}>
                            <Network size={13} />{t.graph}
                          </button>
                        </div>
                      </div>
                      {markdownPaneView === "preview" ? <div className="markdown-preview">
                        <ReactMarkdown
                          remarkPlugins={[remarkGfm]}
                          rehypePlugins={[rehypeRaw, [rehypeSanitize, markdownSanitizeSchema]]}
                          components={{
                            a: ({ href, children }) =>
                              href?.startsWith("https://crossvia.local/note/") ? (
                                <a
                                  href={href}
                                  onClick={(event) => {
                                    event.preventDefault();
                                    openLinkedNote(
                                      decodeURIComponent(
                                        href.slice(
                                          "https://crossvia.local/note/".length,
                                        ),
                                      ),
                                    );
                                  }}
                                >
                                  <FileText size={13} aria-hidden="true" />
                                  {children}
                                </a>
                              ) : href?.startsWith("https://crossvia.local/team/") ? (
                                <a
                                  href={href}
                                  onClick={(event) => {
                                    event.preventDefault();
                                    const projectId = decodeURIComponent(href.slice("https://crossvia.local/team/".length).split("/")[0]);
                                    if (!workspace.projects.some((project) => project.id === projectId)) return;
                                    setSelectedProjectId(projectId);
                                    setView("projects");
                                  }}
                                >
                                  <Folder size={13} aria-hidden="true" />
                                  {children}
                                </a>
                              ) : href?.startsWith("https://crossvia.local/folder/") ? (
                                <a
                                  href={href}
                                  onClick={(event) => {
                                    event.preventDefault();
                                    openLinkedFolder(decodeURIComponent(href.slice("https://crossvia.local/folder/".length)));
                                  }}
                                >
                                  {children}
                                </a>
                              ) : (
                                <a href={href} target="_blank" rel="noreferrer">
                                  {children}
                                </a>
                              ),
                            img: ({ src, alt, title }) => {
                              if (!src) return null;
                              const imageKey = `${selectedNote.id}:${src}`;
                              const isSelected = selectedMarkdownImage === imageKey;
                              const width = markdownImageWidth(title);
                              return (
                                <span className={`markdown-image-attachment${isSelected ? " is-selected" : ""}`}>
                                  <button
                                    type="button"
                                    className="markdown-image-select"
                                    aria-label={locale === "fr" ? `Modifier la taille de l’image ${alt || ""}` : `Change image size ${alt || ""}`}
                                    aria-pressed={isSelected}
                                    onClick={() => setSelectedMarkdownImage(isSelected ? "" : imageKey)}
                                  >
                                    <img src={src} alt={alt || ""} loading="lazy" style={width === 100 ? undefined : { width: `${width}%` }} />
                                  </button>
                                  {isSelected && (
                                    <span className="markdown-image-size-controls" role="group" aria-label={locale === "fr" ? "Taille de l’image" : "Image size"}>
                                      <span>{locale === "fr" ? "Taille" : "Size"}</span>
                                      {[25, 50, 75, 100].map((imageWidth) => (
                                        <button
                                          type="button"
                                          key={imageWidth}
                                          aria-pressed={width === imageWidth}
                                          onClick={() => resizeNoteImage(src, imageWidth)}
                                        >
                                          {imageWidth}%
                                        </button>
                                      ))}
                                    </span>
                                  )}
                                </span>
                              );
                            },
                          }}
                        >
                          {notePreviewMarkdown(selectedNote.id, selectedNote.content, workspace.notes, folderPaths, workspace.projects, locale, workspace.settings.currency)}
                        </ReactMarkdown>
                      </div> : <GraphCanvas
                        compact
                        nodes={graphNodes}
                        selectedNoteId={selectedNote.id}
                        labels={t}
                        key={`${selectedSpaceId}-markdown-graph`}
                        spaceId={selectedSpaceId}
                        onSelectNote={setSelectedNoteId}
                        onSelectTeamMember={(projectId) => {
                          setSelectedProjectId(projectId);
                          setView("projects");
                        }}
                        onMoveNode={(id, point) =>
                          setWorkspace((current) => ({
                            ...current,
                            graphPositions: { ...current.graphPositions, [id]: point },
                          }))
                        }
                        onResetPositions={() =>
                          setWorkspace((current) => ({ ...current, graphPositions: {} }))
                        }
                        onCreateNote={() => void createNote()}
                      />}
                      {noteInvestmentNeedsProject && <p className="finance-command-hint" role="status">{t.financeProjectHint}</p>}
                    </section>
                  </div>
                </article>
                <div className="document-footer">
                  <span>
                    <Check size={14} />
                    {t.saved}
                  </span>
                  <div className="document-footer-summary">
                    <span>
                      {
                        selectedNote.content.trim().split(/\s+/).filter(Boolean)
                          .length
                      }{" "}
                      {t.word}
                    </span>
                    {noteTaggedPeople.length > 0 && (
                      <div className="document-tagged-people" aria-label={t.taggedPeople}>
                        {noteTaggedPeople.map((person) => (
                          <button
                            type="button"
                            className="document-tagged-person"
                            key={person.id}
                            title={`${person.name} · ${person.details.role} · ${person.project.name}`}
                            aria-label={`${person.name}, ${person.details.role}, ${person.project.name}`}
                            onClick={() => {
                              setSelectedProjectId(person.project.id);
                              setView("projects");
                            }}
                          >
                            <Users size={12} />
                            <span>
                              <strong>{person.name}</strong>
                              <small>{person.details.role} · {person.project.name}</small>
                            </span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
              <aside className="context-rail">
                <div className="rail-heading">
                  <h2>{t.connections}</h2>
                  <span className="rail-count">{noteLinks.length}</span>
                </div>
                {noteLinks.length ? (
                  <div className="connection-list">
                    {noteLinks.map((note) => (
                      <button
                        key={note.id}
                        className="connection-card"
                        onClick={() => openLinkedNote(note.title)}
                      >
                        <span className={`connection-mark mark-${note.color}`} style={{ color: noteDisplayColor(note), backgroundColor: `${noteDisplayColor(note)}22` }}>
                          <GitFork size={15} />
                        </span>
                        <span className="connection-copy">
                          <strong>{note.title}</strong>
                          <small>{note.folder}</small>
                        </span>
                        <ChevronRight size={15} />
                      </button>
                    ))}
                  </div>
                ) : (
                  <p className="rail-empty">{t.noConnections}</p>
                )}
                {linkedProjects.length > 0 && (
                  <>
                    <div className="rail-heading related-project-heading">
                      <h2>{t.linkedProjects}</h2>
                      <span className="rail-count">{linkedProjects.length}</span>
                    </div>
                    <div className="connection-list">
                      {linkedProjects.map((project) => (
                        <button
                          key={project.id}
                          className="connection-card"
                          onClick={() => {
                            setSelectedProjectId(project.id);
                            setView("projects");
                          }}
                        >
                          <span className="connection-mark project-connection-mark">{project.icon ?? "📁"}</span>
                          <span className="connection-copy">
                            <strong>{project.name}</strong>
                            <small>{t.openProject}</small>
                          </span>
                          <ChevronRight size={15} />
                        </button>
                      ))}
                    </div>
                  </>
                )}
                <button
                  className="open-graph-link"
                  onClick={() => {
                    setMarkdownPaneView("graph");
                    requestAnimationFrame(() => markdownOutputPane.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
                  }}
                >
                  <Network size={15} />
                  {t.graph}
                  <ArrowUpRight size={14} />
                </button>
                <div className="rail-tip">
                  <CircleHelp size={15} />
                  <span>{t.startHere}</span>
                </div>
              </aside>
            </div>
          )}

          {view === "graph" && (
            <GraphCanvas
              nodes={graphNodes}
              selectedNoteId={selectedNote?.id}
              labels={t}
              key={selectedSpaceId}
              spaceId={selectedSpaceId}
              onSelectNote={(id) => {
                setSelectedNoteId(id);
                setView("notes");
              }}
              onSelectTeamMember={(projectId) => {
                setSelectedProjectId(projectId);
                setView("projects");
              }}
              onMoveNode={(id, point) =>
                setWorkspace((current) => ({
                  ...current,
                  graphPositions: { ...current.graphPositions, [id]: point },
                }))
              }
              onResetPositions={() =>
                setWorkspace((current) => ({ ...current, graphPositions: {} }))
              }
              onCreateNote={() => void createNote()}
            />
          )}

          {view === "statistics" && (
            <section className="statistics-page page-enter">
              <div className="page-heading-row">
                <div>
                  <p className="eyebrow">{t.statisticsEyebrow}</p>
                  <h1>{t.statistics}</h1>
                  <p className="page-subtitle">{workspace.workspaceName}</p>
                </div>
              </div>
              <div className="statistics-summary">
                <div className="statistics-metric"><span>{t.notes}</span><strong>{workspace.notes.length}</strong></div>
                <div className="statistics-metric"><span>{t.statisticsNoteLinks}</span><strong>{statisticsLinks.size}</strong></div>
                <div className="statistics-metric"><span>{t.statisticsFolders}</span><strong>{folderPaths.length}</strong></div>
                <div className="statistics-metric statistics-linked-metric">
                  <span>{t.statisticsLinkedNotes}</span>
                  <strong>{connectedNoteCount}</strong>
                  <div className="statistics-coverage" role="meter" aria-label={t.statisticsLinkedNotes} aria-valuemin={0} aria-valuemax={Math.max(1, workspace.notes.length)} aria-valuenow={connectedNoteCount}>
                    <span style={{ width: `${workspace.notes.length ? connectedNoteCount / workspace.notes.length * 100 : 0}%` }} />
                  </div>
                </div>
              </div>
              <div className="statistics-grid">
                <section className="statistics-section">
                  <div className="statistics-section-heading">
                    <h2>{t.statisticsTopConnected}</h2>
                    <span>{mostConnectedNotes.length}</span>
                  </div>
                  {mostConnectedNotes.length ? mostConnectedNotes.map((entry) => (
                    <button
                      type="button"
                      className="statistics-note-row"
                      key={entry.note.id}
                      onClick={() => { setSelectedNoteId(entry.note.id); setView("notes"); }}
                    >
                      <span className="statistics-note-title">{entry.note.title}</span>
                      <span className="statistics-note-count">{entry.connections} {entry.connections === 1 ? t.statisticsLinkSingular : t.statisticsLinks}</span>
                      <span className="statistics-note-bar" aria-hidden="true"><span style={{ width: `${entry.connections / maxNoteConnections * 100}%` }} /></span>
                    </button>
                  )) : (
                    <div className="statistics-empty-state">
                      <p>{t.statisticsNoConnected}</p>
                      <button type="button" className="statistics-empty-action" onClick={() => setView("graph")}>
                        <Network size={14} />{t.statisticsOpenGraph}<ArrowUpRight size={13} />
                      </button>
                    </div>
                  )}
                </section>
                <section className="statistics-section">
                  <div className="statistics-section-heading">
                    <h2>{t.statisticsFolderBreakdown}</h2>
                    <span>{folderPaths.length}</span>
                  </div>
                  {rootNoteCount > 0 && (
                    <div className="statistics-folder-row">
                      <span className="statistics-folder-name"><Folder size={14} style={{ color: folderColor("Unfiled") }} />{t.unfiled}</span>
                      <span className="statistics-folder-count">{rootNoteCount} {rootNoteCount === 1 ? t.statisticsNoteSingular : t.notes}</span>
                      <div className="statistics-bar"><span style={{ width: `${Math.max(5, rootNoteCount / Math.max(rootNoteCount, ...folderStatistics.map((folder) => folder.noteCount), 1) * 100)}%`, backgroundColor: folderColor("Unfiled") }} /></div>
                    </div>
                  )}
                  {folderStatistics.length ? folderStatistics.map((folder) => (
                    <div className="statistics-folder-row" key={folder.folderPath}>
                      <span className="statistics-folder-name" style={{ paddingLeft: `${Math.min(folder.depth - 1, 4) * 12}px` }}>
                        <Folder size={14} style={{ color: folderColor(folder.folderPath) }} />{folder.folderPath}
                      </span>
                      <span className="statistics-folder-count">{folder.noteCount} {folder.noteCount === 1 ? t.statisticsNoteSingular : t.notes}</span>
                      <div className="statistics-bar"><span style={{ width: `${folder.noteCount ? Math.max(5, folder.noteCount / Math.max(rootNoteCount, ...folderStatistics.map((item) => item.noteCount), 1) * 100) : 0}%`, backgroundColor: folderColor(folder.folderPath) }} /></div>
                    </div>
                  )) : rootNoteCount === 0 && <p className="statistics-empty">{t.statisticsNoFolders}</p>}
                </section>
              </div>
            </section>
          )}

          {view === "budget" && (
            <section className="budget-page page-enter">
              <div className="page-heading-row">
                <div>
                  <p className="eyebrow">{t.budgetEyebrow}</p>
                  <h1>{t.budget}</h1>
                  <p className="page-subtitle">{t.budgetSubtitle}</p>
                </div>
                <div className="budget-filters">
                  <SlidersHorizontal size={15} aria-hidden="true" />
                  <label>
                    <span>{t.investmentProject}</span>
                    <select value={budgetProjectFilter} onChange={(event) => setBudgetProjectFilter(event.target.value)}>
                      <option value="all">{t.budgetFilterProject}</option>
                      {workspace.projects.map((project) => <option key={project.id} value={project.id}>{project.name}</option>)}
                    </select>
                  </label>
                  <label>
                    <span>{t.budgetFilterCategory}</span>
                    <select value={budgetCategoryFilter} onChange={(event) => setBudgetCategoryFilter(event.target.value)}>
                      <option value="all">{t.budgetFilterType}</option>
                      {Object.entries(budgetCategoryLabel).map(([category, label]) => <option key={category} value={category}>{label}</option>)}
                    </select>
                  </label>
                  <label>
                    <span>{t.budgetTaxMode}</span>
                    <select value={budgetTaxMode} onChange={(event) => setBudgetTaxMode(event.target.value as BudgetTaxMode)}>
                      <option value="ht">{t.budgetHt}</option>
                      <option value="ttc">{t.budgetTtc} ({vatRate}%)</option>
                    </select>
                  </label>
                  <label>
                    <span>{t.budgetFilterFolder}</span>
                    <select value={budgetFolderFilter} onChange={(event) => {
                      setBudgetFolderFilter(event.target.value);
                      setBudgetNoteFilter("all");
                    }}>
                      <option value="all">{t.budgetAllFolders}</option>
                      <option value="__unfiled__">{t.unfiled}</option>
                      {folderPaths.map((folder) => <option key={folder} value={folder}>{folder}</option>)}
                    </select>
                  </label>
                  <label>
                    <span>{t.budgetFilterNote}</span>
                    <select value={budgetNoteFilter} onChange={(event) => setBudgetNoteFilter(event.target.value)}>
                      <option value="all">{t.budgetAllNotes}</option>
                      {budgetNotesInFolder.map((note) => <option key={note.id} value={note.id}>{note.title} · {note.folder}</option>)}
                    </select>
                  </label>
                  <label>
                    <span>{t.budgetHorizon}</span>
                    <span className="budget-period-controls">
                      <input
                        type="number"
                        min="1"
                        max={budgetHorizonUnit === "month" ? 120 : 10}
                        step="1"
                        value={budgetHorizon}
                        aria-label={t.budgetHorizon}
                        onChange={(event) => {
                          const maximum = budgetHorizonUnit === "month" ? 120 : 10;
                          const amount = Number(event.target.value);
                          if (Number.isFinite(amount)) setBudgetHorizon(Math.min(maximum, Math.max(1, Math.floor(amount))));
                        }}
                      />
                      <select value={budgetHorizonUnit} aria-label={t.budgetUnit} onChange={(event) => {
                        const unit = event.target.value as BudgetHorizonUnit;
                        const maximum = unit === "month" ? 120 : 10;
                        setBudgetHorizonUnit(unit);
                        setBudgetHorizon((current) => Math.min(current, maximum));
                      }}>
                        <option value="month">{t.budgetMonthsUnit}</option>
                        <option value="year">{t.budgetYears}</option>
                      </select>
                      <select value={budgetGranularity} aria-label={t.budgetGranularity} onChange={(event) => setBudgetGranularity(event.target.value as BudgetGranularity)}>
                        <option value="day">{t.budgetDailyOption}</option>
                        <option value="month">{t.monthly}</option>
                      </select>
                    </span>
                  </label>
                  <button type="button" className="icon-button" title={t.resetFilters} aria-label={t.resetFilters} onClick={() => { setBudgetProjectFilter("all"); setBudgetCategoryFilter("all"); setBudgetFolderFilter("all"); setBudgetNoteFilter("all"); setBudgetTaxMode("ht"); setBudgetHorizon(12); setBudgetHorizonUnit("month"); setBudgetGranularity("month"); }}><RotateCcw size={14} /></button>
                </div>
              </div>
              <section className="budget-treasury" aria-label={t.budgetOpeningBalance}>
                <label>
                  <span>{t.budgetOpeningBalance}</span>
                  <span className="budget-treasury-input">
                    <span>{workspace.settings.currency}</span>
                    <input
                      type="number"
                      step="0.01"
                      value={workspace.settings.openingBalance ?? 0}
                      aria-label={t.budgetOpeningBalance}
                      onChange={(event) => {
                        const amount = Number(event.target.value);
                        setWorkspace((current) => ({
                          ...current,
                          settings: { ...current.settings, openingBalance: amount },
                        }));
                      }}
                    />
                  </span>
                </label>
                <div className={`budget-treasury-closing ${budgetClosingBalance < 0 ? "budget-negative" : "budget-positive"}`} aria-live="polite">
                  <span>{t.budgetClosingBalance}</span>
                  <strong>{formatMoney(budgetClosingBalance)}</strong>
                </div>
                <label>
                  <span>{t.budgetTaxRate}</span>
                  <span className="budget-treasury-input">
                    <input
                      type="number"
                      min="0"
                      max="100"
                      step="0.1"
                      value={vatRate}
                      aria-label={t.budgetTaxRate}
                      onChange={(event) => {
                        const amount = Number(event.target.value);
                        if (!Number.isFinite(amount)) return;
                        setWorkspace((current) => ({
                          ...current,
                          settings: { ...current.settings, vatRate: Math.min(100, Math.max(0, amount)) },
                        }));
                      }}
                    />
                    <span>%</span>
                  </span>
                </label>
                <p>{t.budgetTreasuryNote}</p>
                <p>{t.budgetTaxNote}</p>
              </section>
              <div className="budget-summary statistics-summary">
                <div className="statistics-metric"><span>{t.budgetRevenue}</span><strong>{formatMoney(budgetTotals.revenue)}</strong></div>
                <div className="statistics-metric"><span>{t.budgetSpending}</span><strong>{formatMoney(budgetTotals.spending)}</strong></div>
                <div className={`statistics-metric ${budgetTotals.revenue - budgetTotals.spending < 0 ? "budget-negative" : "budget-positive"}`}><span>{t.budgetNet}</span><strong>{formatMoney(budgetTotals.revenue - budgetTotals.spending)}</strong></div>
                <div className="statistics-metric"><span>{t.budgetPayroll}</span><strong>{formatMoney(budgetPayrollTotal)}</strong></div>
                <div className="statistics-metric"><span>{t.budgetAssets}</span><strong>{formatMoney(budgetRemainingValue)}</strong></div>
                <div className="statistics-metric"><span>{t.budgetLiabilities}</span><strong>{formatMoney(budgetLiabilityTotal)}</strong></div>
                <div className={`statistics-metric ${budgetRemainingValue - budgetLiabilityTotal < 0 ? "budget-negative" : "budget-positive"}`}><span>{t.budgetNetAssets}</span><strong>{formatMoney(budgetRemainingValue - budgetLiabilityTotal)}</strong></div>
              </div>
              <section className="budget-panel investment-manager">
                <div className="budget-panel-heading">
                  <div>
                    <h2>{t.investments}</h2>
                    <p>{t.investmentNote}</p>
                  </div>
                </div>
                <form className="budget-investment-form" onSubmit={addInvestment}>
                  <label>
                    <span>{t.investmentLabel}</span>
                    <input value={investmentDraft.label} onChange={(event) => setInvestmentDraft((current) => ({ ...current, label: event.target.value }))} placeholder={t.investmentLabel} required disabled={!workspace.projects.length} />
                  </label>
                  <label>
                    <span>{t.investmentProject}</span>
                    <select value={investmentDraft.projectId} onChange={(event) => setInvestmentDraft((current) => ({ ...current, projectId: event.target.value }))} required disabled={!workspace.projects.length}>
                      <option value="">{t.investmentProject}</option>
                      {workspace.projects.map((project) => <option key={project.id} value={project.id}>{project.name}</option>)}
                    </select>
                  </label>
                  <label>
                    <span>{t.investmentAmount}</span>
                    <input type="number" min="0.01" step="0.01" value={investmentDraft.amount} onChange={(event) => setInvestmentDraft((current) => ({ ...current, amount: event.target.value }))} placeholder="0.00" required disabled={!workspace.projects.length} />
                  </label>
                  <label>
                    <span>{t.usefulLife}</span>
                    <input type="number" min="1" step="1" value={investmentDraft.usefulLifeMonths} onChange={(event) => setInvestmentDraft((current) => ({ ...current, usefulLifeMonths: event.target.value }))} required disabled={!workspace.projects.length} />
                  </label>
                  <label>
                    <span>{t.investmentStart}</span>
                    <input type="month" value={investmentDraft.startMonth} onChange={(event) => setInvestmentDraft((current) => ({ ...current, startMonth: event.target.value }))} required disabled={!workspace.projects.length} />
                  </label>
                  <button className="primary-button" type="submit" disabled={!workspace.projects.length}><Plus size={15} />{t.addInvestment}</button>
                </form>
                {investmentRows.length ? (
                  <div className="investment-list">
                    {investmentRows.map(({ project, investment, monthlyAmount, amortizedAmount, remainingValue }) => (
                      <article className="investment-row" key={investment.id}>
                        <div className="investment-row-heading">
                          <div>
                            <strong>{investment.label}</strong>
                            <span>{project.icon ?? "📁"} {project.name}</span>
                          </div>
                          <button type="button" className="icon-button mini-icon" title={`${t.removeInvestment}: ${investment.label}`} aria-label={`${t.removeInvestment}: ${investment.label}`} onClick={() => removeInvestment(project.id, investment.id)}><Trash2 size={14} /></button>
                        </div>
                        <div className="investment-values">
                          <div><span>{t.investmentAmount}</span><strong>{formatMoney(investment.amount)}</strong></div>
                          <div><span>{t.monthlyAmortization}</span><strong>{formatMoney(monthlyAmount)}</strong></div>
                          <div><span>{t.remainingValue}</span><strong>{formatMoney(remainingValue)}</strong></div>
                        </div>
                        <div className="investment-progress" role="img" aria-label={`${t.amortizedValue}: ${formatMoney(amortizedAmount)} / ${formatMoney(investment.amount)}`}>
                          <span style={{ width: `${amortizedAmount / investment.amount * 100}%` }} />
                        </div>
                        <div className="investment-row-footer">
                          <span>{t.amortizedValue}: {formatMoney(amortizedAmount)}</span>
                          <span>{t.usefulLife}: {investment.usefulLifeMonths}</span>
                          <span>{t.investmentStart}: {new Intl.DateTimeFormat(locale === "fr" ? "fr-FR" : "en-US", { month: "short", year: "numeric" }).format(new Date(Number(investment.startMonth.slice(0, 4)), Number(investment.startMonth.slice(5, 7)) - 1, 1))}</span>
                        </div>
                      </article>
                    ))}
                  </div>
                ) : <p className="budget-empty">{workspace.projects.length ? t.noInvestments : t.budgetNoProjects}</p>}
              </section>
              <div className="budget-grid">
                <section className="budget-panel budget-chart-panel">
                  <div className="budget-panel-heading">
                    <div>
                      <h2>{budgetDaily ? t.budgetDaily : t.budgetMonthly}</h2>
                      <p>{budgetDaily ? t.budgetDailyNote : t.budgetMonthlyNote}</p>
                      <small className="budget-chart-range">{budgetDateRange}</small>
                    </div>
                    <div className="budget-legend">
                      <span><i className="budget-legend-revenue" />{t.budgetRevenueSeries}</span>
                      <span><i className="budget-legend-spending" />{t.budgetSpendingSeries}</span>
                      <span><i className="budget-legend-amortization" />{t.budgetAmortization}</span>
                      <span><i className="budget-legend-cumulative" />{t.budgetCumulativeNet}</span>
                    </div>
                  </div>
                  <div className="budget-chart-scroll">
                    <svg className="budget-chart" style={{ width: `${budgetChartWidth}px`, maxWidth: "none" }} viewBox={`0 0 ${budgetChartWidth} 230`} role="img" aria-labelledby="budget-chart-title budget-chart-description">
                      <title id="budget-chart-title">{budgetDaily ? t.budgetDaily : t.budgetMonthly}</title>
                      <desc id="budget-chart-description">{budgetDaily ? t.budgetDailyNote : t.budgetMonthlyNote}</desc>
                      {budgetFlowTicks.map(({ y, value }, tickIndex) => (
                        <g key={`flow-tick-${tickIndex}`}>
                          <line x1={budgetChartLeft} x2={budgetChartRight} y1={y} y2={y} className="budget-gridline" />
                          <text x={budgetChartLeft - 7} y={y + 3} className="budget-axis-label budget-axis-label-left">{formatAxisMoney(value)}</text>
                        </g>
                      ))}
                      {budgetCumulativeTicks.map(({ y, value }, tickIndex) => (
                        <text key={`cumulative-tick-${tickIndex}`} x={budgetChartRight + 7} y={y + 3} className="budget-axis-label budget-axis-label-right">{formatAxisMoney(value)}</text>
                      ))}
                      <line x1={budgetChartLeft} x2={budgetChartRight} y1={budgetCumulativeY(0)} y2={budgetCumulativeY(0)} className="budget-zero-line" />
                      {budgetViewForecast.map((month, monthIndex) => {
                        const x = budgetChartLeft + monthIndex * budgetChartStep + (budgetChartStep - budgetChartGroupWidth) / 2;
                        const revenueHeight = month.revenue / budgetMaxMonthly * 135;
                        const spendingHeight = month.spending / budgetMaxMonthly * 135;
                        const amortizationHeight = month.amortization / budgetMaxMonthly * 135;
                        return (
                          <g
                            key={`${budgetMonths[monthIndex]}-${monthIndex}`}
                            role="group"
                            tabIndex={0}
                            aria-label={`${budgetMonths[monthIndex]} · ${t.budgetRevenueSeries}: ${formatMoney(month.revenue)} · ${t.budgetSpendingSeries}: ${formatMoney(month.spending)}`}
                            onMouseEnter={() => setBudgetHoveredIndex(monthIndex)}
                            onMouseLeave={() => setBudgetHoveredIndex(null)}
                            onFocus={() => setBudgetHoveredIndex(monthIndex)}
                            onBlur={() => setBudgetHoveredIndex(null)}
                          >
                            <rect x={x} y={167 - revenueHeight} width={budgetChartBarWidth} height={revenueHeight} rx="2" className="budget-bar-revenue">
                              <title>{`${budgetMonths[monthIndex]} · ${t.budgetRevenueSeries}: ${formatMoney(month.revenue)}`}</title>
                            </rect>
                            <rect x={x + budgetChartBarWidth + 4} y={167 - spendingHeight} width={budgetChartBarWidth} height={spendingHeight} rx="2" className="budget-bar-spending">
                              <title>{`${budgetMonths[monthIndex]} · ${t.budgetSpendingSeries}: ${formatMoney(month.spending)}`}</title>
                            </rect>
                            <rect x={x + (budgetChartBarWidth + 4) * 2} y={167 - amortizationHeight} width={budgetChartBarWidth} height={amortizationHeight} rx="2" className="budget-bar-amortization">
                              <title>{`${budgetMonths[monthIndex]} · ${t.budgetAmortization}: ${formatMoney(month.amortization)}`}</title>
                            </rect>
                            {monthIndex % budgetChartLabelEvery === 0 && <text x={x + budgetChartGroupWidth / 2} y="196" className="budget-month-label">{budgetMonths[monthIndex]}</text>}
                          </g>
                        );
                      })}
                      <path d={budgetCumulativePath} className="budget-cumulative-line" />
                      {budgetCumulativePoints.map((point) => (
                        <circle
                          key={point.monthIndex}
                          cx={point.x}
                          cy={budgetCumulativeY(point.value)}
                          r="3"
                          className="budget-cumulative-point"
                          tabIndex={0}
                          aria-label={`${budgetMonths[point.monthIndex]} · ${t.budgetCumulativeNet}: ${formatMoney(point.value)}`}
                          onMouseEnter={() => setBudgetHoveredIndex(point.monthIndex)}
                          onMouseLeave={() => setBudgetHoveredIndex(null)}
                          onFocus={() => setBudgetHoveredIndex(point.monthIndex)}
                          onBlur={() => setBudgetHoveredIndex(null)}
                        >
                          <title>{`${budgetMonths[point.monthIndex]} · ${t.budgetCumulativeNet}: ${formatMoney(point.value)}`}</title>
                        </circle>
                      ))}
                    </svg>
                  </div>
                  <div className="budget-chart-readout" role="status" aria-live="polite">
                    {budgetHoveredMonth && budgetHoveredIndex !== null ? (
                      <>
                        <strong>{budgetMonths[budgetHoveredIndex]}</strong>
                        <span>{t.budgetRevenueSeries} {formatMoney(budgetHoveredMonth.revenue)}</span>
                        <span>{t.budgetSpendingSeries} {formatMoney(budgetHoveredMonth.spending)}</span>
                        <span>{t.budgetAmortization} {formatMoney(budgetHoveredMonth.amortization)}</span>
                        <span>{t.budgetCumulativeNet} {formatMoney(budgetHoveredCumulative ?? openingBalance)}</span>
                      </>
                    ) : <span>{t.budgetChartHoverHint}</span>}
                  </div>
                  {budgetActiveProjects === 0 && <p className="budget-empty">{t.budgetNoBudget}</p>}
                </section>
                <section className="budget-panel budget-project-panel">
                  <div className="budget-panel-heading">
                    <div>
                      <h2>{t.budgetByProject}</h2>
                      <p>{formatMoney(budgetTotals.revenue)} {t.budgetRevenueSeries.toLocaleLowerCase(locale)} · {formatMoney(budgetTotals.spending)} {t.budgetSpendingSeries.toLocaleLowerCase(locale)}</p>
                    </div>
                  </div>
                  {budgetProjects.length ? (
                    <div className="budget-project-list">
                      {budgetProjects.map(({ project, revenue, spending, net }) => (
                        <div className="budget-project-row" key={project.id}>
                          <div className="budget-project-meta">
                            <span>{project.icon ?? "📁"} {project.name}</span>
                            <strong className={net < 0 ? "budget-negative" : "budget-positive"}>{formatMoney(net)}</strong>
                          </div>
                          <div className="budget-project-track" aria-label={`${t.budgetRevenueSeries}: ${formatMoney(revenue)}, ${t.budgetSpendingSeries}: ${formatMoney(spending)}`}>
                            <span className="budget-project-revenue" style={{ width: `${revenue / budgetMaxProject * 100}%` }} />
                            <span className="budget-project-spending" style={{ width: `${spending / budgetMaxProject * 100}%` }} />
                          </div>
                          <div className="budget-project-values">
                            <span>{t.budgetRevenueSeries} {formatMoney(revenue)}</span>
                            <span>{t.budgetSpendingSeries} {formatMoney(spending)}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : <p className="budget-empty">{t.budgetNoProjects}</p>}
                </section>
              </div>
              <section className="budget-panel budget-debt-panel">
                <div className="budget-panel-heading">
                  <div>
                    <h2>{t.budgetLiabilities}</h2>
                    <p>{t.budgetDebtBalance} · {t.budgetDebtPayment} · {t.budgetDebtRate}</p>
                  </div>
                </div>
                <form className="budget-liability-form" onSubmit={addLiability}>
                  <label><span>{t.budgetDebtName}</span><input value={liabilityDraft.label} onChange={(event) => setLiabilityDraft((current) => ({ ...current, label: event.target.value }))} required disabled={!workspace.projects.length} /></label>
                  <label><span>{t.investmentProject}</span><select value={liabilityDraft.projectId} onChange={(event) => setLiabilityDraft((current) => ({ ...current, projectId: event.target.value }))} required disabled={!workspace.projects.length || Boolean(editingLiabilityId)}><option value="">{t.investmentProject}</option>{workspace.projects.map((project) => <option key={project.id} value={project.id}>{project.name}</option>)}</select></label>
                  <label><span>{t.budgetDebtBalance}</span><input type="number" min="0.01" step="0.01" value={liabilityDraft.balance} onChange={(event) => setLiabilityDraft((current) => ({ ...current, balance: event.target.value }))} required disabled={!workspace.projects.length} /></label>
                  <label><span>{t.budgetDebtPayment}</span><input type="number" min="0" step="0.01" value={liabilityDraft.monthlyPayment} onChange={(event) => setLiabilityDraft((current) => ({ ...current, monthlyPayment: event.target.value }))} disabled={!workspace.projects.length} /></label>
                  <label><span>{t.budgetDebtRate}</span><input type="number" min="0" step="0.01" value={liabilityDraft.annualRate} onChange={(event) => setLiabilityDraft((current) => ({ ...current, annualRate: event.target.value }))} disabled={!workspace.projects.length} /></label>
                  <label><span>{t.budgetLinkNote}</span><select value={liabilityDraft.linkedNoteId} onChange={(event) => setLiabilityDraft((current) => ({ ...current, linkedNoteId: event.target.value }))}><option value="">{t.noConnections}</option>{workspace.notes.map((note) => <option key={note.id} value={note.id}>{note.title}</option>)}</select></label>
                  <div className="budget-liability-actions"><button className="primary-button" type="submit" disabled={!workspace.projects.length}>{editingLiabilityId ? <Pencil size={14} /> : <Plus size={15} />}{editingLiabilityId ? t.budgetEditDebt : t.budgetAddDebt}</button>{editingLiabilityId && <button className="secondary-button" type="button" onClick={() => { setEditingLiabilityId(""); setLiabilityDraft((current) => ({ ...current, label: "", balance: "", monthlyPayment: "", annualRate: "", linkedNoteId: "" })); }}>{t.cancel}</button>}</div>
                </form>
              </section>
              <section className="budget-panel budget-register-panel">
                <div className="budget-panel-heading">
                  <div><h2>{t.budgetRegister}</h2><p>{budgetRows.length} · {workspace.notes.length} {t.notes.toLocaleLowerCase(locale)}</p></div>
                </div>
                {budgetRows.length ? (
                  <div className="budget-register-scroll">
                    <table className="budget-register">
                      <thead><tr><th>{t.budgetRegister}</th><th>{t.budgetFilterType}</th><th>{t.investmentProject}</th><th>{t.amount}</th><th>{t.budgetLinkNote}</th><th aria-label={t.remove}></th></tr></thead>
                      <tbody>{budgetRows.map((row) => {
                        const sourceNote = row.noteId ? workspace.notes.find((note) => note.id === row.noteId) : undefined;
                        return <tr key={`${row.category}:${row.id}`}>
                          <td><strong>{row.label}</strong><small>{row.detail}</small></td>
                          <td><span className={`budget-category budget-category-${row.category}`}>{budgetCategoryLabel[row.category]}</span></td>
                          <td><button type="button" className="budget-project-link" onClick={() => { setSelectedProjectId(row.project.id); setView("projects"); }}>{row.project.name}</button></td>
                          <td className={row.category === "expense" || row.category === "salary" || row.category === "liability" ? "budget-negative" : "budget-positive"}>{formatMoney(row.amount)}</td>
                          <td>{sourceNote ? <button type="button" className="budget-source-link" title={t.budgetOpenSource} onClick={() => { setSelectedNoteId(sourceNote.id); setView("notes"); }}><FileText size={13} />{sourceNote.title}</button> : <span className="budget-unlinked">{t.noConnections}</span>}</td>
                          <td>{row.category === "liability" && (() => {
                            const liability = row.project.liabilities?.find((item) => item.id === row.id);
                            return liability && !liability.sourceNoteId ? <div className="budget-register-actions">
                              <button type="button" className="icon-button mini-icon" title={`${t.budgetEditDebt}: ${row.label}`} aria-label={`${t.budgetEditDebt}: ${row.label}`} onClick={() => beginLiabilityEdit(row.project.id, liability)}><Pencil size={13} /></button>
                              <button type="button" className="icon-button mini-icon" title={`${t.remove}: ${row.label}`} aria-label={`${t.remove}: ${row.label}`} onClick={() => removeLiability(row.project.id, row.id)}><Trash2 size={14} /></button>
                            </div> : null;
                          })()}</td>
                        </tr>;
                      })}</tbody>
                    </table>
                  </div>
                ) : <p className="budget-empty">{t.budgetNoRows}</p>}
              </section>
            </section>
          )}

          {view === "projects" && (
            <section className="projects-page page-enter">
              <div className="page-heading-row project-heading">
                <div>
                  <p className="eyebrow">{t.projectEyebrow}</p>
                  <h1>{t.projects}</h1>
                  <p className="page-subtitle">{t.startHere}</p>
                </div>
                <button className="primary-button" onClick={createProject}>
                  <Plus size={16} />
                  {t.newProject}
                </button>
              </div>
              <div className="project-layout">
                <div className="project-list-panel">
                  <div className="panel-caption">
                    {t.overview}
                    <span>{workspace.projects.length}</span>
                  </div>
                  <div className="project-switcher-control-wrap">
                    <select
                      className="project-switcher-control"
                      value={selectedProject?.id ?? ""}
                      aria-label={t.switchProject}
                      onChange={(event) => setSelectedProjectId(event.target.value)}
                      disabled={!workspace.projects.length}
                    >
                      {workspace.projects.map((project) => (
                        <option key={project.id} value={project.id}>{project.name}</option>
                      ))}
                    </select>
                    <ChevronDown size={15} aria-hidden="true" />
                  </div>
                  {workspace.projects.map((project, index) => {
                    const revenue = projectTotal(project.entries, "revenue");
                    const costs = projectTotal(project.entries, "expense") + projectMemberSalaryTotal(project);
                    return (
                      <button
                        key={project.id}
                        className={`project-list-item ${selectedProject?.id === project.id ? "project-selected" : ""}`}
                        onClick={() => setSelectedProjectId(project.id)}
                      >
                        <span
                          className={`project-symbol project-symbol-${index % 3}`}
                        >
                          <span>{project.icon ?? "📁"}</span>
                        </span>
                        <span className="project-list-copy">
                          <strong>{project.name}</strong>
                          <small>{projectStatus(project.status)}</small>
                        </span>
                        <span className="project-mini-net">
                          {formatMoney(revenue - costs)}
                        </span>
                      </button>
                    );
                  })}
                  {workspace.projects.length === 0 && (
                    <div className="empty-project-list">
                      <FolderKanban size={22} />
                      <p>{t.emptyProject}</p>
                    </div>
                  )}
                </div>
                {selectedProject ? (
                  <div className="project-detail">
                    <div className="project-detail-header">
                      <div className="emoji-picker-anchor">
                        <button
                          type="button"
                          className="project-icon-button"
                          title={t.projectIcon}
                          aria-label={t.projectIcon}
                          onClick={() => setOpenEmojiPickerFor((current) => current === selectedProject.id ? null : selectedProject.id)}
                        >{selectedProject.icon ?? "📁"}</button>
                        {openEmojiPickerFor === selectedProject.id && (
                          <div className="emoji-picker" role="group" aria-label={t.chooseEmoji}>
                            {emojiOptions.map((emoji) => (
                              <button
                                type="button"
                                key={emoji}
                                title={`${t.chooseEmoji}: ${emoji}`}
                                aria-label={`${t.chooseEmoji}: ${emoji}`}
                                onClick={() => {
                                  setWorkspace((current) => ({
                                    ...current,
                                    projects: current.projects.map((project) => project.id === selectedProject.id ? { ...project, icon: emoji } : project),
                                  }));
                                  setOpenEmojiPickerFor(null);
                                }}
                              >{emoji}</button>
                            ))}
                            <button
                              type="button"
                              className="emoji-reset"
                              onClick={() => {
                                setWorkspace((current) => ({
                                  ...current,
                                  projects: current.projects.map((project) => project.id === selectedProject.id ? { ...project, icon: "📁" } : project),
                                }));
                                setOpenEmojiPickerFor(null);
                              }}
                            ><RotateCcw size={14} />{t.resetEmoji}</button>
                          </div>
                        )}
                      </div>
                      <div className="project-title-fields">
                        <input
                          className="project-name-input"
                          value={selectedProject.name}
                          onChange={(event) =>
                            setWorkspace((current) => ({
                              ...current,
                              projects: current.projects.map((project) =>
                                project.id === selectedProject.id
                                  ? { ...project, name: event.target.value }
                                  : project,
                              ),
                            }))
                          }
                          aria-label={t.projectPlaceholder}
                        />
                        <input
                          className="project-description-input"
                          value={selectedProject.description}
                          onChange={(event) =>
                            setWorkspace((current) => ({
                              ...current,
                              projects: current.projects.map((project) =>
                                project.id === selectedProject.id
                                  ? {
                                      ...project,
                                      description: event.target.value,
                                    }
                                  : project,
                              ),
                            }))
                          }
                          placeholder={t.descriptionPlaceholder}
                          aria-label={t.descriptionPlaceholder}
                        />
                      </div>
                      <select
                        className="status-select"
                        value={selectedProject.status === "Planification" ? "Planning" : selectedProject.status}
                        aria-label={t.projectStatus}
                        onChange={(event) => setWorkspace((current) => ({
                          ...current,
                          projects: current.projects.map((project) => project.id === selectedProject.id ? { ...project, status: event.target.value } : project),
                        }))}
                      >
                        <option value="Planning">{t.planningStatus}</option>
                        <option value="In progress">{t.progressStatus}</option>
                        <option value="Completed">{t.completedStatus}</option>
                        <option value="On hold">{t.onHoldStatus}</option>
                      </select>
                      <button type="button" className="icon-button delete-project-button" title={t.deleteProject} aria-label={t.deleteProject} onClick={deleteProject}>
                        <Trash2 size={15} />
                      </button>
                    </div>
                    <div className="tasks-section">
                      <div className="section-title-row">
                        <div>
                          <p className="eyebrow">{t.tasksEyebrow}</p>
                          <h2>{t.tasks}</h2>
                        </div>
                        <span className="team-count">
                          {
                            (selectedProject.tasks ?? []).filter(
                              (task) => task.done,
                            ).length
                          }
                          /{(selectedProject.tasks ?? []).length}
                        </span>
                      </div>
                      <div className="project-linked-pages">
                        <div className="project-linked-heading">
                          <span>{t.linkedPages}</span>
                          <span className="project-note-select-wrap">
                            <select
                              value=""
                              aria-label={t.attachNote}
                              onChange={(event) => attachNoteToProject(event.target.value)}
                            >
                              <option value="" disabled>{t.attachNote}</option>
                              {workspace.notes.filter((note) => !projectNoteIds(selectedProject).includes(note.id)).map((note) => (
                                <option value={note.id} key={note.id}>{note.title}</option>
                              ))}
                            </select>
                            <ChevronDown size={13} aria-hidden="true" />
                          </span>
                        </div>
                        {projectNoteIds(selectedProject).length ? (
                          <div className="project-note-list">
                            {projectNoteIds(selectedProject).map((noteId) => {
                              const note = workspace.notes.find((item) => item.id === noteId);
                              if (!note) return null;
                              return (
                                <div className="project-note-item" key={note.id}>
                                                                      <button className="project-note-link" onClick={() => { setSelectedNoteId(note.id); setView("notes"); }}>
                                    <FileText size={13} />
                                    <span>{note.title}</span>
                                    <ArrowUpRight size={12} />
                                  </button>
                                  <button type="button" className="icon-button mini-icon" title={`${t.unlinkNote}: ${note.title}`} aria-label={`${t.unlinkNote}: ${note.title}`} onClick={() => unlinkNoteFromProject(note.id)}><X size={13} /></button>
                                </div>
                              );
                            })}
                          </div>
                        ) : <p className="project-no-pages">{t.noLinkedPages}</p>}
                      </div>
                      <div className="task-list">
                        {(selectedProject.tasks ?? []).map((task) => (
                          <div className={`task-row ${task.done ? "task-done" : ""}`} key={task.id}>
                            <input type="checkbox" checked={task.done} aria-label={task.text} onChange={() => toggleTask(task.id)} />
                            {editingTaskId === task.id ? (
                              <>
                                <input className="task-edit-input" value={taskEditDraft} aria-label={t.editTask} onChange={(event) => setTaskEditDraft(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter") saveTaskEdit(); }} />
                                <div className="row-actions">
                                  <button type="button" className="icon-button mini-icon" title={t.save} aria-label={t.save} onClick={saveTaskEdit}><Check size={13} /></button>
                                  <button type="button" className="icon-button mini-icon" title={t.cancel} aria-label={t.cancel} onClick={() => setEditingTaskId("")}><X size={13} /></button>
                                </div>
                              </>
                            ) : (
                              <>
                                <span>{task.text}</span>
                                <div className="row-actions">
                                  <button type="button" className="icon-button mini-icon" title={`${t.editTask}: ${task.text}`} aria-label={`${t.editTask}: ${task.text}`} onClick={() => { setEditingTaskId(task.id); setTaskEditDraft(task.text); }}><Pencil size={12} /></button>
                                  <button type="button" className="icon-button mini-icon" title={`${t.removeTask}: ${task.text}`} aria-label={`${t.removeTask}: ${task.text}`} onClick={() => removeTask(task.id)}><Trash2 size={12} /></button>
                                </div>
                              </>
                            )}
                          </div>
                        ))}
                      </div>
                      <form className="add-task-form" onSubmit={addTask}>
                        <input
                          value={taskDraft}
                          onChange={(event) => setTaskDraft(event.target.value)}
                          placeholder={t.taskPlaceholder}
                          aria-label={t.addTask}
                        />
                        <button
                          className="icon-button add-entry-button"
                          type="submit"
                          title={t.addTask}
                          aria-label={t.addTask}
                        >
                          <Plus size={16} />
                        </button>
                      </form>
                    </div>
                    <div className="finance-section">
                      <div className="section-title-row">
                        <div>
                          <p className="eyebrow">{t.projectionPeriod}</p>
                          <h2>{t.finances}</h2>
                        </div>
                        <WalletCards size={19} />
                      </div>
                      {(() => {
                        const revenue = projectTotal(
                          selectedProject.entries,
                          "revenue",
                        );
                        const costs = projectTotal(
                          selectedProject.entries,
                          "expense",
                        ) + projectMemberSalaryTotal(selectedProject);
                        const net = revenue - costs;
                        return (
                          <div className="finance-cards">
                            <div className="finance-card revenue-card">
                              <span>{t.projectedRevenue}</span>
                              <strong>{formatMoney(revenue)}</strong>
                              <small>
                                <ArrowUpRight size={13} />
                                {t.forecast}
                              </small>
                            </div>
                            <div className="finance-card cost-card">
                              <span>{t.costs}</span>
                              <strong>{formatMoney(costs)}</strong>
                              <small>
                                <ArrowDownRight size={13} />
                                {t.plannedCosts}
                              </small>
                            </div>
                            <div
                              className={`finance-card net-card ${net < 0 ? "negative-net" : ""}`}
                            >
                              <span>{t.net}</span>
                              <strong>{formatMoney(net)}</strong>
                              <small>
                                <CalendarDays size={13} />
                                {t.projectionPeriod}
                              </small>
                            </div>
                          </div>
                        );
                      })()}
                      <div className="ledger-list">
                        <div className="ledger-head">
                          <span>{t.finances}</span>
                          <span>{t.amount}</span>
                        </div>
                                                  {selectedProject.members.map((member, index) => {
                                                    const details = projectMemberDetails(selectedProject, index);
                                                    if (!details.salaryAmount && !details.bonusAmount) return null;
                                                    const annualSalary = details.salaryAmount * (details.salaryFrequency === "monthly" ? 12 : 1);
                                                    return (
                                                      <Fragment key={`team-payroll-${index}`}>
                                                        {details.salaryAmount > 0 && <div className="ledger-row team-salary-row">
                                                          <span className="ledger-icon expense" />
                                                          <span className="ledger-label">{member} · {t.teamSalary}</span>
                                                          <span className="ledger-frequency">{t.annual}</span>
                                                          <span className="ledger-amount expense">−{formatMoney(annualSalary)}</span>
                                                        </div>}
                                                        {details.bonusAmount > 0 && <div className="ledger-row team-salary-row">
                                                          <span className="ledger-icon expense" />
                                                          <span className="ledger-label">{member} · {t.budgetBonus}</span>
                                                          <span className="ledger-frequency">{formatBudgetMonth(details.bonusMonth)}</span>
                                                          <span className="ledger-amount expense">−{formatMoney(details.bonusAmount)}</span>
                                                        </div>}
                                                      </Fragment>
                                                    );
                                                  })}
                        {selectedProject.entries.map((entry) => editingEntryId === entry.id ? (
                          <form className="ledger-edit-row" key={entry.id} onSubmit={saveEntryEdit}>
                            <input value={entryEditDraft.label} aria-label={t.lineName} onChange={(event) => setEntryEditDraft((current) => ({ ...current, label: event.target.value }))} />
                            <select value={entryEditDraft.kind} aria-label={t.expense} onChange={(event) => setEntryEditDraft((current) => ({ ...current, kind: event.target.value as Entry["kind"] }))}>
                              <option value="expense">{t.expense}</option>
                              <option value="revenue">{t.revenue}</option>
                            </select>
                            <select value={entryEditDraft.frequency} aria-label={t.frequency} onChange={(event) => setEntryEditDraft((current) => ({ ...current, frequency: event.target.value as NonNullable<Entry["frequency"]> }))}>
                              <option value="one-time">{t.oneTime}</option>
                              <option value="monthly">{t.monthly}</option>
                              <option value="annual">{t.annual}</option>
                            </select>
                            <input type="number" min="0.01" step="0.01" value={entryEditDraft.amount} aria-label={t.amount} onChange={(event) => setEntryEditDraft((current) => ({ ...current, amount: event.target.value }))} />
                            <div className="row-actions">
                              <button type="submit" className="icon-button mini-icon" title={t.save} aria-label={t.save}><Check size={13} /></button>
                              <button type="button" className="icon-button mini-icon" title={t.cancel} aria-label={t.cancel} onClick={() => setEditingEntryId("")}><X size={13} /></button>
                            </div>
                          </form>
                        ) : (
                          <div className="ledger-row" key={entry.id}>
                            <span className={`ledger-icon ${entry.kind}`} />
                            <span className="ledger-label">{entry.label}</span>
                            <span className="ledger-frequency">
                              {entry.frequency === "monthly" ? t.monthly : entry.frequency === "annual" ? t.annual : t.oneTime}
                            </span>
                            <span className={`ledger-amount ${entry.kind}`}>
                              {entry.kind === "revenue" ? "+" : "−"}{formatMoney(entry.amount)}
                            </span>
                            <div className="row-actions">
                              {entry.sourceNoteId ? (
                                <button type="button" className="icon-button mini-icon" title={t.editInNote} aria-label={t.editInNote} onClick={() => { setSelectedNoteId(entry.sourceNoteId!); setView("notes"); }}><FileText size={12} /></button>
                              ) : (
                                <>
                                  <button type="button" className="icon-button mini-icon" title={`${t.editEntry}: ${entry.label}`} aria-label={`${t.editEntry}: ${entry.label}`} onClick={() => beginEntryEdit(entry)}><Pencil size={12} /></button>
                                  <button type="button" className="icon-button mini-icon" title={`${t.removeEntry}: ${entry.label}`} aria-label={`${t.removeEntry}: ${entry.label}`} onClick={() => removeEntry(entry.id)}><Trash2 size={12} /></button>
                                </>
                              )}
                            </div>
                          </div>
                        ))}
                        {!selectedProject.entries.length && projectMemberSalaryTotal(selectedProject) === 0 && (
                          <p className="empty-ledger">{t.noEntries}</p>
                        )}
                        <form className="add-entry-form" onSubmit={addEntry}>
                          <input
                            value={entryDraft.label}
                            onChange={(event) =>
                              setEntryDraft((current) => ({
                                ...current,
                                label: event.target.value,
                              }))
                            }
                            placeholder={t.linePlaceholder}
                            aria-label={t.lineName}
                          />
                          <select
                            value={entryDraft.kind}
                            onChange={(event) =>
                              setEntryDraft((current) => ({
                                ...current,
                                kind: event.target.value as Entry["kind"],
                              }))
                            }
                            aria-label={t.expense}
                          >
                            <option value="expense">{t.expense}</option>
                            <option value="revenue">{t.revenue}</option>
                          </select>
                          <select
                            value={entryDraft.frequency}
                            onChange={(event) =>
                              setEntryDraft((current) => ({
                                ...current,
                                frequency: event.target.value as NonNullable<
                                  Entry["frequency"]
                                >,
                              }))
                            }
                            aria-label={t.frequency}
                          >
                            <option value="one-time">{t.oneTime}</option>
                            <option value="monthly">{t.monthly}</option>
                            <option value="annual">{t.annual}</option>
                          </select>
                          <label className="amount-input">
                            <span>{workspace.settings.currency}</span>
                            <input
                              type="number"
                              min="0.01"
                              step="0.01"
                              value={entryDraft.amount}
                              onChange={(event) =>
                                setEntryDraft((current) => ({
                                  ...current,
                                  amount: event.target.value,
                                }))
                              }
                              placeholder="0.00"
                              aria-label={t.amount}
                            />
                          </label>
                          <button
                            className="icon-button add-entry-button"
                            type="submit"
                            title={t.addLine}
                            aria-label={t.addLine}
                          >
                            <Plus size={17} />
                          </button>
                        </form>
                      </div>
                    </div>
                    <div className="team-section">
                      <div className="section-title-row">
                        <div>
                          <p className="eyebrow">{t.teamEyebrow}</p>
                          <h2>{t.team}</h2>
                        </div>
                        <span className="team-count">
                          <Users size={14} />
                          {selectedProject.members.length}
                        </span>
                      </div>
                      <div className="team-list">
                        {selectedProject.members.map((member, index) => {
                          const details = projectMemberDetails(selectedProject, index);
                          const role = details.role === "Project lead" ? t.projectLead : details.role === "Contributor" ? t.contributor : details.role;
                          return (
                          <div className={`team-member-card ${editingMemberIndex === index ? "team-member-card-editing" : ""}`} key={`${member}-${index}`}>
                            {editingMemberIndex === index ? (
                              <form className="team-member-edit" onSubmit={saveMemberEdit}>
                                <label>{t.memberName}<input autoFocus value={memberEditDraft.name} aria-label={t.memberName} onChange={(event) => setMemberEditDraft((current) => ({ ...current, name: event.target.value }))} /></label>
                                <label>{t.memberRole}<input value={memberEditDraft.role} aria-label={t.memberRole} onChange={(event) => setMemberEditDraft((current) => ({ ...current, role: event.target.value }))} /></label>
                                <div className="member-color-field">
                                  <span>{t.memberColor}</span>
                                  <div className="note-color-picker" role="group" aria-label={t.memberColor}>
                                    {noteColorOptions.map((option) => {
                                      const label = locale === "fr" ? option.french : option.english;
                                      return (
                                        <button
                                          type="button"
                                          className="note-color-option"
                                          key={option.value}
                                          title={`${t.memberColor}: ${label}`}
                                          aria-label={`${t.memberColor}: ${label}`}
                                          aria-pressed={memberEditDraft.color === option.value}
                                          onClick={() => setMemberEditDraft((current) => ({ ...current, color: option.value }))}
                                        >
                                          <span style={{ backgroundColor: option.hex }} />
                                        </button>
                                      );
                                    })}
                                  </div>
                                </div>
                                <label>{t.salaryAmount}<span className="member-salary-fields"><span>{workspace.settings.currency}</span><input type="number" min="0" step="0.01" value={memberEditDraft.salaryAmount} aria-label={t.salaryAmount} onChange={(event) => setMemberEditDraft((current) => ({ ...current, salaryAmount: event.target.value }))} /><select value={memberEditDraft.salaryFrequency} aria-label={t.salaryFrequency} onChange={(event) => setMemberEditDraft((current) => ({ ...current, salaryFrequency: event.target.value as MemberEditDraft["salaryFrequency"] }))}><option value="monthly">{t.monthly}</option><option value="annual">{t.annual}</option></select></span></label>
                                <label>{t.bonusAmount}<span className="member-salary-fields"><span>{workspace.settings.currency}</span><input type="number" min="0" step="0.01" value={memberEditDraft.bonusAmount} aria-label={t.bonusAmount} onChange={(event) => setMemberEditDraft((current) => ({ ...current, bonusAmount: event.target.value }))} /></span></label>
                                <label>{t.bonusMonth}<input type="month" value={memberEditDraft.bonusMonth} aria-label={t.bonusMonth} required={Number(memberEditDraft.bonusAmount) > 0} onChange={(event) => setMemberEditDraft((current) => ({ ...current, bonusMonth: event.target.value }))} /></label>
                                <details className="member-note-links">
                                  <summary>{t.linkedPages} ({memberEditDraft.noteIds.length})</summary>
                                  {workspace.notes.map((note) => (
                                    <label key={note.id}><input type="checkbox" checked={memberEditDraft.noteIds.includes(note.id)} onChange={(event) => setMemberEditDraft((current) => ({ ...current, noteIds: event.target.checked ? [...current.noteIds, note.id] : current.noteIds.filter((id) => id !== note.id) }))} />{note.title}</label>
                                  ))}
                                </details>
                                <div className="row-actions">
                                  <button type="submit" className="icon-button mini-icon" title={t.save} aria-label={t.save}><Check size={13} /></button>
                                  <button type="button" className="icon-button mini-icon" title={t.cancel} aria-label={t.cancel} onClick={() => setEditingMemberIndex(null)}><X size={13} /></button>
                                </div>
                              </form>
                            ) : (
                              <>
                                <div className="team-member">
                                  <span className="member-avatar" style={{ backgroundColor: `${noteColorHex(details.color)}22`, color: noteColorHex(details.color) }}>
                                    {member.split(" ").map((part) => part[0]).join("").slice(0, 2)}
                                  </span>
                                  <strong>{member}</strong>
                                  <span>{role}</span>
                                  {(details.salaryAmount > 0 || details.bonusAmount > 0) && <small>{details.salaryAmount > 0 ? `${formatMoney(details.salaryAmount)} / ${details.salaryFrequency === "monthly" ? t.monthly : t.annual}` : ""}{details.bonusAmount > 0 ? `${details.salaryAmount > 0 ? " · " : ""}${t.budgetBonus} ${formatMoney(details.bonusAmount)} · ${formatBudgetMonth(details.bonusMonth)}` : ""}</small>}
                                </div>
                                <div className="row-actions">
                                  <button type="button" className="icon-button mini-icon" title={`${t.editMember}: ${member}`} aria-label={`${t.editMember}: ${member}`} onClick={() => { setEditingMemberIndex(index); setMemberEditDraft({ name: member, role: details.role === "Project lead" ? t.projectLead : details.role === "Contributor" ? t.contributor : details.role, salaryAmount: details.salaryAmount ? String(details.salaryAmount) : "", salaryFrequency: details.salaryFrequency, bonusAmount: details.bonusAmount ? String(details.bonusAmount) : "", bonusMonth: details.bonusMonth, noteIds: details.noteIds, color: details.color }); }}><Pencil size={12} /></button>
                                  <button type="button" className="icon-button mini-icon" title={`${t.removeMember}: ${member}`} aria-label={`${t.removeMember}: ${member}`} onClick={() => removeMember(index)}><Trash2 size={12} /></button>
                                </div>
                              </>
                            )}
                          </div>
                          );
                        })}
                      </div>
                      <form className="add-person-form" onSubmit={addPerson}>
                        <div className="add-person-icon">
                          <Plus size={15} />
                        </div>
                        <input
                          value={personDraft}
                          onChange={(event) =>
                            setPersonDraft(event.target.value)
                          }
                          placeholder={t.memberPlaceholder}
                          aria-label={t.addPerson}
                        />
                        <button type="submit" disabled={!personDraft.trim()}>
                          {t.addPerson}
                        </button>
                      </form>
                    </div>
                  </div>
                ) : (
                  <div className="project-empty-state">
                    <FolderKanban size={28} />
                    <p>{t.emptyProject}</p>
                    <button className="primary-button" onClick={createProject}>
                      <Plus size={16} />
                      {t.newProject}
                    </button>
                  </div>
                )}
              </div>
            </section>
          )}
        </main>
      </section>
    </div>
  );
}

export default App;
